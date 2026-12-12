import test from 'node:test';
import assert from 'node:assert/strict';
import {startPairedStudy,pairedRewardOptions,loadPairedStudy} from '../src/crawler/pairedStudy.ts';
import {trialOptions,TRIAL_CONTENT,loadTrial,saveTrial,finishTrial,readTrial,exportTrial} from '../src/crawler/descentTrial.ts';
import {auditTrial} from '../scripts/descent-trial.mjs';
import {bindTrialPartners} from '../src/crawler/strip.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,PACING_CONTENT} from '../src/crawler/stripReplay.ts';
import {createGame,spawnEnemy} from '../src/crawler/simulation.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
const pair=startPairedStudy('DEV-01','reed',0);
const options=arm=>({...trialOptions(arm,pairedRewardOptions(pair),1001),weapon:'reed'});
test('shared opening, native protections and replay isolation, full only gets adaptive budget',()=>{
 const arms=['depth','adaptive'].map(arm=>createStripController(1001,undefined,undefined,options(arm)));
 assert.deepEqual(arms[0].initial,arms[1].initial);
 assert.equal(arms[0].run.dominanceStreak,undefined);
 assert.equal(arms[1].run.dominanceStreak,0);
 for(const c of arms){
   c.step({});
   assert.ok(c.run.game.combatPacingKit&&c.run.game.rosterRooms&&c.run.game.teammateCover);
   assert.equal(c.options.matchedRewards.ordinaryLimit,8);
   const p=recordStrip(c);
   assert.equal(p.contentVersion,TRIAL_CONTENT);
   replayStrip(JSON.parse(JSON.stringify(p)));
   assert.throws(()=>replayStrip({...p,contentVersion:PACING_CONTENT}),/trial/);
   c.dispose();
 }
 assert.throws(()=>trialOptions('adaptive',{},1025),/Development seeds/);
});
test('same incidental Crossfire from actual legal births in both arms without changing selected roster',()=>{
 for(const arm of ['depth','adaptive']){
  const game=createGame(1001);game.room='combat';game.walls=[];
  Object.assign(game.player,{x:365,y:224,build:upgradedBuild('reed')});
  const spawns=[{kind:'harrier',x:565,y:224},{kind:'caster',x:165,y:224}];
  const spawned=spawns.map(s=>({...s,actorId:spawnEnemy(game,s).id}));
  const r={arm,spawned,detection:{pressure:{high:true}}};
  const run={game,options:options(arm)},chunk={index:0,plan:{}};
  bindTrialPartners(run,chunk,r,spawns);
  assert.equal(r.incidental,undefined);
  r.detection.pressure.high=false;
  bindTrialPartners(run,chunk,r,spawns);
  assert.equal(r.incidental.family,'crossfire');
  assert.equal(r.incidental.actions.length,2);
  assert.equal(r.squad,undefined);
  assert.equal(game.enemies.length,2);
 }
});
function fixture(){
 const screen={guardId:2,execution:{allyId:3,nativeRole:true,plantEnabled:true,blockTick:60,blockShotId:8,afterBlockId:10,partnerHit:{tick:75,shotId:11}}};
 const wave={wave:1,actualCost:5,decision:{tick:11,admitted:[{},{}]},births:[{tick:50,enemyId:2,kind:'warden'},{tick:50,enemyId:3,kind:'caster'}]};
 return finishTrial(pair,0,{reason:'explicitEnd',status:'finished',metrics:{ordinaryClears:1},decisionTrace:{version:1,episodeVersion:2,arm:'depth',endTick:80,rooms:[
  {room:0,completeTick:5,waves:[]},{room:1,waves:[wave]}]},reinforcements:[{chunk:1,wave:1,screen}]});
}
test('separate checkpoint, restored second arm, missing stage, old or mixed content rejected',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.ok(saveTrial(storage,fixture()).ok);
 assert.equal(loadPairedStudy(storage).value,null);
 assert.deepEqual(pairedRewardOptions(loadTrial(storage).value),{ordinaryLimit:8,mate:[]});
 assert.throws(()=>readTrial(JSON.stringify(pair)));
 const p=fixture();p.stages[0].result.contentVersion=PACING_CONTENT;
 assert.throws(()=>readTrial(exportTrial(p)));
});
test('screen needs native births and off-line fresh hit, partial negative is censored, zero denominator undefined',()=>{
 const p=fixture(),a=()=>auditTrial(exportTrial(p)).assigned;
 assert.equal(a()[1].status,'missing');
 assert.equal(a()[0].rooms[0].status,'no-opportunity');
 assert.equal(a()[0].answeredPerResolvedEffect,1);
 const r=p.stages[0].result;
 r.reinforcements[0].screen.execution.partnerHit.shotId=6;
 assert.equal(a()[0].rooms[1].status,'censored');
 assert.equal(a()[0].answeredPerResolvedEffect,null);
 r.decisionTrace.rooms[1].completeTick=79;
 assert.equal(a()[0].answeredPerResolvedEffect,0);
 r.decisionTrace.rooms[1].waves[0].births[1].parentId=22;
 assert.equal(a()[0].effects,0);
});
test('Crossfire requires two releases, and pursuit alone cannot count as Bait',()=>{
 const p=fixture(),r=p.stages[0].result,w=r.decisionTrace.rooms[1].waves[0],d=r.reinforcements[0];
 const read=()=>auditTrial(exportTrial(p)).assigned[0].rooms[1];
 delete d.screen;
 w.births[0].kind='harrier';
 w.births.forEach((birth,i)=>birth.slot=i);
 d.spawned=w.births.map(b=>({actorId:b.enemyId,kind:b.kind,tick:b.tick}));
 w.decision.admitted=w.births.map(b=>({kind:b.kind}));
 d.incidental={family:'crossfire',lead:0,partner:1,actions:[2,3].map((actorId,slot)=>({slot,actorId,execution:{nativeRole:true,since:50,windupTick:55}}))};
 const [a,b]=d.incidental.actions;
 a.execution.releaseTick=58;
 assert.equal(read().effect,undefined);
 b.execution.releaseTick=60;
 assert.equal(read().effect.type,'both-released');
 assert.equal(read().answer,undefined);

 for(const mutate of [(x,y)=>{y.actorId=2},x=>{x.execution.windupTick=49},(x,y)=>{y.execution.releaseTick=81}]){
   const copy=structuredClone(p);
   mutate(...copy.stages[0].result.reinforcements[0].incidental.actions);
   assert.equal(auditTrial(exportTrial(copy)).assigned[0].rooms[1].status,'missing');
 }
 w.births[0].kind=d.spawned[0].kind=w.decision.admitted[0].kind='mudskipper';
 assert.equal(read().status,'missing');
 d.incidental.family='bait';w.births[0].kind='barbel';
 a.execution.squad='feint';
 assert.equal(read().effect,undefined);
 Object.assign(a.execution,{reachedTick:54,recoveryStart:62,recoveryFirstId:12,recoveryHit:{tick:65,shotId:14}});
 assert.equal(read().answer.type,'direct-recovery-hit');
});
test('mixed episode, impossible endpoint and incomplete birth evidence fail closed',()=>{
 const p=fixture(),r=p.stages[0].result,t=r.decisionTrace;
 t.episodeVersion=1;
 assert.throws(()=>readTrial(exportTrial(p)));
 t.episodeVersion=2;r.reason='defeat';
 assert.throws(()=>readTrial(exportTrial(p)));
 r.reason='explicitEnd';
 const room=t.rooms[1],wave=room.waves[0],read=()=>auditTrial(exportTrial(p)).assigned[0].rooms[1];
 room.completeTick=80;wave.births.pop();
 assert.equal(read().status,'missing');
 delete wave.decision;
 r.pacing={1:{reserve:{reason:'expired'}}};
 assert.equal(read().status,'no-opportunity');
 assert.equal(read().delay.reason,'expired');
 assert.equal(read().answer,undefined);
});
test('trial endpoints require the matching ordinary cap and active clock',()=>{
 const p=fixture(),r=p.stages[0].result,read=()=>readTrial(exportTrial(p));
 r.reason='limit';assert.throws(read);
 r.metrics.ordinaryClears=8;assert.doesNotThrow(read);
 r.metrics.ordinaryClears=1;r.reason='timeLimit';assert.throws(read);
 r.decisionTrace.endTick=43200;assert.doesNotThrow(read);
 r.metrics.ticks=79;assert.throws(read);
 delete r.metrics;assert.throws(read);
});
test('discarded Crossfire does not imply missing actors or an effect',()=>{
 const p=fixture(),r=p.stages[0].result;
 delete r.reinforcements[0].screen;
 r.reinforcements[0].squad={family:'crossfire',fallback:'stale-placement'};
 r.decisionTrace.rooms[1].completeTick=79;
 const row=auditTrial(exportTrial(p)).assigned[0].rooms[1];
 assert.equal(row.fallback,'stale-placement');
 assert.equal(row.status,'no-observed-effect');
});
