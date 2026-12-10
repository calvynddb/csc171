import assert from 'node:assert/strict';
import test from 'node:test';
import { decideReinforcement } from '../src/crawler/researchReinforcement.ts';
import type { ResearchDetection } from '../src/crawler/researchReinforcement.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { createStrip, stepStrip, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import type { Tactic } from '../src/crawler/content.ts';

const pads=[{x:188,y:100},{x:620,y:105},{x:200,y:160},{x:600,y:167}];
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:2,target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
 waves:[{trigger:'entry',at:0,spawns:[{kind:'mudskipper',affix:null,x:300,y:100}],altPads:pads},
 {trigger:'cleared',at:12,spawns:[{kind:'mudskipper',affix:null,x:620,y:105}],altPads:pads}]};
const build=upgradedBuild('fan');
const detection=(habit:Tactic,conf=.86):ResearchDetection=>({
  fromTick:0,toTick:120,counts:{ticks:120,shots:12,firing:65,samples:60,close:60,far:0,still:0,dodges:0,cover:0,coverOpportunities:8},
  habit,signals:{[habit]:conf},
});

test('a singleton has a behavior response to close, long-range or cover without changing the squad',()=> {
 for(const [habit,kind] of [['close','baitClose'],['far','flankFar'],['cover','shiftAngle']] as const){
  const result=decideReinforcement('adaptive',0,plan,1,build,detection(habit),400,undefined,true);
  assert.deepEqual(result.chosen,result.baseline);
  assert.deepEqual(result.response,{slot:0,kind,habit});
  assert.equal(result.admitAfterTick-result.announcedTick,36);
  assert.equal(result.reason,'behavior-response');
 }
});

test('depth control, past versions, unsupported actors, mixed signals and high pressure do not assign a move',()=> {
 const d=detection('close');
 assert.equal(decideReinforcement('depth',0,plan,1,build,d,400,undefined,true).response,undefined);
 assert.equal(decideReinforcement('adaptive',0,plan,1,build,d,400).response,undefined);
 const overlapping={...d,signals:{close:1,strafe:1}};
 assert.equal(decideReinforcement('adaptive',0,plan,1,build,overlapping,400,undefined,true).response?.kind,'baitClose');
 const protectedPlan=structuredClone(plan);
 protectedPlan.waves[1].spawns[0].affix='armored';
 assert.equal(decideReinforcement('adaptive',0,protectedPlan,1,build,d,400,undefined,true).response,undefined);
 assert.equal(decideReinforcement('adaptive',0,plan,1,build,{...d,signals:{close:.8,static:.78}},400,undefined,true).response,undefined);
 const pressure={severity:1,high:true,hpFraction:.2,recentLossFraction:.3};
 assert.equal(decideReinforcement('adaptive',0,plan,1,build,{...d,pressure},400,undefined,true).response,undefined);
});


test('a real wave admission attaches the planned response to the actual spawned actor',()=> {
 const run=createStrip(1002,[{index:0,key:'fixture',plan:structuredClone(plan)}],{
   ...LEGACY_OPTIONS,weapon:'fan',gated:true,living:true,pairedResearch:'adaptive',liveReinforcement:true,
   closeControlEvidence:true,tacticControlEvidence:true,reinforcementMoves:true,reinforcementFallbacks:true,
 });
 const g=run.game, opener=g.enemies[0];
 Object.assign(opener,{stun:1e6,entry:undefined});
 Object.assign(g.player,{x:400,y:143});
 for(let i=0;i<110;i++){
   stepStrip(run,{fire:true,aimX:735,aimY:143});
 }
 assert.equal(run.researchReinforcement!.records.length,0);
 opener.hp=0; stepStrip(run,{});
 const record=run.researchReinforcement!.records[0];
 assert.equal(record.response?.kind,'baitClose');
 assert.equal(record.response.actorId,undefined);
 while(g.tick<record.admitAfterTick)stepStrip(run,{});
 const actor=g.enemies.find(e=>e.id===record.response?.actorId);
 assert.equal(record.firstSpawnTick,record.admitAfterTick);
 assert.equal(record.spawned[0].kind,'mudskipper');
 assert.ok(actor);
 assert.equal(actor.reinforcementMove,record.response.execution);
 assert.equal(actor.reinforcementMove?.stage,'pending');
 assert.equal(actor.reinforcementMove?.fallbackEnabled,true);
 assert.equal(record.coverage,'selected');
});


test('coverage distinguishes insufficient evidence, incompatible bodies, and a safety veto',()=>{
 const report=(stage:RoomPlan,d:ResearchDetection)=>decideReinforcement('adaptive',0,stage,1,build,d,400,undefined,true,undefined,true);
 assert.equal(report(plan,{...detection('close'),habit:null,signals:{}}).coverage,'no-evidence');
 const onlyUnsupported=structuredClone(plan);
 onlyUnsupported.waves[1].spawns=[{kind:'warden',x:620,y:100,affix:'armored',intent:'sustain'}];
 assert.equal(report(onlyUnsupported,detection('close')).coverage,'no-compatible-action');
 const pressure={severity:1,high:true,hpFraction:.2,recentLossFraction:.3};
 assert.equal(report(plan,{...detection('close'),pressure}).coverage,'pressure');
});
