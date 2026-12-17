import assert from 'node:assert/strict';
import test from 'node:test';
import { ENEMIES } from '../src/crawler/content.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { createLiveStats } from '../src/crawler/profile.ts';
import { createStrip, stepStrip, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import { decideReinforcement, detectReinforcement, RESEARCH_REINFORCEMENT_TELL, sampleReinforcement } from '../src/crawler/researchReinforcement.ts';
import type { PairedResearchArm, ResearchReinforcementState } from '../src/crawler/researchReinforcement.ts';

const pads=[{x:188,y:100},{x:620,y:105},{x:200,y:160},{x:600,y:167}];
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:4,target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
 waves:[{trigger:'entry',at:0,spawns:[{kind:'warden',affix:null,x:400,y:100}],altPads:pads},
 {trigger:'time',at:12,spawns:[{kind:'warden',affix:null,x:620,y:105}],altPads:pads}]};
const closeCounts={ticks:110,shots:5,firing:85,samples:80,close:73,far:4,still:18,dodges:0,cover:0,coverOpportunities:0};
const detection={fromTick:10,toTick:120,counts:closeCounts,habit:'close' as const};
const build=upgradedBuild('echo');
const make=(arm?:PairedResearchArm, options:Partial<StripOptions>={})=>createStrip(1008,[{index:0,key:'fixture',plan}],{
 ...LEGACY_OPTIONS,gated:true,living:true,experiment:true,weapon:'echo',...(arm?{pairedResearch:arm}:{}),...options,
});

test('trailing observation excludes earlier room samples and requires sufficient exposure',()=>{
 const state:ResearchReinforcementState={samples:[],records:[]};
 const live=createLiveStats();
 sampleReinforcement(state,0,0,live);
 for(let tick=1;tick<=400;tick++){
   live.ticks++;live.firing++;live.rangeSamples++;
   live.range[tick<=210?'far':'close']++;
   sampleReinforcement(state,0,tick,live);
 }
 const observed=detectReinforcement(state,400,live);
 assert.equal(observed.habit,'close');assert.ok(observed.fromTick>=205);
 const fresh=createLiveStats();
 sampleReinforcement(state,1,401,fresh);
 assert.equal(detectReinforcement(state,401,fresh).habit,null);
 assert.equal(state.samples.length,1);
});

test('adaptive hill climb makes deterministic legal substitutions and never changes the entry wave',()=>{
 const previous=structuredClone(plan);
 const a=decideReinforcement('adaptive',0,plan,1,build,detection);
 assert.deepEqual(a,decideReinforcement('adaptive',0,plan,1,build,detection));
 assert.deepEqual(a.baseline,['warden']);assert.deepEqual(a.chosen,['netWeaver']);
 assert.equal(a.reason,'refined');assert.ok(a.scoreAfter>a.scoreBefore);
 assert.equal(a.admitAfterTick,a.announcedTick+RESEARCH_REINFORCEMENT_TELL);
 assert.deepEqual(previous,plan);assert.equal(ENEMIES.warden.cost,ENEMIES.netWeaver.cost);
 assert.ok(ENEMIES.netWeaver.radius<=ENEMIES.warden.radius);
 assert.deepEqual(decideReinforcement('adaptive',0,plan,0,build,detection).chosen,['warden']);
 assert.deepEqual(decideReinforcement('depth',0,plan,1,build,detection).chosen,['warden']);
});

test('affixes, authored intent, unsupported weakness, and absent observations keep the baseline',()=>{
 for(const edit of [{affix:'armored' as const},{intent:'close' as const}]){
   const stage=structuredClone(plan);Object.assign(stage.waves[1].spawns[0],edit);
   assert.equal(decideReinforcement('adaptive',0,stage,1,build,detection).reason,'no-legal-improvement');
 }
 assert.equal(decideReinforcement('adaptive',0,plan,1,upgradedBuild('chakram'),detection).reason,'no-legal-improvement');
 assert.equal(decideReinforcement('adaptive',0,plan,1,build,{...detection,habit:null}).reason,'insufficient-evidence');
});

test('paired strips share their opening and tell timing; only adaptive admits the changed kind',()=>{
 const runs=[make('adaptive'),make('depth')];
 for(const r of runs){
   assert.deepEqual(r.game.enemies.map(e=>e.kind),['warden']);
   r.game.enemies[0].stun=1e6;
   Object.assign(r.game.player,{x:400,y:205});
   for(let i=0;i<90;i++)stepStrip(r,{fire:true,aimX:735,aimY:205});
   assert.deepEqual(r.researchReinforcement!.records,[]);
   r.game.enemies[0].hp=0;
   stepStrip(r,{});
 }
 const [a,b]=runs.map(r=>r.researchReinforcement!.records[0]);
 assert.equal(a.announcedTick,b.announcedTick);
 assert.equal(a.admitAfterTick,b.admitAfterTick);
 assert.equal(a.detection.habit,'close');
 assert.equal(b.detection.habit,'close');
 assert.equal(b.reason,'depth-control');
 for(const r of runs){
   const decision=r.researchReinforcement!.records[0];
   while(r.game.tick<decision.admitAfterTick-1)stepStrip(r,{});
   assert.deepEqual(r.game.enemies,[]);
   stepStrip(r,{});
   assert.equal(decision.firstSpawnTick,decision.admitAfterTick);
   assert.equal(decision.lastSpawnTick,decision.firstSpawnTick);
   assert.equal(decision.spawned[0].kind,decision.chosen[0]);
   assert.deepEqual(r.chunks[0].plan,plan);
 }
 assert.deepEqual(a.chosen,['netWeaver']);assert.deepEqual(b.chosen,['warden']);
});

test('default unflagged simulation has no research telemetry or tell delay',()=>{
 const r=make();
 r.game.enemies[0].hp=0;stepStrip(r,{});
 assert.equal(r.researchReinforcement,undefined);
 assert.deepEqual(r.game.enemies.map(enemy=>enemy.kind),['warden']);
});


test('search is bounded to two improvements and respects whole-room pressure caps',()=>{
 const stage=structuredClone(plan);stage.budget=12;
 stage.waves[0].spawns.push({kind:'warden',affix:null,x:460,y:100});
 stage.waves[1].spawns=Array.from({length:4},(_,i)=>({kind:'warden',affix:null,x:200+60*i,y:150}));
 const decision=decideReinforcement('adaptive',0,stage,1,build,detection);
 assert.equal(decision.iterations,2);
 assert.deepEqual(decision.chosen,['netWeaver','netWeaver','warden','warden']);
 assert.equal(decision.scoreAfter,4);
 stage.waves[0].spawns=[{kind:'caster',affix:null,x:200,y:100},{kind:'caster',affix:null,x:270,y:100}];
 stage.budget=14;
 const capped=decideReinforcement('adaptive',0,stage,1,build,detection);
 assert.equal(capped.iterations,1);
 assert.equal(capped.scoreAfter,2);
});

test('admission can wait past the tell for a legal distant pad and logs actual time separately',()=>{
 const r=make('depth');
 r.game.enemies[0].hp=0;stepStrip(r,{});
 const d=r.researchReinforcement!.records[0];
 r.chunks[0].plan.waves[1].altPads=[{x:400,y:100}];
 Object.assign(r.game.player,{x:400,y:100});
 while(r.game.tick<=d.admitAfterTick)stepStrip(r,{});
 assert.equal(d.firstSpawnTick,undefined);
 assert.equal(r.chunks[0].gateOpen,false);
 Object.assign(r.game.player,{x:400,y:300});
 stepStrip(r,{});
 assert.equal(d.firstSpawnTick,r.game.tick);
 assert.ok(d.firstSpawnTick!>d.admitAfterTick);
 assert.equal(d.spawned[0].kind,'warden');
});



test('flex Fan can trade a 1+3 wave for a legal 2+2 squad with openings',()=> {
 const stage=structuredClone(plan);stage.budget=6;
 stage.waves[1].spawns=[{kind:'mudskipper',affix:null,x:188,y:100},{kind:'shellDrake',affix:null,x:620,y:105}];
 const input={...detection,signals:{close:.9,dodge:.6}};
 const fan=upgradedBuild('fan');
 const r=decideReinforcement('adaptive',0,stage,1,fan,input);
 assert.deepEqual(r,decideReinforcement('adaptive',0,stage,1,fan,input));
 assert.equal(r.reason,'refined');
 assert.deepEqual(r.chosen.map(kind=>ENEMIES[kind].cost),[2,2]);
 assert.ok(r.chosen.every((kind,i)=>ENEMIES[kind].radius<=ENEMIES[stage.waves[1].spawns[i].kind].radius));
 assert.ok(r.chosen.some(kind=>ENEMIES[kind].weakTo.includes('fan')));
 assert.ok(r.chosen.some(kind=>ENEMIES[kind].counters.includes('close')));
 assert.ok(r.scoreAfter>r.scoreBefore&&r.legalCandidates!>0);
});

test('high pressure gets a genuine pre-warning delay if no softer squad is legal',()=> {
 const stage=structuredClone(plan);
 stage.waves[1].spawns[0].intent='sustain';
 const input={...detection,signals:{close:.9},pressure:{severity:1,high:true,hpFraction:.2,recentLossFraction:.3}};
 const r=decideReinforcement('adaptive',0,stage,1,build,input);
 const d=decideReinforcement('depth',0,stage,1,build,input);
 assert.equal(r.reason,'pressure-delay');
 assert.equal(r.eligibleTick,d.eligibleTick);
 assert.ok(r.announcedTick>r.eligibleTick!);
 assert.equal(r.admitAfterTick-r.announcedTick,RESEARCH_REINFORCEMENT_TELL);
 assert.equal(r.threatBefore,r.threatAfter);
 assert.deepEqual(r.chosen,r.baseline);
 assert.equal(d.announcedTick,d.eligibleTick);
});

test('free-play flag uses flex decisions and records actual spawn side and time',()=> {
 const r=make(undefined,{liveReinforcement:true,weapon:'fan'});
 assert.equal(r.researchReinforcement?.flex,true);
 r.game.enemies[0].stun=1e6;
 Object.assign(r.game.player,{x:400,y:205});
 for(let i=0;i<95;i++)stepStrip(r,{fire:true,aimX:735,aimY:205});
 r.game.enemies[0].hp=0;
 stepStrip(r,{});
 const d=r.researchReinforcement!.records[0];
 assert.equal(d.arm,'adaptive');assert.ok(d.detection.signals);
 while(r.game.tick<d.admitAfterTick)stepStrip(r,{});
 assert.equal(d.firstSpawnTick,d.admitAfterTick);
 assert.ok(d.spawned[0].side==='left'||d.spawned[0].side==='right');
 assert.equal(r.game.enemies[0].entry?.side,d.spawned[0].side);
});
