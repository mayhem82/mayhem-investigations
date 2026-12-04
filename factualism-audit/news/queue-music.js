'use strict';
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
    start(interlude,interludeNote,interludeLink,'The community stories have ended. Tap to play Wielded Derangement.');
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
    start(song,notice,fallback,'The bulletin has ended. Tap to play Read the Fine Print.');
  });
  song.addEventListener('ended',()=>{
    if(bulletin.dataset.editionDate!==nextDate)return;
    const next=ready(stories,nextDate)?stories:ready(local,nextDate)?local:null;
    if(!next)return;
    nextDate='';
    if(localFallback)localFallback.href=next===stories?'#radio-parts':'#community-player';
    if(next===local){const panel=local.closest('details');if(panel)panel.open=true;}
    start(next,localNotice,localFallback,'The song has ended. Tap to play Around the Macleay.');
  });
}
if(typeof module!=='undefined')module.exports={wireAfterBulletin};
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  wireAfterBulletin(get('audio'),get('closing-song'),get('music-after-note'),get('music-after-link'),get('community-audio'),get('community-after-note'),get('community-after-link'),{
    stories:get('community-stories-audio'),interlude:get('second-song'),notices:get('local-notices-audio'),
    interludeNote:get('interlude-note'),interludeLink:get('interlude-link'),
    noticesNote:get('local-notices-note'),noticesLink:get('local-notices-link')
  });
}

