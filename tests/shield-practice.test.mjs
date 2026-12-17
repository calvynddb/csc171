import test from 'node:test';
import assert from 'node:assert/strict';
import {practice} from '../scripts/shield-practice.mjs';
import {bindPlantedScreen,createStrip,stepStrip} from '../src/crawler/strip.ts';
import {matchedDecisionOptions,readDecisionTrace,startDecisionTrace,traceRoom,traceBirth} from '../src/crawler/decisionTrace.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';

function trial(arm,side){
  const {guard,ally,game,advance}=practice();
  delete guard.reinforcementScreen;
  const actors=[guard,ally];
  startDecisionTrace(game,arm);
  traceRoom(game,0,5,{budget:5,waves:[{trigger:'entry',at:0,spawns:[]},{trigger:'time',at:1,spawns:actors}]},4);
  actors.forEach((e,i)=>traceBirth(game,0,1,e,actors,i));
  bindPlantedScreen(game,actors);
  for(let i=0;i<65;i++){
    advance(i>=7&&i<25?side:0);
    if(i>=7&&i<36)assert.deepEqual([guard.x,guard.y,guard.angle],[445,224,Math.PI]);
  }
  const wave=JSON.parse(JSON.stringify(readDecisionTrace(game))).rooms[0].waves[1];
  assert.equal(wave.actualCost,wave.reserve);
  assert.equal(wave.screen.guardId,guard.id);
  assert.equal(wave.screen.execution.allyId,ally.id);
  assert.equal(wave.screen.execution.blockTick,7);
  assert.equal(wave.screen.execution.releaseTick,37);
  assert.equal(wave.screen.execution.interruptionTick,undefined);
  assert.equal(wave.births.length,2);
  assert.ok(wave.attacks.every(a=>a.answers.length===0));
  return {hp:ally.hp,screen:wave.screen};
}

test('both arms share physical interception, fixed facing, release and a real Reed flank',()=>{
  for(const side of [0,1]){
    const result=trial('depth',side);
    assert.deepEqual(result,trial('adaptive',side));
    assert.deepEqual(result,trial('depth',side));
    assert.equal(result.hp,side?7.5:40);
  }
});

test('walls, depleted health and unsuitable partners cannot plant',()=>{
  for(const reason of ['wall','health','barbel']){
    const {game,guard,ally,advance}=practice();
    delete guard.reinforcementScreen;
    if(reason==='wall')game.walls=[{x:490,y:160,w:16,h:128}];
    if(reason==='health')game.player.hp=game.player.maxHp*.25;
    if(reason==='barbel')ally.kind='barbel';
    bindPlantedScreen(game,[guard,ally]);
    for(let i=0;i<12;i++)advance();
    assert.equal(guard.reinforcementScreen?.blockTick,undefined);
  }
});

test('stun and lost partner interrupt without release or extension',()=>{
  for(const reason of ['stun','loss']){
    const {guard,ally,advance}=practice();
    for(let i=0;i<8;i++)advance();
    if(reason==='stun')guard.stun=.3;
    else ally.hp=0;
    advance();
    assert.equal(guard.reinforcementScreen.interruptionTick,9);
    assert.equal(guard.reinforcementScreen.releaseTick,undefined);
  }
});

test('synthetic equal spend only, no selection implied',()=>{
  const cost=(...kinds)=>squadBudget(kinds.map(kind=>({kind,affix:null})));
  assert.equal(cost('warden','caster','mudskipper'),6);
  assert.equal(cost('warden','barbel','swarmling'),6);
});
test('both schedulers admit a synthetic six-cost native screen on the same tick',()=>{
  const pads=[{x:190,y:190},{x:200,y:80},{x:250,y:170}];
  const spawns=['warden','caster','mudskipper'].map((kind,i)=>({kind,affix:null,...pads[i]}));
  const plan={shell:'court',cover:0,walls:[],budget:8,target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
    waves:[{trigger:'entry',at:0,spawns:[{...spawns[0],x:390,y:120}],altPads:pads},{trigger:'time',at:12,spawns,altPads:pads}]};
  for(const arm of ['depth','adaptive']){
   const run=createStrip(1002,[{index:0,key:'fixture',plan:structuredClone(plan)}],{...matchedDecisionOptions(arm),plantedScreen:true,tide:false,memory:null,weapon:'reed'});
   const {game}=run;
   game.enemies[0].hp=0;
   for(let i=0;i<180&&!game.enemies.some(e=>e.kind==='caster');i++)stepStrip(run,{});
   const w=readDecisionTrace(game).rooms[0].waves[1];
   assert.equal(w.actualCost,6);
   assert.equal(w.reserve,6);
   assert.equal(w.decision.admittedCost,6);
   assert.equal(w.births.length,3);
   assert.equal(w.screen.execution.since,37);
   assert.equal(w.screen.guardId,w.births.find(b=>b.kind==='warden').enemyId);
   assert.equal(w.screen.execution.allyId,w.births.find(b=>b.kind==='caster').enemyId);
  }
});

test('same tick-14 sidestep escapes the planted lane while the legacy guard tracks it',()=>{
  for(const enabled of [false,true]){
    const {guard,ally,advance}=practice();
    if(!enabled)delete guard.reinforcementScreen.plantEnabled;
    for(let tick=1;tick<=54;tick++){
      advance(tick>14?1:0);
      if(tick===36)assert.equal(guard.y===224,enabled);
      if(tick<54)assert.equal(ally.hp,40);
    }
    assert.equal(ally.hp,enabled?7.5:40);
  }
});
