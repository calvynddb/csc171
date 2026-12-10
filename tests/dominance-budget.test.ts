import test from 'node:test';
import assert from 'node:assert/strict';
import { dominanceBudget, dominantRoom, expandDominanceRoom, nextDominanceStreak } from '../src/crawler/dominance.ts';
import { ENEMIES, AFFIXES } from '../src/crawler/content.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { createStrip, stepStrip, roomPoint, chunkAt, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripRun } from '../src/crawler/strip.ts';

const pads=[{x:160,y:108},{x:230,y:117},{x:610,y:121},{x:687,y:124}];
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:4,target:.12,predictedLoss:.12,
 opportunity:'clear',score:0,fallback:false,counters:[],waves:[{trigger:'entry',at:0,altPads:pads,
 spawns:[{...pads[0],kind:'lamprey',affix:null},{...pads[3],kind:'lamprey',affix:null}]}]};
const fixture=(arm?:'adaptive'|'depth')=>createStrip(1003,
 Array.from({length:7},(_,i)=>({index:i,key:'fixture',plan,...(i===1?{landmark:'shrine' as const}:{})})),
 {...LEGACY_OPTIONS,weapon:'echo',gated:true,living:true,dominanceBudget:true,...(arm?{pairedResearch:arm}:{})});
const cost=(r:RoomPlan)=>r.waves.flatMap(w=>w.spawns).reduce((n,s)=>n+ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0),0);

function enter(r:StripRun,index:number){
 const point=roomPoint(chunkAt(r,index)!,{x:400,y:404});
 Object.assign(r.game.player,point);
 stepStrip(r,{});
 assert.equal(chunkAt(r,index)!.entered,true);
}
function resolveFixture(r:StripRun,index:number,damage:number,ticks=4){
 const ch=chunkAt(r,index)!;
 ch.encounterTicks=ticks;
 for(const [i,w] of ch.plan.waves.entries()){
   ch.cursors[i]=w.spawns.length;ch.activated[i]=true;
 }
 for(const e of r.game.enemies)if(e.homeChunk===index)e.hp=0;
 r.game.live.kills=4; r.game.live.damageTaken=damage;
 stepStrip(r,{});
 assert.equal(ch.gateOpen,true);
}
test('dominance budget is non-compounding and capped at the four-room tier',()=>{
 assert.deepEqual([0,1,2,3,4,5].map(s=>dominanceBudget(8,s)),[8,10,12,16,20,20]);
 assert.equal(nextDominanceStreak(4,true),4);
 assert.equal(nextDominanceStreak(4,false),0);
});
test('a fast room only qualifies with low gross damage and combat progress',()=>{
 const base={weapon:'echo' as const,budget:4,waves:1,seconds:6,grossLoss:10,entryHp:100,kills:2};
 assert.equal(dominantRoom(base),true);
 assert.equal(dominantRoom({...base,seconds:8}),false);
 assert.equal(dominantRoom({...base,grossLoss:11}),false);
 assert.equal(dominantRoom({...base,kills:0}),false);
});
test('big streak budgets spend exactly in separate groups without altering the opening',()=>{
 for(const weapon of ['echo','fan','reed','lance','mortar','chakram'] as const)
 for(const streak of [1,2,3,4]){
   const next=expandDominanceRoom(plan,weapon,streak,6);
   assert.equal(next.budget,dominanceBudget(plan.budget,streak));
   assert.equal(cost(next),next.budget);
   assert.equal(next.waves[0],plan.waves[0]);
   assert.ok(next.waves.slice(1).every(w=>w.trigger==='cleared'&&w.spawns.length<=3));
 }
 assert.equal(expandDominanceRoom({...plan,waves:[]},'fan',4,6).budget,4);
});
test('adaptive study increases the already prepared next fight, skips a shrine and resets after a rough clear',()=>{
 const r=fixture('adaptive');
 assert.equal(chunkAt(r,0)!.plan.budget,4);
 resolveFixture(r,0,0);
 assert.equal(r.dominanceStreak,1);
 enter(r,1);
 assert.equal(chunkAt(r,1)!.dominanceBoost,undefined);
 enter(r,2);
 assert.equal(chunkAt(r,2)!.plan.budget,5);
 resolveFixture(r,2,0);
 enter(r,3);
 assert.equal(chunkAt(r,3)!.plan.budget,6);
 resolveFixture(r,3,0);
 enter(r,4);
 assert.equal(chunkAt(r,4)!.plan.budget,8);
 resolveFixture(r,4,0);
 enter(r,5);
 assert.equal(chunkAt(r,5)!.plan.budget,10);
 resolveFixture(r,5,20);
 assert.equal(r.dominanceStreak,0);
 assert.deepEqual(r.windows.find(w=>w.index===5)?.combat?.dominance,{baseBudget:4,appliedBudget:10,streakBefore:4,qualified:false,streakAfter:0});
 enter(r,6);
 assert.equal(chunkAt(r,6)!.plan.budget,4);
 assert.equal(plan.budget,4);
});
test('the depth control has no streak or bonus even if a caller supplied the option',()=>{
 const r=fixture('depth');resolveFixture(r,0,0);
 enter(r,2);
 assert.equal(r.dominanceStreak,undefined);
 assert.equal(chunkAt(r,2)!.plan.budget,4);
});


test('bonus enemies actually enter after the opening falls and keep its gate closed',()=>{
 const r=fixture('adaptive');resolveFixture(r,0,0);
 enter(r,1);enter(r,2);
 const room=chunkAt(r,2)!;
 assert.equal(room.plan.waves.length,2);
 const opening=r.game.enemies.filter(e=>e.homeChunk===2);
 assert.equal(opening.length,2);
 for(const e of opening)e.hp=0;
 stepStrip(r,{});
 const d=r.researchReinforcement!.records.find(x=>x.chunk===2&&x.wave===1)!;
 assert.ok(d);
 assert.equal(room.gateOpen,false);
 while(r.game.tick<d.admitAfterTick)stepStrip(r,{});
 assert.equal(d.spawned.length,1);
 assert.equal(d.firstSpawnTick,d.admitAfterTick);
 assert.equal(room.gateOpen,false);
 for(const e of r.game.enemies)if(e.homeChunk===2)e.hp=0;
 stepStrip(r,{});
 assert.equal(room.gateOpen,true);
});
