import test from 'node:test';
import assert from 'node:assert/strict';
import {dryRun} from './paired-dry.mjs';
const manifest={draft:'logged-v1',code:'DEV-99',slots:Array.from({length:48},(_,i)=>({
  slot:i+1,weapon:['fan','reed','echo','lance','mortar','chakram'][(Math.floor(i/2)+i%2)%6]}))};
function fixture(){
  return {version:1,decisionProtocol:3,rewardProtocol:1,mode:'paired-study',participantCode:'DEV-99',pairId:'DEV-99-0',ordinal:0,weapon:'fan',seed:1001,
    stages:['depth','adaptive'].map((arm,index)=>({director:arm,index,seed:1001,result:{
      contentVersion:'strip-51+btb-pair-director-20',reason:'explicitEnd',decisionTrace:{
        version:1,episodeVersion:2,endTick:20,arm,rooms:[{room:1,waves:[{wave:1,
          decision:{tick:10,geometry:{player:{x:0,y:0}}},samples:[[{tick:10,tactics:['close','burst'],families:['bait']}]],
          births:['barbel','caster'].map((kind,i)=>({kind,tick:15,enemyId:i+1,x:i?100:-100,y:0,player:{x:0,y:index?0:500}}))
        }]}]}}}))};
}
test('birth geometry overrides lock, overlap preserves one wave and all assignments',()=>{
  const out=dryRun(manifest,[fixture()]),p=out.pairs[0];
  assert.equal(p.depth.soloOnly,2);
  assert.equal(p.adaptive.full,2);
  assert.equal(p.adaptive.waveFull,1);
  assert.equal(p.difference,1);
  assert.equal(out.pairs.length,48);
  assert.equal(out.pairs[1].adaptive.reach,'missing-file');
  assert.equal(out.seedBlocks.length,24);
  assert.deepEqual(out.seedBlocks[0],{seed:1001,slots:[1,2],defined:1});
});
test('missing arm and no decision preserve undefined rates',()=>{
  const p=fixture();
  delete p.stages[1].result;
  delete p.stages[0].result.decisionTrace.rooms[0].waves[0].decision;
  const r=dryRun(manifest,[p]).pairs[0];
  assert.equal(r.depth.waves[0].disposition,'no-decision');
  assert.equal(r.depth.rate,null);
  assert.equal(r.adaptive.reach,'missing-stage');
  assert.equal(r.difference,null);
});
test('truncated follow-up stays censored, completed absence is a miss',()=>{
  const p=fixture();
  for(const s of p.stages)s.result.decisionTrace.rooms[0].waves[0].births=[];
  p.stages[1].result.decisionTrace.rooms[0].completeTick=20;
  const r=dryRun(manifest,[p]).pairs[0];
  assert.equal(r.depth.waves[0].episodes[0].status,'censored');
  assert.equal(r.depth.rate,null);
  assert.equal(r.adaptive.rate,0);
});
test('reject mismatched, duplicate, unassigned and unbalanced inputs',()=>{
  const p=fixture();
  assert.throws(()=>dryRun(manifest,[p,p]),/Duplicate/);
  assert.throws(()=>dryRun(manifest,[{...p,weapon:'reed'}]),/mismatch/);
  assert.throws(()=>dryRun(manifest,[{...p,pairId:'DEV-98-0'}]),/Unassigned/);
  const bad=structuredClone(manifest);
  bad.slots[0].weapon='reed';
  assert.throws(()=>dryRun(bad,[]),/Unbalanced/);
});
test('second arm cannot finish first',()=>{
  const p=fixture();
  delete p.stages[0].result;
  assert.throws(()=>dryRun(manifest,[p]),/Second arm without first/);
});
test('earlier gaps retain observed lock outcomes and distinguish interrupted follow-up',()=>{
  const p=fixture();
  for(const stage of p.stages){
    const w=stage.result.decisionTrace.rooms[0].waves[0];
    w.decision.tick=20;
    w.samples[0][0].tick=20;
    w.samples[0].unshift({tick:1,tactics:[],families:[]});
    for(const b of w.births)b.tick=20;
  }
  const r=dryRun(manifest,[p]).pairs[0];
  assert.equal(r.adaptive.coverageGaps,1);
  assert.equal(r.adaptive.full,2);
  assert.equal(r.depth.soloOnly,2);
  const w=p.stages[0].result.decisionTrace.rooms[0].waves[0];
  w.births=[];
  const d=dryRun(manifest,[p]).pairs[0].depth;
  assert.equal(d.censored,2);
  assert.equal(d.unresolved,0);
  assert.equal(d.rate,null);
  w.samples[0].pop();
  const missing=dryRun(manifest,[p]).pairs[0].depth;
  assert.equal(missing.missingCoverageWaves,1);
  assert.equal(missing.noOpportunity,0);
  assert.equal(missing.rate,null);
});
test('expired and still-active tactics without a decision stay outside scoring',()=>{
  const p=fixture(),w=p.stages[0].result.decisionTrace.rooms[0].waves[0];
  delete w.decision;
  w.births=[];
  w.samples[0].push({tick:20,tactics:['close'],families:['bait']});
  const d=dryRun(manifest,[p]).pairs[0].depth;
  assert.equal(d.expiredTactics,1);
  assert.equal(d.noOpportunity,1);
  assert.equal(d.censored,0);
  assert.equal(d.rate,null);
});
test('isolate six-clear exports and report late ordinary ordinals without imputing early exits',()=>{
  const p=fixture();
  assert.throws(()=>dryRun(manifest,[{...p,decisionProtocol:2}]),/eight-clear/);
  assert.throws(()=>dryRun(manifest,[{...p,decisionProtocol:1}]),/eight-clear/);
  const result=p.stages[1].result;
  assert.throws(()=>dryRun(manifest,[{...p,stages:p.stages.map(s=>({...s,result:{...s.result,reason:'limit'}}))}]),/endpoint/);
  const last=result.decisionTrace.rooms[0];
  result.decisionTrace.rooms=[...[0,1,3,4,6,7].map(room=>({room,completeTick:5,waves:[]})),{...last,room:10}];
  const r=dryRun(manifest,[p]).pairs[0];
  assert.deepEqual(r.adaptive.depth78.map(x=>[x.room,x.reached,x.rate]),[[10,true,1],[undefined,false,null]]);
  assert.equal(r.depth.depth78[0].rate,null);
  assert.equal(r.difference,1);
});
test('linked rerun replaces both arms, retains original and never borrows a missing arm',()=>{
  const m=structuredClone(manifest),original=fixture();
  m.slots[0].technicalFailure={reason:'',rerunCode:'DEV-98'};
  assert.throws(()=>dryRun(m,[original]),/Document/);
  m.slots[0].technicalFailure.reason='Synthetic recorder failure';
  const rerun={...fixture(),participantCode:'DEV-98',pairId:'DEV-98-0'};
  const out=dryRun(m,[original,rerun]);
  assert.equal(out.primary.defined,1);
  assert.equal(out.pairs[0].audit.original.pairId,original.pairId);
  assert.equal(out.pairs[0].audit.rerunId,rerun.pairId);
  delete rerun.stages[1].result;
  const pending=dryRun(m,[original,rerun]);
  assert.equal(pending.primary.mean,null);
  assert.equal(pending.pairs[0].adaptive.reach,'missing-stage');
});
test('equal pair mean and deterministic whole-seed draws keep opposite contrasts together',()=>{
  const files=manifest.slots.slice(0,3).map(({slot,weapon})=>{
    const p=fixture(),ordinal=slot-1,seed=ordinal===2?1002:1001;
    if(ordinal===1)p.stages.reverse();
    p.stages.forEach((s,index)=>{
      s.index=index;
      s.seed=seed;
      const wave=s.result.decisionTrace.rooms[0].waves[0];
      if(ordinal===1)for(const b of wave.births)b.player.y=index?0:500;
      if(ordinal===2)wave.samples[0][0].tactics=['close'];
    });
    return {...p,ordinal,weapon,seed,pairId:'DEV-99-'+ordinal};
  });
  const out=dryRun(manifest,files);
  assert.equal(out.primary.mean,1/3);
  assert.equal(out.primary.informativeSeeds,2);
  assert.equal(out.primary.draws,10000);
  assert.deepEqual(out.primary.interval95,[0,1]);
  assert.deepEqual(out.primary,dryRun(manifest,files).primary);
  assert.deepEqual(out.waveSensitivity,out.primary);
});
test('reward divergence remains descriptive, missing ledger stays unknown',()=>{
  const p=fixture(),before=dryRun(manifest,[p]);
  assert.equal(before.pairs[0].adaptive.rewards,null);
  p.stages[1].result.rewardLedger={version:1,entries:[],fights:[],unmatchedFrom:'shrine-1',notReached:['forge-2']};
  const after=dryRun(manifest,[p]);
  assert.deepEqual(after.pairs[0].adaptive.rewards,{unmatchedFrom:'shrine-1',notReached:['forge-2']});
  assert.deepEqual(after.primary,before.primary);
  assert.deepEqual(after.waveSensitivity,before.waveSensitivity);
});
test('proposed template balances both orders and spaces all repeat groups',async()=>{
  const {readFileSync}=await import('node:fs');
  const csv=readFileSync(new URL('../design/research/play-order-template.csv',import.meta.url),'utf8');
  const slots=csv.trim().split(/\r?\n/).slice(1).map((line,i)=>{
    const [play,slot,group,weapon,first,rest]=line.split(',');
    assert.equal(+play,i+1);
    assert.equal(first,+slot%2?'depth':'adaptive');
    assert.equal(rest,i===47?'finish':i%3===2?'end session':'5 min');
    return {slot:+slot,weapon,group,first,play:+play};
  });
  const out=dryRun({...manifest,slots},[]);
  assert.equal(out.byStarter.length,6);
  const groups=Map.groupBy(slots,s=>s.group);
  assert.equal(groups.size,24);
  for(const [a,b] of groups.values()){
    assert.equal(b.play-a.play,24);
    assert.equal(Math.ceil(a.slot/2),Math.ceil(b.slot/2));
    assert.notEqual(a.weapon,b.weapon);
    assert.notEqual(a.first,b.first);
  }
});
