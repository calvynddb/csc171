import test from 'node:test';
import assert from 'node:assert/strict';
import type { Point, Rect, RoomPlan, Wave } from '../src/crawler/planner.ts';
import { createStrip, stepStrip, stripHash, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripCommit, StripRun } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { MIN_REVEAL } from '../src/crawler/difficulty.ts';
import type { Kind, Affix } from '../src/crawler/content.ts';

const living = {...LEGACY_OPTIONS,living:true};
const PADS = [{x:120,y:78},{x:680,y:78},{x:120,y:142},{x:680,y:142}];
const spawn = (x:number, y:number, kind:Kind='siltMortar', affix:Affix|null=null) => ({x,y,kind,affix});
const entry = (...spawns:Wave['spawns']):Wave => ({trigger:'entry',at:0,spawns,altPads:PADS});
const plan = (waves:Wave[]=[], walls:Rect[]=[]):RoomPlan =>
  ({shell:'court',cover:1,walls,waves,budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const commit = (index:number, value=plan()):StripCommit => ({index,key:'k'+index,plan:value});
function strip(plans:RoomPlan[]): StripRun {
  return createStrip(171,plans.map((value,index) => commit(index,value)),living);
}
function at(run:StripRun, point:Point, ticks=1): void {
  Object.assign(run.game.player,point);
  for (let i=0; i<ticks; i++) stepStrip(run,{});
}
const all = (run:StripRun) => [...run.game.enemies,...run.parked];
const find = (run:StripRun, home:number) => all(run).filter(enemy => enemy.homeChunk === home);
/** A far patrol, then a sleeper and an ambusher in the two named places. */
const trio = (sleeper:Point, ambusher:Point, walls:Rect[]=[]) =>
  strip([plan([entry(spawn(700,60),spawn(sleeper.x,sleeper.y),spawn(ambusher.x,ambusher.y))],walls),plan()]);

test('entering a chunk pre-places the next chunk\'s entry wave dormant with no wave event', () => {
  const one = () => plan([entry(spawn(300,100))]);
  const run = strip([one(),one(),one()]);
  assert.deepEqual([find(run,0).length,find(run,1).length,find(run,2).length],[1,1,0]);
  at(run,{x:600,y:-100});
  assert.equal(find(run,2).length,1);
  assert.ok(find(run,2)[0].stun > 0);
  assert.equal(run.game.events.filter(event => event.type === 'wave').length,0);
});

test('roles follow wave-0 index and anchored spawns stay awake', () => {
  const run = strip([plan([entry(spawn(100,100),spawn(250,100),spawn(550,100),spawn(700,100,'siltMortar','anchored'))])]);
  const enemies = find(run,0);
  assert.deepEqual(run.dormant.map(record => [record.id,record.role,record.dir]),
    [[enemies[0].id,'patrol',1],[enemies[1].id,'sleeper',-1],[enemies[2].id,'ambush',1]]);
  assert.deepEqual(enemies.map(enemy => [enemy.stun > 0,enemy.phase]),
    [[true,'reveal'],[true,'reveal'],[true,'submerged'],[false,'reveal']]);
});

test('a patrol walks its row, reverses at cover or bounds, and never attacks while dormant', () => {
  const run = strip([plan([entry(spawn(300,100))],[{x:450,y:70,w:40,h:60}])]);
  const [patrol] = find(run,0), xs:number[] = [];
  for (let i=0; i<900; i++) { at(run,{x:400,y:420}); xs.push(patrol.x); }
  assert.ok(Math.max(...xs) < 450 && Math.max(...xs) > 430,String(Math.max(...xs)));
  assert.ok(Math.min(...xs) > 94 && Math.min(...xs) < 98,String(Math.min(...xs)));
  assert.deepEqual([patrol.y,patrol.phase,patrol.timer,run.game.player.hp,run.game.projectiles.length],[100,'reveal',MIN_REVEAL,100,0]);
});

test('a sleeper wakes on sight or damage and then serves the full reveal', () => {
  for (const wake of ['sight','damage']) {
    const run = trio({x:300,y:100},{x:100,y:60}), sleeper = find(run,0)[1];
    at(run,{x:300,y:420},5);
    assert.ok(sleeper.stun > 0);
    if (wake === 'damage') sleeper.hp--;
    at(run,{x:300,y:wake === 'sight' ? 260 : 420});
    assert.deepEqual([sleeper.stun,sleeper.phase,sleeper.timer],[0,'reveal',MIN_REVEAL]);
    for (let i=0; i<50; i++) stepStrip(run,{});
    assert.equal(sleeper.phase,'reveal');
    for (let i=0; i<8; i++) stepStrip(run,{});
    assert.notEqual(sleeper.phase,'reveal');
  }
});

test('a sleeper behind cover stays asleep at 150 px', () => {
  const run = trio({x:300,y:100},{x:100,y:60},[{x:260,y:170,w:80,h:20}]), sleeper = find(run,0)[1];
  at(run,{x:300,y:250},30);
  assert.ok(sleeper.stun > 0);
});

test('an ambusher ignores shots until the player is within 96 px, then reveals', () => {
  const run = trio({x:100,y:60},{x:300,y:100}), ambusher = find(run,0)[2];
  Object.assign(run.game.player,{x:300,y:250});
  for (let i=0; i<60; i++) stepStrip(run,{fire:true,aimX:300,aimY:100});
  assert.ok(run.game.live.shots > 0);
  assert.deepEqual([ambusher.hp,ambusher.phase,ambusher.stun > 0],[ambusher.maxHp,'submerged',true]);
  at(run,{x:300,y:190});
  assert.deepEqual([ambusher.phase,ambusher.stun,ambusher.timer],['reveal',0,MIN_REVEAL]);
});

test('dormant enemies parked two chunks back stay dormant on return', () => {
  const run = strip([plan([entry(spawn(700,60),spawn(100,60))]),plan(),plan()]);
  at(run,{x:400,y:-600},5);
  assert.deepEqual([run.parked.length,run.dormant.length],[2,2]);
  at(run,{x:400,y:-300},5);
  assert.deepEqual([run.parked.length,run.dormant.length],[0,2]);
  assert.ok(find(run,0).every(enemy => enemy.stun > 0));
});

test('reinforcements arrive at the far-side outer pad and the wave event marks it', () => {
  const pads = [{x:120,y:78},{x:400,y:78},{x:560,y:78},{x:680,y:78}];
  const run = strip([plan(),plan([entry(),{trigger:'time',at:0,spawns:[spawn(400,100)],altPads:pads}]),plan()]);
  at(run,{x:200,y:-100});
  const [born] = find(run,1), event = run.game.events.find(event => event.type === 'wave')!;
  assert.deepEqual([born.x,born.y,born.stun,event.x,event.y],[680,-370,0,680,-370]);
});

test('a living run replays to the same hash', () => {
  const controller = createStripController(171,undefined,undefined,living);
  for (let i=0; i<600; i++) controller.step({moveY:i<400 ? -1 : 1,fire:true,aimX:400,aimY:controller.run.game.player.y-100});
  assert.ok(controller.run.dormant.length > 0);
  const record = JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(record)),record.hash);
});
