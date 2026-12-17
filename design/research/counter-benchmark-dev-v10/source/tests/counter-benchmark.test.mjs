import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStrip,stepStrip,stripHash} from '../src/crawler/strip.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {squadBudget,stageSingleReinforcement} from '../src/crawler/singleReinforcement.ts';
import {barbelReach} from '../src/crawler/enemies.ts';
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

function controlled(family,aware,answer='chase',baitReentry=false,harrierReacquire=false,reserveCoordinationV6=false,reserveCoordinationV7=false){
  const run=court(family), {game}=run, obs=watch();
  let clones,record,displaced,atRecheck;
  shieldPilotHooks.set(game,{...obs,...(baitReentry?{baitReentry:true}:{}),...(harrierReacquire?{harrierReacquire:true}:{}),
    reserveCoordinationV7,...(reserveCoordinationV6?{reserveCoordinationV6:true}:{}),select(request){
    const score=makeSearch(request,undefined,reserveCoordinationV7,true);
    clones=[score({close:1}),score({sustain:1}),score({}),score({})];
    return aware?clones[family==='bait'?0:1].selected:undefined;
  }});
  game.enemies[0].hp=0; // Open the scheduler gate only in this controlled fixture.
  for(let i=0;i<395;i++){
    const a=record?.squad?.actions?.[0]??record?.incidental?.actions?.[0];
    const enemy=game.enemies.find(e=>e.id===a?.actorId);
    if(answer==='lose-lane'&&!displaced&&enemy&&a.execution.startedTick!==undefined){
      Object.assign(game.player,{x:enemy.x-300,y:enemy.y,vx:0,vy:0});
      displaced=game.tick;
    }
    if(enemy&&game.tick===a.execution.reachedTick+20)atRecheck={x:enemy.x,y:enemy.y};
    const reacting=family==='bait'&&answer!=='hold'&&enemy&&a.execution.reachedTick!==undefined&&a.execution.windupTick===undefined;
    const direction=answer==='leave'?-1:1;
    const adjust=family==='crossfire'&&i>=50&&i<76;
    stepStrip(run,{moveX:adjust?1:reacting?direction*Math.sign(enemy.x-game.player.x):0,
      moveY:reacting?direction*Math.sign(enemy.y-game.player.y):0});
    record=run.researchReinforcement.records[0];
  }
  const wave=readDecisionTrace(game).rooms[0].waves[1];
  return {clones,record,wave,atRecheck,frames:obs.frames,hash:stripHash(run),event:verifyWave(record,wave,obs.frames)};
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

test('V6 protects a starved reserve without changing the opening, wave count or pad cap',()=>{
  const run=court('bait');
  const base=structuredClone(run.chunks[0].plan);
  base.waves[1].spawns[1].kind='lamprey';
  base.budget=squadBudget(base.waves.flatMap(w=>w.spawns));
  const stage=(cap,revised)=>stageSingleReinforcement(base,run.game.player.build,0,cap,0,revised);
  const old=stage(2,false),revised=stage(2,true);
  assert.equal(squadBudget(old.waves[1].spawns),4);
  assert.equal(squadBudget(revised.waves[1].spawns),6);
  assert.equal(revised.budget,old.budget+2);
  assert.deepEqual(revised.waves[0],old.waves[0]);
  assert.deepEqual(revised.waves[1].altPads,old.waves[1].altPads);
  assert.equal(revised.waves.length,2);
  assert.equal(revised.waves[1].spawns.length,2);
  assert.deepEqual(stage(1,true),stage(1,false));
});

test('V6 reach and waiting-partner motion stay scoped and a retreat still denies the feint',()=>{
  const role={kind:'baitClose',squad:'feint',stage:'move',since:0,reserveCoordinationV6:true};
  assert.equal(barbelReach({reinforcementMove:role}),88);
  assert.equal(barbelReach({reinforcementMove:{...role,stage:'aborted'}}),70);
  assert.equal(barbelReach({reinforcementMove:{...role,reserveCoordinationV6:undefined}}),70);
  for(const aware of [true,false]){
    const revised=controlled('bait',aware,'hold',true,true,true);
    const [lead,mate]=(revised.record.squad??revised.record.incidental).actions.map(x=>x.execution);
    assert.equal(revised.event.status,'verified');
    assert(mate.prepositionTick<lead.releaseTick,JSON.stringify({lead,mate}));
    assert(mate.windupTick>=lead.releaseTick);
    const retreat=controlled('bait',aware,'leave',true,true,true);
    assert.notEqual(retreat.event.status,'verified');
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
  assert.notEqual(controlled('bait',true,'hold').event.status,'verified');
});

test('Bait can re-enter ordinary reach within its own window and an ordinary retreat still denies it',()=>{
  for(const aware of [true,false]){
    const {event,record}=controlled('bait',aware,'hold',true);
    const [{execution:feint}]=(record.squad??record.incidental).actions;
    assert.equal(event.status,'verified',JSON.stringify({event,feint}));
    assert(feint.pursuitTick>=feint.reachedTick+12);
    assert(feint.windupTick<feint.reachedTick+27);
    const denied=controlled('bait',aware,'leave',true);
    assert.notEqual(denied.event.status,'verified');
  }
});

test('Crossfire Harrier may resume ordinary movement after losing its firing lane in either arm',()=>{
  for(const aware of [true,false]){
    const original=controlled('crossfire',aware,'lose-lane');
    const updated=controlled('crossfire',aware,'lose-lane',false,true);
    const lead=({record})=>(record.squad??record.incidental).actions[0].execution;
    assert.equal(lead(original).pursuitTick,undefined);
    const e=lead(updated);
    assert(e.pursuitTick>=e.reachedTick&&e.pursuitTick<e.reachedTick+36,JSON.stringify(e));
    assert(original.atRecheck && updated.atRecheck);
    assert(Math.hypot(original.atRecheck.x-updated.atRecheck.x,original.atRecheck.y-updated.atRecheck.y)>5);
    if(e.windupTick!==undefined)assert(e.windupTick<e.readyTick+175,JSON.stringify(e));
    else assert(e.abortTick<=e.readyTick+175,JSON.stringify(e));
    assert.equal(updated.wave.actualCost,original.wave.actualCost);
  }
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

test('one fresh native reseat keeps the roster and warning, and cannot bypass clearance or pressure',()=>{
  for(const scenario of ['reseated','no-legal-pads','pressure','disabled']){
    const run=court('crossfire'), {game}=run, attempts=[];
    if(scenario!=='no-legal-pads')run.chunks[0].plan.waves[1].altPads.push({x:660,y:224});
    shieldPilotHooks.set(game,{
      select(request){return makeSearch(request)({sustain:1}).selected;},
      ...(scenario==='disabled'?{}:{reseat(attempt){attempts.push(structuredClone(attempt));}}),
    });
    game.enemies[0].hp=0;
    stepStrip(run,{});
    const decision=run.researchReinforcement.records[0], original=structuredClone(decision.squad.pads);
    const due=decision.admitAfterTick, announced=decision.announcedTick;
    assert(original.some(p=>p.x===555),JSON.stringify(original));
    game.player.x=440;
    if(scenario==='pressure')game.player.hp=1;
    while(game.tick<due)stepStrip(run,{});
    assert.equal(decision.announcedTick,announced);
    assert.equal(decision.admitAfterTick,due);
    assert.deepEqual(attempts.map(a=>a.outcome),scenario==='disabled'?[]:[scenario]);
    assert.equal(readDecisionTrace(game).rooms[0].waves[1].reserve,squadBudget(decision.squad.spawns));
    if(scenario==='reseated'){
      assert.equal(decision.firstSpawnTick,due);
      assert.equal(decision.binding.status,'bound');
      assert.deepEqual(decision.spawned.map(s=>s.kind),decision.squad.spawns.map(s=>s.kind));
      assert(attempts[0].replacement.some(p=>p.x===660));
      assert(decision.spawned.every(e=>Math.hypot(e.x-game.player.x,e.y-game.player.y)>=180));
    } else {
      assert.deepEqual(decision.squad.pads,original);
      assert.equal(decision.firstSpawnTick,undefined);
      for(let i=0;i<5;i++)stepStrip(run,{});
      assert.equal(attempts.length,scenario==='disabled'?0:1);
    }
  }
});

test('V7 repacks a fragmented reserve with the same cost, candidates, and authored role protections',()=>{
  const start=['mudskipper','swarmling','mudskipper','barbel'].map(kind=>({kind,affix:null}));
  const request={start,player:{x:0,y:0},maxBodies:4,place:()=>[{x:-200,y:0},{x:200,y:0}]};
  assert.equal(squadBudget(start),6);
  const search=makeSearch(request,undefined,true);
  const a=search({sustain:1}),b=search({});
  assert.equal(a.selected.family,'crossfire');
  assert.equal(squadBudget(a.selected.spawns),6);
  assert.equal(a.evaluations,b.evaluations);
  assert.equal(b.selected,undefined);
  for(const change of [{maxBodies:1},{place:()=>undefined},{start:start.map(s=>({...s,intent:'static'}))}]){
    assert.equal(makeSearch({...request,...change},undefined,true)({sustain:1}).selected,undefined);
  }
});

test('V7 still requires actual joint attacks, allows incidental action and preserves retreat',()=>{
  for(const aware of [false,true]){
    for(const family of ['bait','crossfire']){
      const r=controlled(family,aware,'chase',true,true,true,true);
      assert.equal(r.event.status,'verified',JSON.stringify([family,aware,r.event]));
      assert.equal(r.record.binding.source,aware?'selected':'incidental');
      assert.ok(r.record.announcedTick<r.record.firstSpawnTick);
    }
    assert.notEqual(controlled('bait',aware,'leave',true,true,true,true).event.status,'verified');
  }
});

test('archived V6 trace distinguishes support death, lost range and a killed lead before recovery',()=>{
  const replay=JSON.parse(readFileSync('design/research/counter-benchmark-v6-replay.json','utf8').replace(/^\uFEFF/,''));
  for(const [seed,tick,reason] of [[1008,3931,'death'],[1017,3173,'out-of-range'],[1024,7156,'death'],[1024,7157,'lead-lost']]){
    const e=replay.find(x=>x.seed===seed).events.find(x=>x.tick===tick&&x.reason===reason);
    assert.ok(e&&e.los!==undefined&&Array.isArray(e.slots));
    if(reason==='death')assert.ok(e.hp<=0);
    if(reason==='out-of-range')assert.ok(e.range>100);
  }
});
