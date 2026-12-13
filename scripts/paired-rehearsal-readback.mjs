// Recheck the saved DEV pair offline. No browser session or new assignment.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { readRehearsal, complete, exportRehearsal } from '../src/crawler/pairedRehearsal.ts';
import { readFormalSchedule } from '../src/crawler/formalPairedStudy.ts';
import { PAIRED_TRACE_CONTENT } from '../src/crawler/decisionTrace.ts';

const dir=process.argv[2]??'design/research/paired-rehearsal-full/2026-12-13T13-03-40-653Z';
const read=name=>readFileSync(dir+'/'+name+'.json','utf8');
const partial=readRehearsal(read('partial')), pair=readRehearsal(read('completed'));
const v=JSON.parse(read('verification'));
assert.ok(!complete(partial)&&complete(pair));
assert.equal(exportRehearsal(pair),read('completed'));
assert.deepEqual(partial.stages[0],pair.stages[0]);
assert.equal(pair.pairId,v.pair);
assert.equal(pair.seed,1001);
assert.equal(pair.weapon,'echo');
assert.deepEqual(pair.stages.map(x=>x.director),['depth','adaptive']);
assert.deepEqual(pair.skippedSurveys,[0,1]);
assert.deepEqual(v.errors,[]);
assert.ok(v.archiveCount===1&&v.partialReload&&v.legacyUnchanged&&v.downloadMatches);
const [first,second]=pair.stages.map(s=>s.result.rewardLedger);
assert.deepEqual(first.fights[0],second.fights[0]);
assert.deepEqual(second.notReached,[]);
assert.equal(second.unmatchedFrom,undefined);
assert.deepEqual(second.entries.map(e=>e.milestone),['shrine-2','forge-5','shrine-8']);
for(const [i,e] of second.entries.entries()){
  assert.equal(e.status,'matched');
  for(const k of ['offered','picks','after'])assert.deepEqual(e[k],first.entries[i][k]);
}
for(const {director,result:r,index} of pair.stages){
  assert.ok(['limit','timeLimit','defeat'].includes(r.reason));
  assert.ok(r.metrics.item>0&&v.runs[index].maxStride>166);
  console.log(director,r.reason,r.metrics.ordinaryClears,r.metrics.ticks,r.metrics.item);
}
const empty={draft:'logged-v1',protocol:2,scoring:1,contentVersion:PAIRED_TRACE_CONTENT,
  collectionAuthorized:false,code:'',slots:[]};
assert.equal(readFormalSchedule(JSON.stringify(empty)).ok,false);
console.log('DEV round trip, reset, matched rewards, archive and empty formal lock passed.');
