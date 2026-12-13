import test from 'node:test';
import assert from 'node:assert/strict';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStrip,stepStrip,stripHash} from '../src/crawler/strip.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {makeSearch,measure,policy,verifyWave,watch} from '../scripts/counter-benchmark-core.mjs';
import {placementPreference} from '../scripts/counter-benchmark-placement.mjs';

function court(family){
  const seed=1004;
  const a={x:555,y:224}, b={x:165,y:224};
  const roster=[{...a,kind:family==='bait'?'barbel':'harrier',affix:null},{...b,kind:'caster',affix:null}];
  const opening={kind:'mudskipper',affix:null,x:670,y:100};
  const plan={shell:'court',cover:0,walls:[],budget:squadBudget([opening,...roster]),
    target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
    waves:[{trigger:'entry',at:0,spawns:[opening],altPads:[]},{trigger:'time',at:7.5,spawns:roster,altPads:[a,b]}]};
  const options={...trialOptions('adaptive',{ordinaryLimit:8},seed,8),weapon:'reed'};
  for(const key of ['dominanceBudget','counterLearning','tacticalSquads','specialistSquads','pressurePacing',
    'reinforcementMoves','reinforcementFormations','executionPlan'])delete options[key];
  const run=createStrip(seed,[{index:0,key:'counter-controlled',plan}],options);
  Object.assign(run.game.player,{x:365,y:224});
  return run;
}

function controlled(family,aware,chase=true){
  const run=court(family), {game}=run, obs=watch();
  let clones,record;
  shieldPilotHooks.set(game,{...obs,select(request){
    const score=makeSearch(request);
    clones=[score({close:1}),score({sustain:1}),score({}),score({})];
    return aware?clones[family==='bait'?0:1].selected:undefined;
  }});
  game.enemies[0].hp=0; // Open the scheduler gate only in this controlled fixture.
  for(let i=0;i<395;i++){
    const a=record?.squad?.actions?.[0]??record?.incidental?.actions?.[0];
    const enemy=game.enemies.find(e=>e.id===a?.actorId);
    const pursuing=family==='bait'&&chase&&enemy&&a.execution.reachedTick!==undefined&&a.execution.windupTick===undefined;
    const adjust=family==='crossfire'&&i>=50&&i<76;
    stepStrip(run,{moveX:adjust?1:pursuing?Math.sign(enemy.x-game.player.x):0,moveY:pursuing?Math.sign(enemy.y-game.player.y):0});
    record=run.researchReinforcement.records[0];
  }
  const wave=readDecisionTrace(game).rooms[0].waves[1];
  return {clones,record,wave,frames:obs.frames,hash:stripHash(run),event:verifyWave(record,wave,obs.frames)};
}

test('native reserve placements qualify Bait and Crossfire with equal evaluations and masked control',()=>{
  for(const family of ['bait','crossfire']){
    const aware=controlled(family,true),blind=controlled(family,false);
    assert(aware.clones,JSON.stringify(aware.record));
    const [close,sustain,maskedA,maskedB]=aware.clones;
    assert.equal(new Set(aware.clones.map(c=>c.evaluations)).size,1);
    assert.deepEqual(maskedA,maskedB);
    assert.equal((family==='bait'?close:sustain).selected?.family,family);
    assert.notEqual((family==='bait'?sustain:close).selected?.family,family);
    assert.equal(aware.record.binding?.source,'selected');
    assert.equal(blind.record.binding?.source,'incidental');
    assert.equal(aware.wave.actualCost,blind.wave.actualCost);
    assert(aware.record.admitAfterTick>aware.record.announcedTick);
    assert.deepEqual(aware,controlled(family,true));
  }
});

test('passive verifier credits ordinary native action and rejects missing release or interrupted response',()=>{
  for(const family of ['bait','crossfire']){
    for(const aware of [true,false]){
      const {event,record,wave,frames}=controlled(family,aware);
      assert.equal(event.status,'verified',JSON.stringify({event,record,attacks:wave.attacks}));
      assert.equal(event.family,family);
      assert.notEqual(verifyWave(record,wave,{}).status,'verified');
      assert.notEqual(verifyWave(record,{...wave,attacks:[]},frames).status,'verified');
    }
  }
  assert.notEqual(controlled('bait',true,false).event.status,'verified');
});

test('ordinary policies separate distance and sustained fire before proceeding',()=>{
  for(const style of ['sustain','close']){
    const run=court('bait'), drive=policy(style+'-stay');
    const e=run.game.enemies[0];
    Object.assign(e,{x:535,y:224,entry:undefined,phase:'idle',stun:60,hp:10000});
    for(let i=0;i<300;i++)stepStrip(run,drive.input(run));
    const observed=measure(drive.evidence(run.game.tick,0));
    assert.equal(observed[style==='close'?'bait':'crossfire'],true,JSON.stringify({style,observed,totals:drive.totals}));
  }
});

test('forecast prefers an existing safe pair without changing the eligible roster or masked control',()=>{
  const run=court('crossfire');
  Object.assign(run.game.player,{vx:-80,vy:0});
  const near={x:165,y:224},far={x:115,y:224},mate={x:565,y:224};
  const start=[{...near,kind:'harrier',affix:null},{...mate,kind:'caster',affix:null}];
  const request={room:0,start,maxBodies:2,player:{x:365,y:224},place(spawns,roles,accepts){
    return [[near,mate],[far,mate]].map(p=>roles.lead===0?p:[...p].reverse()).find(accepts);
  }};
  const baseline=makeSearch(request)({sustain:1});
  const preferred=makeSearch(request,placementPreference(run,request));
  const revised=preferred({sustain:1});
  assert.deepEqual(baseline.selected.pads,[near,mate]);
  assert.deepEqual(revised.selected.pads,[far,mate]);
  assert.equal(revised.selected.forecastStable,true);
  assert.deepEqual(revised.feasible,baseline.feasible);
  assert.equal(revised.evaluations,baseline.evaluations);
  assert.deepEqual(preferred({}),preferred({}));
  assert.equal(run.game.player.x,365);
  const noAlternative={...request,place(_spawns,_roles,accepts){return accepts([near,mate])?[near,mate]:undefined;}};
  const fallback=makeSearch(noAlternative,placementPreference(run,noAlternative))({sustain:1});
  assert.deepEqual(fallback.selected.pads,[near,mate]);
  assert.equal(fallback.selected.forecastStable,undefined);
});
