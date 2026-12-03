'use strict';
const get=id=>document.getElementById(id);
const audio=get('audio'),speed=get('speed'),status=get('status');
const el=(tag,value='',cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node;};
const anchor=(url,label=url)=>{const a=el('a',label);a.href=url;return a;};
const date=(iso)=>new Intl.DateTimeFormat('en-AU',{dateStyle:'long',timeZone:'Australia/Sydney'}).format(new Date(iso+'T12:00:00Z'));
async function json(path){const res=await fetch(path,{cache:'no-cache'});if(!res.ok)throw Error(path);return res.json();}
function setSpeed(){const n=Number(speed.value);if(![.75,.9,1,1.1,1.25,1.5].includes(n))return;audio.defaultPlaybackRate=n;audio.playbackRate=n;audio.preservesPitch=true;for(const id of ["community-audio","community-stories-audio","local-notices-audio"]){const local=get(id);if(local){local.defaultPlaybackRate=n;local.playbackRate=n;local.preservesPitch=true;}}}
try{const saved=localStorage.getItem('factualism-news-speed');if([...speed.options].some(o=>o.value===saved))speed.value=saved;}catch{}
speed.addEventListener('change',()=>{setSpeed();try{localStorage.setItem('factualism-news-speed',speed.value);}catch{}});
audio.addEventListener('loadedmetadata',setSpeed);
audio.addEventListener('error',()=>{if(audio.getAttribute('src'))status.textContent='Audio couldn’t load. The transcript remains available.';});
function sources(urls,audit){
  const ds=el('details','','links');
  ds.append(el('summary',audit?'Primary sources and full audit':'Original notice and sources'));
  for(const u of urls)ds.append(anchor(u));
  if(audit){const url=new URL('../#'+audit,location.href).href;ds.append(el('p','Full audit '+audit),anchor(url));}
  return ds;
}
function story(s){const article=el('article');article.append(el('p',[s.area,s.audit+' '+s.candidate].filter(Boolean).join(' · '),'meta'),el('h4',s.title),el('p',s.text),sources(s.sources,s.audit));return article;}
function selectEdition(e,editions){
  const announcedCorrection=editions.find(other=>(other.corrects??[]).includes(e.id));
  audio.pause();
  audio.dataset.editionDate=e.publishedDate;
  const hasAudio=typeof e.audio==='string'&&!announcedCorrection;
  get('player').hidden=!hasAudio;
  if(hasAudio){audio.src=e.audio;get('download').href=e.audio;setSpeed();}
  else{audio.removeAttribute('src');audio.load();}
  get('edition-heading').textContent=e.label;
  get('edition-meta').textContent=date(e.publishedDate)+' · '+(hasAudio?'Read by Old Trucker Girl':'Written edition');
  status.textContent=announcedCorrection?'Superseded by a later correction.':hasAudio?'On-demand recording available.':'Full written edition available. Old Trucker Girl’s recording has not been published yet.';
  const transcript=get('transcript');transcript.replaceChildren(el('p',e.intro));
  if(announcedCorrection){const p=el('p');p.append(anchor('#'+announcedCorrection.id,'Read the correction'));transcript.prepend(p);}
  for(const s of e.stories)transcript.append(story(s));
  transcript.append(el('p',e.outro));
  get('bulletin').hidden=false;
}
(async()=>{
  const {editions}=await json('editions.json');
  if(!editions.length){status.textContent='No production bulletin has been published.';return;}
  const list=get('edition-list');
  for(const e of editions){const row=el('li');row.append(anchor('#'+e.id,date(e.publishedDate)+' · '+e.label),document.createTextNode(e.audio?' (audio and transcript)':' (written edition)'));list.append(row);}
  const open=()=>{
    const id=location.hash.slice(1);
    const selected=editions.find(e=>e.id===id);
    if(selected){selectEdition(selected,editions);get('latest').scrollIntoView();}
    else if(!get('edition-heading').textContent||id==='latest'){selectEdition(editions[0],editions);}
  };
  window.addEventListener('hashchange',open);open();
})().catch(()=>{status.textContent='The edition could not load. The full audit archive is still available.';});
(async()=>{
  const {items,programme}=await json('community.json');
  const list=get('community-list');
  function card(item){const article=el('article');article.append(el('p',[date(item.date),item.category,item.publisher].join(' · '),'meta'),el('h3',item.title),el('p',item.text),sources(item.sources));return article;}
  const recorded=new Set(programme?.itemIds??[]);
  if(programme&&programme.audio){
    const local=get('community-audio');local.src=programme.audio;local.dataset.programmeDate=programme.date;setSpeed();local.addEventListener('loadedmetadata',setSpeed);
    get('community-player-date').textContent=date(programme.date)+' · Read by Old Trucker Girl';get('community-player').hidden=false;
    const radio=programme.radio;
    if(radio?.stories?.audio&&radio?.notices?.audio){
      for(const [id,asset] of [['community-stories-audio',radio.stories],['local-notices-audio',radio.notices]]){
        const clip=get(id);clip.src=asset.audio;clip.dataset.programmeDate=programme.date;clip.addEventListener('loadedmetadata',setSpeed);
      }
      get('radio-parts').hidden=false;setSpeed();
    }
    get('community-download').href=programme.audio;get('community-intro').textContent=programme.intro;
    for(const id of programme.itemIds){const item=items.find(x=>x.id===id);if(item)list.append(card(item));}
    get('community-outro').textContent=programme.outro;
  }
  const extra=items.filter(i=>!recorded.has(i.id));
  if(extra.length&&recorded.size)list.append(el('h3','Additional community notices'));
  for(const item of extra)list.append(card(item));
  if(!items.length)list.append(el('p','No verified community notice available.'));
})().catch(()=>{get('community-list').append(el('p','Community notices could not load.'));});

