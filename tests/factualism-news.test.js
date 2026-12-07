'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const test=require('node:test');
const news=path.resolve(__dirname,'../factualism-audit/news');
const archive=path.dirname(news);
const guestPresenters={"2026-12-07-daily":"Paul","2026-11-30-archive":"Lee","2026-12-01-archive":"Charlotte","2026-12-02-archive":"Stuart","2026-12-03-archive":"Bronwyn"};
const get=(filename)=>JSON.parse(fs.readFileSync(filename,'utf8'));
function admittedBlock(report,candidate){
  const lines=report.split(/\r?\n/);
  const direct=new RegExp('^##\\s+'+candidate+'\\s+[—–:-]\\s*ACCEPTED\\b','i');
  const regular=new RegExp('^###\\s+'+candidate+'(?:\\s|[.:])');
  const inline=new RegExp('^'+candidate+'\\s+[—–:-]\\s*ACCEPTED\\b','i');
  const explicit=/^(?:Status:\s*)?(?:(?:#{2,3}\s+)?A\d+\s+[—–:-]\s*)?ACCEPTED(?=\b|\s)/i;
  const start=lines.findIndex(l=>/^##\s+.*\baccepted(?: candidates?| evidence)?\s*$/i.test(l));
  const rejected=lines.findIndex(l=>/^##\s+.*\brejected\b/i.test(l));
  let index=lines.findIndex((l,i)=>direct.test(l)&&(rejected<0||i<rejected));
  if(index<0&&start>=0){
    for(let i=start+1;i<lines.length&&!/^##\s/.test(lines[i]);i++){
      if(regular.test(lines[i])||inline.test(lines[i])){index=i;break;}
    }
  }
  if(index<0){
    const analysis=lines.findIndex((l,i)=>/^##\s+(?:\d+\.\s*)?Analysis\s*$/i.test(l)&&(rejected<0||i<rejected));
    if(analysis>=0){
      const explicitHeading=new RegExp('^###\\s+'+candidate+'\\s+[—–:-]\\s*ACCEPTED\\b','i');
      for(let i=analysis+1;i<lines.length&&!/^##\s/.test(lines[i]);i++){
        if(explicitHeading.test(lines[i])){index=i;break;}
      }
    }
  }
  if(index<0)return '';
  let end=index+1;
  while(end<lines.length&&!/^(?:#{2,3}\s|A\d+\s+[—–:-]\s*ACCEPTED\b)/i.test(lines[end]))end++;
  const block=lines.slice(index,end);
  if(/\bREJECTED\b/i.test(block[0])||!block.slice(0,4).some(l=>explicit.test(l.trim())))return '';
  return block.join('\n');
}
test('an accepted heading outside the accepted section cannot pass',()=>{
  assert.equal(admittedBlock('## 2. ANALYSIS — Accepted\n\n### A07 — ACCEPTED: official publication\nPrimary source.','A07').includes('Primary source.'),true);
  assert.equal(admittedBlock('## Rejected candidates\n### A01 — ACCEPTED\nhttps://example.com','A01'),'');
  assert.equal(admittedBlock('## Analysis — Accepted candidates\n### A01 — REJECTED\nhttps://example.com','A01'),'');
  assert.equal(admittedBlock('## Analysis — accepted candidate\n### A01 — Test\nACCEPTED — original source','A01').includes('original source'),true);
});
test('independently accepted heading and inline forms remain scoped',()=>{
  assert.match(admittedBlock('## A01 — ACCEPTED — example\nhttps://example.com\n## Rejected candidates','A01'),/example\.com/);
  assert.equal(admittedBlock('## Accepted candidates\nA01 — ACCEPTED: one\nhttps://example.com/a\nA02 — ACCEPTED: two\nhttps://example.com/b','A01').includes('/b'),false);
  assert.equal(admittedBlock('## Rejected Search Register\n## A01 — ACCEPTED — not a valid section','A01'),'');
});
test('numbered analysis requires a directly accepted candidate heading',()=>{
  assert.match(admittedBlock('## 2. Analysis\n### A01 — ACCEPTED: verified\nhttps://example.com/a\n## 3. Rejected candidates','A01'),/example\.com/);
  assert.match(admittedBlock('## Accepted candidates\n### A02 — verified\nStatus: ACCEPTED — original source\nhttps://example.com','A02'),/example\.com/);
  assert.equal(admittedBlock('## 2. Analysis\n### A01 — candidate\nACCEPTED elsewhere','A01'),'');
  assert.equal(admittedBlock('## 2. Analysis\n## 3. Rejected candidates\n### A01 — ACCEPTED: misplaced','A01'),'');
});
test('only confirmed candidates with source links and matching audio enter news',()=>{
  const {schema,editions}=get(path.join(news,'editions.json'));
  const {records}=get(path.join(archive,'register.json'));
  assert.equal(schema,1);
  assert.ok(Array.isArray(editions));
  const ids=new Set();
  for(const e of editions){
    assert.match(e.id,/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/);
    assert.ok(!ids.has(e.id),'duplicate edition');
    ids.add(e.id);
    assert.equal(e.id.slice(0,10),e.publishedDate);
    if(e.guestPresenter){assert.equal(e.format,'audio');assert.ok(Object.hasOwn(guestPresenters,e.id));assert.equal(e.voice,guestPresenters[e.id]);}
    else assert.equal(e.voice,'Old Trucker Girl');
    assert.ok(!e.id.endsWith('-pilot'),'a test pilot cannot enter the production lineup');
    assert.ok(e.stories.length,'an empty bulletin must not publish');
    assert.ok(e.intro.trim()&&e.outro.trim(),'missing full edition script');
    if(e.format==='text'){
      assert.equal(e.audio,undefined,'a written edition must not advertise audio');
      assert.equal(e.durationSeconds,undefined);
    }else{
      assert.equal(e.audio,'audio/'+e.id+(e.musicRevision?.retiredTracks?'-catalogue':e.musicRevision?'-music-revision':'')+'.mp3');
      if(e.musicRevision)assert.ok(fs.existsSync(path.join(news,e.musicRevision.supersedesAudio)));
      assert.ok(Number.isFinite(e.durationSeconds)&&e.durationSeconds>0);
      const audio=fs.readFileSync(path.join(news,e.audio));
      assert.ok(audio.length>1000,'missing audio data');
      assert.equal(crypto.createHash('sha256').update(audio).digest('hex'),e.audioSha256);
      const script=e.spokenTranscript??[e.intro,...e.stories.map(s=>s.text),e.outro].join('\n\n');
      assert.equal(crypto.createHash('sha256').update(script).digest('hex'),e.transcriptSha256);
    }
    const storyKeys=new Set();
    for(const story of e.stories){
      assert.match(story.audit,/^SR-\d+$/);
      assert.match(story.candidate,/^A\d+$/);
      const key=story.audit+' '+story.candidate;
      assert.ok(!storyKeys.has(key),'duplicate story within edition');storyKeys.add(key);
      const record=records.find(r=>r.id===story.audit);
      assert.equal(record?.status,'full',story.audit+' must have an original full report');
      assert.equal(record.path,'reports/'+story.audit+'.md');
      assert.ok(story.title.trim()&&story.text.trim());
      const block=admittedBlock(fs.readFileSync(path.join(archive,record.path),'utf8'),story.candidate);
      assert.ok(block,key+' needs an explicit accepted disposition in the accepted section');
      assert.ok(story.sources.length>0,key+' needs primary source URLs');
      for(const source of story.sources){
        assert.match(source,/^https:\/\/[^\s]+$/);
        assert.ok(block.includes(source),source+' must be cited by '+key);
      }
    }
  }
  for(const [i,e] of editions.entries())for(const target of e.corrects??[]){
    assert.ok(editions.slice(i+1).some(older=>older.id===target),'a correction must point backwards to a previous edition');
  }
});
test('community notices have separate dated, attributed sources',()=>{
  const {schema,items}=get(path.join(news,'community.json'));
  assert.equal(schema,1);
  const ids=new Set();
  for(const item of items){
    assert.match(item.id,/^[a-z0-9-]+$/);
    assert.ok(!ids.has(item.id));
    ids.add(item.id);
    assert.match(item.date,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.category.trim()&&item.publisher.trim()&&item.title.trim()&&item.text.trim());
    assert.equal(item.audit,undefined,'not a formal audit admission');
    assert.ok(item.sources.length);
    for(const u of item.sources)assert.match(u,/^https:\/\/[^\s]+$/);
  }
});

test('the community recording matches its dated script and ordered source ledger',()=>{
  const {items,programme}=get(path.join(news,'community.json'));
  if(!programme)return;
  const expectedPath='audio/'+programme.date+'-around-the-macleay';
  assert.ok(programme.audio.startsWith(expectedPath)&&programme.audio.endsWith('.mp3'));
  assert.ok(programme.voice,'recorded programme has a named voice');
  assert.ok(Number.isFinite(programme.durationSeconds)&&programme.durationSeconds>0);
  assert.ok(programme.itemIds.length>0);
  assert.equal(programme.itemIds.length,new Set(programme.itemIds).size);
  const spoken=programme.itemIds.map(id=>{const item=items.find(x=>x.id===id);assert.ok(item,id);return item.text;});
  const script=programme.spokenTranscript??[programme.intro,...spoken,programme.outro].join('\n\n');
  if(programme.spokenTranscript)for(const text of spoken)assert.ok(script.includes(text), 'missing spoken local item');
  assert.equal(crypto.createHash('sha256').update(script).digest('hex'),programme.transcriptSha256);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(news,programme.audio))).digest('hex'),programme.audioSha256);
});

test('5 December has its own two verified music masters and leaves other dates unchanged',()=>{
  const {musicForEdition}=require('../factualism-audit/news/queue-music.js');
  assert.equal(musicForEdition('2026-12-04'),null);
  assert.equal(musicForEdition('2026-12-06'),null);
  const tracks=musicForEdition('2026-12-05');
  assert.deepEqual(tracks.map(x=>x[0]),["We Build the Bridge (Remastered)","Light Against the Grey (Remastered)"]);
  for(const [, , file, sha] of tracks){
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(news,'music',file))).digest('hex'),sha);
  }
});

test('the Saturday radio cut has three navigable sections without replacing the original',()=>{
  const e=get(path.join(news,'editions.json')).editions.find(e=>e.id==='2026-12-05-daily');
  const r=e.radioBulletin;
  assert.equal(r.parts.length,3);
  assert.equal(r.parts[0].startSeconds,0);
  assert.equal(e.audio,'audio/2026-12-05-daily.mp3');
  assert.notEqual(r.audio,e.audio);
  assert.ok(r.parts.every(p=>p.durationSeconds>190&&p.durationSeconds<270));
  for(let i=1;i<3;i++)assert.ok(r.parts[i].startSeconds>r.parts[i-1].startSeconds+r.parts[i-1].durationSeconds);
  assert.ok(Math.abs(r.durationSeconds-e.durationSeconds-2*r.breakSeconds)<.3);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(news,r.audio))).digest('hex'),r.audioSha256);
});


test('Saturday places the original song between both halves of Part 1',()=>{
  const e=get(path.join(news,'editions.json')).editions.find(e=>e.id==='2026-12-05-daily');
  const c=e.radioBulletin.clips;
  assert.deepEqual(c.map(x=>x.title),['Opening fanfare and station ad','Bulletin Part 1','We Build the Bridge (Remastered)','Bulletin Part 1 continued','Station break 1','Bulletin Part 2','MAYHEM ACCOUNTABILITY','Bulletin Part 3']);
  assert.equal(new Set([c[1].audio,c[3].audio,c[5].audio,c[7].audio,e.audio]).size,5);
  assert.equal(c[0].audio,c[4].audio);assert.equal(c[2].kind,'first-song');assert.match(c[1].transcript,/after the song/);assert.match(c[6].transcript,/who signed off on it/);assert.equal(c[6].voice,'Parasite');
  for(const x of c)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(news,x.audio))).digest('hex'),x.audioSha256);
});
test('separate files advance before song handoff and can be selected directly',()=>{
  const {bindSeparateRadioClips}=require('../factualism-audit/news/queue-music.js');
  const c=get(path.join(news,'editions.json')).editions.find(e=>e.id==='2026-12-05-daily').radioBulletin.clips;
  let onEnd, plays=0;
  const player={dataset:{},setAttribute(){},addEventListener(event,handler,capture){assert.equal(event,'ended');assert.equal(capture,true);onEnd=handler;},play(){plays++;}};
  const buttons=c.map(()=>({setAttribute(key,value){this[key]=value;},addEventListener(event,handler){this.click=handler;}}));
  const panel={querySelector(){return {textContent:''};},querySelectorAll(){return buttons;}};
  bindSeparateRadioClips(player,panel,c,'../news/');
  assert.equal(player.src,'../news/'+c[0].audio);
  let blocked=false;
  const end={stopImmediatePropagation(){blocked=true;}};
  onEnd(end);assert.equal(blocked,true);assert.equal(player.src,'../news/'+c[1].audio);
  onEnd(end);assert.equal(player.src,'../news/'+c[2].audio);
  assert.equal(player.dataset.radioClipKind,'first-song');
  onEnd(end);assert.equal(player.src,'../news/'+c[3].audio);assert.equal(player.dataset.radioClipKind,'speech');
  buttons[7].click();assert.equal(player.src,'../news/'+c[7].audio);
  blocked=false;onEnd(end);assert.equal(blocked,false);assert.equal(plays,4);
});

test('Saturday with an inline first song goes from Part 3 straight to community stories',()=>{
  const {wireAfterBulletin}=require('../factualism-audit/news/queue-music.js');
  const day='2026-12-05';
  function media(dataset={}){
    const events={};
    return {dataset,plays:0,paused:true,getAttribute(name){return name==='src'?'test.mp3':null;},closest(){return null;},addEventListener(name,fn){events[name]=fn;},fire(name){events[name]();},play(){this.plays++;return Promise.resolve();},pause(){}};
  }
  const bulletin=media({editionDate:day,inlineFirstSong:'true'});
  const song=media(),stories=media({programmeDate:day});
  wireAfterBulletin(bulletin,song,{}, {},null,{}, {},{stories});
  bulletin.fire('ended');
  assert.equal(song.plays,0);assert.equal(stories.plays,1);
});

test('Monday has Paul narration, a slow Rob ad and a distinct local programme without a repeated notice',()=>{
  const monday=get(path.join(news,'editions.json')).editions.find(x=>x.id==='2026-12-07-daily');
  assert.equal(monday.format,'audio');
  assert.equal(monday.voice,'Paul');
  const clips=monday.radioBulletin.clips;
  assert.deepEqual(clips.filter(c=>c.kind==='first-song').map(c=>c.title),['The Hanging Question']);
  assert.match(clips[1].transcript,/More news after this song/);
  assert.equal(clips[2].kind,'first-song');
  assert.match(clips[3].title,/Part 1 continued/);
  assert.equal(clips.filter(c=>c.voice).length,3);
  assert.equal(clips.find(c=>c.title==='MAYHEM ACCOUNTABILITY').voice,'Rob');
  assert.ok(!clips.some(c=>/parasite/i.test(c.audio)));
  assert.equal(clips[2].audio,'https://mayhem82.github.io/bellbrook-advocacy-flying-fox-form/the-hanging-question.mp3');
  assert.equal(clips[2].audioSha256,'3566a9cde4bee9c580154c7ba597dfd1ce597022f3a820b983a653e706dd83b1');
  for(const c of clips.filter(c=>!c.audio.startsWith('https://')))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(news,c.audio))).digest('hex'),c.audioSha256);
  const local=get(path.join(news,'programmes','2026-12-07.json'));
  assert.equal(local.programme.voice,'Rachel');
  assert.equal(local.programme.radio.interlude.title,'Light Against the Grey');
  assert.deepEqual(require('../factualism-audit/news/queue-music.js').musicForEdition('2026-12-07').map(x=>x[0]),['The Hanging Question','Light Against the Grey']);
  assert.equal(local.programme.radio.interlude.audio,'https://mayhem82.github.io/bellbrook-advocacy-flying-fox-form/light-against-the-grey.mp3');
  assert.equal(local.programme.radio.interlude.audioSha256,'ee223de5eccbf1212882b7a47e0843f202860c9f9bebe2bea0d955ef336a316b');
  for(const c of Object.values(local.programme.radio).filter(c=>!c.audio.startsWith('https://')))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(news,c.audio))).digest('hex'),c.audioSha256);
  assert.ok(local.items.some(x=>x.id==='our-kids-count-kempsey-dec8'));
  assert.ok(!local.items.some(x=>/police|by-election/i.test(x.title)));
});
