import test from 'node:test';
import assert from 'node:assert/strict';
import { countered, legalRoom, planRules, planStretch } from '../src/crawler/planner.ts';
import type { Planner, PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { favouredSide, fortify, freshMemory, parseStripMemory, rememberRun } from '../src/crawler/stripMemory.ts';
import type { Side, StripMemory } from '../src/crawler/stripMemory.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createStrip, stepStrip, stripHash } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import type { Build } from '../src/crawler/content.ts';

const build:Build = {weapon:'echo',perks:{},item:null,maxHp:100};
const request:PlanRequest = {seed:171,runId:1,revision:0,depth:1,build,profile:EMPTY_PROFILE,frozen:[null,null,null],adaptiveBudget:true,budgetBias:0};
const memory = (patch:Partial<StripMemory>):StripMemory => ({...freshMemory(),...patch});
/** A strip that dies on its next step, west of the lanes' divide. */
function died() {
  const rooms = planRules(request).rooms;
  const run = createStrip(171,rooms.map((plan,index) => ({index,key:'k',plan})));
  Object.assign(run.game.player,{x:200,y:300,hp:0});
  run.sideTicks = {west:99,east:40};
  stepStrip(run,{});
  return run;
}

test('parse rejects malformed memory and validates profile and death with the meta checks', () => {
  const good = rememberRun(freshMemory(),died());
  assert.deepEqual(parseStripMemory(JSON.stringify(good)),JSON.parse(JSON.stringify(good)));
  assert.deepEqual(parseStripMemory(JSON.stringify(freshMemory())),freshMemory());
  for (const text of [null,'','{','null','[]']) assert.equal(parseStripMemory(text),null);
  for (const patch of [{version:2},{west:-1},{east:'4'},{west:null},{profile:{rooms:1}},{death:{depth:1}},{deathSide:'north'}]) {
    assert.equal(parseStripMemory(JSON.stringify({...good,...patch})),null,JSON.stringify(patch));
  }
});

test('favoured side needs 600 ticks and a 60/40 split, and a death adds 600 to its side', () => {
  assert.equal(favouredSide(null),null);
  assert.equal(favouredSide(memory({west:599})),null);
  assert.equal(favouredSide(memory({west:600})),'west');
  assert.equal(favouredSide(memory({west:360,east:240})),'west');
  assert.equal(favouredSide(memory({west:240,east:360})),'east');
  assert.equal(favouredSide(memory({west:350,east:250})),null);
  assert.equal(favouredSide(memory({deathSide:'east'})),'east');
  assert.equal(favouredSide(memory({west:600,deathSide:'east'})),null);
});

test('fortify moves only countered spawns to mirrored pads on the favoured side and keeps every planRules room legal', () => {
  let moved = 0;
  for (const room of planRules(request).rooms) for (const side of ['west','east'] as Side[]) {
    const original = structuredClone(room), next = fortify(room,side,build);
    assert.deepEqual(room,original);
    assert.equal(next.predictedLoss,room.predictedLoss);
    assert.ok(legalRoom(next,build));
    room.waves.forEach((wave,w) => wave.spawns.forEach((spawn,i) => {
      const after = next.waves[w].spawns[i];
      if (after.x === spawn.x) return assert.deepEqual(after,spawn);
      moved++;
      assert.ok(countered(spawn,room.counters));
      assert.deepEqual(after,{...spawn,x:800-spawn.x});
      assert.ok(side === 'west' ? after.x < 400 : after.x > 400);
    }));
  }
  assert.ok(moved > 0);
});

test('fortify returns the same object when the result would be illegal', () => {
  const [room] = planRules(request).rooms, illegal = {...room,budget:room.budget+1};
  assert.equal(fortify(illegal,'west',build),illegal);
});

test('rememberRun halves old tallies, carries the profile and records the strip death', () => {
  const run = died(), next = rememberRun(memory({west:100,east:200}),run);
  assert.deepEqual([run.game.status,next.west,next.east,next.deathSide],['dead',150,140,'west']);
  assert.equal(next.death!.death!.room,'combat');
  assert.ok(next.profile);
});

test('memory off requests EMPTY_PROFILE and commits unmodified planner rooms', () => {
  const requests:PlanRequest[] = [], rooms:RoomPlan[] = [];
  const recording:Planner = req => { requests.push(structuredClone(req)); const result = planRules(req); rooms.push(...result.rooms); return result; };
  const controller = createStripController(171,undefined,recording);
  assert.deepEqual(requests[0].profile,EMPTY_PROFILE);
  assert.deepEqual(controller.initial.map(commit => commit.plan),rooms);
});

test('a memory replay reproduces its hash with no storage and no planner', () => {
  const stored = memory({west:5000,profile:{...structuredClone(EMPTY_PROFILE),skill:1.4}});
  const controller = createStripController(171,undefined,planStretch,{tide:false,living:false,memory:stored});
  assert.equal(controller.run.game.profile.skill,1.4);
  for (let i=0; i<240; i++) controller.step({moveY:-1,fire:true,aimX:400,aimY:0});
  const record = JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(record)),record.hash);
});
