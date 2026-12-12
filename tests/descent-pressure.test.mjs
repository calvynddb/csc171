import test from 'node:test';
import assert from 'node:assert/strict';
import {createStrip,stepStrip,LEGACY_OPTIONS} from '../src/crawler/strip.ts';
import {pacedTier,pacedBias} from '../src/crawler/pressurePacing.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,EXECUTION_CONTENT,PACING_CONTENT} from '../src/crawler/stripReplay.ts';

const pads=[{x:155,y:100},{x:630,y:102},{x:225,y:145},{x:566,y:150},{x:155,y:220},{x:630,y:220}];
const plan={shell:'court',cover:0,walls:[],budget:8,target:.12,predictedLoss:.12,
 opportunity:'clear',score:0,fallback:false,counters:[],waves:[
 {trigger:'entry',at:0,altPads:pads,spawns:[{...pads[0],kind:'lamprey',affix:null},{...pads[1],kind:'lamprey',affix:null},{...pads[3],kind:'caster',affix:null},{...pads[2],kind:'mudskipper',affix:null}]}]};
function fixture(){
 const r=createStrip(1001,[{index:0,key:'fixture',plan:structuredClone(plan)}],{
 ...LEGACY_OPTIONS,weapon:'fan',gated:true,living:true,liveReinforcement:true,dominanceBudget:true,singleReinforcement:true,
 executionPlan:true,pressurePacing:true});
 r.game.player.hp=1;
 for(const a of r.game.enemies)a.stun=1000;
 for(let t=0;t<480&&!r.pacing[0].reserve;t++)stepStrip(r,{fire:true,aimX:r.game.player.x,aimY:r.game.player.y+200});
 assert.ok(r.pacing[0].reserve);
 return r;
}
test('expiry cancels adaptation, never forces overlap, never rewrites a warning',()=>{
 const r=fixture(),q=r.pacing[0].reserve;
 while(r.game.tick<=q.deadline)stepStrip(r,{});
 assert.equal(q.expiredTick,q.firstTick+195);
 assert.equal(r.researchReinforcement.records.length,0);
 r.game.player.hp=r.game.player.maxHp;
 stepStrip(r,{});
 const d=r.researchReinforcement.records[0];
 assert.equal(q.outcome,'expired');
 assert.deepEqual(d.chosen,d.baseline);
 const snapshot=structuredClone(d);
 r.game.player.hp=1;
 stepStrip(r,{});
 assert.deepEqual(d,snapshot);
});
test('fresh matching evidence re-enters the normal selector and keeps its warning',()=>{
 const r=fixture(),q=r.pacing[0].reserve;
 r.game.player.hp=r.game.player.maxHp;
 stepStrip(r,{});
 const d=r.researchReinforcement.records[0];
 assert.equal(q.outcome,'revalidated');
 assert.ok(q.initial.habit);
 assert.equal(q.initial.habit,d.detection.habit);
 assert.equal(q.cost,d.budgetSplit.reserve);
 assert.ok(q.decisionTick<q.deadline&&d.admitAfterTick>q.decisionTick);
});
test('wipe during pressure retains relief and tell',()=>{
 const r=fixture();
 for(const a of r.game.enemies)a.hp=0;
 stepStrip(r,{});
 const d=r.researchReinforcement.records[0];
 assert.equal(r.pacing[0].reserve.outcome,'relief');
 assert.match(d.reason,/^pressure-/);
 assert.ok(d.admitAfterTick>r.game.tick);
});
test('stale tactic or changed cost cannot revive a queued counter',()=>{
 for(const cost of [true,false]){
   const r=fixture(),q=r.pacing[0].reserve;
   if(cost)q.cost++;else q.initial.habit=null;
   r.game.player.hp=r.game.player.maxHp;
   stepStrip(r,{});
   assert.equal(q.outcome,'changed');
   const d=r.researchReinforcement.records[0];
   assert.deepEqual(d.chosen,d.baseline);
 }
});
test('ordinary soft miss loses one tier, pressure bypasses smoothing',()=>{
 assert.equal(pacedTier(3,false,false),2);
 assert.equal(pacedTier(3,true,false),4);
 assert.equal(pacedTier(3,true,true),0);
 assert.equal(pacedBias(3,8,false),5);
 assert.equal(pacedBias(3,-2,true),-2);
 assert.equal(pacedBias(3,8,true),0);
 assert.equal(pacedBias(-2,4,true),-2);
});
test('pacing replay guard isolates strip-54 from strip-55',()=>{
 for(const fresh of [false,true]){
  const c=createStripController(1001,undefined,undefined,{weapon:'reed',living:true,gated:true,nativeRoles:true,plantedScreen:true,rosterSafety:true,executionPlan:true,...(fresh?{pressurePacing:true}:{})});
  c.step({});
  const p=recordStrip(c);
  assert.equal(p.contentVersion,fresh?PACING_CONTENT:EXECUTION_CONTENT);
  assert.deepEqual(replayStrip(p).pacing,p.pacing);
  assert.throws(()=>replayStrip({...p,options:{...p.options,pressurePacing:!fresh}}),/pressure/);
 }
});
