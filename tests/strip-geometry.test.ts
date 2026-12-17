import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRY, EXIT, layout } from '../src/crawler/planner.ts';
import type { Point, RoomPlan, Shell } from '../src/crawler/planner.ts';
import { distance, move, waypoint } from '../src/crawler/geometry.ts';
import type { ArenaGeometry } from '../src/crawler/geometry.ts';
import { buildStripArena, chunkIndexAt, toWorld } from '../src/crawler/strip.ts';
import type { StripChunk } from '../src/crawler/strip.ts';
import { createGame, equipWeapon, spawnEnemy, stepActors, DT } from '../src/crawler/simulation.ts';
import type { Game, Input } from '../src/crawler/simulation.ts';
import type { Weapon, Item } from '../src/crawler/content.ts';
import { ENEMIES } from '../src/crawler/content.ts';

const SHELLS:Shell[] = ['elbow','court','market','cistern','belfryStair'];
const chunk = (index:number, walls:RoomPlan['walls']=[]):StripChunk => ({index,entered:false,encounterTicks:0,cursors:[],activated:[],
  plan:{shell:'court',cover:1,walls,waves:[],budget:1,target:0.1,opportunity:'',counters:[],predictedLoss:0.1,score:0,fallback:false}});

/** Steers with the production waypoint and move until the goal is within reach. */
function travel(body:Point, goal:Point, radius:number, arena:ArenaGeometry, pace=3): boolean {
  for (let tick=0; tick<3000; tick++) {
    if (distance(body,goal) < 4) return true;
    const next = waypoint(body,goal,radius,[],arena), length = distance(body,next) || 1, speed = Math.min(pace,length);
    move(body,(next.x-body.x)/length*speed,(next.y-body.y)/length*speed,radius,[],arena);
  }
  return false;
}

test('exact seam coordinates select the northern chunk', () => {
  assert.deepEqual([448,1,0,-447,-448,-1e6].map(chunkIndexAt),[0,0,1,1,2,23]);
  assert.deepEqual(toWorld(2,ENTRY),{x:400,y:386-896});
});

test('all 15 shell-cover variants connect ENTRY and EXIT to both seam mouths', () => {
  for (const shell of SHELLS) for (let cover=0; cover<3; cover++) {
    const walls = layout(shell,cover).walls;
    const chunks = [chunk(0),chunk(1,walls),chunk(2)], original = JSON.stringify(chunks);
    const arena = buildStripArena(chunks);
    const body = {x:400,y:-448+448+12}; // south mouth, still in chunk 0
    for (const goal of [toWorld(1,ENTRY),toWorld(1,EXIT),{x:400,y:-448-12},toWorld(1,EXIT),toWorld(1,ENTRY),{x:400,y:12}]) {
      assert.ok(travel(body,goal,11,arena),`${shell}/${cover} to ${goal.y}`);
    }
    assert.equal(JSON.stringify(chunks),original);
  }
});

test('a radius-11 player can cross and recross the center but cannot cross a jamb or side wall', () => {
  const arena = buildStripArena([chunk(0),chunk(1)]);
  const body = {x:400,y:60};
  move(body,0,-120,11,[],arena); assert.ok(Math.abs(body.y+60) < 1e-6);
  move(body,0,120,11,[],arena); assert.ok(Math.abs(body.y-60) < 1e-6);
  body.x = 200; move(body,0,-120,11,[],arena); assert.ok(body.y >= 35);
  move(body,-400,0,11,[],arena); assert.ok(body.x >= 35);
  body.x = 700; move(body,400,0,11,[],arena); assert.ok(body.x <= 765);
});

test('blocked negative-y pursuit finds a traversable detour', () => {
  const wall = {x:300,y:200,w:200,h:30};
  const arena = buildStripArena([chunk(0),chunk(1),chunk(2,[wall])]);
  const body = toWorld(2,{x:400,y:300}), goal = toWorld(2,{x:400,y:120});
  assert.notDeepEqual(waypoint(body,goal,11,[],arena),goal);
  assert.ok(travel(body,goal,11,arena));
  // A far goal is approached through successive seam mouths, from any starting chunk.
  assert.ok(travel(body,{x:400,y:300},11,arena));
});

/** Two committed chunks with the shared combat tick, aiming north unless told otherwise. */
function sandbox(weapon:Weapon, walls:RoomPlan['walls']=[], item:Item|null=null):Game {
  const game = createGame();
  equipWeapon(game,weapon);
  game.player.build!.item = item;
  game.room = 'combat';
  game.arena = buildStripArena([chunk(0),chunk(1,walls)]);
  game.walls = game.arena.solids;
  return game;
}
const north = (game:Game):Input => ({aimX:game.player.x,aimY:game.player.y-100});
function run(game:Game, ticks:number, input:()=>Input=() => ({})): void { for (let i=0; i<ticks; i++) stepActors(game,input()); }

test('a shot crosses the opening and hits an enemy in the next chunk', () => {
  const game = sandbox('reed');
  Object.assign(game.player,{x:400,y:100});
  const enemy = spawnEnemy(game,{x:400,y:-100,kind:'caster',affix:null});
  stepActors(game,{...north(game),fire:true});
  run(game,40);
  assert.ok(enemy.hp < enemy.maxHp);
});

test('Echo rebounds off a jamb and consumes remaining sweep time', () => {
  const game = sandbox('echo');
  Object.assign(game.player,{x:200,y:100});
  stepActors(game,{...north(game),fire:true});
  const shot = game.projectiles[0], speed = -shot.vy;
  assert.ok(speed > 0);
  while (shot.vy < 0) run(game,1);
  // The jamb face is y=24 and the shot radius 3: distance past contact is travelled back south.
  const travelled = speed*DT*game.tick;
  assert.ok(Math.abs(shot.y-(27+travelled-(100-27))) < 0.1);
  assert.equal(shot.bounced,true);
});

test('mortar crosses an opening and cover but clamps at a jamb', () => {
  const open = sandbox('mortar',[{x:350,y:340,w:100,h:30}]);
  Object.assign(open.player,{x:400,y:100});
  stepActors(open,{...north(open),fire:true});
  assert.ok(Math.abs(open.projectiles[0].ty!+160) < 1e-6);
  const shut = sandbox('mortar');
  Object.assign(shut.player,{x:200,y:150});
  stepActors(shut,{...north(shut),fire:true});
  assert.ok(Math.abs(shut.projectiles[0].ty!-27) < 1e-6);
});

test('blink crosses the opening and stops at solid masonry', () => {
  const blink = (x:number, y:number, walls:RoomPlan['walls']=[]) => {
    const game = sandbox('reed',walls,'blinkShell');
    Object.assign(game.player,{x,y});
    stepActors(game,{...north(game),item:true});
    return game.player.y;
  };
  assert.ok(Math.abs(blink(400,60)+80) < 1e-6);
  assert.ok(Math.abs(blink(200,60)-35) < 1e-6);
  assert.ok(Math.abs(blink(400,60,[{x:350,y:380,w:100,h:20}])+37) < 1e-6);
});

test('a walking Warden pursues from one elbow chunk through the seam into the next', () => {
  const {radius,speed} = ENEMIES.warden;
  for (let cover=0; cover<3; cover++) {
    const walls = layout('elbow',cover).walls, arena = buildStripArena([chunk(0,walls),chunk(1,walls)]);
    const body = toWorld(0,{x:120,y:78});
    assert.ok(travel(body,toWorld(1,{x:120,y:78}),radius,arena,speed*DT),`cover ${cover} stalled at ${body.x},${body.y}`);
  }
});
