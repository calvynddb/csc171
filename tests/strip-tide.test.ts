import test from 'node:test';
import assert from 'node:assert/strict';
import type { Point, Rect, RoomPlan, Wave } from '../src/crawler/planner.ts';
import { createStrip, stepStrip, stripHash, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripCommit, StripOptions, StripRun } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import type { Kind, Affix } from '../src/crawler/content.ts';

const PADS = [{x:120,y:78},{x:680,y:78},{x:120,y:142},{x:680,y:142}];
const spawn = (x:number, y:number, kind:Kind='siltMortar', affix:Affix|null=null) => ({x,y,kind,affix});
const entry = (...spawns:Wave['spawns']):Wave => ({trigger:'entry',at:0,spawns,altPads:PADS});
const plan = (waves:Wave[]=[], walls:Rect[]=[]):RoomPlan =>
  ({shell:'court',cover:1,walls,waves,budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const commit = (index:number, value=plan()):StripCommit => ({index,key:'k'+index,plan:value});

/** Places the player and advances one fixed step. */
function at(run:StripRun, point:Point, ticks=1): void {
  Object.assign(run.game.player,point);
  for (let i=0; i<ticks; i++) stepStrip(run,{});
}
const tidal:StripOptions = {...LEGACY_OPTIONS,tide:true};
function strip(options:StripOptions=tidal, plans:RoomPlan[]=[plan(),plan(),plan()]): StripRun {
  return createStrip(171,plans.map((value,index) => commit(index,value)),options);
}
/** Water already at y=130, before the delay ends so it does not move. */
function flooded(): StripRun {
  const run = strip();
  run.tideY = 130; run.furthestY = -62;
  return run;
}

test('tide off keeps the waterline still and never drains', () => {
  const run = strip(LEGACY_OPTIONS);
  at(run,{x:400,y:420},600);
  assert.deepEqual([run.tideY,run.game.player.hp,run.game.grossDamage],[578,100,0]);
});

test('water waits for the delay then rises at TIDE_SPEED to TIDE_LEAD behind the furthest point', () => {
  const run = strip();
  at(run,{x:400,y:-62},239);
  assert.equal(run.tideY,578);
  for (let i=0; i<60; i++) stepStrip(run,{});
  assert.ok(Math.abs(run.tideY-538) < 1,String(run.tideY));
  for (let i=0; i<1200; i++) stepStrip(run,{});
  assert.deepEqual([run.tideY,run.furthestY+192],[130,130]);
});

test('standing in water drains 12 HP per second but never below 1 or during a dodge', () => {
  const run = flooded();
  at(run,{x:400,y:200},60);
  assert.ok(Math.abs(run.game.player.hp-88) < 1e-9);
  run.game.player.hp = 1.5;
  at(run,{x:400,y:200},30);
  assert.equal(run.game.player.hp,1);
  const dodging = flooded();
  dodging.game.player.dodgeTime = 1;
  at(dodging,{x:400,y:200});
  assert.equal(dodging.game.player.hp,100);
});

test('water damage is gross damage, not window loss', () => {
  const run = flooded();
  at(run,{x:400,y:200},60);
  assert.equal(run.game.live.damageTaken,0);
  assert.ok(Math.abs(run.game.grossDamage-12) < 1e-9);
});

test('reinforcements never spawn below the waterline', () => {
  const value = plan([entry(),{trigger:'time',at:0,spawns:[spawn(400,100)],altPads:[{x:120,y:300},{x:680,y:300}]}]);
  const cursor = (options:StripOptions) => {
    const run = strip(options,[plan(),value,plan()]);
    run.tideY = -200;
    at(run,{x:400,y:-430},5);
    return run.chunks[1].cursors[1];
  };
  assert.deepEqual([cursor(tidal),cursor(LEGACY_OPTIONS)],[0,1]);
});

test('a tide run replays to the same hash', () => {
  const controller = createStripController(171,undefined,undefined,tidal);
  for (let i=0; i<420; i++) controller.step({moveY:i<60 ? -1 : 0});
  for (let i=0; i<120; i++) controller.step({moveY:1});
  const record = JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.ok(controller.run.tideY < 578);
  assert.equal(stripHash(replayStrip(record)),record.hash);
});
