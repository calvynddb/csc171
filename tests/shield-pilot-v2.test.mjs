import test from 'node:test';
import assert from 'node:assert/strict';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {chunkIndexAt,createStrip,stepStrip} from '../src/crawler/strip.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {approachWitness,observeV2,pilotDriver,prepareV2,verifyEvents,verifyV2} from '../scripts/shield-pilot-v2-core.mjs';

function court(){
  const seed=1004, player={x:265,y:224};
  const padA={x:449,y:248},padB={x:540,y:224};
  const opening={kind:'mudskipper',affix:null,x:670,y:100};
  const plan={shell:'court',cover:0,walls:[],budget:6,target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
    waves:[{trigger:'entry',at:0,spawns:[opening],altPads:[]},{trigger:'time',at:7.5,
      spawns:[{...padB,kind:'caster',affix:null},{...padA,kind:'warden',affix:null}],altPads:[padB,padA]}]};
  const options={...trialOptions('adaptive',{ordinaryLimit:8},seed,8),weapon:'lance'};
  for(const key of ['dominanceBudget','counterLearning','tacticalSquads','specialistSquads','pressurePacing',
    'reinforcementMoves','reinforcementFormations','executionPlan'])delete options[key];
  const run=createStrip(seed,[{index:0,key:'shield-controlled',plan}],options);
  const game=run.game,chunk=run.chunks[0];
  Object.assign(game.player,player);
  return {run,game,chunk,padA,padB};
}

function controlled(aware){
  const {run,game,chunk}=court();
  const obs=observeV2(()=>chunkIndexAt(game.player.y,true,run.chunks));
  let result;
  let witnessAtAdmission;
  shieldPilotHooks.set(game,{...obs,admit(draft){
    if(draft.family!=='screen')return true;
    witnessAtAdmission=approachWitness(game,chunk,draft.pads[draft.lead],{...draft.pads[draft.partner],kind:draft.spawns[draft.partner].kind});
    return !!witnessAtAdmission;
  },select(req){
    const {strict,reachable}=prepareV2(req,game,chunk);
    const vectors=[{sustain:1},{close:1},{},{}];
    const clones=vectors.map(s=>reachable(s));
    result=structuredClone({clones,strict:strict({sustain:1}),cost:squadBudget(req.start)});
    return clones[aware?0:2].selected;
  }});
  assert.equal(game.enemies.length,1);
  game.enemies[0].hp=0; // Fixture opens scheduler gate. All reserve pads, warning and births run live.
  let record;
  for(let i=0;i<250;i++){
    const ally=game.enemies.find(e=>e.id===record?.screen?.execution.allyId);
    stepStrip(run,ally?{fire:true,aimX:ally.x,aimY:ally.y}:{});
    record=run.researchReinforcement.records[0];
    if(record?.screen?.execution.engagedTick!==undefined)break;
  }
  assert(result,'scheduler did not evaluate reserve');
  assert(record?.screen?.execution.engagedTick!==undefined,JSON.stringify({result,record,player:game.player.hp,enemies:game.enemies.map(e=>({kind:e.kind,x:e.x,y:e.y,phase:e.phase,entry:e.entry}))}));
  const ally=game.enemies.find(e=>e.id===record.screen.execution.allyId);
  for(let i=0;i<43;i++)stepStrip(run,{aimX:ally.x,aimY:ally.y});
  obs.finish();
  return {result,record,contacts:obs.contacts,witnessAtAdmission};
}

test('production reserve warning, placement and native Warden approach work in both arms',()=>{
  const [aware,blind]=[controlled(true),controlled(false)];
  assert.deepEqual(aware.result,blind.result);
  const {clones,cost,strict}=aware.result;
  assert.equal(cost,5);
  assert.equal(strict.feasible.screen,0);
  assert.equal(new Set(clones.map(c=>c.evaluations)).size,1);
  assert.equal(clones[0].selected.family,'screen');
  assert.notEqual(clones[1].selected?.family,'screen');
  assert.deepEqual(clones[2],clones[3]);
  assert.equal(aware.witnessAtAdmission.kind,'walk');
  assert.equal(aware.record.binding.source,'selected');
  assert.equal(blind.record.binding.source,'incidental');
  for(const {record,contacts} of [aware,blind]){
    assert.equal(record.spawned.length,2);
    assert(record.admitAfterTick>record.announcedTick);
    assert.equal(record.firstSpawnTick,record.admitAfterTick);
    assert(record.screen.execution.engagedTick>record.binding.tick);
    const verified=verifyEvents(contacts,[record]);
    assert(verified.some(e=>e.verified),JSON.stringify({record,verified,contacts:contacts.map(c=>c.status)}));
    assert(verified.every(e=>e.observed===e.verified));
    const hit=contacts.find(c=>verifyV2(c,[record]));
    for(const altered of [
      {...hit,guardId:999},{...hit,allyId:999},{...hit,tick:hit.tick+37},{...hit,stopped:false},
      {...hit,motion:'shot',pierce:0},{...hit,actualAllyHitTick:hit.tick+1},
      {...hit,screenAtContact:{...hit.screenAtContact,leftTick:hit.tick}}
    ])assert(!verifyV2(altered,[record]));
    assert(!verifyV2(hit,[{...record,wave:2}]));
    assert(!verifyV2(hit,[record,record]));
  }
});

test('approach witness fails closed for a blocked path, low health and an out-of-time detour',()=>{
  const {game,chunk,padA,padB}=court();
  const ally={...padB,kind:'caster'};
  assert.equal(approachWitness(game,chunk,padA,ally)?.kind,'walk');
  assert.equal(approachWitness(game,chunk,{...padA,y:325},ally),undefined);
  game.walls.push({x:409,y:215,w:33,h:49});
  assert.equal(approachWitness(game,chunk,padA,ally),undefined);
  game.walls.pop();
  game.player.hp=game.player.maxHp*.25;
  assert.equal(approachWitness(game,chunk,padA,ally),undefined);
});

test('ordinary Lance input releases charged shots and only burst spends ready ticks waiting',()=>{
  const play=persona=>{
    const {run,game}=court(),policy=pilotDriver(persona);
    const enemy=game.enemies[0];
    Object.assign(enemy,{x:510,y:224,entry:undefined,phase:'idle',stun:60,hp:10000});
    for(let i=0;i<345;i++)stepStrip(run,policy.input(run));
    return policy.stats;
  };
  const sustain=play('sustain'),burst=play('burst');
  assert(sustain.shots>=3,JSON.stringify(sustain));
  assert(burst.shots>=2,JSON.stringify(burst));
  assert.equal(sustain.readyPause,0);
  assert(burst.completedPauses>=1&&burst.readyPause>=12,JSON.stringify(burst));
  assert(sustain.readyCharge>0&&burst.readyCharge>0);
});
