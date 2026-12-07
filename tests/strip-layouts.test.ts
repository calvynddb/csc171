import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRY, EXIT, HEIGHT, WIDTH, layout, legalRoom, predictorFeatures, stageStripWaves } from '../src/crawler/planner.ts';
import type { Planner, Rect, RoomPlan, Shell } from '../src/crawler/planner.ts';
import { CHAMBER_WALLS, SHRINE_POINTS } from '../src/crawler/simulation.ts';
import { BELL_ORIGIN, LEGACY_OPTIONS, STRIP_WALL, stripHash, roomPoint } from '../src/crawler/strip.ts';
import { generateStripLayout, measureStripLayout, validateStripLayout } from '../src/crawler/stripLayouts.ts';
import { createStripController, planInWorker } from '../src/crawler/stripPlanning.ts';
import type { PlanWorker } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { stripFightDepth } from '../src/crawler/difficulty.ts';

const options = {...LEGACY_OPTIONS,gated:true};
const seed = 171;

/** Planner assertions use the authored 448-high coordinates, before the live middle band is inserted. */
function authored(room:RoomPlan):RoomPlan {
  const delta=(room.h??HEIGHT)-HEIGHT;
  const restore=<T extends {y:number}>(point:T):T=>({...point,y:point.y-(point.y>=HEIGHT/2+delta?delta:0)});
  const {h,...plan}=room;
  return {...plan,walls:room.walls.map(restore),waves:room.waves.map(wave=>({...wave,spawns:wave.spawns.map(restore),altPads:wave.altPads.map(restore)}))};
}

test('fixed-shell fallbacks connect both open gates and all usable sockets', () => {
  const shells:Shell[] = ['elbow','court','market','cistern','belfryStair'];
  for (const shell of shells) for (const cover of [0,1,2]) {
    const {walls,pads} = layout(shell,cover);
    const room:RoomPlan = {shell,cover,walls,waves:[{trigger:'entry',at:0,spawns:[],altPads:pads}],budget:1,target:0,
      opportunity:'',counters:[],predictedLoss:0,score:0,fallback:false};
    assert.ok(validateStripLayout(room),`${shell}/${cover}`);
  }
});

test('strip hard rules reject blocked seams, disconnected routes, spawns and alternate landings', () => {
  const room = createStripController(seed).initial[0].plan;
  const spawn = room.waves[0].spawns[0], pad = room.waves[0].altPads.find(p => p.x!==spawn.x || p.y!==spawn.y)!;
  const over = ({x,y}:{x:number;y:number}):Rect => ({x:x-8,y:y-8,w:16,h:16});
  const barrier = {x:STRIP_WALL,y:300,w:WIDTH-2*STRIP_WALL,h:24};
  const north = {x:WIDTH/2-60,y:STRIP_WALL,w:120,h:8};
  const south = {...north,y:HEIGHT-STRIP_WALL-north.h};
  for (const wall of [over(ENTRY),over(EXIT),over(spawn),over(pad),barrier,north,south]) {
    assert.equal(validateStripLayout({...room,walls:[wall]}),false,JSON.stringify(wall));
  }
});

test('opening layouts are deterministic, keep encounter pads, and replay from recorded walls', () => {
  let fixed:ReturnType<Planner>|undefined;
  const workerJobs:Parameters<PlanWorker['postMessage']>[0][] = [];
  const worker:PlanWorker = {onmessage:null,onerror:null,postMessage:job => workerJobs.push(job),terminate() {}};
  const planner:Planner = req => {
    const reply = planInWorker({req});
    fixed = reply.plan;
    return reply.plan;
  };
  const controller = createStripController(seed,()=>worker,planner,options);
  const repeat = createStripController(seed,undefined,undefined,options);
  assert.deepEqual(controller.initial,repeat.initial);
  let changed = 0;
  for (const {index,plan} of controller.initial.slice(0,2)) {
    const base = fixed!.rooms[index], local=authored(plan);
    assert.deepEqual(local.waves,stageStripWaves(base,controller.run.game.player.build!,stripFightDepth(index)).waves);
    assert.ok(validateStripLayout(plan));
    assert.ok(legalRoom(local,controller.run.game.player.build!,true));
    assert.ok(measureStripLayout({...base,walls:local.walls}).score<=measureStripLayout(base).score);
    changed += Number(JSON.stringify(local.walls)!==JSON.stringify(base.walls));
  }
  assert.ok(changed>0);
  for (let tick=0;tick<120;tick++) controller.step({});
  const replay = JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(replay)),replay.hash);
  assert.equal(workerJobs.length,0);
});

test('gated lookahead commits the worker-generated geometry and restamps predictor features', () => {
  const jobs:Parameters<PlanWorker['postMessage']>[0][] = [];
  const mock:PlanWorker = {onmessage:null,onerror:null,postMessage:job => jobs.push(job),terminate() {}};
  const controller = createStripController(seed,()=>mock,undefined,options), {run} = controller;
  const first = run.chunks[0];
  first.cursors = first.plan.waves.map(wave => wave.spawns.length);
  run.game.enemies.forEach(enemy => enemy.hp=0);
  controller.step({});
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].strip?.index,3);
  Object.assign(run.game.player,roomPoint(run.chunks[1],ENTRY));
  controller.step({});
  assert.equal(run.chunks.length,3);

  const job = jobs[0], reply = planInWorker(job), commit = reply.commit!;
  const base = reply.plan.rooms[0];
  assert.deepEqual(authored(commit.plan).walls,generateStripLayout(base,parseInt(reply.key,16)^3,job.req.build).walls);
  assert.deepEqual(commit.plan.features,predictorFeatures(authored(commit.plan),job.req));
  assert.ok(validateStripLayout(commit.plan));
  mock.onmessage!({data:reply});
  controller.step({});
  assert.deepEqual(run.chunks[3].plan,commit.plan);

  const shrine = planInWorker({req:{...job.req,revision:5,searchOffers:true},strip:{index:5,side:null}}).commit!;
  const boss = planInWorker({req:{...job.req,revision:9},strip:{index:9,side:null}}).commit!;
  assert.equal(shrine.landmark,'shrine');
  assert.deepEqual(shrine.plan.walls,[]);
  assert.equal(shrine.offers?.length,3);
  assert.ok(validateStripLayout(shrine.plan,SHRINE_POINTS));
  assert.equal(boss.landmark,'bell');
  assert.deepEqual(boss.plan.walls,CHAMBER_WALLS);
  assert.ok(validateStripLayout(boss.plan,[BELL_ORIGIN]));
});
