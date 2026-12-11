import test from 'node:test';
import assert from 'node:assert/strict';
import type { PlanRequest, Point, RoomPlan, Spawn } from '../src/crawler/planner.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { planInWorker } from '../src/crawler/stripPlanning.ts';
import type { ResearchReinforcementRecord } from '../src/crawler/researchReinforcement.ts';
import * as strip from '../src/crawler/strip.ts';
import { createStrip, roomHeight, roomPoint, stepStrip, stripHash, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import { spawnEnemy } from '../src/crawler/simulation.ts';
import { STRIP_CONTENT, replayStrip } from '../src/crawler/stripReplay.ts';
import { exportPairedStudy, finishPairedStage, startPairedStudy } from '../src/crawler/pairedStudy.ts';

const seed=1004;
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:0,target:.12,predictedLoss:.12,
 opportunity:'clear',score:0,fallback:false,counters:[],waves:[]};
const initial=Array.from({length:3},(_,index)=>({index,key:'specialists-qa',plan}));
const v45:StripOptions={...LEGACY_OPTIONS,weapon:'fan',tide:false,gated:true,living:true,
 liveReinforcement:true,dominanceBudget:true,singleReinforcement:true,tacticalSquads:true,reinforcementMoves:true,
 reinforcementFormations:true,reinforcementFallbacks:true,closeControlEvidence:true,tacticControlEvidence:true,pairedResearch:'adaptive'};
const v46:StripOptions & {specialistSquads:true}={...v45,specialistSquads:true};

test('specialist mode stays opt-in on the v46 replay, retaining v45 compatibility',()=>{
 const v45run=createStrip(seed,initial,v45);
 const replay={version:1 as const,mode:'strip' as const,contentVersion:STRIP_CONTENT.replace(/^strip-\d+\+/,'strip-45+'),
  seed,initial,options:v45,inputs:[],commits:[],hash:stripHash(v45run)};
 assert.equal(stripHash(replayStrip(replay)),replay.hash);
 assert.throws(()=>replayStrip({...replay,options:v46}),/specialist|squad/i);
 const v46run=createStrip(seed,initial,v46);
 assert.equal(stripHash(replayStrip({...replay,contentVersion:STRIP_CONTENT,options:v46,hash:stripHash(v46run)})),stripHash(v46run));
});

test('paired sanitizer preserves specialist roles and real execution markers',()=>{
 const roles=['chainFerry','wickkeeper','siltMason'] as const;
 const pair=startPairedStudy('QA-01','fan',7);
 const adaptive=finishPairedStage(pair,0,{status:'finished',reason:'explicitEnd',contentVersion:'strip-46+btb-pair-director-13',
  reinforcements:[{squad:{family:'crossfire',specialists:roles.map((kind,slot)=>({kind,slot,actorId:101+slot,
   execution:{stage:'windup',warnTick:15+slot,releaseTick:30+slot}}))}}]});
 const complete=finishPairedStage(adaptive,1,{status:'finished',reason:'explicitEnd',contentVersion:'strip-46+btb-pair-director-13'});
 const out=JSON.parse(exportPairedStudy(complete)!);
 const specialists=out.stages[0].result.reinforcements[0].squad.specialists;
 assert.deepEqual(specialists.map((s:{kind:string})=>s.kind),roles);
 assert.deepEqual(specialists.map((s:{execution:{releaseTick:number}})=>s.execution.releaseTick),[30,31,32]);
});

type Variant='chainFerry'|'wickkeeper'|'siltMason';
const kinds={chainFerry:'lamprey',wickkeeper:'caster',siltMason:'mudskipper'} as const;
const geometry={
 chainFerry:{family:'crossfire',slot:1,spawns:[{x:575,y:185,kind:'harrier'},{x:145,y:140,kind:'lamprey'}]},
 wickkeeper:{family:'crossfire',slot:1,spawns:[{x:505,y:156,kind:'harrier'},{x:620,y:190,kind:'caster'}]},
 siltMason:{family:'sweep',slot:1,spawns:[{x:220,y:164,kind:'netWeaver'},{x:555,y:202,kind:'mudskipper'}]}
} as const;
type VariantState={stage:string;warnTick?:number;windupTick?:number;signalTick?:number;releaseTick?:number;
 landedTick?:number; recoverTick?:number; interruptedTick?:number; zoneId?:number; allyId?:number};
type EnrichedRecord=ResearchReinforcementRecord & {squad:{specialists?:{kind:Variant;slot:number;actorId:number;execution:VariantState}[]}};
function stage(variant:Variant, opt:StripOptions=v46) {
 const home=7;
 const run=createStrip(seed,Array.from({length:home+1},(_,index)=>({index,key:'specialist-roles',plan})),opt),game=run.game;
 const chunk=run.chunks[home];
 const world=(p:Point)=>roomPoint(chunk,p);
 game.cheats.invulnerable=true;
 Object.assign(game.player,world({x:400,y:320}));
 stepStrip(run,{});
 const c=geometry[variant];
 const spawns=c.spawns.map((s):Spawn=>({...s,affix:null})); const pads:Point[]=spawns.map(world);
 const actors=spawns.map((s,i)=>spawnEnemy(game,s,pads[i],home));
 for(const actor of actors){actor.phase='idle';actor.timer=0;}
 const names=spawns.map(s=>s.kind);
 const d={chunk:home,wave:1,arm:opt.pairedResearch??'adaptive',trigger:'time',
  detection:{fromTick:0,toTick:100,counts:{ticks:100,shots:20,firing:90,samples:90,close:0,far:90,still:90,dodges:0,cover:0,coverOpportunities:0},habit:c.family==='sweep'?'static':'far',
   signals:c.family==='sweep'?{static:1,sustain:1}:{far:1,sustain:1}},
  baseline:names,chosen:names,reason:'squad-response',announcedTick:100,admitAfterTick:136,
  spawned:actors.map(e=>({tick:136,kind:e.kind,x:e.x,y:e.y,actorId:e.id})),
  scoreBefore:0,scoreAfter:1,iterations:1,evaluated:1,
  squad:{family:c.family,spawns,pads,lead:0,partner:1,score:1}
 } as EnrichedRecord;
 const bind=(strip as unknown as {bindSquadSpecialist(run:ReturnType<typeof createStrip>, decision:EnrichedRecord):void}).bindSquadSpecialist;
 bind(run,d);
 return {run,game,actors,d};
}

for(const variant of ['chainFerry','wickkeeper','siltMason'] as const) {
 test(variant+' binds to a real admitted actor and executes a visible tell before its effect',()=>{
  const {run,game,actors,d}=stage(variant);
  const entry=d.squad.specialists?.find(s=>s.kind===variant);
  assert.ok(entry,JSON.stringify(d.squad));
  const actor=actors[entry.slot];
  assert.equal(actor.id,entry.actorId);
  assert.equal(actor.kind,kinds[variant]);
  assert.equal((actor as unknown as Record<Variant,VariantState>)[variant],entry.execution);
  const count=actors.length;
  for(let i=0;i<360;i++){
   stepStrip(run,{});
   if(variant==='chainFerry'&&entry.execution.landedTick!==undefined)break;
   if(variant==='wickkeeper'&&entry.execution.signalTick!==undefined)break;
   if(variant==='siltMason'&&entry.execution.releaseTick!==undefined)break;
  }
  const s=entry.execution;
  const tell=s.warnTick??s.windupTick;
  const effects=s.landedTick??s.signalTick??s.releaseTick;
  assert.ok(tell!==undefined&&effects!==undefined&&effects>tell,JSON.stringify(s));
  assert.equal(game.enemies.length,count);
  if(variant==='chainFerry')assert.ok(s.releaseTick!<s.landedTick!);
  if(variant==='wickkeeper')assert.ok(actors.some(a=>a.id===s.allyId&&a!==actor));
  if(variant==='siltMason')assert.ok(game.zones.some(z=>z.id===s.zoneId&&z.dps===0));
 });
}

test('v45 and the depth-only arm cannot bind specialists',()=>{
 assert.equal(stage('chainFerry',v45).d.squad.specialists,undefined);
 assert.equal(stage('chainFerry',{...v46,pairedResearch:'depth'}).d.squad.specialists,undefined);
});

test('all three specialists naturally land and execute in development generator rooms',()=>{
 const cases=[
  {seed:1001,home:6,x:330,back:115,habit:'static',streak:0,role:'siltMason'},
  {seed:1004,home:10,x:400,back:150,habit:'far',streak:0,role:'chainFerry'},
  {seed:1004,home:10,x:330,back:88,habit:'far',streak:4,role:'wickkeeper'}
 ] as const;
 for(const c of cases){
  const {seed,home,streak,habit,role}=c;
  const req:PlanRequest={seed,runId:1,revision:home,depth:2,build:upgradedBuild('fan'),
   profile:{...structuredClone(EMPTY_PROFILE),rooms:8},frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,liveStrip:true};
  const commit=planInWorker({req,strip:{index:home,side:null},pairedResearch:'adaptive'}).commit!;
  assert.ok(commit&&!commit.landmark);
  const r=createStrip(seed,Array.from({length:home+1},(_,index)=>({index,key:'gen-v46',plan:commit.plan})),v46);
  const g=r.game,ch=r.chunks[home],ev=r.researchReinforcement!;
  r.dominanceStreak=streak;
  for(const a of g.enemies)a.hp=0;
  Object.assign(g.player,roomPoint(ch,{x:c.x,y:roomHeight(ch)-c.back}));
  stepStrip(r,{});
  g.cheats.invulnerable=true;g.tick=120;ch.encounterTicks=180;
  Object.assign(g.live,{ticks:120,shots:20,firing:110,rangeSamples:110,still:0});
  if(habit==='static')Object.assign(g.live,{still:110,coverShots:15,coverOpportunities:20});
  else g.live.range.far=110;
  ev.room=home;ev.samples=[{at:0,counts:{ticks:0,shots:0,firing:0,samples:0,close:0,far:0,still:0,dodges:0,
   cover:0,coverOpportunities:0,fireOpportunities:0,opportunityFiring:0}}];ev.fireOpportunities=120;ev.opportunityFiring=100;
  for(const a of g.enemies)a.hp=0;
  stepStrip(r,{});
  const d=ev.records.find(x=>x.chunk===home&&x.wave===1);
  assert.ok(d);
  for(let i=0;i<540;i++)stepStrip(r,{});
  assert.equal(d.firstSpawnTick,d.lastSpawnTick);
  const s=(d as EnrichedRecord).squad?.specialists?.[0];
  assert.ok(s&&s.kind===role,JSON.stringify({c,squad:d.squad?.family}));
  assert.equal(d.spawned[s.slot]?.actorId,s.actorId);
  const tel=s.execution;
  assert.ok((tel.signalTick??tel.landedTick??tel.releaseTick)!>(tel.warnTick??tel.windupTick)!);
 }
});
