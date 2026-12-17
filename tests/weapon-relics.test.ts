import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import type { Enemy } from '../src/crawler/simulation.ts';
import type { Projectile } from '../src/crawler/combat.ts';
import type { Build } from '../src/crawler/content.ts';
import { applyWeaponRelicHit, reduceWeaponRelicDamage, stepWeaponRelics } from '../src/crawler/weaponRelics.ts';

type Relic = NonNullable<Build['relics']>[number];
function fixture(relic:Relic) {
  const game=createGame(1001);
  game.relicKit=true;
  game.player.build={weapon:'reed',perks:{},item:null,relics:[relic]};
  game.player.x=400; game.player.y=300; game.player.angle=0;
  const enemy=(x=460,y=300)=>spawnEnemy(game,{kind:'mudskipper',x,y} as Parameters<typeof spawnEnemy>[1]);
  const p:Projectile={x:460,y:300,id:7,vx:200,vy:0,life:1,bounces:0,bounced:false,damage:4,owner:'player',source:'reed',motion:'shot',pierce:0,hitIds:[]};
  const tick=(sprinting=false,n=1)=>{for(let i=0;i<n;i++) {game.tick++;stepWeaponRelics(game,sprinting,(target,amount)=>{target.hp-=amount;});}};
  const hit=(e:Enemy,shot:Projectile|null=p)=>{e.hp-=4;applyWeaponRelicHit(game,e,shot,4);};
  return {game,enemy,p,tick,hit};
}

test('Undertone stuns only near other enemies on a fresh weapon hit, never pool/relic damage',()=>{
  const {game,enemy,hit}=fixture('undertone'), a=enemy(), near=enemy(485), far=enemy(540);
  hit(a,null);
  assert.equal(near.stun,0);
  a.hp=a.maxHp;
  hit(a);
  assert.equal(a.stun,0);
  assert.equal(near.stun,0.12);
  assert.equal(far.stun,0);
  near.stun=0; a.hp=a.maxHp; hit(a);
  assert.equal(near.stun,0);
  delete game.relicKit;
  hit(near);
  assert.equal(a.stun,0);
});

test('Sidelong honors strafe side, a solid wall, and anchoring',()=>{
  const {game,enemy,hit,tick}=fixture('sidelong'), a=enemy();
  game.player.vy=-120;
  hit(a);
  assert.equal(a.y,284);
  tick(false,23);
  game.walls=[{x:430,y:260,w:70,h:6}];
  hit(a);
  assert.ok(a.y>=266);
  tick(false,23);
  a.affix='anchored'; const old=a.y;
  hit(a);
  assert.equal(a.y,old);
});

test('Tailbeat refunds dodge once inside a real sprint-exit window',()=>{
  const {game,enemy,hit,tick}=fixture('tailbeat'), a=enemy();
  game.player.vx=215; game.player.dodgeCooldown=0.8;
  tick(true); hit(a); assert.equal(game.player.dodgeCooldown,0.8);
  tick(false); hit(a);
  assert.ok(Math.abs(game.player.dodgeCooldown-0.53)<1e-8);
  hit(a); assert.ok(Math.abs(game.player.dodgeCooldown-0.53)<1e-8);
});

test('Returning Favors grants one small damage ward after cooldown recovery, with partial depletion',()=>{
  const {game,enemy,hit,tick}=fixture('returningFavors'), a=enemy();
  hit(a); assert.equal(reduceWeaponRelicDamage(game,2),2);
  game.player.shotCooldown=0.1;tick();
  game.player.shotCooldown=0;tick();
  hit(a); assert.equal(reduceWeaponRelicDamage(game,2),0);
  assert.equal(reduceWeaponRelicDamage(game,8),5);
  assert.equal(reduceWeaponRelicDamage(game,2),2);
});

test('Seam Spark triggers for a bank or real close terrain; not an open-floor shot',()=>{
  const {game,enemy,p,hit,tick}=fixture('seamSpark'), a=enemy(), near=enemy(480);
  hit(a); tick(false,8); assert.equal(near.hp,near.maxHp);
  p.bounced=true; hit(a); tick(false,8); assert.equal(near.hp,near.maxHp-6);
  tick(false,49);
  p.bounced=false; game.walls=[{x:438,y:240,w:6,h:110}]; hit(a);tick(false,8);
  assert.equal(near.hp,near.maxHp-12);
});

test('Held Note needs a planted windup, damages after delay, and does not chase between rooms',()=>{
  const {game,enemy,hit,tick}=fixture('heldNote'), a=enemy(), near=enemy(480);
  hit(a); tick(false,24);
  assert.equal(near.hp,near.maxHp);
  hit(a); tick(false,30); assert.equal(near.hp,near.maxHp);
  tick(); assert.equal(near.hp,near.maxHp-12);
  tick(false,79);hit(a);game.slot=1;tick(false,40);
  assert.equal(near.hp,near.maxHp-12);
});

test('Undertow Fuse triggers once per dodge and uses a strip rather than circle',()=>{
  const {game,enemy,hit,tick}=fixture('undertowFuse'), a=enemy(), inStrip=enemy(495), outside=enemy(470,320);
  tick(); game.player.dodgeAt=game.tick; game.player.dodgeX=1; game.player.dodgeY=0;
  hit(a); tick(false,16);
  assert.equal(inStrip.hp,inStrip.maxHp-9);
  assert.equal(outside.hp,outside.maxHp);
  tick(false,59); hit(a); tick(false,16);
  assert.equal(inStrip.hp,inStrip.maxHp-9);
});

test('Echo Tally ignores repeat targets and nonweapon contacts, marks on the fourth hit',()=>{
  const {game,enemy,hit}=fixture('echoTally'), a=enemy(), b=enemy(480), c=enemy(500), spectator=enemy(535);
  hit(a); hit(a); hit(b); hit(c,null); hit(a);
  assert.equal(spectator.marked,0);
  hit(c); assert.equal(spectator.marked,0);
  hit(a);
  assert.equal(spectator.marked,1.5);
  assert.equal(game.events.filter(event=>event.tag==='echoTally').length,1);
});


