import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyInterception} from '../scripts/shield-pilot-verify.mjs';
import {prepareSelection,shotObserver} from '../scripts/shield-pilot-core.mjs';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {advanceProjectiles,spawnProjectile} from '../src/crawler/combat.ts';
import {createGame,spawnEnemy} from '../src/crawler/simulation.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';

test('cloned position and equal-budget fixed search isolate tactic evidence',()=>{
  const start=['caster','harrier','barbel'].map(kind=>({x:0,y:0,kind,affix:null}));
  const request={start,player:{x:0,y:0},maxBodies:3,place(roster,roles,accept){
    const pads=roster.map(()=>({x:150,y:150}));
    pads[roles.lead]={x:90,y:0};
    pads[roles.partner]=roles.family==='screen'?{x:150,y:0}:{x:0,y:150};
    return accept(pads)?pads:undefined;
  }};
  const select=prepareSelection(request);
  const sustained=select({sustain:1}),close=select({close:1}),blindA=select(),blindB=select();
  assert.equal(new Set([sustained,close,blindA,blindB].map(row=>row.evaluations)).size,1);
  assert(sustained.feasible.screen>0);
  assert.equal(sustained.selected.family,'screen');
  assert.equal(close.selected.family,'bait');
  assert.equal(squadBudget(sustained.selected.spawns),squadBudget(start));
  assert.equal(squadBudget(close.selected.spawns),squadBudget(start));
  assert.deepEqual(blindA,blindB);
  assert.equal(blindA.selected,undefined);
});

function fixture({blocked=true,allyY=224,wall=false,intervening=false,motion='pierce',life=.4,move=false}={}){
  const game=createGame(1001);
  game.room='combat';
  game.walls=wall?[{x:535,y:205,w:10,h:38}]:[];
  game.tick=480;
  game.liveKit=game.simpleKit=true;
  const guard=spawnEnemy(game,{kind:'warden',x:500,y:224,affix:null},undefined,2);
  const ally=spawnEnemy(game,{kind:'caster',x:565,y:allyY,affix:null},undefined,2);
  guard.phase=ally.phase='idle';
  guard.angle=blocked?Math.PI:0;
  guard.reinforcementScreen={allyId:ally.id,since:480,engagedTick:480,plantEnabled:true};
  if(intervening){
    const rival=spawnEnemy(game,{kind:'mirrorCrab',x:530,y:224,affix:null},undefined,2);
    rival.phase='idle';
    rival.angle=Math.PI;
  }
  const obs=shotObserver(()=>2);
  shieldPilotHooks.set(game,{...obs,select:()=>undefined});
  const hp=ally.hp;
  const shot=spawnProjectile(game,{x:480,y:224,vx:900,vy:0,life,bounces:0,damage:12,owner:'player',motion,pierce:0,source:'lance'});
  for(let i=0;i<14;i++){
    game.tick++;
    if(move&&i===2)ally.y=224;
    advanceProjectiles(game);
  }
  obs.finish();
  return {obs,shot,lost:hp-ally.hp};
}

test('stopped piercing shot would hit its ally with only native block suppressed',()=>{
  const withShield=fixture(),flippedGuard=fixture({blocked:false});
  const hit=withShield.obs.contacts[0];
  assert.equal(withShield.lost,0);
  assert(hit.stopped);
  assert.equal(hit.status,'protected-hit');
  assert(hit.frames.length>0);
  assert(verifyInterception(JSON.parse(JSON.stringify(hit))));
  assert(!verifyInterception({...hit,stopped:false}));
  assert(!verifyInterception({...hit,frames:hit.frames.slice(1)}));
  assert(flippedGuard.lost>0);
});

test('miss, solid wall, other actor, and expiry earn no counter credit',()=>{
  for(const [config,status] of [
    [{allyY:280,life:.18},'expired'],[{wall:true},'wall'],[{intervening:true},'unverifiable'],[{life:.04},'expired']
  ]){
    const row=fixture(config).obs.contacts[0];
    assert.equal(row.status,status);
    assert(!verifyInterception({...row,status:'protected-hit'}));
    if(config.intervening)assert(row.frames.some(frame=>frame.result.status==='other-actor'));
  }
});

test('a nonpiercing shot still hits guard body with shielding suppressed',()=>{
  assert.equal(fixture({motion:'shot'}).obs.contacts[0].status,'guard-body');
  assert.equal(fixture({blocked:false,motion:'shot'}).lost,0);
});

test('continues to sample the actual moving ally and tracks continuing shots separately',()=>{
  const a=fixture({move:true,allyY:260}),b=fixture({move:true,allyY:260,blocked:false});
  assert.equal(a.obs.contacts[0].status,'protected-hit');
  assert(b.lost>0);
  assert(verifyInterception(a.obs.contacts[0]));
  const c=fixture({motion:'boomerang'});
  assert.equal(c.obs.contacts[0].status,'continued');
  assert(c.obs.contacts[0].actualAllyHitTick);
  assert(c.lost>0);
  assert(!verifyInterception(c.obs.contacts[0]));
});
