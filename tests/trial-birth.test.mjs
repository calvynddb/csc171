import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,spawnEnemy,stepActors} from '../src/crawler/simulation.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {bindTrialPartners,bindPlantedScreen} from '../src/crawler/strip.ts';
import {trialOptions,BIRTH_TRIAL_CONTENT,TOLL_TRIAL_CONTENT,saveTrial,loadTrial,finishTrial,exportTrial,readTrial} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip} from '../src/crawler/stripReplay.ts';
import {startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {auditTrial} from '../scripts/descent-trial.mjs';

function setup(kinds,xs,arm='depth'){
 const game=createGame(1001);
 Object.assign(game,{room:'combat',walls:[],liveKit:true,tacticalKit:true,renewedKit:true,choreographedKit:true,coordinatedKit:true,rushOn:true});
 Object.assign(game.player,{x:365,y:224,build:upgradedBuild('reed')});
 const spawns=kinds.map((kind,i)=>({kind,x:xs[i],y:224,affix:null}));
 const actors=spawns.map(s=>Object.assign(spawnEnemy(game,s,s,0),{timer:0,phase:'idle',angle:s.x>365?Math.PI:0}));
 const record={chunk:0,wave:1,detection:{pressure:{high:false}},spawned:actors.map(({id,kind,x,y})=>({actorId:id,kind,x,y,tick:game.tick}))};
 const run={game,options:trialOptions(arm,{ordinaryLimit:8},1001,3)};
 function bind(){
   bindTrialPartners(run,{index:0,plan:{}},record,spawns);
   if(record.screen)bindPlantedScreen(game,actors,record);
 }
 function read(){
   const pair=startPairedStudy('DEV-01','reed',0);
   const wave={wave:1,actualCost:6,decision:{tick:0,admitted:spawns},births:record.spawned.map(({actorId,kind,tick},slot)=>({enemyId:actorId,kind,tick,slot}))};
   const endTick=game.tick;
   const p=finishTrial(pair,0,{status:'finished',reason:'explicitEnd',metrics:{ordinaryClears:1},decisionTrace:{arm:'depth',version:1,episodeVersion:2,endTick,rooms:[{room:0,completeTick:endTick,waves:[wave]}]},reinforcements:[record]},undefined,3);
   return auditTrial(exportTrial(p,3)).assigned[0].rooms[0];
 }
 return {actors,game,record,bind,read};
}
test('one live birth check cannot be retried 394 ticks later or linked to a dead actor',()=>{
 const f=setup(['warden','harrier'],[445,550]);
 f.game.tick+=394;f.bind();assert.equal(f.record.binding.status,'expired');assert.equal(f.record.screen,undefined);
 const d=setup(['harrier','caster'],[565,165]);
 d.actors[0].hp=0;d.bind();assert.equal(d.record.binding.status,'missing');assert.equal(d.record.incidental,undefined);
 const a=setup(['warden','harrier'],[445,550]);
 a.game.player.x=500;a.bind();a.game.player.x=365;a.game.tick+=394;a.bind();
 assert.equal(a.record.binding.status,'no-match');assert.equal(a.record.screen,undefined);
});
for(const arm of ['depth','adaptive'])test(arm+' physical Screen and independent Crossfire only at actual birth',()=>{
 const f=setup(['warden','caster'],[445,550],arm);f.bind();
 assert.equal(f.record.binding.status,'bound');
 for(let i=0;i<65;i++)stepActors(f.game,{fire:true,moveY:i>=7&&i<25?1:0,aimX:f.actors[1].x,aimY:f.actors[1].y});
 assert.equal(f.read().answer?.type,'off-line-partner-hit');
 const c=setup(['harrier','caster'],[565,165],arm);c.bind();
 for(let i=0;i<200;i++)stepActors(c.game,{aimX:565,aimY:224});
 assert.equal(c.read().effect?.type,'both-released');
 c.record.incidental.actions.pop();assert.equal(c.read().status,'missing');
});
test('a Barbel release alone is not paired Bait',()=>{
 const f=setup(['barbel','caster'],[555,165]);f.bind();
 const [a,b]=f.record.incidental.actions.map(x=>x.execution);
 for(let i=0;i<260;i++)stepActors(f.game,{moveX:a.reachedTick!==undefined&&a.windupTick===undefined?1:0,fire:f.actors[0].phase==='recover',aimX:f.actors[0].x,aimY:f.actors[0].y});
 assert.equal(f.read().effect?.type,'paired-bait-release');
 delete b.releaseTick;Object.assign(b,{stage:'aborted',reason:'expired',abortTick:250});
 const row=f.read();assert.ok(row.feint);assert.equal(row.effect,undefined);assert.equal(row.answer,undefined);assert.ok(row.stopped.some(x=>x.reason==='expired'));
});
test('v3 trials keep the same boss and cap, reject mixed replay and save versions',()=>{
 for(const arm of ['depth','adaptive']){
  const c=createStripController(1001,undefined,undefined,{...trialOptions(arm,{ordinaryLimit:8},1001,3),weapon:'reed'});
  try{
   assert.ok(c.run.game.keeperToll);assert.equal(c.options.matchedRewards.ordinaryLimit,8);
   c.step({});const r=recordStrip(c);assert.equal(r.contentVersion,BIRTH_TRIAL_CONTENT);
   replayStrip(JSON.parse(JSON.stringify(r)));
   assert.throws(()=>replayStrip({...r,contentVersion:TOLL_TRIAL_CONTENT}),/binding/);
  }finally{c.dispose();}
 }
 const pair=startPairedStudy('DEV-01','reed',0),map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.ok(saveTrial(storage,pair,3).ok);assert.equal(loadTrial(storage,true).value,null);assert.equal(loadTrial(storage).value,null);
 assert.throws(()=>readTrial(exportTrial(pair,3),true));
 assert.equal(loadTrial(storage,3).value.seed,1001);
});

