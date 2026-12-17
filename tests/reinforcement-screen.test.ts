import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_AI,screenAssignments } from '../src/crawler/enemies.ts';
import { createGame,spawnEnemy,DT } from '../src/crawler/simulation.ts';
import { spawnProjectile } from '../src/crawler/combat.ts';

function setup(){
  const game=createGame(1002);
  game.room='combat';game.walls=[];game.tick=480;game.time=game.tick*DT;
  game.liveKit=game.tacticalKit=game.renewedKit=game.combatPacingKit=game.coordinatedKit=game.simpleKit=true;
  Object.assign(game.player,{x:400,y:224,angle:0,build:{weapon:'fan',perks:{},item:null,maxHp:100}});
  const guard=spawnEnemy(game,{kind:'warden',x:560,y:300,affix:null});
  const ally=spawnEnemy(game,{kind:'caster',x:650,y:224,affix:null});
  guard.phase=ally.phase='idle'; guard.timer=ally.timer=0; guard.angle=Math.PI/2;
  const screen:NonNullable<typeof guard.reinforcementScreen>={allyId:ally.id,since:game.tick};
  guard.reinforcementScreen=screen;
  return {game,guard,ally,screen};
}
function tick(f:ReturnType<typeof setup>){
  f.game.tick++;f.game.time+=DT;f.game.events=[];
  ENEMY_AI.warden.update(f.game,f.guard);
}
function until(f:ReturnType<typeof setup>,condition:()=>boolean,max=170){
  for(let i=0;i<max&&!condition();i++)tick(f);
  assert(condition(),JSON.stringify(f.screen));
}

test('Warden physically interposes before recording its native shield screen',()=>{
  const f=setup();
  tick(f);
  assert.equal(f.screen.engagedTick,undefined);
  assert(f.guard.y<300&&300-f.guard.y<2);
  until(f,()=>f.screen.engagedTick!==undefined);
  assert(Math.abs(f.guard.y-224)<=13);
  assert(f.guard.x>472&&f.guard.x<f.ally.x-42);
  assert.equal(f.guard.phase,'idle');
  assert.equal(f.guard.hp,f.guard.maxHp);
  const shot=spawnProjectile(f.game,{x:490,y:224,vx:420,vy:0,life:.4,bounces:0,damage:12,owner:'player',motion:'shot',pierce:0,source:'fan'});
  assert.equal(ENEMY_AI.warden.onShot!(f.game,f.guard,shot),'block');
  shot.vx=-420;
  assert.equal(ENEMY_AI.warden.onShot!(f.game,f.guard,shot),'hit');
  assert(!screenAssignments(f.game).has(f.guard.id));
  until(f,()=>f.screen.leftTick!==undefined);
  assert.equal(f.screen.leftTick!-f.screen.engagedTick!,36);
  const original=f.screen.engagedTick;
  for(let i=0;i<180;i++)tick(f);
  assert.equal(f.screen.engagedTick,original);
});
test('does not start a screen at low player HP or with a dead or foreign ally',()=>{
  for(const reason of ['low','dead','foreign']){
    const f=setup();
    if(reason==='low')f.game.player.hp=25;
    else if(reason==='dead')f.ally.hp=0;
    else f.ally.homeChunk=12;
    tick(f);
    assert.equal(f.screen.leftTick,f.game.tick);
    assert.equal(f.screen.engagedTick,undefined);
  }
});
test('covered ally never credits a screen; named ally disappearing ends an active screen',()=>{
  const hidden=setup();
  hidden.game.walls=[{x:609,y:165,w:16,h:128}];
  for(let i=0;i<150;i++)tick(hidden);
  assert.equal(hidden.screen.engagedTick,undefined);
  assert(hidden.screen.leftTick!==undefined);
  const f=setup();
  until(f,()=>f.screen.engagedTick!==undefined);
  f.ally.hp=0;
  tick(f);
  assert.equal(f.screen.leftTick,f.game.tick);
});
test('dying Warden retires assigned screen without fabricating engagement',()=>{
  const f=setup();
  f.guard.hp=0;
  ENEMY_AI.warden.onDeath!(f.game,f.guard);
  assert.equal(f.screen.leftTick,f.game.tick);
  assert.equal(f.screen.engagedTick,undefined);
});
