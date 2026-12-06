'use strict';
const activeRadioClips=new WeakMap();
function bindSeparateRadioClips(player,panel,clips,prefix){
  let index=0;
  const show=i=>{
    index=i;
    const clip=clips[i];
    player.src=(clip.audio.startsWith('https://mayhem82.github.io/bellbrook-advocacy-flying-fox-form/')?clip.audio:prefix+clip.audio);
    player.dataset.trackTitle=clip.title;
    player.dataset.radioClipKind=clip.kind??'speech';
    player.setAttribute('aria-label','Play '+clip.title);
    panel.querySelectorAll('button[data-clip]').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
  };
  const say=panel.querySelector('[role="status"]');
  const play=i=>{
    show(i);
    say.textContent='';
    const blocked=()=>{if(index===i&&activeRadioClips.has(player))say.textContent='Tap Play to start '+clips[i].title+'.';};
    try{player.play()?.catch(blocked);}catch{blocked();}
  };
  const advance=event=>{
    if(index+1>=clips.length)return;
    event.stopImmediatePropagation();
    play(index+1);
  };
  panel.querySelectorAll('button[data-clip]').forEach((b,i)=>b.addEventListener('click',()=>play(i)));
  player.addEventListener('ended',advance,true);
  const cleanup=()=>{
    player.removeEventListener('ended',advance,true);
    delete player.dataset.trackTitle;
    delete player.dataset.radioClipKind;
    delete player.dataset.inlineFirstSong;
    player.setAttribute('aria-label','Play Factualism News');
  };
  activeRadioClips.set(player,cleanup);
  if(clips.some(c=>c.kind==='first-song'))player.dataset.inlineFirstSong='true';
  show(0);
}
function renderBulletinChapters(edition,player,prefix=''){
  const panel=document.getElementById('bulletin-chapters');
  if(!panel)return;
  activeRadioClips.get(player)?.();activeRadioClips.delete(player);
  panel.replaceChildren();panel.hidden=true;
  const radio=edition?.radioBulletin;
  const firstSong=document.getElementById('closing-song');
  if(firstSong?.closest('li'))firstSong.closest('li').hidden=Boolean(radio?.clips?.some(c=>c.kind==='first-song'));
  if(radio?.clips?.length){
    const duration=s=>{const n=Math.round(s);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
    const list=document.createElement('ol');
    list.setAttribute('aria-label','Separate bulletin recordings in playback order');
    for(const [i,clip] of radio.clips.entries()){
      const item=document.createElement('li'),button=document.createElement('button'),download=document.createElement('a');
      button.type='button';button.dataset.clip=String(i);
      button.textContent='Play '+clip.title+' · '+duration(clip.durationSeconds);
      button.style.minHeight='44px';
      download.href=(clip.audio.startsWith('https://mayhem82.github.io/bellbrook-advocacy-flying-fox-form/')?clip.audio:prefix+clip.audio);download.download='';
      download.textContent='Download '+clip.title;
      item.append(button,document.createTextNode(' '),download);
      if(clip.transcript){
        const detail=document.createElement('details'),summary=document.createElement('summary'),script=document.createElement('p');
        summary.textContent=clip.transcriptLabel??'Read ad transcript';script.textContent=clip.transcript;
        detail.append(summary,script);item.append(detail);
      }
      list.append(item);
    }
    const hint=document.createElement('p');hint.textContent=radio.clips.some(c=>c.kind==='first-song')?'Start with the fanfare and station ad. The first song plays midway through Part 1, then the bulletin continues.':'Three separate bulletin recordings. Start with the fanfare and station ad, or choose any part.';
    const status=document.createElement('p');status.setAttribute('role','status');
    panel.append(hint,list,status);panel.hidden=false;
    bindSeparateRadioClips(player,panel,radio.clips,prefix);
    return;
  }
  if(!radio?.parts?.length)return;
  panel.hidden=false;
  const hint=document.createElement('p');
  hint.textContent='Three parts, with two short station breaks. Play from the start or jump to a part:';
  panel.append(hint);
  const row=document.createElement('div');
  row.style.cssText='display:flex;flex-wrap:wrap;gap:.5rem';
  for(const [i,part] of radio.parts.entries()){
    const b=document.createElement('button');b.type='button';
    const time=s=>{const seconds=Math.round(s);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
    b.textContent='Part '+(i+1)+' · '+time(part.durationSeconds);
    b.addEventListener('click',()=>{
      const seek=()=>{if(player.dataset.editionDate===edition.publishedDate)player.currentTime=part.startSeconds;};
      if(player.readyState>=1)seek();else player.addEventListener('loadedmetadata',seek,{once:true});
      player.play()?.catch(()=>{});
    });
    row.append(b);
  }
  panel.append(row);
  const foot=document.createElement('p'),dl=document.createElement('a');
  dl.href=prefix+edition.audio;dl.textContent='Download the original without station breaks';dl.download='';
  foot.append(dl);panel.append(foot);
}
const datedMusic={'2026-12-07':[["The Hanging Question", "6:45", "https://mayhem82.github.io/bellbrook-advocacy-flying-fox-form/the-hanging-question.mp3", "3566a9cde4bee9c580154c7ba597dfd1ce597022f3a820b983a653e706dd83b1"], ["Light Against the Grey", "4:59", "https://mayhem82.github.io/bellbrook-advocacy-flying-fox-form/light-against-the-grey.mp3", "ee223de5eccbf1212882b7a47e0843f202860c9f9bebe2bea0d955ef336a316b"]],'2026-12-05':[["We Build the Bridge (Remastered)","3:16","we-build-the-bridge-remastered.mp3","21d35b996cc8b5c21a601adf480a54284d7553ab3e0ad994de6a88c96a401ff5"],["Light Against the Grey (Remastered)","4:04","light-against-the-grey-remastered.mp3","e9f38d8c5b1017f11e19c92cc0d6bffc34c9f1024cfabfeb0d07db7137c092fd"]]};
function musicForEdition(date){return datedMusic[date]??null;}
function bindEditionSongs(bulletin,players){
  const defaults=players.map(player=>{
    const row=player.closest('li');
    return {player,heading:row.querySelector('h3'),meta:row.querySelector('.meta'),download:row.querySelector('a[download]')};
  }).map(x=>({...x,title:x.heading.textContent,description:x.meta.textContent,label:x.player.getAttribute('aria-label'),url:x.download.href}));
  let previous=null;
  const updateSongs=()=>{
    const tracks=musicForEdition(bulletin.dataset.editionDate);
    if(tracks===previous)return;previous=tracks;
    defaults.forEach((x,i)=>{
      const item=tracks?.[i];
      const url=item?new URL(item[2],x.url).href:x.url;
      x.heading.textContent=item?item[0]:x.title;
      x.meta.textContent=item?(item[4]??'ARCHITECT of MAYHEM')+' · '+item[1]:x.description;
      x.player.dataset.trackTitle=x.heading.textContent;
      x.player.setAttribute('aria-label',item?'Play '+item[0]:x.label);
      x.player.src=url;x.download.href=url;
    });
  };
  bulletin.addEventListener('radioeditionchange',updateSongs);
  updateSongs();
}
function wireAfterBulletin(bulletin,song,notice,fallback,local,localNotice,localFallback,parts){
  if(!bulletin||!song||!notice||!fallback)return;
  let nextDate='',resumeDate='',editionRevision=0;
  const {stories,interlude,notices,interludeNote,interludeLink,noticesNote,noticesLink}=parts??{};
  const media=[bulletin,song,local,stories,interlude,notices].filter(Boolean);
  const ready=(m,date)=>Boolean(date&&m?.getAttribute('src')&&!m.closest('[hidden]')&&m.dataset.programmeDate===date);
  function pauseOthers(m){for(const other of media)if(other!==m)other.pause();}
  function resetSplit(){resumeDate='';clear(interludeNote,interludeLink);clear(noticesNote,noticesLink);}
  interlude?.addEventListener('play',()=>{pauseOthers(interlude);clear(interludeNote,interludeLink);});
  stories?.addEventListener('play',()=>{pauseOthers(stories);resetSplit();});
  notices?.addEventListener('play',()=>{pauseOthers(notices);resetSplit();});
  stories?.addEventListener('ended',()=>{
    if(!interlude||!ready(stories,stories.dataset.programmeDate)||bulletin.dataset.editionDate!==stories.dataset.programmeDate)return;
    resumeDate=stories.dataset.programmeDate;
    start(interlude,interludeNote,interludeLink,'The community stories have ended. Tap to play '+(interlude.dataset.trackTitle||'Wielded Derangement')+'.');
  });
  interlude?.addEventListener('ended',()=>{
    const date=resumeDate;resumeDate='';
    if(!ready(notices,date)||bulletin.dataset.editionDate!==date)return;
    start(notices,noticesNote,noticesLink,'The song has ended. Tap to play events, Police and SES.');
  });
  function clear(n,f){if(n)n.textContent='';if(f)f.hidden=true;}
  bulletin.addEventListener('radioeditionchange',()=>{
    editionRevision++;nextDate='';
    resetSplit();clear(notice,fallback);clear(localNotice,localFallback);
    const panel=local?.closest('details');if(panel)panel.open=false;
  });
  function start(media,n,f,msg){
    const revision=editionRevision,date=bulletin.dataset.editionDate;
    media.currentTime=0;
    const blocked=()=>{
      if(revision!==editionRevision||date!==bulletin.dataset.editionDate)return;
      if(n)n.textContent=msg;if(f)f.hidden=false;
    };
    try{const p=media.play();if(p&&typeof p.catch==='function')p.catch(blocked);}
    catch{blocked();}
  }
  bulletin.addEventListener('play',()=>{nextDate='';pauseOthers(bulletin);resetSplit();clear(notice,fallback);clear(localNotice,localFallback);});
  song.addEventListener('play',()=>{pauseOthers(song);resetSplit();clear(notice,fallback);clear(localNotice,localFallback);});
  local?.addEventListener('play',()=>{pauseOthers(local);resetSplit();clear(localNotice,localFallback);});
  bulletin.addEventListener('ended',()=>{
    if(!bulletin.getAttribute('src')||bulletin.closest('[hidden]'))return;
    nextDate=bulletin.dataset.editionDate??'';
    if(bulletin.dataset.inlineFirstSong==='true'){advanceLocal('The bulletin has ended. Tap to play Around the Macleay.');return;}
    start(song,notice,fallback,'The bulletin has ended. Tap to play '+(song.dataset.trackTitle||'Read the Fine Print')+'.');
  });
  function advanceLocal(message){
    if(bulletin.dataset.editionDate!==nextDate)return;
    const next=ready(stories,nextDate)?stories:ready(local,nextDate)?local:null;
    if(!next)return;
    nextDate='';
    if(localFallback)localFallback.href=next===stories?'#radio-parts':'#community-player';
    if(next===local){const panel=local.closest('details');if(panel)panel.open=true;}
    start(next,localNotice,localFallback,message);
  }
  song.addEventListener('ended',()=>advanceLocal('The song has ended. Tap to play Around the Macleay.'));
}
if(typeof module!=='undefined')module.exports={wireAfterBulletin,musicForEdition,bindSeparateRadioClips};
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  bindEditionSongs(get('audio'),[get('closing-song'),get('second-song')]);
  wireAfterBulletin(get('audio'),get('closing-song'),get('music-after-note'),get('music-after-link'),get('community-audio'),get('community-after-note'),get('community-after-link'),{
    stories:get('community-stories-audio'),interlude:get('second-song'),notices:get('local-notices-audio'),
    interludeNote:get('interlude-note'),interludeLink:get('interlude-link'),
    noticesNote:get('local-notices-note'),noticesLink:get('local-notices-link')
  });
}

