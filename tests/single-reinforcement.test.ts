import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/crawler/content.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { decideReinforcement } from '../src/crawler/researchReinforcement.ts';
import { stageSingleReinforcement, squadBudget } from '../src/crawler/singleReinforcement.ts';
import { createStrip, stepStrip, stripHash, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import type { PairedResearchArm } from '../src/crawler/researchReinforcement.ts';
import { planInWorker, prepareStripOpening } from '../src/crawler/stripPlanning.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { STRIP_SETTINGS, stripFightDepth } from '../src/crawler/difficulty.ts';
import { STRIP_CONTENT, replayStrip } from '../src/crawler/stripReplay.ts';

const pads=[{x:155,y:100},{x:630,y:102},{x:225,y:145},{x:566,y:150},{x:155,y:220},{x:630,y:220}];
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:8,target:.12,predictedLoss:.12,
 opportunity:'clear',score:0,fallback:false,counters:[],waves:[
 {trigger:'entry',at:0,altPads:pads,spawns:[{...pads[0],kind:'lamprey',affix:null},{...pads[1],kind:'lamprey',affix:null},{...pads[3],kind:'caster',affix:null},{...pads[2],kind:'mudskipper',affix:null}]}]};
const build=upgradedBuild('fan');

test('8 to 20 puts nine points up front and eleven in exactly one wave',()=>{
 const staged=stageSingleReinforcement(plan,build,4,5);
 assert.equal(staged.budget,20);
 assert.deepEqual(staged.waves.map(w=>squadBudget(w.spawns)),[9,11]);
 assert.deepEqual(staged.waves[0].spawns.slice(0,4),plan.waves[0].spawns);
 assert.equal(staged.waves[1].spawns.length,4);
 assert.equal(plan.waves.length,1);
});

const fixture=(arm?:PairedResearchArm)=>createStrip(1001,[{index:0,key:'fixture',plan}],{
 ...LEGACY_OPTIONS,weapon:'fan',gated:true,living:true,liveReinforcement:true,dominanceBudget:true,singleReinforcement:true,
 ...(arm?{pairedResearch:arm}:{})
});

test('new director is shared with Descent; depth keeps its committed room',()=>{
 const free=fixture(),adaptive=fixture('adaptive'),depth=fixture('depth');
 assert.deepEqual(free.chunks[0].plan,adaptive.chunks[0].plan);
 assert.equal(free.chunks[0].plan.waves.length,2);
 assert.deepEqual(depth.chunks[0].plan,plan);
 assert.equal(depth.dominanceStreak,undefined);
});

test('fast wipe triggers one warned wave and all reserve units arrive on the same tick',()=>{
 const r=fixture('adaptive'),ch=r.chunks[0];
 for(const actor of r.game.enemies)actor.hp=0;
 stepStrip(r,{});
 const d=r.researchReinforcement!.records[0];
 assert.ok(d);
 assert.equal(ch.gateOpen,false);
 assert.equal(d.admitAfterTick-d.announcedTick,36);
 assert.equal(d.spawned.length,0);
 for(let i=0;i<120&&d.spawned.length===0;i++)stepStrip(r,{});
 assert.ok(d.spawned.length>0);
 assert.equal(d.lastSpawnTick,d.firstSpawnTick);
 assert.equal(r.researchReinforcement!.records.length,1);
 assert.equal(ch.gateOpen,false);
 for(const actor of r.game.enemies)actor.hp=0;
 stepStrip(r,{});
 assert.equal(ch.gateOpen,true);
});

test('mid-fight arrival keeps a living opener and never exceeds the active body cap',()=>{
 const r=fixture('adaptive');
 r.game.cheats.invulnerable=true;
 for(const a of r.game.enemies)a.stun=1000;
 for(let t=0;t<540&&!r.researchReinforcement!.records[0]?.firstSpawnTick;t++)stepStrip(r,{});
 const d=r.researchReinforcement!.records[0];
 assert.ok(d?.firstSpawnTick);
 assert.equal(d.lastSpawnTick,d.firstSpawnTick);
 assert.equal(r.game.enemies.filter(e=>e.hp>0).length,4);
 assert.ok(d.detection.counts.ticks>=150);
});

test('exact-budget close-range hill climb looks for a squad, not just the largest enemy',()=>{
 const staged=stageSingleReinforcement(plan,build,4,5);
 const detect={fromTick:0,toTick:180,counts:{ticks:180,shots:20,firing:100,samples:100,close:98,far:0,still:0,dodges:0,cover:0,coverOpportunities:0},habit:'close' as const,signals:{close:1}};
 const space={maxBodies:5,canPlace:()=>true};
 const result=decideReinforcement('adaptive',0,staged,1,build,detect,400,undefined,true,space,true,true);
 const final=result.formationSpawns??staged.waves[1].spawns;
 assert.equal(squadBudget(final),11);
 assert.ok(final.some(s=>ENEMIES[s.kind].ranged&&ENEMIES[s.kind].damage>0));
 assert.ok(final.some(s=>!ENEMIES[s.kind].ranged&&ENEMIES[s.kind].damage>0));
 assert.ok(result.scoreAfter>=result.scoreBefore);
 assert.ok(result.response);
 assert.deepEqual(result,decideReinforcement('adaptive',0,staged,1,build,detect,400,undefined,true,space,true,true));
});

test('high pressure vetoes overlap and the special move even when room timing qualifies',()=>{
 const r=fixture('adaptive');
 r.game.cheats.invulnerable=true;
 r.game.player.hp=1;
 for(const a of r.game.enemies)a.stun=1000;
 for(let t=0;t<480;t++)stepStrip(r,{});
 assert.equal(r.researchReinforcement!.records.length,0);
 for(const a of r.game.enemies)a.hp=0;
 stepStrip(r,{});
 const d=r.researchReinforcement!.records[0];
 assert.ok(d.detection.pressure?.high);
 assert.equal(d.response,undefined);
 assert.equal(d.formation,undefined);
 assert.match(d.reason,/^pressure-/);
});

test('the previous dominance replay is accepted but cannot opt into the new wave behaviour',()=>{
 const initial=Array.from({length:3},(_,index)=>({index,key:'fixture',plan}));
 const options={...LEGACY_OPTIONS,weapon:'fan' as const,gated:true,living:true,liveReinforcement:true as const,dominanceBudget:true as const,pairedResearch:'adaptive' as const};
 const r=createStrip(1001,initial,options);
 const record={version:1 as const,mode:'strip' as const,contentVersion:STRIP_CONTENT.replace(/^strip-\d+\+/,'strip-43+'),
   seed:1001,initial,options,inputs:[],commits:[],hash:stripHash(r)};
 assert.equal(stripHash(replayStrip(record)),record.hash);
 assert.throws(()=>replayStrip({...record,options:{...options,singleReinforcement:true}}),/Incompatible single reinforcement replay/);
});

test('representative Gate 1 and later development rooms fit their regular and boosted budgets',()=>{
 for(const seed of [1001,1004])for(const weapon of ['fan','echo'] as const){
   const opening=prepareStripOpening(seed,{weapon,gated:true,living:true,memory:null,tide:false,pairedResearch:'adaptive'});
   const check=(p:RoomPlan,cap:number,streak:number)=>{
     const next=stageSingleReinforcement(p,upgradedBuild(weapon),streak,cap);
     assert.ok(next.waves.length<=2);
     assert.equal(next.budget,next.waves.reduce((sum,w)=>sum+squadBudget(w.spawns),0));
     assert.equal(next.budget,Math.round(p.budget*[1,1.25,1.5,2,2.5][streak]));
   };
   check(opening.initial[0].plan,4,0);
   for(const index of [3,4,6,7]){
     const req={seed,runId:1,revision:index,depth:Math.floor(index/8)+1,build:upgradedBuild(weapon),
       profile:{...structuredClone(EMPTY_PROFILE),rooms:3},frozen:[null,null,null] as [null,null,null],
       adaptiveBudget:false,budgetBias:0,difficulty:2 as const,liveStrip:true as const};
     const c=planInWorker({req,strip:{index,side:null},pairedResearch:'adaptive'}).commit!;
     if(!c.landmark)check(c.plan,STRIP_SETTINGS.tactical.bodies[Math.min(2,stripFightDepth(index)-1)],4);
   }
 }
});
