
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnBoss } from '../src/crawler/bosses.ts';
import type { BossAction } from '../src/crawler/champion.ts';
import { addZone, spawnProjectile } from '../src/crawler/combat.ts';
import { createGame, stepActors } from '../src/crawler/simulation.ts';

test('missed casts unlock both gap closers and a landed attack clears the miss streak', () => {
  const game=createGame(1004);
  game.room='boss';
  game.boss=spawnBoss('keeper',2);
  game.rushOn=true;
  game.adaptiveBossKit=true;
  game.depth=2;
  game.walls=[];
  game.cheats.invulnerable=true;
  Object.assign(game.player,{x:400,y:425,build:{weapon:'echo',perks:{},item:null,maxHp:130}});
  const decisions:{action:BossAction;misses?:number;legal:BossAction[]}[]=[];
  game.onBossDecision=(snapshot,decision)=>decisions.push({action:decision.action,misses:snapshot.misses,legal:snapshot.legal});
  while (game.tick<900 && !(decisions.some(d=>d.action==='slam') && decisions.some(d=>(d.misses??0)>=2 && d.action==='charge'))) {
    stepActors(game,{moveX:game.tick%400<200?1:-1});
  }
  assert.equal(decisions[0].misses,0);
  assert.ok(!decisions[0].legal.includes('slam'));
  assert.ok(decisions.some(d=>d.action==='slam' && (d.misses??0)>=2));
  assert.ok(decisions.some(d=>d.action==='charge' && (d.misses??0)>=2));
  assert.ok(game.boss.pressure!.misses>=2);

  game.cheats.invulnerable=false;
  while (game.tick<1200 && game.boss.pressure!.misses>0) stepActors(game,{});
  assert.ok(game.grossDamage>0);
  assert.equal(game.boss.pressure!.misses,0);
});

test('a pending ranged cast waits for its last hazard and counts its hit once', () => {
  const game=createGame(1005);
  game.room='boss';
  const boss=spawnBoss('matron',1);
  game.boss=boss;
  game.rushOn=true;
  game.adaptiveBossKit=true;
  boss.timer=10;
  boss.pressure={misses:2,casts:[{id:1,hit:false,active:false}]};
  const {x,y}=game.player;
  spawnProjectile(game,{x:x-80,y:y-80,vx:0,vy:0,life:0.2,bounces:0,damage:12,owner:'enemy',source:'matron',motion:'shot',pierce:0,bossCast:1});
  const hazard=addZone(game,{x,y,kind:'flood',r:36,life:0.5,maxLife:0.5,owner:'enemy',slow:0,dps:12,blocksSight:false,armIn:0.25,bossCast:1});

  for (let i=0;i<13;i++) stepActors(game,{});
  assert.equal(game.projectiles.length,0);
  assert.equal(boss.pressure.misses,2);
  assert.equal(boss.pressure.casts.length,1);
  for (let i=0;i<10;i++) stepActors(game,{});
  assert.ok(game.zones.includes(hazard));
  assert.ok(game.grossDamage>0);
  assert.deepEqual(boss.pressure,{misses:0,casts:[]});
});

