import {ENEMY_AI} from '../src/crawler/enemies.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame,equipWeapon,spawnEnemy} from '../src/crawler/simulation.ts';
import {spawnProjectile} from '../src/crawler/combat.ts';
import type {RelicId} from '../src/crawler/relicCatalog.ts';
import {aimAtRelicDecoy,notePlayerRelicSourceDefeated,notePlayerRelicWeaponHit,onPlayerRelicDodge,playerRelicIncoming,playerRelicWeaponDamage,shellStopsShot,stepPlayerRelics,syncPlayerRelicRoom,witnessBreaksGuard} from '../src/crawler/playerRelics.ts';

function setup(...relics:RelicId[]) {
  const g=createGame(171);
  g.relicKit=true;g.walls=[];equipWeapon(g,'reed');g.player.build!.relics=relics;
  Object.assign(g.player,{x:400,y:300,angle:0,dodgeX:1,dodgeY:0,dodgeTime:.18});
  return g;
}
const enemy=(g:ReturnType<typeof setup>,x=475,y=300)=>spawnEnemy(g,{kind:'mudskipper',x,y});
const shot=(g:ReturnType<typeof setup>,hostile=false)=>spawnProjectile(g,{
  x:500,y:300,vx:-100,vy:0,life:1,bounces:0,damage:10,owner:hostile?'enemy':'player',source:hostile?'mudskipper':'reed',motion:'shot',pierce:0,
});
const noDebt=()=>assert.fail('Unexpected debt');

test('Anchor Step returns only along an open player-radius route and does not persist across a room boundary',()=>{
  const g=setup('anchorStep');
  onPlayerRelicDodge(g,g.player);
  g.player.x=460;
  onPlayerRelicDodge(g,g.player);
  assert.equal(g.player.x,400);
  assert.equal(g.player.dodgeX,0);
  onPlayerRelicDodge(g,g.player);
  g.walls=[{x:420,y:270,w:10,h:66}];g.player.x=460;
  onPlayerRelicDodge(g,g.player);
  assert.equal(g.player.x,460);
  syncPlayerRelicRoom(g,17);
  assert.equal(g.playerRelics!.anchor,undefined);
});

test('False Footfall records one sharp sprint turn and redirects only the first visible wind-up',()=>{
  const g=setup('falseFootfall');g.player.dodgeTime=0;
  g.player.x=404;stepPlayerRelics(g,{x:400,y:300},true,noDebt);
  g.player.y=304;stepPlayerRelics(g,{x:404,y:300},true,noDebt);
  const a=enemy(g),b=enemy(g,480);
  a.phase=b.phase='telegraph';a.lock=b.lock=.3;
  aimAtRelicDecoy(g,a,'idle');aimAtRelicDecoy(g,b,'idle');
  assert.deepEqual([a.aimX,a.aimY,a.lock],[404,300,0]);
  assert.equal(b.lock,.3);
  assert.equal(g.playerRelics!.decoy,undefined);
});

test('Wake Gate requires a sideways crossing, consumes the wake and grants a short evading sidestep',()=>{
  const g=setup('wakeGate');g.player.dodgeTime=0;
  for(let i=0;i<18;i++) {const before={...g.player};g.player.x+=4;stepPlayerRelics(g,before,true,noDebt);}
  assert.ok(g.playerRelics!.wake);
  g.player.x=435;g.player.y=304;
  stepPlayerRelics(g,{x:435,y:296},false,noDebt);
  assert.equal(g.playerRelics!.wake,undefined);
  assert.ok(Math.abs(g.player.y-333)<1e-6);
  assert.equal(g.player.invulnerable,.12);
});

test('Low Door shortens the dodge and clips recovery only on its first ordinary enemy contact',()=>{
  const g=setup('lowDoor');
  enemy(g,420);g.player.dodgeCooldown=1;
  onPlayerRelicDodge(g,g.player);
  assert.equal(g.player.dodgeTime,.10);
  stepPlayerRelics(g,{x:397,y:300},false,noDebt);
  assert.equal(g.player.dodgeCooldown,.84);
  stepPlayerRelics(g,{x:397,y:300},false,noDebt);
  assert.equal(g.player.dodgeCooldown,.84);
});

test('Last Measure requires an imminent threat, survives non-weapon damage, and boosts only one weapon hit',()=>{
  const g=setup('lastMeasure');
  const e=enemy(g,460);e.angle=Math.PI;e.phase='telegraph';e.timer=.2;
  onPlayerRelicDodge(g,g.player);
  const projectile=shot(g);
  assert.equal(playerRelicWeaponDamage(g,e,null,20),20);
  assert.equal(playerRelicWeaponDamage(g,e,projectile,20),29);
  assert.equal(playerRelicWeaponDamage(g,e,projectile,20),20);
});

test('Witness Mark cannot recycle the marking shot and guard breaks only in the active window',()=>{
  const g=setup('witnessMark');
  const e=enemy(g);e.phase='telegraph';
  const first=shot(g),second=shot(g);
  notePlayerRelicWeaponHit(g,e,first);
  assert.equal(witnessBreaksGuard(g,e,second),false);
  e.phase='active';
  assert.equal(witnessBreaksGuard(g,e,first),false);
  assert.equal(witnessBreaksGuard(g,e,second),true);
  assert.equal(witnessBreaksGuard(g,e,second),false);
});

test('Borrowed Shell handles frontal hits, respects closer collisions, and resets per room',()=>{
  const g=setup('borrowedShell');
  assert.equal(playerRelicIncoming(g,8,'projectile',{x:350,y:300}),8);
  assert.equal(g.playerRelics!.shell,undefined);
  assert.equal(playerRelicIncoming(g,8,'projectile',{x:450,y:300}),8);
  const projectile=shot(g,true);
  assert.equal(shellStopsShot(g,projectile,-100,0,.3),false);
  assert.equal(shellStopsShot(g,projectile,-100,0,1),true);
  assert.equal(shellStopsShot(g,projectile,-100,0,1),false);
  playerRelicIncoming(g,8,'projectile',{x:450,y:300});
  assert.equal(g.playerRelics!.shell,undefined);
  syncPlayerRelicRoom(g,17);
  playerRelicIncoming(g,8,'projectile',{x:450,y:300});
  assert.ok(g.playerRelics!.shell);
});

test('Debt Lantern only cancels for its exact source, settles across rooms, and rearms in a new room',()=>{
  const g=setup('debtLantern');
  const a=enemy(g,480),b=enemy(g,445);
  assert.equal(playerRelicIncoming(g,12,'projectile',undefined,a.id),0);
  b.hp=0;notePlayerRelicSourceDefeated(g,b);
  assert.equal(g.playerRelics!.debt?.enemyId,a.id);
  syncPlayerRelicRoom(g,17);
  g.tick=141;
  const paid:[number,string][]=[];
  stepPlayerRelics(g,g.player,false,(amount,kind)=>paid.push([amount,kind]));
  assert.deepEqual(paid,[[12,'projectile']]);
  assert.equal(playerRelicIncoming(g,13,a.kind,a,a.id),0);
  a.hp=0;notePlayerRelicSourceDefeated(g,a);
  assert.equal(g.playerRelics!.debt,undefined);
  assert.equal(playerRelicIncoming(g,12,'zone'),12);
});

test('Legacy games do not allocate relic state or change damage',()=>{
  const g=setup('debtLantern','anchorStep');
  delete g.relicKit;
  onPlayerRelicDodge(g,g.player);
  assert.equal(playerRelicIncoming(g,12,'zone'),12);
  assert.equal(g.playerRelics,undefined);
});


test('Witness Mark pierces a Mirror Crab without triggering its reflect wind-up',()=>{
  const g=setup('witnessMark');
  const e=spawnEnemy(g,{kind:'mirrorCrab',x:440,y:300});
  e.angle=0;e.phase='telegraph';
  notePlayerRelicWeaponHit(g,e,shot(g));
  e.phase='active';
  const strike=shot(g);
  assert.equal(ENEMY_AI[e.kind].onShot!(g,e,strike),'hit');
  assert.equal(e.phase,'active');
  assert.ok(strike.life>0);
  assert.equal(ENEMY_AI[e.kind].onShot!(g,e,shot(g)),'reflect');
});
test('Anchor Step has no mutable alias to the player and preserves its movement even under a short hop',()=>{
  const g=setup('anchorStep','lowDoor');
  onPlayerRelicDodge(g,g.player);
  g.player.x=435;g.player.y=320;
  onPlayerRelicDodge(g,g.player);
  assert.ok(Math.abs(g.player.x-400)<1e-6 && Math.abs(g.player.y-300)<1e-6);
});