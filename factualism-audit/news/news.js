'use strict';
const get=id=>document.getElementById(id);
const audio=get('audio'),speed=get('speed'),status=get('status');
let currentDate='',communityProgramme=null,coverage=null;
const mediaNames={'audio':'Factualism bulletin','closing-song':'Read the Fine Print','community-stories-audio':'Community stories','second-song':'Wielded Derangement','local-notices-audio':'Public notices, events, Police and SES','community-audio':'Uncut Around the Macleay'};
for(const [id,label] of Object.entries(mediaNames)){
  const media=get(id);const row=media.closest('li');
  media.addEventListener('playing',()=>{for(const li of document.querySelectorAll('#programme-queue [aria-current]'))li.removeAttribute('aria-current');row?.setAttribute('aria-current','true');get('programme-playing').textContent='Playing: '+label;});
  for(const k of ['pause','ended','error'])media.addEventListener(k,()=>{row?.removeAttribute('aria-current');if(!Object.keys(mediaNames).some(id=>!get(id).paused&&!get(id).ended))get('programme-playing').textContent='Not playing. Choose a clip to listen.';});
}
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
function showDatedParts(){
  const same=Boolean(communityProgramme?.audio&&communityProgramme.date===currentDate);
  const split=Boolean(same&&communityProgramme.radio?.stories?.audio&&communityProgramme.radio?.notices?.audio);
  get('community-player').hidden=!same;
  get('community-stories-audio').hidden=!split;
  get('local-notices-audio').hidden=!split;
  get('stories-unavailable').hidden=split;
  get('notices-unavailable').hidden=split;
  get('stories-unavailable').textContent=same?'Use the uncut recording below.':'No community recording for this edition.';
  get('notices-unavailable').textContent=same?'Use the uncut recording below.':'No notices recording for this edition.';
}
function showArchiveAudits(){
  const panel=get('archive-audits'),day=coverage?.days?.[currentDate];
  panel.replaceChildren();
  if(!day)return;
  const details=el('details','','links');
  details.append(el('summary','All source audits for this day ('+day.auditCount+')'));
  details.append(el('p',day.acceptedClassifications+' accepted classifications across the full reports; '+day.selectedStories+' selected for this edition. Counts are not unique stories. Metadata-only entries are listed separately and were not used for narration.'));
  for(const r of day.reports){
    const a=r.path ? new URL('../'+r.path,location.href).href : new URL('../#'+r.id,location.href).href;
    const row=el('p',r.id+' · '+(r.title??'Metadata only')+(r.selected.length?' · Included: '+r.selected.join(', '):' · '+(r.path?'Full audit only':'Original not recovered')));
    row.append(document.createElement('br'),anchor(a));details.append(row);
  }
  details.append(anchor('archive-coverage.json','Download complete date-by-date audit coverage'));
  panel.append(details);
}
function selectEdition(e,editions){
  audio.dispatchEvent(new Event('radioeditionchange'));
  const announcedCorrection=editions.find(other=>(other.corrects??[]).includes(e.id));
  for(const id of Object.keys(mediaNames))get(id).pause();
  currentDate=e.publishedDate;get('programme-edition').value=e.id;showDatedParts();showArchiveAudits();
  audio.dataset.editionDate=e.publishedDate;
  const hasAudio=typeof e.audio==='string'&&!announcedCorrection;
  get('player').hidden=!hasAudio;
  get('bulletin-unavailable').hidden=hasAudio;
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
  const list=get('edition-list'),picker=get('programme-edition');
  for(const e of editions){const option=el('option',date(e.publishedDate)+(e.audio?' · audio':' · written'));option.value=e.id;picker.append(option);}
  picker.addEventListener('change',()=>{location.hash=picker.value;});
  for(const e of editions){const row=el('li');row.append(anchor('#'+e.id,date(e.publishedDate)+' · '+e.label),document.createTextNode(e.audio?' (audio and transcript)':' (written edition)'));list.append(row);}
  const open=()=>{
    const id=location.hash.slice(1);
    const selected=editions.find(e=>e.id===id);
    if(selected){selectEdition(selected,editions);get('latest').scrollIntoView();}
    else if(!get('edition-heading').textContent||id==='latest'){selectEdition(editions[0],editions);}
  };
  window.addEventListener('hashchange',open);open();
})().catch(()=>{status.textContent='The edition could not load. The full audit archive is still available.';});
json('archive-coverage.json').then(data=>{coverage=data;showArchiveAudits();}).catch(()=>{});
(async()=>{
  const {items,programme}=await json('community.json');
  const list=get('community-list');
  function card(item){const article=el('article');article.append(el('p',[date(item.date),item.category,item.publisher].join(' · '),'meta'),el('h3',item.title),el('p',item.text),sources(item.sources));return article;}
  const recorded=new Set(programme?.itemIds??[]);
  if(programme&&programme.audio){
    communityProgramme=programme;
    get('local-source-date').textContent='Source notes for '+date(programme.date)+'. Separate from formal audits.';
    const local=get('community-audio');local.src=programme.audio;local.dataset.programmeDate=programme.date;setSpeed();local.addEventListener('loadedmetadata',setSpeed);
    get('community-player-date').textContent=date(programme.date)+' · Read by Old Trucker Girl';
    const radio=programme.radio;
    if(radio?.stories?.audio&&radio?.notices?.audio){
      for(const [id,asset] of [['community-stories-audio',radio.stories],['local-notices-audio',radio.notices]]){
        const clip=get(id);clip.src=asset.audio;clip.dataset.programmeDate=programme.date;clip.addEventListener('loadedmetadata',setSpeed);
      }
      setSpeed();
    }
    showDatedParts();
    get('community-download').href=programme.audio;get('community-intro').textContent=programme.intro;
    for(const id of programme.itemIds){const item=items.find(x=>x.id===id);if(item)list.append(card(item));}
    get('community-outro').textContent=programme.outro;
  }
  const extra=items.filter(i=>!recorded.has(i.id));
  if(extra.length&&recorded.size)list.append(el('h3','Additional community notices'));
  for(const item of extra)list.append(card(item));
  if(!items.length)list.append(el('p','No verified community notice available.'));
})().catch(()=>{get('community-list').append(el('p','Community notices could not load.'));});

