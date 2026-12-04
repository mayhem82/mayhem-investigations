'use strict';
const NEWS='../factualism-audit/news/';
const zone='Australia/Sydney';
const clock=new Intl.DateTimeFormat('en-AU',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:zone});
const dayLabel=new Intl.DateTimeFormat('en-AU',{dateStyle:'long',timeZone:zone});
const monthLabel=new Intl.DateTimeFormat('en-AU',{month:'long',year:'numeric',timeZone:zone});
const noon=d=>new Date(d+'T12:00:00Z');
function sydneyDate(now=new Date()){
  const p=Object.fromEntries(clock.formatToParts(now).map(v=>[v.type,v.value]));
  return p.year+'-'+p.month+'-'+p.day;
}
function archiveSince(now=new Date()){
  const cutoff=noon(sydneyDate(now));cutoff.setUTCDate(cutoff.getUTCDate()-6);
  return cutoff.toISOString().slice(0,10);
}
function archivedEditions(editions,now=new Date()){
  const cutoff=archiveSince(now);
  return editions.filter(e=>e.publishedDate<cutoff).sort((a,b)=>b.publishedDate.localeCompare(a.publishedDate));
}
function programmeForDate(snapshot,date){
  return snapshot?.programme?.date===date&&snapshot.programme.audio?snapshot.programme:null;
}
if(typeof module!=='undefined')module.exports={sydneyDate,archiveSince,archivedEditions,programmeForDate};

if(typeof document!=='undefined')start();
async function start(){
  const get=id=>document.getElementById(id);
  const make=(tag,text)=>{const x=document.createElement(tag);if(text)x.textContent=text;return x;};
  const link=(url,text=url)=>{const a=make('a',text);a.href=url;return a;};
  async function json(url){
    const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error(url);return r.json();
  }
  const mediaIds=['audio','closing-song','community-audio','community-stories-audio','second-song','local-notices-audio'];
  const audio=get('audio'), speed=get('speed'), status=get('archive-status');
  const archiveList=get('archive-list');
  const fmt=d=>dayLabel.format(noon(d));
  let all=[], older=[], previousDay='', selected=null, revision=0, loads=[];
  let requested='', pending=false;
  const optional=url=>json(url).catch(()=>null);
  audio.addEventListener('error',()=>{if(audio.getAttribute('src'))get('play-status').textContent='The recording could not load. You can still read the transcript.';});
  function setSpeed(){
    const rate=Number(speed.value);
    if(![.75,.9,1,1.1,1.25,1.5].includes(rate))return;
    for(const id of ['audio','community-audio','community-stories-audio','local-notices-audio']){
      const player=get(id),actualRate=player.dataset.radioClipKind==='first-song'?1:rate;player.defaultPlaybackRate=actualRate;player.playbackRate=actualRate;player.preservesPitch=true;
    }
  }
  try{const saved=localStorage.getItem('factualism-news-speed');if([...speed.options].some(o=>o.value===saved))speed.value=saved;}catch{}
  speed.addEventListener('change',()=>{setSpeed();try{localStorage.setItem('factualism-news-speed',speed.value);}catch{}});
  for(const id of mediaIds)get(id).addEventListener('loadedmetadata',setSpeed);
  function showList(){
    const months=new Map(),openMonths=new Set([...archiveList.querySelectorAll('details[open]')].map(g=>g.dataset.month));
    const isNew=!archiveList.childElementCount;
    for(const e of older){
      const month=e.publishedDate.slice(0,7);
      if(!months.has(month))months.set(month,[]);
      months.get(month).push(e);
    }
    archiveList.replaceChildren();
    for(const [month,entries] of months){
      const group=make('details');group.className='archive-month';group.dataset.month=month;
      group.open=openMonths.has(month)||(isNew&&!archiveList.childElementCount)||entries.some(e=>e.id===requested);
      group.append(make('summary',monthLabel.format(noon(month+'-15'))+' ('+entries.length+')'));
      const rows=make('ul');rows.className='guide';
      for(const e of entries){
        const li=make('li'),a=link('#'+e.id,fmt(e.publishedDate)+' · '+e.label);
        a.dataset.edition=e.id;
        if(e.id===selected?.id)a.setAttribute('aria-current','true');
        const meta=make('span',e.audio?'Audio and transcript':'Written edition only');meta.className='meta';
        a.append(meta);li.append(a);rows.append(li);
      }
      group.append(rows);archiveList.append(group);
    }
    status.textContent=older.length?older.length+' older '+(older.length===1?'presentation':'presentations')+' · Before '+fmt(archiveSince()):'No older presentations yet.';
  }
  function sources(urls){
    const details=make('details');
    details.append(make('summary','Primary sources'));
    for(const value of urls??[]){
      try{const url=new URL(value);if(!['https:','http:'].includes(url.protocol))continue;
        const p=make('p');p.append(link(url.href,value));details.append(p);}catch{}
    }
    return details;
  }
  function showLocalNotes(snapshot,p){
    const section=get('local-sources'),notes=get('local-source-notes');
    section.hidden=false;
    notes.append(make('p',fmt(p.date)+' · Original source notes. Not a current notice or alert service.'));
    const byId=new Map((snapshot.items??[]).map(item=>[item.id,item]));
    const recorded=new Set(p.itemIds??[]);
    const card=item=>{
      const article=make('article');
      article.append(make('p',[fmt(item.date),item.category,item.publisher].filter(Boolean).join(' · ')),make('h3',item.title),make('p',item.text),sources(item.sources));
      return article;
    };
    notes.append(make('h3','From the recorded programme'),make('p',p.intro));
    for(const id of recorded){const item=byId.get(id);if(item)notes.append(card(item));}
    if(recorded.size&&!snapshot.items?.length)notes.append(make('p','The dated source entries were not preserved with this recording.'));
    notes.append(make('p',p.outro));
    const additional=[...byId.values()].filter(item=>!recorded.has(item.id));
    if(additional.length){
      notes.append(make('h3','Additional notices · Not in the recording'));
      for(const item of additional)notes.append(card(item));
    }
  }
  function clearLocal(){
    get('local-sources').hidden=true;get('local-source-notes').replaceChildren();
    for(const id of ['community-player','radio-parts','wielded-derangement','local-notices-track'])get(id).hidden=true;
    for(const id of ['community-audio','community-stories-audio','local-notices-audio']){
      const m=get(id);m.removeAttribute('src');m.dataset.programmeDate='';m.load();
    }
  }
  function applyLocal(p){
    if(!p)return;
    const place=(id,asset)=>{const m=get(id);m.src=NEWS+asset;m.dataset.programmeDate=p.date;};
    const split=p.radio?.stories?.audio&&p.radio?.notices?.audio;
    place('community-audio',p.audio);
    get('community-player').hidden=false;
    get('community-player-date').textContent=fmt(p.date);
    get('community-download').href=NEWS+p.audio;
    if(split){
      place('community-stories-audio',p.radio.stories.audio);place('local-notices-audio',p.radio.notices.audio);
      for(const id of ['radio-parts','wielded-derangement','local-notices-track','community-stories-audio','local-notices-audio'])get(id).hidden=false;
      get('stories-unavailable').hidden=true;get('notices-unavailable').hidden=true;
    }
    setSpeed();
  }
  function open(e){
    if(e===selected)return;
    selected=e;
    const token=++revision;
    audio.dataset.editionDate=e?.publishedDate??'';
    audio.dispatchEvent(new Event('radioeditionchange'));
    for(const id of mediaIds)get(id).pause();
    clearLocal();
    audio.removeAttribute('src');audio.load();
    get('presentation').hidden=!e;get('transcript').hidden=!e;
    if(!e){renderBulletinChapters(null,audio,NEWS);return;}
    const correction=all.find(x=>(x.corrects??[]).includes(e.id));
    const playable=Boolean(e.audio&&!correction);
    const date=e.publishedDate;
    audio.dataset.editionDate=date;
    get('edition-heading').textContent=e.label;
    get('edition-meta').textContent=fmt(date)+' · '+(playable?(e.guestPresenter?'AI guest presenter: ':'Read by ')+e.voice:correction?'Superseded edition':'Written edition');
    get('original').href=NEWS+'#'+e.id;
    get('player').hidden=!playable;get('bulletin-unavailable').hidden=playable;
    const hasDatedMusic=Boolean(musicForEdition(date));
    get('music').hidden=!(playable||hasDatedMusic);
    if(hasDatedMusic)get('wielded-derangement').hidden=false;
    get('play-status').textContent=playable?'Original recording. Press Play to listen.':correction?'This edition was superseded. The original text is retained below.':'Written presentation only. No audio was published.';
    if(playable){audio.src=NEWS+(e.radioBulletin?.audio??e.audio);get('download').href=NEWS+e.audio;setSpeed();}
    renderBulletinChapters(playable?e:null,audio,NEWS);
    const body=get('edition-text');
    body.replaceChildren(make('p',e.intro));
    if(correction){const p=make('p');p.append(link(NEWS+'#'+correction.id,'Read the later correction'));body.prepend(p);}
    for(const story of e.stories??[]){
      const article=make('article');article.append(make('h3',story.title),make('p',story.text),sources(story.sources));
      const p=make('p');p.append(link('../factualism-audit/#'+story.audit,'Full audit '+story.audit+' · '+story.candidate));article.append(p);body.append(article);
    }
    body.append(make('p',e.outro));
    const coverage=get('audit-coverage');coverage.replaceChildren();
    const [audits,currentLocal]=loads;
    audits.then(data=>{
      if(token!==revision)return;
      const record=data?.days?.[date];if(!record)return;
      const details=make('details');
      details.append(make('summary','All original audits for this date ('+record.auditCount+')'));
      const list=make('ul');
      for(const r of record.reports){const row=make('li');row.append(link('../factualism-audit/'+(r.path||'#'+r.id),r.id+' · '+(r.title??'Metadata only')));list.append(row);}
      details.append(list);coverage.append(details);
    });
    Promise.all([optional(NEWS+'programmes/'+date+'.json'),currentLocal]).then(([historical,current])=>{
      if(token!==revision)return;
      const snapshot=programmeForDate(historical,date)?historical:current;
      const p=programmeForDate(snapshot,date);
      if(p){
        showLocalNotes(snapshot,p);
        if(playable)applyLocal(p);
      }else if(historical?.date===date&&Array.isArray(historical.items)){
        showLocalNotes(historical,{date,itemIds:[],intro:'',outro:''});
      }
    });
    for(const a of archiveList.querySelectorAll('[data-edition]')){
      if(a.dataset.edition===e.id)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
    }
  }
  function navigate(scroll=true){
    const anchor=location.hash.slice(1);
    if(anchor!=='archive'&&anchor!=='transcript'&&anchor!=='presentation'&&!document.getElementById(anchor))requested=anchor;
    const e=older.find(x=>x.id===requested);
    if(e){open(e);if(scroll&&anchor===requested)get('presentation').scrollIntoView();return;}
    if(requested){
      open(null);
      const recent=all.find(x=>x.id===requested);
      if(recent){
        status.textContent='This edition is still in the recent station window. ';
        status.append(link(NEWS+'#'+recent.id,'Open this edition at the station'));
      }else status.textContent='That edition was not found. Browse the available archive below.';
      return;
    }
    if(!selected)open(older[0]??null);
  }
  function reclassify(){
    previousDay=sydneyDate();
    older=archivedEditions(all);
    showList();navigate(false);
  }
  async function refresh(){
    if(pending)return;
    pending=true;
    try{
      const {editions}=await json(NEWS+'editions.json');
      if(!Array.isArray(editions))throw Error('Invalid edition register');
      all=editions.map(e=>all.find(o=>o.id===e.id&&JSON.stringify(o)===JSON.stringify(e))??e);
      loads=[optional(NEWS+'archive-coverage.json'),optional(NEWS+'community.json')];
      reclassify();
    }catch{
      if(previousDay)reclassify();
      else status.textContent='The archive could not load. The original station archive and register are still available.';
    }finally{pending=false;}
  }
  await refresh();
  window.addEventListener('hashchange',()=>navigate());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{
    if(previousDay!==sydneyDate()){if(previousDay)reclassify();refresh();}
  },15000);
}
