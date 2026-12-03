'use strict';
function wireAfterBulletin(bulletin,song,notice,fallback){
  if(!bulletin||!song||!notice||!fallback)return;
  function clearNotice(){notice.textContent='';fallback.hidden=true;}
  bulletin.addEventListener('play',()=>{song.pause();clearNotice();});
  song.addEventListener('play',()=>{bulletin.pause();clearNotice();});
  bulletin.addEventListener('ended',()=>{
    if(!bulletin.getAttribute('src')||bulletin.closest('[hidden]'))return;
    song.currentTime=0;
    const showFallback=()=>{notice.textContent='The bulletin has ended. Tap to play Read the Fine Print.';fallback.hidden=false;};
    try{const promise=song.play();if(promise&&typeof promise.catch==='function')promise.catch(showFallback);}
    catch{showFallback();}
  });
}
if(typeof module!=='undefined')module.exports={wireAfterBulletin};
if(typeof document!=='undefined'){
  wireAfterBulletin(document.getElementById('audio'),document.getElementById('closing-song'),document.getElementById('music-after-note'),document.getElementById('music-after-link'));
}
