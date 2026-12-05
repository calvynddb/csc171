import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { EXIT, planStretch } from '../src/crawler/planner.ts';
import { CHAMBER_WALLS, createGame, DODGE_COOLDOWN, equipWeapon, step, stateHash } from '../src/crawler/simulation.ts';
import type { Game, RoomLog } from '../src/crawler/simulation.ts';
import { addZone } from '../src/crawler/combat.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { spawnBoss } from '../src/crawler/bosses.ts';
import { mobile } from '../src/crawler/bots.ts';
import { bank, buy, carryProfile, earnings, parseMeta } from '../src/crawler/meta.ts';
import type { Carry, Meta } from '../src/crawler/meta.ts';

const base:Meta = {version:1,shards:0,upgrades:{vigor:0,edge:0,stride:0,mending:0},profile:null,death:null};

function enterCombat(seed=171, weapon:Weapon='reed', carry?:Carry):Game {
  const game = createGame(seed,planStretch,{invulnerable:true},carry);
  equipWeapon(game,weapon);
  Object.assign(game.player,EXIT);
  step(game);
  assert.equal(game.room,'combat');
  return game;
}

function zoneKill(game:Game):void {
  game.cheats.invulnerable = false; game.player.invulnerable = 0; game.player.hp = 1;
  addZone(game,{kind:'flood',x:game.player.x,y:game.player.y,r:60,life:5,maxLife:5,owner:'enemy',slow:0,dps:600,blocksSight:false,armIn:0});
  step(game);
  assert.equal(game.status,'dead');
}

function deathRow(weapon:Weapon):RoomLog {
  const game = enterCombat(171,weapon);
  zoneKill(game);
  return game.rooms.at(-1)!;
}

test('a combat death logs an uncleared row with the zone as killer', () => {
  const game = enterCombat();
  zoneKill(game);
  const row = game.rooms.at(-1)!;
  assert.equal(row.cleared,false);
  assert.equal(row.observed,1);
  assert.ok(row.death);
  assert.ok(row.death.killedBy === 'zone' || row.death.killedBy in ENEMIES);
  assert.equal(row.death.weapon,'reed');
  assert.equal(row.death.seed,171);
  assert.equal(row.death.room,'combat');
  assert.deepEqual(parseMeta(JSON.stringify({version:1,death:row})).death,row);
});

test('a boss-chamber death logs a Bell row listing the keeper', () => {
  const game = enterCombat();
  game.room = 'boss'; game.walls = CHAMBER_WALLS; game.boss = spawnBoss('keeper',1); game.doorOpen = false;
  zoneKill(game);
  const row = game.rooms.at(-1)!;
  assert.equal(row.death?.room,'boss');
  assert.ok(row.death?.enemies.includes('keeper'));
});

test('banking a death adds earnings and keeps the last death row', () => {
  const game = enterCombat();
  zoneKill(game);
  const banked = bank(base,game);
  assert.equal(banked.shards,earnings(game));
  assert.deepEqual(banked.death,game.rooms.at(-1));
});

test('no carry and an empty zero-upgrade carry produce identical state hashes', () => {
  const empty:Carry = {upgrades:{vigor:0,edge:0,stride:0,mending:0},profile:null,death:null};
  const run = (carry?:Carry) => {
    const game = createGame(171,planStretch,{invulnerable:true},carry);
    equipWeapon(game,'reed');
    for (let i=0; i<3000; i++) step(game,mobile(game));
    return stateHash(game);
  };
  assert.equal(run(),run(empty));
});

test('parseMeta never throws and clamps every stored field', () => {
  for (const text of [null,'','{','[]','null','"x"','{"version":2}','{"version":1,"upgrades":[]}'])
    assert.doesNotThrow(() => parseMeta(text));
  assert.deepEqual(parseMeta('{"version":2,"shards":5}'),{version:1,shards:0,upgrades:{vigor:0,edge:0,stride:0,mending:0},profile:null,death:null});
  const clamped = parseMeta(JSON.stringify({version:1,shards:2.5,upgrades:{vigor:99,edge:-3,stride:'x',mending:1}}));
  assert.deepEqual(clamped.upgrades,{vigor:3,edge:0,stride:0,mending:1});
  assert.equal(clamped.shards,0);
  assert.equal(parseMeta(JSON.stringify({version:1,shards:2e6})).shards,1e6);
  assert.equal(parseMeta(JSON.stringify({version:1,profile:{rooms:'x'}})).profile,null);
  assert.equal(parseMeta(JSON.stringify({version:1,death:{depth:1}})).death,null);
});

test('parseMeta keeps a valid carried profile and clamps its skill', () => {
  const profile = {...structuredClone(EMPTY_PROFILE),rooms:2,skill:9};
  const parsed = parseMeta(JSON.stringify({version:1,profile}));
  assert.equal(parsed.profile?.skill,3);
  assert.equal(parsed.profile?.rooms,2);
});

test('buy spends shards, raises one level and refuses capped or short purchases', () => {
  const funded = {...base,shards:20};
  const after = buy(funded,'vigor')!;
  assert.equal(after.shards,0);
  assert.equal(after.upgrades.vigor,1);
  assert.equal(funded.shards,20);
  assert.equal(buy(funded,'edge'),null);
  assert.equal(buy({...base,shards:25,upgrades:{...base.upgrades,stride:2}},'stride'),null);
  assert.equal(buy({...base,shards:1000,upgrades:{...base.upgrades,vigor:3}},'vigor'),null);
});

test('upgrades apply to health, weapon power, dodge cooldown', () => {
  const carry:Carry = {upgrades:{vigor:2,edge:1,stride:1,mending:1},profile:null,death:null};
  const game = enterCombat(171,'reed',carry);
  assert.equal(game.player.maxHp,120);
  assert.equal(game.player.build?.maxHp,120);
  assert.ok(Math.abs((game.player.build?.power ?? 0)-1.08) < 1e-9);
  step(game,{dodge:true});
  assert.ok(Math.abs(game.player.dodgeCooldown-DODGE_COOLDOWN*0.92) < 1e-9);
});

test('carried profile caps rooms at six and grows skill by 1.2 up to three', () => {
  const game = createGame(171,planStretch,{invulnerable:true});
  equipWeapon(game,'reed');
  game.profile = {...structuredClone(EMPTY_PROFILE),rooms:9,skill:2.9};
  const banked = bank(base,game).profile!;
  assert.equal(banked.rooms,6);
  assert.equal(banked.skill,3);
  game.profile = {...structuredClone(EMPTY_PROFILE),rooms:1,skill:1};
  assert.ok(Math.abs(carryProfile(game).skill-1.2) < 1e-9);
});

test('a carried profile keeps its rooms only after a death on the same weapon', () => {
  const carry:Carry = {upgrades:base.upgrades,profile:{...structuredClone(EMPTY_PROFILE),rooms:5,skill:1},death:deathRow('reed')};
  const same = createGame(171,planStretch,{},carry);
  equipWeapon(same,'reed');
  assert.equal(same.profile.rooms,5);
  const other = createGame(171,planStretch,{},carry);
  equipWeapon(other,'echo');
  assert.equal(other.profile.rooms,2);
});
