import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/crawler/content.ts';
import type { Kind } from '../src/crawler/content.ts';
import { DT, createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { ENEMY_AI } from '../src/crawler/enemies.ts';
import { APPROACHES, APPROACH, counterShare, legalRoom, planRules, planStretch, requestKey } from '../src/crawler/planner.ts';
import type { Approach, PlanRequest, Spawn } from '../src/crawler/planner.ts';
import { scaleFor } from '../src/crawler/difficulty.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';

function sandbox():Game {
  const game = createGame();
  game.room = 'combat'; game.depth = 1; game.walls = []; game.doorOpen = true;
  Object.assign(game.player,{x:470,y:220,angle:Math.PI,build:{weapon:'reed',perks:{},item:null,maxHp:100}});
  return game;
}
function place(game:Game, kind:Kind, x:number, approach?:Approach) {
  const spawn:Spawn = {kind,x,y:220,affix:null,...(approach ? {approach} : {})};
  const enemy = spawnEnemy(game,spawn);
  if (enemy.phase === 'reveal') { enemy.phase = 'idle'; enemy.timer = 999; }
  return enemy;
}
const run = (game:Game, enemy:Game['enemies'][number], ticks:number) => { for (let i=0;i<ticks;i++) ENEMY_AI[enemy.kind].update(game,enemy); };

test('chase approach matches an enemy with no approach and the old straight-line speed', () => {
  const a = sandbox(), b = sandbox(), plain = place(a,'mudskipper',150), chase = place(b,'mudskipper',150,'chase');
  assert.equal(chase.approach, undefined);
  run(a,plain,40); run(b,chase,40);
  assert.deepEqual([chase.x,chase.y], [plain.x,plain.y]);
  assert.ok(Math.abs(plain.x-150-ENEMIES.mudskipper.speed*scaleFor(1).speed*DT*40) < 1e-6 && plain.y === 220);
});

test('flank approach leaves the player line and ends beside the player', () => {
  const game = sandbox(), enemy = place(game,'mudskipper',150,'flank');
  run(game,enemy,60);
  assert.ok(Math.abs(enemy.y-220) > 25, 'lateral offset mid-route '+enemy.y);
  assert.ok(enemy.flankSign === 1 || enemy.flankSign === -1);
  // Away from the aim: a player aiming the other way gets the opposite side.
  const other = sandbox(); other.player.angle = 0;
  const mirror = place(other,'mudskipper',150,'flank'); run(other,mirror,60);
  assert.ok(Math.sign(mirror.y-220) === -Math.sign(enemy.y-220));
});

test('hold approach waits beyond the trigger range, then engages when the player closes in', () => {
  const game = sandbox(), enemy = place(game,'mudskipper',150,'hold');
  run(game,enemy,120);
  assert.equal(enemy.x, 150);
  game.player.x = 150+APPROACH.holdTrigger-20;
  run(game,enemy,10);
  assert.ok(enemy.x > 150 && enemy.engaged);
});

test('hold ranged enemy backs off earlier than a chasing one', () => {
  const [a,b] = [sandbox(),sandbox()], held = place(a,'caster',190,'hold'), chased = place(b,'caster',190);
  run(a,held,5); run(b,chased,5);
  assert.ok(held.x < 190 && chased.x === 190);
});

test('ambush approach starts submerged, ignores shots, and surfaces at reach', () => {
  const game = sandbox(), enemy = place(game,'warden',150,'ambush');
  assert.equal(enemy.phase, 'submerged');
  assert.equal(ENEMY_AI.warden.onShot?.(game,enemy,{vx:-580,vy:0,damage:7,motion:'shot'} as never), 'ignore');
  run(game,enemy,20);
  assert.equal(enemy.phase, 'submerged');
  game.player.x = 150+APPROACH.ambushReach-10;
  run(game,enemy,1);
  assert.equal(enemy.phase, 'reveal');
});

test('ambusher surfaces by timeout so a room cannot soft-lock', () => {
  const game = sandbox(), enemy = place(game,'mudskipper',150,'ambush');
  run(game,enemy,Math.ceil(APPROACH.ambushWake/DT)+2);
  assert.notEqual(enemy.phase, 'submerged');
});

test('approach table forbids nonsense combinations in legalRoom', () => {
  assert.deepEqual(APPROACHES.diver, ['chase']);
  const req = request(1);
  const room = planStretch(req).rooms[0];
  assert.ok(legalRoom(room,req.build));
  const bad = structuredClone(room); bad.waves[0].spawns[0].kind = 'diver'; bad.waves[0].spawns[0].approach = 'ambush';
  assert.equal(legalRoom(bad,req.build), false);
});

function request(seed:number, extra:Partial<PlanRequest>={}, close=true):PlanRequest {
  const profile = {...structuredClone(EMPTY_PROFILE),...(close ? {rooms:4,range:{close:0.9,mid:0.08,far:0.02},skill:1,fireShare:0.5} : {})};
  return {seed,runId:1,revision:0,depth:2,build:{weapon:(['echo','reed','fan','lance'] as const)[seed%4],perks:{},item:null,maxHp:100},
    profile,frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,...extra};
}
const spawnsOf = (req:PlanRequest) => planStretch(req).rooms.flatMap(room => room.waves.flatMap(wave => wave.spawns));
const sidesOf = (req:PlanRequest) => planStretch(req).rooms.flatMap(room => room.waves.map(wave => wave.side));

test('freezeMoves keeps every spawn chase and every side default, with a different cache key', () => {
  for (let seed=1; seed<=6; seed++) {
    const req = request(seed,{freezeMoves:true});
    assert.ok(spawnsOf(req).every(spawn => spawn.approach === undefined));
    assert.ok(sidesOf(req).every(side => side === undefined));
    assert.notEqual(requestKey(req), requestKey(request(seed)));
  }
});

test('an empty profile never gets approaches', () => {
  for (let seed=1; seed<=6; seed++) assert.ok(spawnsOf(request(seed,{},false)).every(spawn => spawn.approach === undefined));
});

test('a close-range profile makes the live planner hold some enemies', () => {
  const approaches = [1,2,3,4,5,6,7,8].flatMap(seed => spawnsOf(request(seed)).map(spawn => spawn.approach));
  assert.ok(approaches.includes('hold'), 'approaches: '+[...new Set(approaches)]);
  for (let seed=1; seed<=8; seed++) {
    const req = request(seed);
    for (const room of planStretch(req).rooms) assert.ok(legalRoom(room,req.build));
  }
});

test('same request plans the same approaches', () => {
  const req = request(3);
  assert.deepEqual(planStretch(req), planStretch(structuredClone(req)));
});

test('noCounters plans have no counters, no habit pressure and a different key', () => {
  for (const planner of [planStretch,planRules]) {
    const req = request(2,{noCounters:true}), plan = planner(req);
    assert.ok(plan.rooms.every(room => room.counters.length === 0 && counterShare(room) === 0));
    assert.ok(spawnsOf(req).every(spawn => spawn.approach === undefined) || planner === planRules);
    assert.notEqual(plan.key, requestKey(request(2)));
  }
});
