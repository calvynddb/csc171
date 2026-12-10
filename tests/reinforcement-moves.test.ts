import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_AI,reinforcementMoveAllowed } from '../src/crawler/enemies.ts';
import type { Kind } from '../src/crawler/content.ts';
import { createGame,spawnEnemy,DT } from '../src/crawler/simulation.ts';
import type { Enemy,ReinforcementMove } from '../src/crawler/simulation.ts';

function fixture(kind:Kind,move:ReinforcementMove['kind'],x:number,y:number){
  const game=createGame(1001);
  game.room='combat'; game.walls=[]; game.tick=480; game.time=game.tick*DT;
  game.liveKit=game.tacticalKit=game.renewedKit=game.combatPacingKit=game.warningCleanup=true;
  Object.assign(game.player,{x:400,y:224,angle:0,build:{weapon:'fan',perks:{},item:null,maxHp:100}});
  const e=spawnEnemy(game,{kind,x,y,affix:null});
  e.phase='idle';e.timer=0;e.scratch=-1;
  const response:ReinforcementMove={kind:move,stage:'pending',since:game.tick};
  e.reinforcementMove=response;
  return {game,e,response};
}
function tick(game:ReturnType<typeof createGame>,enemy:Enemy){
  game.tick++;game.time+=DT;game.events=[];
  ENEMY_AI[enemy.kind].update(game,enemy);
}
function until(game:ReturnType<typeof createGame>,enemy:Enemy,done:()=>boolean,max=250){
  for(let i=0;i<max&&!done();i++)tick(game,enemy);
  assert(done(),JSON.stringify(enemy.reinforcementMove));
}

test('Mudskipper bait steps away first; approach does not damage; normal warning and recovery follow',()=>{
  const {game,e,response}=fixture('mudskipper','baitClose',455,224);
  until(game,e,()=>response.stage==='windup');
  assert(e.x>475);assert(game.player.hp===100);
  assert.equal(e.phase,'telegraph');assert(e.timer>.25);
  assert(game.events.some(event=>event.type==='telegraph'&&event.tag==='mudskipper'));
  until(game,e,()=>response.stage==='recovered');
  assert(response.startedTick!<response.windupTick!&&response.windupTick!<response.releaseTick!&&response.releaseTick!<response.recoverTick!);
});
test('Lamprey can bait close even at the edge of its usual strike band',()=>{
  const {game,e,response}=fixture('lamprey','baitClose',483,224);
  until(game,e,()=>response.stage==='move');
  assert(response.x!>483&&e.x>483);assert.equal(response.releaseTick,undefined);
  until(game,e,()=>response.stage==='windup');
});
test('far pressure uses a diagonal approach, without translating into a hit or warning',()=>{
  const {game,e,response}=fixture('lamprey','flankFar',615,224);
  until(game,e,()=>response.stage==='move');
  assert(response.x!<615&&Math.abs(response.y!-224)>35);
  assert(e.x<615&&Math.abs(e.y-224)>0);
  assert.equal(response.windupTick,undefined);
  until(game,e,()=>response.stage==='windup');
});
test('angle shift uses a side path before native Caster windup and projectiles',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',570,224);
  until(game,e,()=>response.stage==='windup');
  assert(Math.abs(e.y-224)>45);
  assert.equal(game.projectiles.length,0);
  until(game,e,()=>response.stage==='released');
  assert(game.projectiles.length>0);
});
test('never starts a pressured counter below a quarter health while preserving native combat',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',570,224);
  game.player.hp=20;
  tick(game,e);
  assert.equal(response.stage,'aborted');assert.equal(response.reason,'interrupted');
  assert.equal(response.windupTick,undefined);assert.equal(e.phase,'telegraph');
});
test('a physical wall cannot be bypassed by a response move',()=>{
  const {game,e,response}=fixture('mudskipper','baitClose',455,224);
  game.walls=[{x:479,y:130,w:35,h:200}];
  for(let i=0;i<40;i++)tick(game,e);
  assert(e.x<479-10);
  assert.equal(response.startedTick,undefined);
  assert.equal(reinforcementMoveAllowed('siltMortar','baitClose'),false);
});
test('a response that finishes repositioning still waits for the shared attack slot',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',570,224);
  const blocker=spawnEnemy(game,{kind:'caster',x:220,y:200,affix:null});
  blocker.phase='active';
  until(game,e,()=>response.stage==='move'&&response.x===undefined);
  assert.equal(response.windupTick,undefined);
  blocker.phase='recover';
  until(game,e,()=>response.stage==='windup');
});
test('a Forge-interrupted native windup records an abort, not a release',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',570,224);
  until(game,e,()=>response.stage==='windup');
  e.phase='recover';e.timer=.5;
  tick(game,e);
  assert.equal(response.stage,'aborted');assert.equal(response.reason,'interrupted');
  assert.equal(response.releaseTick,undefined);
});
test('bait can step away even when already crowded without walking through the player',()=>{
  const {game,e,response}=fixture('lamprey','baitClose',422,224);
  until(game,e,()=>response.stage==='windup');
  assert(e.x>450);
});
test('health dropping after the native warning does not erase the announced attack',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',570,224);
  until(game,e,()=>response.stage==='windup');
  game.player.hp=15;
  until(game,e,()=>response.stage==='released');
  assert(response.releaseTick!>response.windupTick!);
});
test('a scripted sidestep stays inside a room and avoids its gate approach',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',565,370);
  game.arena={rooms:[{top:0,h:448}],bounds:{x:0,y:0,w:800,h:448},perimeter:[],solids:[]};
  Object.assign(game.player,{x:400,y:370,angle:-Math.PI/2});
  until(game,e,()=>response.stage==='move');
  assert(response.y!<370);
  assert(response.y!<448-33);
});
test('blocked response makes one shorter reroute without extending its original clock',()=>{
  const {game,e,response}=fixture('caster','shiftAngle',570,224);
  response.fallbackEnabled=true;
  until(game,e,()=>response.stage==='move');
  const first={x:response.x!,y:response.y!},started=response.startedTick;
  game.walls=[{x:first.x-11,y:first.y-11,w:22,h:22}];
  tick(game,e);
  assert.equal(response.fallback,'alternate-lane');
  assert.equal(response.retryUsed,true);
  assert.equal(response.startedTick,started);
  assert.equal(response.failedX,first.x);assert.equal(response.failedY,first.y);
  assert(Math.hypot(response.x!-e.x,response.y!-e.y)<40);
  assert.equal(response.windupTick,undefined);
  until(game,e,()=>response.stage==='windup');
  assert.equal(response.fallback,'alternate-lane');
});

function rejectedLane(f:ReturnType<typeof fixture>){
  f.response.fallbackEnabled=true;
  f.response.retryUsed=true;
  f.response.stage='move';f.response.startedTick=f.game.tick-66;
  f.response.x=f.e.x;f.response.y=f.e.y+50;
}

test('after a failed retry, a stationary native tell still genuinely warns, fires, and recovers',()=>{
  const f=fixture('caster','shiftAngle',570,224);
  rejectedLane(f);
  tick(f.game,f.e);
  assert.equal(f.e.y,224);assert.equal(f.response.stage,'windup');
  assert.equal(f.response.fallback,'standing-tell');assert.equal(f.response.fallbackTick,f.game.tick);
  assert.equal(f.game.projectiles.length,0);
  assert(f.game.events.some(event=>event.type==='telegraph'&&event.tag==='caster'));
  until(f.game,f.e,()=>f.response.stage==='recovered');
  assert(f.response.releaseTick!>f.response.windupTick!);
});

test('stationary fallback never commits without sight, a slot, or healthy player',()=>{
  for(const reason of ['occluded','slot','pressure']){
    const f=fixture('caster','shiftAngle',570,224);
    rejectedLane(f);
    if(reason==='occluded')f.game.walls=[{x:474,y:180,w:16,h:90}];
    if(reason==='slot'){
      const blocker=spawnEnemy(f.game,{kind:'caster',x:210,y:200,affix:null});
      blocker.phase='active';
    }
    if(reason==='pressure')f.game.player.hp=25;
    tick(f.game,f.e);
    assert.equal(f.response.stage,'aborted',reason);
    assert.equal(f.response.fallback,undefined,reason);
    assert.equal(f.response.windupTick,undefined,reason);
    assert.equal(f.response.releaseTick,undefined,reason);
  }
});
