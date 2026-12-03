'use strict';
function wireAfterBulletin(bulletin,song,notice,fallback,local,localNotice,localFallback){
  if(!bulletin||!song||!notice||!fallback)return;
  let nextDate='';
  function clear(n,f){if(n)n.textContent='';if(f)f.hidden=true;}
  function start(media,n,f,msg){
    media.currentTime=0;
    const blocked=()=>{if(n)n.textContent=msg;if(f)f.hidden=false;};
    try{const p=media.play();if(p&&typeof p.catch==='function')p.catch(blocked);}
    catch{blocked();}
  }
  bulletin.addEventListener('play',()=>{nextDate='';song.pause();local?.pause();clear(notice,fallback);clear(localNotice,localFallback);});
  song.addEventListener('play',()=>{bulletin.pause();local?.pause();clear(notice,fallback);clear(localNotice,localFallback);});
  local?.addEventListener('play',()=>{bulletin.pause();song.pause();clear(localNotice,localFallback);});
  bulletin.addEventListener('ended',()=>{
    if(!bulletin.getAttribute('src')||bulletin.closest('[hidden]'))return;
    nextDate=bulletin.dataset.editionDate??'';
    start(song,notice,fallback,'The bulletin has ended. Tap to play Read the Fine Print.');
  });
  song.addEventListener('ended',()=>{
    if(!nextDate||!local?.getAttribute('src')||local.closest('[hidden]')||local.dataset.programmeDate!==nextDate)return;
    nextDate='';
    start(local,localNotice,localFallback,'The song has ended. Tap to play Around the Macleay.');
  });
}
if(typeof module!=='undefined')module.exports={wireAfterBulletin};
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  wireAfterBulletin(get('audio'),get('closing-song'),get('music-after-note'),get('music-after-link'),get('community-audio'),get('community-after-note'),get('community-after-link'));
}
