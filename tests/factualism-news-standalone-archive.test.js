'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const {archiveSince,archivedEditions,programmeForDate}=require('../factualism-news-archive/archive.js');
const data=['2026-12-04','2026-11-30','2026-11-28','2026-11-27'].map((publishedDate,i)=>({publishedDate,id:'edition-'+i}));
test('separate archive starts exactly where the rolling NSW week ends',()=>{
  const before=new Date('2026-12-03T12:59:59Z'),after=new Date('2026-12-03T13:00:00Z');
  assert.equal(archiveSince(before),'2026-11-27');
  assert.deepEqual(archivedEditions(data,before),[]);
  assert.equal(archiveSince(after),'2026-11-28');
  assert.deepEqual(archivedEditions(data,after).map(e=>e.publishedDate),['2026-11-27']);
  const nextDay=new Date('2026-12-04T13:00:00Z');
  assert.deepEqual(archivedEditions(data,nextDay).map(e=>e.publishedDate),['2026-11-28','2026-11-27']);
  assert.equal(archiveSince(new Date('2027-06-01T14:00:00Z')),'2027-05-27');
});
test('standalone archive links both ways, preserves the published 4 December local programme',()=>{
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  const station='factualism-audit/news/index.html';
  const archiveLink=read(station).match(/href="([^"]*factualism-news-archive\/)"/)?.[1];
  assert.ok(archiveLink);
  assert.equal(path.resolve(root,path.dirname(station),archiveLink,'index.html'),path.join(root,'factualism-news-archive/index.html'));
  assert.match(read('factualism-news-archive/index.html'),/href="\.\.\/factualism-audit\/news\/#latest"/);
  const p=JSON.parse(read('factualism-audit/news/programmes/2026-12-04.json'));
  assert.ok(programmeForDate(p,'2026-12-04')?.audio);
  assert.equal(programmeForDate(p,'2026-11-27'),null);
  for(const asset of [p.programme.audio,p.programme.radio.stories.audio,p.programme.radio.notices.audio]){
    assert.ok(fs.existsSync(path.join(root,'factualism-audit/news',asset)),asset);
  }
});
test('dated archive deep links select the original audio without autoplay and survive midnight',async()=>{
  const code=fs.readFileSync(path.join(root,'factualism-news-archive/archive.js'),'utf8');
  const edition={id:'2026-11-30-archive',publishedDate:'2026-11-30',label:'30 November',audio:'audio/monday.mp3',voice:'Lee',guestPresenter:true,stories:[],intro:'Intro',outro:'Outro'};
  const written={id:'2026-11-29-archive',publishedDate:'2026-11-29',label:'29 November',stories:[]};
  const local={programme:{date:'2026-11-30',audio:'audio/local.mp3',itemIds:['said'],intro:'Local intro',outro:'Local outro'},items:[
    {id:'said',date:'2026-11-30',title:'Recorded local story',text:'Recorded text',sources:['https://example.org/recorded']},
    {id:'extra',date:'2026-11-30',title:'Written local notice',text:'This was not read',sources:['https://example.org/additional']}
  ]};
  let now='2026-12-06T13:00:00Z', tick, hashChange;
  class StationDate extends Date{constructor(...args){super(...(args.length?args:[now]));}}
  const nodes=new Map();
  function make(){
    return {dataset:{},value:'1',children:[],hidden:true,options:[],pauseCount:0,playCount:0,
      get childElementCount(){return this.children.length;},addEventListener(){},dispatchEvent(){},
      append(...kids){this.children.push(...kids);},prepend(...kids){this.children.unshift(...kids);},
      replaceChildren(...kids){this.children=kids;},querySelectorAll(){return [];},setAttribute(){},removeAttribute(k){delete this[k];},
      getAttribute(k){return this[k];},scrollIntoView(){},load(){},pause(){this.pauseCount++;},play(){this.playCount++;}};
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
  const location={hash:'#'+edition.id};
  vm.runInNewContext(code,{Date:StationDate,location,document:{getElementById:id=>id.endsWith('-archive')?null:get(id),createElement:make,addEventListener(){}},
    window:{addEventListener(_name,fn){hashChange=fn;}},Event:class{},URL,renderBulletinChapters(){},musicForEdition:require('../factualism-audit/news/queue-music').musicForEdition,setInterval(fn){tick=fn;},
    fetch:async url=>({ok:true,json:async()=>url.endsWith('editions.json')?{editions:[edition,written]}:url.endsWith('/2026-11-30.json')?local:{}})});
  await new Promise(setImmediate);
  const audio=get('audio');
  assert.equal(audio.src,'../factualism-audit/news/audio/monday.mp3');
  assert.match(get('edition-meta').textContent,/AI guest presenter: Lee/);
  assert.equal(audio.playCount,0);
  assert.equal(get('edition-text').children[0].textContent,'Intro');
  const notes=get('local-source-notes').children;
  assert.equal(get('local-sources').hidden,false);
  assert.equal(notes[3].children[1].textContent,'Recorded local story');
  assert.equal(notes[3].children[3].children[1].children[0].href,'https://example.org/recorded');
  assert.equal(notes[5].textContent,'Additional notices · Not in the recording');
  assert.equal(notes[6].children[1].textContent,'Written local notice');
  audio.play();
  const pauses=audio.pauseCount;
  now='2026-12-07T13:00:00Z';tick();await new Promise(setImmediate);
  assert.equal(audio.pauseCount,pauses);
  location.hash='#'+written.id;hashChange();
  assert.equal(audio.src,undefined);
  assert.equal(get('local-sources').hidden,true);
  assert.deepEqual(get('local-source-notes').children,[]);
  assert.equal(get('player').hidden,true);
  assert.match(get('play-status').textContent,/No audio was published/);
});
