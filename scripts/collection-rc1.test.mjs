import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dummy,reviewDev,candidate} from './collection-rc1.mjs';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {readFormalSchedule} from '../src/crawler/formalPairedStudy.ts';
import {extract} from './paired-episodes.mjs';
const file=name=>readFileSync('design/research/paired-rehearsal-full/2026-12-13T13-03-40-653Z/'+name+'.json','utf8');
const full=file('completed'),partial=file('partial');
function altered(edit){
  const obj=JSON.parse(full);
  edit(obj.trial.pair,obj.trial.pair.stages[0].result,obj);
  return JSON.stringify(obj);
}
test('no formal assignment or cross-version conversion',()=>{
  assert.equal(candidate.collectionAuthorized,false);
  assert.deepEqual(candidate.assignments,[]);
  assert.equal(readFormalSchedule(JSON.stringify(candidate)).ok,false);
  assert.throws(()=>extract(JSON.parse(full).trial.pair),/Incompatible/);
  for(const change of [(p,r,e)=>e.mode='formal',(p,r,e)=>e.trial.version=9,p=>p.participantCode='P-00',
    (p,r)=>r.contentVersion='strip-51+btb-pair-director-20',p=>p.weapon='fan',p=>p.stages.reverse(),
    p=>p.stages[1].seed=1002,p=>delete p.stages[0].result,(p,r)=>r.reason='timeLimit',
    (p,r)=>delete r.decisionTrace,(p,r)=>r.metrics.ordinaryClears=8]){
    assert.throws(()=>reviewDev([altered(change)]));
  }
});
test('dummy allocation, spacing, orders and exact arm differences',()=>{
  assert.equal(dummy.length,48);
  const groups=Map.groupBy(dummy,p=>p.seed);
  assert.equal(groups.size,24);
  for(const [a,b] of groups.values()){
    assert.ok(a.seed>=1001&&a.seed<=1024);
    assert.equal(dummy.indexOf(b)-dummy.indexOf(a),24);
    assert.notEqual(a.weapon,b.weapon);
    assert.notEqual(a.stages[0].director,b.stages[0].director);
  }
  for(const w of ['echo','reed','fan','lance','mortar','chakram'])for(const first of ['depth','adaptive'])
    assert.equal(dummy.filter(p=>p.weapon===w&&p.stages[0].director===first).length,4);
  assert.ok(dummy.every(d=>!d.captureScreenshots&&d.stages.every(s=>s.seed===d.seed)));
  const rewards={ordinaryLimit:8},options=a=>trialOptions(a,rewards,1001,10);
  const a=options('adaptive'),b=options('depth');
  assert.deepEqual(Object.keys({...a,...b}).filter(k=>a[k]!==b[k]).sort(),
    ['counterLearning','dominanceBudget','pairedResearch','reserveCoordination','reservePriority','specialistSquads']);
});
test('archived automatic DEV export reads both arms without exposing raw events',()=>{
  const report=reviewDev([full]),p=report.pairs[0];
  assert.equal(p.state,'complete');
  assert.equal(report.primary.defined,1);
  assert.equal(report.primary.interval95,null);
  assert.deepEqual([p.adaptive.full,p.adaptive.resolved,p.depth.full,p.depth.resolved],[1,13,0,12]);
  assert.equal(p.difference,1/13);
  assert.equal(p.waveDifference,1/6);
  assert.doesNotMatch(JSON.stringify(report),/DEV-01|dataUrl|decisionTrace|playerHit|adapted|fair|screenshots/);
});
test('missing, partial, conflict and whole-person withdrawal',()=>{
  const empty=reviewDev([]),one=reviewDev([partial]);
  assert.equal(empty.pairs.length,48);
  assert.equal(empty.primary.mean,null);
  assert.equal(one.pairs[0].adaptive.reach,'missing-stage');
  assert.equal(one.pairs[0].difference,null);
  assert.equal(one.pairs[0].depth.resolved,12);
  assert.throws(()=>reviewDev([full,full]),/Duplicate/);
  assert.throws(()=>reviewDev([partial,full]),/Duplicate/);
  assert.deepEqual(reviewDev([full],{withdrawn:true}),{developmentOnly:true,withdrawn:true,assigned:48,analyzed:0});
});
test('reject images, extra identifiers, invalid births, build and reward drift',()=>{
  for(const edit of [p=>p.captureScreenshots=true,(p,r)=>r.screenshots=[],p=>p.email='invalid',
    (p,r)=>r.rewardLedger.fights[0].build.maxHp++,
    p=>p.stages[1].result.rewardLedger.entries[0].picks=[],
    (p,r)=>r.decisionTrace.rooms[0].waves[1].births[0].tick=0]){
    assert.throws(()=>reviewDev([altered(edit)]));
  }
});
test('synthetic zero eligibility has no rate and no pair difference',()=>{
  const raw=altered((p,r)=>{
    for(const room of r.decisionTrace.rooms)for(const w of room.waves)for(const s of (w.samples??[]).flat()){
      s.tactics=[];s.families=[];
    }
  });
  const p=reviewDev([raw]).pairs[0];
  assert.equal(p.depth.rate,null);
  assert.equal(p.difference,null);
});
