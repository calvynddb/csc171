import test from 'node:test';
import assert from 'node:assert/strict';
import type { Kind } from '../src/crawler/content.ts';
import type { RoomPlan, Point, PlanRequest } from '../src/crawler/planner.ts';
import type { ResearchReinforcementRecord, ResearchCounts } from '../src/crawler/researchReinforcement.ts';
import type { ReinforcementMove } from '../src/crawler/simulation.ts';
import { attackPressure } from '../src/crawler/enemies.ts';
import { createStrip, stepStrip, stripHash, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import { STRIP_CONTENT, replayStrip } from '../src/crawler/stripReplay.ts';
import { finishPairedStage, startPairedStudy, exportPairedStudy } from '../src/crawler/pairedStudy.ts';
import { spawnBudget } from '../src/crawler/singleReinforcement.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { planInWorker } from '../src/crawler/stripPlanning.ts';
import { roomPoint, roomHeight } from '../src/crawler/strip.ts';
import { STRIP_SETTINGS, stripFightDepth } from '../src/crawler/difficulty.ts';

const seed=1004;
const point=(x:number,y:number):Point=>({x,y});
const pads=[point(185,115),point(235,180),point(175,200),point(620,150),point(555,128),point(617,289)];
const spawn=(coord:Point,kind:Kind)=>({...coord,kind,affix:null});
const coordinate=(p:Point,index:number)=>({...p,y:p.y-index*448});
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:8,target:.12,predictedLoss:.12,
 opportunity:'clear',score:0,fallback:false,counters:[],waves:[
 {trigger:'entry',at:0,altPads:pads,spawns:[spawn(pads[0],'mudskipper')]},
 {trigger:'cleared',at:0,altPads:pads,spawns:[spawn(pads[1],'warden'),spawn(pads[0],'caster'),spawn(pads[3],'lamprey')]}
]};
const options:StripOptions & { tacticalSquads:true }={...LEGACY_OPTIONS,weapon:'fan',tide:false,gated:true,living:true,
 liveReinforcement:true,dominanceBudget:true,singleReinforcement:true,tacticalSquads:true,reinforcementMoves:true,
 reinforcementFormations:true,reinforcementFallbacks:true,closeControlEvidence:true,tacticControlEvidence:true,pairedResearch:'adaptive'};
const initial=(index:number,fixturePlan=plan)=>Array.from({length:Math.max(3,index+1)},(_,n)=>({index:n,key:'squad-qa',plan:fixturePlan}));
type SquadRecord=ResearchReinforcementRecord & {squad?:{family:string; pads:Point[]; spawns:ReturnType<typeof spawn>[];
 lead:number;partner?:number;follow?:number;fallback?:string;actions?:{slot:number;actorId:number;execution:ReinforcementMove}[]}};
const zero:ResearchCounts={ticks:0,shots:0,firing:0,samples:0,close:0,far:0,still:0,dodges:0,cover:0,coverOpportunities:0,fireOpportunities:0,opportunityFiring:0};

function stage(index:number,arm:'adaptive'|'depth'|undefined='adaptive',vNext=true,tactic:'close'|'far'='far',fixturePlan=plan,fixtureSeed=seed,streak=0) {
 const {tacticalSquads:_new, ...old}=options;
 const config={...(vNext?options:old),pairedResearch:arm};
 const run=createStrip(fixtureSeed,initial(index,fixturePlan),config);
 run.dominanceStreak=streak || run.dominanceStreak;
 if(index>0) {
   for(const enemy of run.game.enemies)enemy.hp=0;
   Object.assign(run.game.player,roomPoint(run.chunks[index],point(330,roomHeight(run.chunks[index])-88)));
   stepStrip(run,{});
 } else Object.assign(run.game.player,point(330,360));
 const g=run.game, ch=run.chunks[index], evidence=run.researchReinforcement!;
 g.cheats.invulnerable=true;
 g.tick=120;ch.encounterTicks=180;
 Object.assign(g.live,{ticks:120,shots:20,firing:110,rangeSamples:110,still:0});
 g.live.range[tactic]=110;
 evidence.room=index;evidence.samples=[{at:0,counts:{...zero}}];evidence.fireOpportunities=120;evidence.opportunityFiring=100;
 for(const enemy of g.enemies)enemy.hp=0;
 stepStrip(run,{});
 const decision=evidence.records.find(x=>x.chunk===index&&x.wave===1) as SquadRecord;
 assert.ok(decision,'fixture must have entered a wave and announced it');
 return {run,decision};
}

test('post-boss exact-cost squad reserves angles and lands as one wave with traced actor ids',()=>{
 const {run,decision:d}=stage(10);
 assert.equal(d.squad?.family,'procession');
 const squad=d.squad!;
 assert.equal(d.wave,1);
 assert.equal(d.spawned.length,0);
 assert.equal(d.admitAfterTick-d.announcedTick,36);
 for(let i=0; i<95&&!d.spawned.length;i++) stepStrip(run,{});
 assert.ok(d.firstSpawnTick);
 assert.equal(d.firstSpawnTick,d.lastSpawnTick);
 assert.equal(run.researchReinforcement!.records.filter(x=>x.chunk===10).length,1);
 assert.ok(d.spawned.length <= STRIP_SETTINGS.tactical.bodies[Math.min(2,stripFightDepth(10)-1)]);
 assert.equal(squad.spawns.reduce((p,s)=>p+spawnBudget(s),0),d.budgetSplit!.reserve);
 assert.deepEqual(d.spawned.map(x=>x.kind),squad.spawns.map(x=>x.kind));
 assert.equal(new Set(d.spawned.map(x=>x.tick)).size,1);
 for (const action of squad.actions??[]) {
   const spawned=d.spawned[action.slot];
   assert.equal(spawned.actorId,action.actorId);
   assert.ok(run.game.enemies.some(e=>e.id===action.actorId&&e.reinforcementMove===action.execution));
 }
 assert.ok((squad.actions?.length??0)>=2);
 for(let i=0;i<780;i++){
   const pressure=[...attackPressure(run.game).values()].reduce((n,v)=>n+v,0);
   assert.ok(pressure<=STRIP_SETTINGS.tactical.attacks[2]);
   stepStrip(run,{});
   if(squad.actions!.filter(a=>a.execution.releaseTick!==undefined).length>=2)break;
 }
 const release=squad.actions!.flatMap(a=>a.execution.releaseTick===undefined?[]:[a.execution.releaseTick]);
 assert.equal(release.length,2,JSON.stringify(squad.actions));
 assert.ok(release[0] < release[1]);
 assert.ok(squad.actions!.every(a=>a.execution.releaseTick===undefined||a.execution.windupTick!<a.execution.releaseTick!));
});

test('moving into a reserved pad after the tell never lands only part of a squad',()=>{
 const {run,decision:d}=stage(10);
 const target=d.squad?.pads[0];
 assert.ok(target);
 Object.assign(run.game.player,target);
 for(let i=0;i<100&&!d.spawned.length;i++)stepStrip(run,{});
 if(!d.spawned.length) {
   Object.assign(run.game.player,coordinate(point(330,360),10));
   for(let i=0;i<120&&!d.spawned.length;i++)stepStrip(run,{});
 }
 assert.ok(d.spawned.length>0);
 assert.equal(d.firstSpawnTick,d.lastSpawnTick);
 assert.ok(d.spawned.every(p=>Math.hypot(p.x-run.game.player.x,p.y-run.game.player.y)>=180));
 if(d.squad?.fallback)assert.equal(d.squad.actions?.length??0,0);
});

test('new flags cannot enable squads in depth-only or version 44',()=>{
 assert.equal(stage(0,'depth').decision.squad,undefined);
 const {tacticalSquads:_new,...previous}=options;
 const commits=initial(0);
 const run=createStrip(seed,commits,previous);
 const replay={version:1 as const,mode:'strip' as const,contentVersion:STRIP_CONTENT.replace(/^strip-\d+\+/, 'strip-44+'),
  seed,initial:commits,options:previous,inputs:[],commits:[],hash:stripHash(run)};
 assert.equal(stripHash(replayStrip(replay)),replay.hash);
 assert.throws(()=>replayStrip({...replay,options}),/squad/i);
});

test('paired export retains squad family and real execution metadata',()=>{
 const {run,decision}=stage(10);
 for(let i=0;i<500;i++)stepStrip(run,{});
 const pair=startPairedStudy('QA-01','fan',7);
 const adaptive=finishPairedStage(pair,0,{status:'finished',reason:'explicitEnd',contentVersion:'strip-45+btb-pair-director-12',reinforcements:[decision]});
 const complete=finishPairedStage(adaptive,1,{status:'finished',reason:'explicitEnd',contentVersion:'strip-45+btb-pair-director-12'});
 const out=JSON.parse(exportPairedStudy(complete)!);
 const clean=out.stages[0].result.reinforcements[0].squad;
 assert.equal(clean.family,decision.squad?.family);
 assert.deepEqual(clean.actions?.map((a:{actorId:number})=>a.actorId),decision.squad?.actions?.map(a=>a.actorId));
 assert.deepEqual(clean.actions?.map((a:{execution:ReinforcementMove})=>a.execution.releaseTick),decision.squad?.actions?.map(a=>a.execution.releaseTick));
});
test('generated post-boss layout can execute consecutive adaptive actions at high reserve',()=>{
 const devSeed=1001,index=10;
 const req:PlanRequest={seed:devSeed,runId:1,revision:index,depth:2,build:upgradedBuild('fan'),
  profile:{...structuredClone(EMPTY_PROFILE),rooms:8},frozen:[null,null,null],adaptiveBudget:false,
  budgetBias:0,difficulty:2,liveStrip:true};
 const commit=planInWorker({req,strip:{index,side:null},pairedResearch:'adaptive'}).commit;
 assert.ok(commit&&!commit.landmark);
 const {run,decision}=stage(index,'adaptive',true,'far',commit.plan,devSeed,4);
 const squad=decision.squad;
 assert.ok(squad&&squad.family!=='open-gate',JSON.stringify({family:squad?.family,reason:decision.reason,split:decision.budgetSplit}));
 assert.ok(decision.budgetSplit!.reserve>=13);
 for(let i=0;i<500;i++)stepStrip(run,{});
 const releases=squad.actions?.map(a=>a.execution.releaseTick);
 assert.ok(releases&&releases.length>=2&&releases[0]&&releases[1]&&releases[0]<releases[1],JSON.stringify(squad.actions));
 assert.equal(decision.firstSpawnTick,decision.lastSpawnTick);
});