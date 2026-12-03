'use strict';
const byId = id => document.getElementById(id);
const audio = byId('audio'), speed = byId('speed'), status = byId('status'), editions = byId('edition-select');
const element = (tag,text,cls) => { const el=document.createElement(tag); el.textContent=text; if(cls)el.className=cls; return el; };
function link(href,label=href,cls){const a=element('a',label,cls);a.href=href;return a;}
function applySpeed(){
  const rate=Number(speed.value);
  if (![.75,.9,1,1.1,1.25,1.5].includes(rate)) return;
  audio.defaultPlaybackRate=rate;
  audio.playbackRate=rate;
  audio.preservesPitch=true;
}
speed.addEventListener('change',()=>{applySpeed();try{localStorage.setItem('factualism-news-speed',speed.value);}catch{}});
audio.addEventListener('loadedmetadata',applySpeed);
audio.addEventListener('error',()=>{if(audio.getAttribute('src')) status.textContent='Audio could not load. Try the MP3 download or read the transcript below.';});
try{const old=localStorage.getItem('factualism-news-speed');if([...speed.options].some(x=>x.value===old))speed.value=old;}catch{}
function localDate(str){return new Intl.DateTimeFormat('en-AU',{dateStyle:'long',timeZone:'Australia/Sydney'}).format(new Date(str+'T12:00:00Z'));}
function show(e,all){
  audio.pause();const current=byId('transcript'); current.replaceChildren(element('p',e.intro)); 
  byId('edition-heading').textContent=e.label+' · '+localDate(e.publishedDate);
  const correction=all.find(o=>(o.corrects??[]).includes(e.id));
  byId('player').hidden=!!correction;
  if(correction){audio.removeAttribute('src');audio.load();status.textContent='Audio withdrawn. The original transcript is preserved below.';const note=element('p','');const target=link('#'+correction.id,'Listen to the correction');note.append(target);current.prepend(note);}
  else{
    status.textContent='Narrated by Old Trucker Girl.';
    audio.src=e.audio;byId('download').href=e.audio;applySpeed();
  }
  for(const s of e.stories){
    const audit='https://mayhem82.github.io/mayhem-investigations/factualism-audit/#'+s.audit;
    const article=element('article','');
    article.append(element('p',s.audit+' '+s.candidate,'meta'),element('h3',s.title),element('p',s.text));
    const refs=element('div','','links'); refs.append(element('p',s.sources.length===1?'Primary source':'Primary sources')); 
    for(const url of s.sources)refs.append(link(url));refs.append(element('p','Full audit'),link(audit));
    article.append(refs);current.append(article);
  }
  current.append(element('p',e.outro));
  byId('bulletin').hidden=false;
}
(async()=>{
  const response=await fetch('editions.json',{cache:'no-cache'});
  if(!response.ok)throw Error('Unavailable');
  const {editions:all}=await response.json();
  if(!all.length){status.textContent='No confirmed bulletin published yet.';return;}
  for(const e of all) {const opt=element('option',e.label+' · '+localDate(e.publishedDate));opt.value=e.id;editions.append(opt);}
  function selected(){const id=location.hash.slice(1);const chosen=all.find(e=>e.id===id)??all[0];editions.value=chosen.id;show(chosen,all);}
  window.addEventListener('hashchange',selected);
  editions.addEventListener('change',()=>{location.hash=editions.value;});
  selected();
})().catch(()=>{status.textContent='The bulletin could not load. The audit archive is still available.';});