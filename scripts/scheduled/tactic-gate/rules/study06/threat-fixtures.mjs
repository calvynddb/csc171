import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const active = new WeakMap();
globalThis.study06Contacts = (game, kind) => active.get(game)?.add(kind);
registerHooks({load(url, context, next) {
  const out = next(url, context);
  if (!url.endsWith('/crawler/combat.ts')) return out;
  const source = Buffer.from(out.source).toString();
  const anchor = 'traceAttackContact(game,undefined,shot);';
  assert.equal(source.split(anchor).length, 3);
  return {...out, source:source.replaceAll(anchor,
    "if(shot.owner==='enemy' && shot.damage>0) globalThis.study06Contacts(game,'projectile'); "+anchor)};
}});

const {createGame, advanceProjectiles} = await import('../../../../../src/crawler/simulation.ts');
const {spawnProjectile} = await import('../../../../../src/crawler/combat.ts');

function probe({wall = false, offset = 0} = {}) {
  const game = createGame();
  Object.assign(game.player, {x:400,y:200,invulnerable:1});
  game.walls = wall ? [{x:365,y:160,w:10,h:80}] : [];
  game.enemies = [];
  const contacts = new Set();
  active.set(game,contacts);
  spawnProjectile(game,{x:340,y:200+offset,vx:6000,vy:0,life:1,radius:3,owner:'enemy',
    source:'projectile',damage:10,motion:'shot'});
  advanceProjectiles(game);
  assert.equal(game.player.hp,100);
  return contacts.has('projectile');
}

assert.equal(probe(),true,'Swept projectile intersects and registers through immunity');
assert.equal(probe({wall:true}),false,'Earlier wall blocks intersection');
assert.equal(probe({offset:15}),false,'Projectile passes outside combined radii');
console.log('3 native swept-projectile fixtures passed');
