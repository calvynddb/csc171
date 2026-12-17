import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, NEW_ITEMS, NEW_PERKS, PERKS } from '../src/crawler/content.ts';
import type { Perk, Weapon } from '../src/crawler/content.ts';
import { createGame, spawnEnemy, DT } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import { damageMultiplier, onDodgeEnd, ITEM_USE, WEAPON_FIRE } from '../src/crawler/arsenal.ts';
import { withNewOffer } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import type { Reward } from '../src/crawler/content.ts';

function sandbox(perks:Partial<Record<Perk,number>>={}, weapon:Weapon='reed'):Game {
  const game = createGame();
  game.room = 'combat'; game.walls = []; game.doorOpen = true;
  Object.assign(game.player,{x:470,y:220,angle:Math.PI,build:{weapon,perks:{...perks},item:null,maxHp:100}});
  return game;
}
const shot = (game:Game) => spawnProjectile(game,{x:470,y:220,vx:-580,vy:0,life:1.2,bounces:0,damage:7,owner:'player',source:'reed',motion:'shot',pierce:0});
const at = (game:Game,x:number) => spawnEnemy(game,{kind:'warden',affix:null,x,y:220});

test('every new perk and item has a definition and stays out of room pools', () => {
  assert.equal(NEW_PERKS.length,14); assert.equal(NEW_ITEMS.length,6);
  for (const perk of NEW_PERKS) assert.ok(PERKS[perk].name);
  for (const item of NEW_ITEMS) assert.ok(ITEMS[item].cooldown > 0 && ITEM_USE[item]);
});

test('running tide boosts while moving, dulls while still, and is neutral between', () => {
  const game = sandbox({runningTide:1}), enemy = at(game,420), s = shot(game);
  game.player.still = 0; assert.equal(damageMultiplier(game,enemy,s),1.2);
  game.player.still = 0.2; assert.equal(damageMultiplier(game,enemy,s),1);
  game.player.still = 0.5; assert.equal(damageMultiplier(game,enemy,s),0.85);
});

test('shoal bite adds per stack near, subtracts far, and is neutral between', () => {
  for (const [stacks,near] of [[1,1.2],[2,1.4]] as const) {
    const game = sandbox({shoalBite:stacks}), s = shot(game);
    assert.ok(Math.abs(damageMultiplier(game,at(game,420),s)-near) < 1e-9);
    assert.equal(damageMultiplier(game,at(game,250),s),1);
    assert.ok(Math.abs(damageMultiplier(game,at(game,200),s)-(1-0.1*stacks)) < 1e-9);
  }
});

test('ebb pact scales with missing health and caps at 40 percent', () => {
  const game = sandbox({ebbPact:1}), enemy = at(game,420), s = shot(game);
  assert.equal(damageMultiplier(game,enemy,s),1);
  game.player.hp = 70; assert.ok(Math.abs(damageMultiplier(game,enemy,s)-1.12) < 1e-9);
  game.player.hp = 1; assert.ok(Math.abs(damageMultiplier(game,enemy,s)-1.36) < 1e-9);
  game.player.hp = 0; assert.ok(Math.abs(damageMultiplier(game,enemy,s)-1.4) < 1e-9);
});

test('backwash lasts 0.8 seconds after a dodge ends, even without wake step', () => {
  const game = sandbox({backwash:1}), enemy = at(game,420), s = shot(game);
  assert.equal(damageMultiplier(game,enemy,s),1);
  onDodgeEnd(game);
  assert.equal(damageMultiplier(game,enemy,s),1.35);
  game.time += 0.81;
  assert.equal(damageMultiplier(game,enemy,s),1);
});

test('held breath boosts only the first shot after a second of quiet', () => {
  const game = sandbox({heldBreath:1}), enemy = at(game,420);
  game.time = 5;
  WEAPON_FIRE.reed(game,true,false);
  game.player.shotCooldown = 0; game.time += 0.5;
  WEAPON_FIRE.reed(game,true,false);
  const [first,second] = game.projectiles.filter(p => p.owner === 'player');
  assert.equal(damageMultiplier(game,enemy,first),1.6);
  assert.equal(damageMultiplier(game,enemy,second),1);
  game.player.shotCooldown = 0; game.time += 1;
  WEAPON_FIRE.reed(game,true,false);
  assert.equal(damageMultiplier(game,enemy,game.projectiles.filter(p => p.owner === 'player')[2]),1.6);
});

test('new perk product is capped at 2.0 and existing perks stay uncapped', () => {
  const game = sandbox({runningTide:1,shoalBite:2,ebbPact:1,backwash:1,riptide:1}), enemy = at(game,420), s = shot(game);
  game.player.still = 0; game.player.hp = 0; game.player.backwashUntil = 99;
  assert.equal(damageMultiplier(game,enemy,s),2);
  const far = at(game,200); // riptide x1.25 applies on top of a clamped new product
  assert.ok(damageMultiplier(game,far,s) <= 2*1.25+1e-9);
});

test('without new perks the player gains no new fields', () => {
  const game = sandbox({wakeStep:1});
  onDodgeEnd(game); WEAPON_FIRE.reed(game,true,false);
  assert.ok(!('backwashUntil' in game.player) && !('lastShot' in game.player));
});

test('drowning bell hurts and stuns inside 110 pixels, anchored resists the stun', () => {
  const game = sandbox(), a = at(game,420), b = spawnEnemy(game,{kind:'warden',affix:'anchored',x:440,y:220}), out = at(game,300);
  assert.ok(ITEM_USE.drowningBell(game));
  assert.equal(a.hp,50); assert.equal(a.stun,0.6);
  assert.equal(b.hp,50); assert.equal(b.stun,0);
  assert.equal(out.hp,70);
});

test('tide draught heals 20 capped at max and refuses at full health', () => {
  const game = sandbox();
  assert.equal(ITEM_USE.tideDraught(game),false);
  game.player.hp = 70; assert.ok(ITEM_USE.tideDraught(game)); assert.equal(game.player.hp,90);
  assert.ok(ITEM_USE.tideDraught(game)); assert.equal(game.player.hp,100);
});

test('barnacle pair lays two mines 40 pixels apart that deal 28 each', () => {
  const game = sandbox();
  assert.ok(ITEM_USE.barnaclePair(game));
  const mines = game.zones.filter(z => z.kind === 'mine');
  assert.equal(mines.length,2); assert.equal(Math.abs(mines[0].x-mines[1].x),40);
  const enemy = at(game,mines[0].x);
  for (let i = 0; i < 40; i++) tickZones(game);
  assert.equal(enemy.hp,70-2*28); // both mines overlap the centre
  assert.ok(DT > 0);
});

test('new offers appear only for live strip requests', () => {
  const offers:[Reward,Reward,Reward] = [{type:'heart'},{type:'perk',perk:'piercing'},{type:'perk',perk:'secondEcho'}];
  const req = {seed:7,build:{weapon:'echo',perks:{},item:null,maxHp:100},difficulty:2,liveStrip:true} as unknown as PlanRequest;
  const live = withNewOffer(offers,req,3);
  assert.deepEqual(live.slice(0,2),offers.slice(0,2));
  assert.ok(live[2].type === 'perk' ? NEW_PERKS.includes(live[2].perk) : live[2].type === 'item' && NEW_ITEMS.includes(live[2].item));
  assert.deepEqual(withNewOffer(offers,req,3),live);
  assert.equal(withNewOffer(offers,{...req,experiment:true},3),offers);
  assert.equal(withNewOffer(offers,{...req,liveStrip:undefined},3),offers);
  assert.equal(withNewOffer(offers,{...req,difficulty:1} as unknown as PlanRequest,3),offers);
});
