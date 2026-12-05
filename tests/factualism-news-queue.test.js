'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {wireAfterBulletin}=require('../factualism-audit/news/queue-music');
function media(){
  return {events:{},dataset:{editionDate:'2026-12-04',programmeDate:'2026-12-04'},source:'clip.mp3',currentTime:25,played:0,paused:0,hidden:false,addEventListener(k,fn){this.events[k]=fn;},getAttribute(){return this.source;},closest(){return this.hidden?{}:null;},play(){this.played++;return Promise.resolve();},pause(){this.paused++;}};
}
test('dated programme plays bulletin, then song, then local audio',()=>{
  const b=media(),s=media(),l=media(),n={textContent:''},a={hidden:true};
  wireAfterBulletin(b,s,n,a,l,n,a);assert.equal(s.played,0);
  s.events.ended();assert.equal(l.played,0,'direct song playback does not start a programme');
  b.events.play();assert.equal(s.paused,1);assert.equal(s.played,0);
  b.source='';b.events.ended();assert.equal(s.played,0);
  b.source='available.mp3';b.hidden=true;b.events.ended();assert.equal(s.played,0);
  b.hidden=false;b.events.ended();assert.equal(s.played,1);assert.equal(s.currentTime,0);
  s.events.play();assert.equal(b.paused,1);assert.equal(a.hidden,true);
  l.dataset.programmeDate='2026-12-05';s.events.ended();assert.equal(l.played,0);
  l.dataset.programmeDate='2026-12-04';s.events.ended();assert.equal(l.played,1);
  s.events.ended();assert.equal(l.played,1);
});
test('manual song link appears if automatic playback is blocked',async()=>{
  const b=media(),s=media(),n={textContent:''},a={hidden:true};
  s.play=()=>Promise.reject(Error('User gesture required'));
  wireAfterBulletin(b,s,n,a);b.events.ended();
  await Promise.resolve();
  assert.match(n.textContent,/Read the Fine Print/);assert.equal(a.hidden,false);
});
test('same-date local programme queues stories, interlude and notices, preserving standalone song',()=>{
  const b=media(),s=media(),l=media(),stories=media(),interlude=media(),notices=media();
  const n={textContent:''},a={hidden:true};
  wireAfterBulletin(b,s,n,a,l,n,a,{stories,interlude,notices});
  interlude.events.ended();assert.equal(notices.played,0);
  b.events.ended();s.events.play();s.events.ended();stories.events.play();stories.events.ended();
  assert.equal(stories.played,1);assert.equal(l.played,0);assert.equal(interlude.played,1);
  interlude.events.play();interlude.events.ended();interlude.events.ended();assert.equal(notices.played,1);
});
test('interlude does not queue a different date and provides a manual link when blocked',async()=>{
  const b=media(),s=media(),l=media(),stories=media(),interlude=media(),notices=media();
  const n={textContent:''},a={hidden:true};
  interlude.play=()=>Promise.reject(Error('Blocked'));
  wireAfterBulletin(b,s,n,a,l,n,a,{stories,interlude,notices,interludeNote:n,interludeLink:a});
  stories.events.ended();await Promise.resolve();
  assert.equal(a.hidden,false);assert.match(n.textContent,/Wielded Derangement/);
  notices.dataset.programmeDate='2026-12-05';interlude.events.ended();assert.equal(notices.played,0);
});
test('radio clips match the programme manifest and preserve the narrated source',()=>{
  const fs=require('node:fs'), crypto=require('node:crypto'), path=require('node:path');
  const root=path.resolve(__dirname,'../factualism-audit/news');
  for(const date of ['2026-12-04','2026-12-05']){
    const {programme}=JSON.parse(fs.readFileSync(path.join(root,'programmes',date+'.json'),'utf8'));
    const {stories,interlude,notices,splitAtSeconds}=programme.radio;
    if(date==='2026-12-04')assert.ok(splitAtSeconds>0&&splitAtSeconds<programme.durationSeconds);
    assert.ok(Math.abs(stories.durationSeconds+notices.durationSeconds-programme.durationSeconds)<0.25);
    for(const {audio,sha256,audioSha256} of [stories,interlude,notices]){
      assert.match(audio,/^(?:audio|music)\/[a-z\d-]+\.mp3$/);
      assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,audio))).digest('hex'),sha256??audioSha256);
    }
  }
});

test('edition switching cancels old pending and visible fallback prompts',async()=>{
  const b=media(),s=media(),l=media(),stories=media(),interlude=media(),notices=media();
  const a={hidden:true}, c={hidden:true}, n={textContent:''}, localFeedback={textContent:''};
  wireAfterBulletin(b,s,n,a,l,localFeedback,c,{stories,interlude,notices});
  let finish;
  stories.play=()=>new Promise((_,reject)=>{finish=reject;});
  b.events.ended();s.events.play();s.events.ended();
  assert.equal(typeof finish,'function');
  b.events.radioeditionchange();b.dataset.editionDate='2026-12-03';
  finish(Error('Old request'));await Promise.resolve();
  assert.equal(localFeedback.textContent,'');assert.equal(c.hidden,true);
  b.events.radioeditionchange();b.dataset.editionDate='2026-12-04';
  stories.play=()=>Promise.reject(Error('Current request'));
  b.events.ended();s.events.play();s.events.ended();await Promise.resolve();
  assert.match(localFeedback.textContent,/Around the Macleay/);assert.equal(c.hidden,false);
  b.events.radioeditionchange();
  assert.equal(localFeedback.textContent,'');assert.equal(c.hidden,true);
  assert.equal(a.hidden,true);
});
test('switch away and back invalidates pending work even when the final date matches',async()=>{
  const b=media(),s=media(),n={textContent:''},a={hidden:true};
  let finish;s.play=()=>new Promise((_,reject)=>{finish=reject;});
  wireAfterBulletin(b,s,n,a);b.events.ended();
  b.events.radioeditionchange();b.dataset.editionDate='2026-12-03';
  b.events.radioeditionchange();b.dataset.editionDate='2026-12-04';
  finish(Error('Old request'));await Promise.resolve();
  assert.equal(a.hidden,true);assert.equal(n.textContent,'');
});


test('Play queue navigation preserves active week playback, while explicit edition changes stop it',async()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const code=fs.readFileSync(path.resolve(__dirname,'../factualism-audit/news/news.js'),'utf8');
  async function setup(hash,initial='2026-12-04T01:00:00Z'){
    const nodes=new Map(),events={};let now=initial, tick;
    class StationDate extends Date{constructor(...args){super(...(args.length?args:[now]));}}
    function make(){
      const handlers={};
      return {dataset:{},textContent:'',value:'1',paused:true,pauseCount:0,options:[],children:[],
        get childElementCount(){return this.children.length;},
        addEventListener(k,fn){(handlers[k]??=[]).push(fn);},
        fire(k){for(const fn of handlers[k]??[])fn();}, dispatchEvent(ev){this.fire(ev.type);},
        closest(){return null;},removeAttribute(k){delete this[k];},load(){},append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},scrollIntoView(){},
        play(){this.paused=false;this.fire('playing');return Promise.resolve();},
        pause(){this.paused=true;this.pauseCount++;}};
    }
    const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
    const location={hash};
    const editions=[
      {id:'2026-12-04-daily',publishedDate:'2026-12-04',format:'audio',audio:'friday.mp3',stories:[]},
      {id:'2026-12-01-archive',publishedDate:'2026-12-01',format:'audio',audio:'tuesday.mp3',stories:[]},
      {id:'2026-11-30-archive',publishedDate:'2026-11-30',format:'audio',audio:'monday.mp3',stories:[]},
      {id:'2026-11-29-archive',publishedDate:'2026-11-29',format:'text',label:'Sunday',stories:[]},
      {id:'2026-11-28-archive',publishedDate:'2026-11-28',format:'text',label:'Saturday',stories:[]},
      {id:'2026-11-27-archive',publishedDate:'2026-11-27',format:'text',label:'Friday archive',stories:[]}];
    const published=[...editions];let reloads=0;location.reload=()=>reloads++;
    vm.runInNewContext(code,{document:{getElementById:get,createElement:make,createTextNode:make,querySelectorAll:()=>[],addEventListener(k,fn){events[k]=fn;}},
      window:{addEventListener(k,fn){events[k]=fn;}},location,Date:StationDate,setInterval(fn){tick=fn;},
      renderBulletinChapters(){},history:{replaceState(_state,_title,next){location.hash=next;}},Event:class{constructor(type){this.type=type;}},
      fetch:async name=>({ok:true,json:async()=>name==='editions.json'?{editions:[...published]}:name==='community.json'?{items:[]}:{} })});
    await new Promise(setImmediate);
    return {get,publish(e){published.push(e);},reloads:()=>reloads,advance(utc,event){now=utc;if(event)events[event]();else tick();},navigate(next){location.hash=next;events.hashchange();}};
  }
  const {get,navigate}=await setup('#latest');
  assert.equal(get('audio').src,'friday.mp3','a fresh link still opens the latest edition');
  get('play-from-monday').fire('click');
  assert.equal(get('audio').src,'monday.mp3');
  const paused=get('audio').pauseCount;
  navigate('#latest');
  assert.equal(get('audio').src,'monday.mp3');
  assert.equal(get('audio').pauseCount,paused);
  assert.equal(get('audio').paused,false);
  assert.match(get('week-play-status').textContent,/1 of 5/);
  navigate('#2026-11-30-archive');
  assert.equal(get('audio').pauseCount,paused,'back to the current day does not reload audio');
  assert.equal(get('new-edition').dataset.found,undefined);
  const bulletin={id:'2026-12-05-daily',publishedDate:'2026-12-05',format:'audio',audio:'saturday.mp3',stories:[]};
  // Make a genuine manifest change while the Monday clip is still playing.
  // The notice must not load a new player or alter its progress.
  const ongoing=await setup('#latest','2026-12-04T22:59:30Z');
  ongoing.get('audio').play();
  const playing=ongoing.get('audio').pauseCount;
  ongoing.publish(bulletin);
  ongoing.advance('2026-12-04T23:00:00Z','focus');await new Promise(setImmediate);
  assert.equal(ongoing.get('new-edition').hidden,false);
  assert.equal(ongoing.get('audio').src,'friday.mp3');
  assert.equal(ongoing.get('audio').pauseCount,playing);
  assert.equal(ongoing.reloads(),0);
  ongoing.get('load-latest-editions').fire('click');
  assert.equal(ongoing.reloads(),1);
  get('closing-song').fire('ended');
  assert.equal(get('audio').src,'tuesday.mp3');
  assert.match(get('week-play-status').textContent,/2 of 5/);
  navigate('#2026-12-04-daily');
  assert.equal(get('audio').src,'friday.mp3');
  assert.equal(get('audio').paused,true);
  assert.equal(get('stop-week').hidden,true);
  assert.match(get('week-play-status').textContent,/stopped/);
  const rolling=await setup('#latest','2026-12-03T12:59:59Z');
  const ids=()=>rolling.get('programme-edition').children.map(o=>o.value);
  assert.equal(rolling.get('audio').src,'tuesday.mp3','future NSW editions do not appear early');
  assert.ok(ids().includes('2026-11-27-archive'),'27 November is still in the seven-date window');
  rolling.advance('2026-12-03T13:00:00Z');
  assert.equal(ids().includes('2026-11-27-archive'),false,'oldest date ages out at NSW midnight');
  assert.ok(ids().includes('2026-12-04-daily'));
  rolling.navigate('#2026-11-30-archive');
  rolling.get('audio').play();
  const beforeMidnight=rolling.get('audio').pauseCount;
  rolling.advance('2026-12-06T13:00:00Z','visibilitychange');
  assert.equal(rolling.get('audio').pauseCount,beforeMidnight,'midnight does not pause the selected programme');
  assert.equal(rolling.get('audio').src,'monday.mp3');
  assert.equal(rolling.get('selected-archive-label').hidden,false);
  assert.equal(rolling.get('standalone-archive-edition').href,'../../factualism-news-archive/#2026-11-30-archive');
  rolling.navigate('#latest');
  assert.equal(rolling.get('audio').src,'friday.mp3');
  assert.equal(ids().includes('2026-11-30-archive'),false);
  assert.equal(rolling.get('selected-archive-label').hidden,true);
  const olderLink=await setup('#2026-11-30-archive','2026-12-06T13:00:00Z');
  assert.equal(olderLink.get('audio').src,'monday.mp3','dated archive links still load the original audio');
  assert.equal(olderLink.get('selected-archive-label').hidden,false);
  const winter=await setup('#latest','2027-06-01T13:59:59Z');
  assert.match(winter.get('recent-dates').textContent,/1 June 2027/);
  winter.advance('2027-06-01T14:00:00Z');
  assert.match(winter.get('recent-dates').textContent,/2 June 2027/);
  assert.equal(winter.get('recent-empty').hidden,false);
});
