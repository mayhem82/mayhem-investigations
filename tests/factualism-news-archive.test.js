'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const root=path.resolve(__dirname,'../factualism-audit/news');
const get=p=>JSON.parse(fs.readFileSync(path.resolve(root,p),'utf8'));
test('archived editions account for every registered source report on each archived NSW date',()=>{
  const master=get('../register.json').records;
  const editions=get('editions.json').editions;
  const {days}=get('archive-coverage.json');
  assert.equal(Object.keys(days).length,7);
  for(const [date,day] of Object.entries(days)){
    const listed=master.filter(x=>x.date===date);
    const full=listed.filter(x=>x.status==='full');
    assert.deepEqual(day.reports.map(x=>x.id),listed.map(x=>x.id));
    assert.equal(day.auditCount,full.length);
    assert.equal(day.acceptedClassifications,full.reduce((sum,x)=>sum+x.accepted,0));
    const e=editions.find(x=>x.id===date+'-archive');
    assert.equal(day.selectedStories,e.stories.length);
    assert.deepEqual(e.stories.map(x=>x.audit+' '+x.candidate).sort(),day.reports.flatMap(x=>x.selected.map(y=>x.id+' '+y)).sort());
  }
});
test('playback order and edition picker are above the transcripts',()=>{
  const h=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const markers=['id="programme-edition"','id="programme-queue"','id="audio"','id="closing-song"','id="community-stories-audio"','id="second-song"','id="local-notices-audio"','id="community-audio"','id="transcript"'];
  let last=-1;
  for(const m of markers){const i=h.indexOf(m);assert.ok(i>last,m);assert.equal(h.indexOf(m,i+1),-1);last=i;}
});
