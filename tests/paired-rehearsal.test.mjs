import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {finishTrial,trialOptions,readTrial} from '../src/crawler/descentTrial.ts';
import {rehearsalPlan,exportRehearsal,readRehearsal,answerRehearsal,surveyIndex,complete,saveRehearsal,rehearsalKey} from '../src/crawler/pairedRehearsal.ts';

const plan=rehearsalPlan(readFileSync('design/research/play-order-template.csv','utf8'));
function end(pair,i,reason='explicitEnd'){
  const ticks=reason==='timeLimit'?43200:20;
  return finishTrial(pair,i,{status:reason==='defeat'?'dead':'finished',reason,
    metrics:{ordinaryClears:reason==='limit'?8:0,ticks},
    decisionTrace:{version:1,episodeVersion:2,arm:pair.stages[i].director,rooms:[],endTick:ticks}},undefined,10);
}
test('balanced DEV plan, reversed orders and common mechanics',()=>{
  const groups=new Map();
  for(const p of plan){
    assert.ok(p.seed>=1001&&p.seed<=1024);
    assert.ok(p.stages.every(s=>s.seed===p.seed));
    const key=p.weapon+p.stages[0].director;
    groups.set(key,(groups.get(key)??0)+1);
  }
  assert.equal(groups.size,12);assert.ok([...groups.values()].every(n=>n===4));
  const a=trialOptions('adaptive',{ordinaryLimit:8},1001,10),b=trialOptions('depth',{ordinaryLimit:8},1001,10);
  for(const k of ['keeperPolicy','keeperPace','rosterSafety','roomier','pressurePacing','simpleKit','evolvedForge','plantedScreen','teammateCover']){
    assert.equal(a[k],true);assert.equal(b[k],true);
  }
  assert.equal(a.reservePriority,true);assert.equal(b.reservePriority,undefined);assert.equal(b.dominanceBudget,undefined);
  assert.equal(a.memory,null);assert.equal(b.memory,null);
});
test('partial, skipped, rated and completed states remain distinct across reload',()=>{
  const reload=p=>readRehearsal(exportRehearsal(p));
  for(const p of plan.slice(0,2))for(const reason of ['explicitEnd','defeat','limit','timeLimit']){
    const pending=reload(end(p,0,reason));
    assert.equal(surveyIndex(pending),0);assert.ok(!complete(pending));
    assert.throws(()=>reload(end(pending,1)));
    const first=reload(answerRehearsal(pending));
    assert.equal(surveyIndex(first),-1);assert.ok(!complete(first));
    const second=reload(end(first,1));
    assert.equal(surveyIndex(second),1);
    const done=reload(answerRehearsal(second,{adapted:4,fair:2}));
    assert.ok(complete(done));assert.deepEqual(done.skippedSurveys,[0]);
    assert.throws(()=>answerRehearsal(done));
    assert.throws(()=>readTrial(exportRehearsal(done),10));
    assert.throws(()=>reload(answerRehearsal(second,{adapted:0,fair:2})));
  }
});
test('reject stale tabs, repeated completions, quota loss and cross-version records',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const first=plan[0],stop=end(first,0),skip=answerRehearsal(stop),second=end(skip,1),done=answerRehearsal(second);
  let previous=null;
  for(const p of [first,stop,skip,second,done]){
    assert.ok(saveRehearsal(storage,p,previous).ok);previous=p;
  }
  assert.ok(!saveRehearsal(storage,done,done).ok);
  assert.ok(!saveRehearsal(storage,stop,first).ok);
  assert.equal(map.size,1);assert.equal(map.get(rehearsalKey),exportRehearsal(done));
  assert.ok(!saveRehearsal({...storage,setItem(){throw Error();}},plan[1],done).ok);
  assert.throws(()=>readRehearsal(exportRehearsal(done).replace('strip-64','strip-63')));
});
