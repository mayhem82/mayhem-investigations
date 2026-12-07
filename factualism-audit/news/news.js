'use strict';
const get=id=>document.getElementById(id);
const audio=get('audio'),speed=get('speed'),status=get('status');
let currentDate='',communityProgramme=null,coverage=null,localRevision=0;
const mediaNames={'audio':'Factualism bulletin','closing-song':'Read the Fine Print','community-stories-audio':'Community stories','second-song':'Wielded Derangement','local-notices-audio':'Public notices, events, Police and SES','community-audio':'Uncut Around the Macleay'};
for(const [id,label] of Object.entries(mediaNames)){
  const media=get(id);const row=media.closest('li');
  media.addEventListener('playing',()=>{for(const li of document.querySelectorAll('#programme-queue [aria-current]'))li.removeAttribute('aria-current');row?.setAttribute('aria-current','true');get('programme-playing').textContent='Playing: '+(media.dataset.trackTitle||label);});
  for(const k of ['pause','ended','error'])media.addEventListener(k,()=>{row?.removeAttribute('aria-current');if(!Object.keys(mediaNames).some(id=>!get(id).paused&&!get(id).ended))get('programme-playing').textContent='Not playing. Choose a clip to listen.';});
}
const el=(tag,value='',cls)=>{const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node;};
const anchor=(url,label=url)=>{const a=el('a',label);a.href=url;return a;};
const sydneyCalendar=new Intl.DateTimeFormat('en-AU',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Australia/Sydney'});
function sydneyDay(now=new Date()){
  const parts=Object.fromEntries(sydneyCalendar.formatToParts(now).map(p=>[p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}
function shiftDay(iso,days){
  const day=new Date(iso+'T12:00:00Z');day.setUTCDate(day.getUTCDate()+days);
  return day.toISOString().slice(0,10);
}
const date=(iso)=>new Intl.DateTimeFormat('en-AU',{dateStyle:'long',timeZone:'Australia/Sydney'}).format(new Date(iso+'T12:00:00Z'));
async function json(path){const res=await fetch(path,{cache:'no-cache'});if(!res.ok)throw Error(path);return res.json();}
function setSpeed(){const n=Number(speed.value);if(![.75,.9,1,1.1,1.25,1.5].includes(n))return;const bulletinRate=audio.dataset.radioClipKind==='first-song'?1:n;audio.defaultPlaybackRate=bulletinRate;audio.playbackRate=bulletinRate;audio.preservesPitch=true;for(const id of ["community-audio","community-stories-audio","local-notices-audio"]){const local=get(id);if(local){local.defaultPlaybackRate=n;local.playbackRate=n;local.preservesPitch=true;}}}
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
let selectedEdition,week=[],weekIndex=-1,weekToken=0,weekStarted=false;
let stationDay='',recent=[],older=[];
function showEditionChoices(){
  const picker=get('programme-edition');
  picker.replaceChildren();
  const option=(e,prefix='')=>{
    const o=el('option',prefix+date(e.publishedDate)+(e.audio?' · audio':' · written'));o.value=e.id;return o;
  };
  if(selectedEdition&&!recent.includes(selectedEdition)){
    picker.append(option(selectedEdition,'Archive · '));
  }
  for(const e of recent)picker.append(option(e));
  picker.hidden=!recent.length&&!selectedEdition;
  get('programme-edition-label').hidden=picker.hidden;
  if(selectedEdition)picker.value=selectedEdition.id;
  else if(recent.length)picker.value=recent[0].id;
  const archived=older.includes(selectedEdition);
  get('selected-archive-label').hidden=!archived;
  if(archived){
    get('selected-archive-date').textContent=date(selectedEdition.publishedDate);
    get('standalone-archive-edition').href='../../factualism-news-archive/#'+selectedEdition.id;
  }
}
function programmeWindow(all,today=sydneyDay()){
  if(stationDay===today)return;
  stationDay=today;
  const cutoff=shiftDay(today,-6);
  recent=all.filter(e=>e.publishedDate>=cutoff&&e.publishedDate<=today);
  older=all.filter(e=>e.publishedDate<cutoff);
  showEditionChoices();
  get('recent-dates').textContent=date(cutoff)+' to '+date(today)+' · NSW local dates';
  get('recent-empty').hidden=recent.length>0;
  const first=recent.at(-1)?.publishedDate;
  const last=recent[0]?.publishedDate;
  const monday=currentMonday(today);
  const from=get('play-from-oldest'), weekButton=get('play-from-monday');
  from.hidden=!first;
  if(first)from.textContent='Play recent editions from '+date(first);
  weekButton.hidden=!last||last<monday;
  get('week-listen').hidden=!recent.length&&weekIndex<0;
}
function currentMonday(today){
  const day=new Date(today+'T12:00:00Z');
  return shiftDay(today,-((day.getUTCDay()+6)%7));
}
function weekSay(s){get('week-play-status').textContent=s;}
function stopWeek(s){weekToken++;week=[];weekIndex=-1;weekStarted=false;get('stop-week').hidden=true;get('week-listen').hidden=!recent.length;if(s)weekSay(s);}
function startWeekDay(all){
  const e=week[weekIndex],token=++weekToken;
  weekStarted=false;
  if(!e){stopWeek('Week playback finished.');return;}
  if(!e.id){stopWeek('Stopped at '+date(e.publishedDate)+': no edition is published for this date. No days were skipped.');return;}
  selectEdition(e,all);
  history.replaceState(null,'','#'+e.id);
  if(get('player').hidden){stopWeek('Stopped at '+date(e.publishedDate)+': this edition has no playable narration. No days were skipped.');return;}
  weekSay('Week playback: '+date(e.publishedDate)+' ('+(weekIndex+1)+' of '+week.length+').');
  const blocked=()=>{if(weekToken===token)weekSay('Tap Play on the '+date(e.publishedDate)+' bulletin to continue.');};
  try{audio.play()?.catch(blocked);}catch{blocked();}
}
function bindWeek(all){
  function launch(fromMonday){
    programmeWindow(all);
    const from=fromMonday?currentMonday(stationDay):recent.at(-1)?.publishedDate;
    const newest=recent[0]?.publishedDate;
    if(!from||!newest||newest<from)return;
    const sorted=[...recent].sort((a,b)=>a.publishedDate.localeCompare(b.publishedDate)||Number(Boolean(b.audio))-Number(Boolean(a.audio)));
    const byDate=new Map();
    for(const e of sorted)if(!byDate.has(e.publishedDate))byDate.set(e.publishedDate,e);
    week=[];
    for(let d=from;d<=newest;d=shiftDay(d,1))week.push(byDate.get(d)??{publishedDate:d,id:null});
    weekIndex=0;
    get('stop-week').hidden=false;startWeekDay(all);
  }
  get('play-from-monday').addEventListener('click',()=>launch(true));
  get('play-from-oldest').addEventListener('click',()=>launch(false));
  get('stop-week').addEventListener('click',()=>{stopWeek('Week playback stopped.');for(const id of Object.keys(mediaNames))get(id).pause();});
  audio.addEventListener('playing',()=>{if(week[weekIndex]?.id===selectedEdition?.id)weekStarted=true;});
  for(const id of ['closing-song','local-notices-audio','community-audio'])get(id).addEventListener('ended',()=>{
    const e=week[weekIndex];
    if(!weekStarted||!e||e.id!==selectedEdition?.id)return;
    const loc=communityProgramme?.date===e.publishedDate&&communityProgramme?.audio;
    const terminal=loc?(communityProgramme.radio?.stories?.audio&&communityProgramme.radio?.notices?.audio?'local-notices-audio':'community-audio'):'closing-song';
    if(id!==terminal)return;
    weekStarted=false;weekIndex++;startWeekDay(all);
  });
}
function selectEdition(e,editions){
  selectedEdition=e;
  audio.dataset.editionDate=e.publishedDate;
  audio.dispatchEvent(new Event('radioeditionchange'));
  const announcedCorrection=editions.find(other=>(other.corrects??[]).includes(e.id));
  for(const id of Object.keys(mediaNames))get(id).pause();
  currentDate=e.publishedDate;showEditionChoices();showArchiveAudits();void loadLocalProgramme(currentDate);
  const hasAudio=typeof e.audio==='string'&&!announcedCorrection;
  get('player').hidden=!hasAudio;
  get('bulletin-unavailable').hidden=hasAudio;
  if(hasAudio){audio.src=e.radioBulletin?.audio??e.audio;get('download').href=e.audio;setSpeed();}
  else{audio.removeAttribute('src');audio.load();}
  renderBulletinChapters(hasAudio?e:null,audio);
  get('edition-heading').textContent=e.label;
  get('edition-meta').textContent=date(e.publishedDate)+' · '+(hasAudio?(e.guestPresenter?'AI guest presenter: ':'Read by ')+e.voice:'Written edition');
  status.textContent=announcedCorrection?'Superseded by a later correction.':hasAudio?'On-demand recording available.':'Full written edition available. Narration has not been published yet.';
  const transcript=get('transcript');transcript.replaceChildren(el('p',e.intro));
  if(announcedCorrection){const p=el('p');p.append(anchor('#'+announcedCorrection.id,'Read the correction'));transcript.prepend(p);}
  for(const s of e.stories)transcript.append(story(s));
  transcript.append(el('p',e.outro));
  get('bulletin').hidden=false;
}
(async()=>{
  const {editions}=await json('editions.json');
  if(!editions.length){status.textContent='No production bulletin has been published.';return;}
  editions.sort((a,b)=>b.publishedDate.localeCompare(a.publishedDate));
  const picker=get('programme-edition');
  const refresh=()=>programmeWindow(editions);
  refresh();
  bindWeek(editions);
  // Discover newly published editions without changing the current URL, clip or playback position.
  const signature=rows=>JSON.stringify(rows.map(e=>[e.id,e.audio??null,e.transcriptSha256??null,e.radioBulletin?.clips?.map(c=>c.audioSha256)??e.radioBulletin?.audioSha256??null,e.corrects??[]]).sort((a,b)=>a[0].localeCompare(b[0])));
  const loaded=signature(editions);
  let lastCheck=new Date().getTime(), checking=false;
  async function checkForEdition(){
    if(document.hidden||checking||get('new-edition').dataset.found)return;
    checking=true;lastCheck=new Date().getTime();
    try{
      const {editions:latest}=await json('editions.json');
      if(Array.isArray(latest)&&latest.length&&signature(latest)!==loaded){
        const notice=get('new-edition');notice.dataset.found='yes';notice.hidden=false;
      }
    }catch{}finally{checking=false;}
  }
  const foreground=()=>{refresh();if(!document.hidden)void checkForEdition();};
  setInterval(()=>{
    const before=stationDay;refresh();
    if(before!==stationDay||new Date().getTime()-lastCheck>=120000)void checkForEdition();
  },15000);
  document.addEventListener('visibilitychange',foreground);
  window.addEventListener('focus',foreground);
  get('load-latest-editions').addEventListener('click',()=>{
    history.replaceState(null,'','#latest');
    location.reload();
  });
  picker.addEventListener('change',()=>{if(weekIndex>=0)stopWeek('Week playback stopped when you changed edition.');location.hash=picker.value;});
  const open=()=>{
    const id=location.hash.slice(1);
    const selected=editions.find(e=>e.id===id);
    if(selected){
      if(selected!==selectedEdition)selectEdition(selected,editions);
      get('latest').scrollIntoView();
    }else if(!selectedEdition||(id==='latest'&&weekIndex<0)){
      if(recent.length&&recent[0]!==selectedEdition)selectEdition(recent[0],editions);
      else if(!selectedEdition)status.textContent='No editions in the last seven NSW dates. Open an older edition below.';
    }
  };
  window.addEventListener('hashchange',()=>{if(weekIndex>=0&&editions.some(e=>e.id===location.hash.slice(1)&&e.id!==selectedEdition?.id))stopWeek('Week playback stopped when you changed edition.');open();});open();
})().catch(()=>{status.textContent='The edition could not load. The full audit archive is still available.';});
json('archive-coverage.json').then(data=>{coverage=data;showArchiveAudits();}).catch(()=>{});
const communityMedia=['community-audio','community-stories-audio','local-notices-audio'];
for(const id of communityMedia)get(id).addEventListener('loadedmetadata',setSpeed);
async function loadLocalProgramme(day){
  const revision=++localRevision;
  const list=get('community-list');
  communityProgramme=null;
  for(const id of communityMedia){
    const player=get(id);
    player.pause();
    player.removeAttribute('src');
    delete player.dataset.programmeDate;
    player.load();
  }
  showDatedParts();
  get('community-intro').textContent='';
  get('community-outro').textContent='';
  get('local-source-date').textContent='Checking local source notes for '+date(day)+'.';
  list.replaceChildren();
  let data=null;
  try{data=await json('programmes/'+day+'.json');}catch{
    try{const latest=await json('community.json');if((latest.programme?.date??latest.date)===day)data=latest;}catch{}
  }
  if(revision!==localRevision||day!==currentDate)return;
  if(!data||(data.programme?.date??data.date)!==day){
    get('local-source-date').textContent='No dated local programme is available for '+date(day)+'.';return;
  }
  const {items,programme}=data;
  const recorded=new Set(programme?.itemIds??[]);
  get('local-source-date').textContent=(programme?.audio?'Source notes for ':'Written community notes for ')+date(day)+'. Separate from formal audits.';
  function card(item){const article=el('article');article.append(el('p',[date(item.date),item.category,item.publisher].join(' · '),'meta'),el('h3',item.title),el('p',item.text),sources(item.sources));return article;}
  if(programme?.audio){
    communityProgramme=programme;
    function load(id,relative){const a=get(id);a.dataset.programmeDate=day;a.src=relative;}
    load('community-audio',programme.audio);
    get('community-player-date').textContent=date(day)+(programme.voice?' · Read by '+programme.voice:'');
    if(programme.radio?.stories?.audio&&programme.radio?.notices?.audio){
      load('community-stories-audio',programme.radio.stories.audio);
      load('local-notices-audio',programme.radio.notices.audio);
    }
    setSpeed();showDatedParts();
    get('community-download').href=programme.audio;
    get('community-intro').textContent=programme.intro;
    for(const id of recorded){const item=items.find(x=>x.id===id);if(item)list.append(card(item));}
    get('community-outro').textContent=programme.outro;
  }
  const extra=items.filter(i=>!recorded.has(i.id));
  if(extra.length&&recorded.size)list.append(el('h3','Additional community notices'));
  for(const item of extra)list.append(card(item));
  if(!items.length)list.append(el('p','No verified community notice available.'));
}
