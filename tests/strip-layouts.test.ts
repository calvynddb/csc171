import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sliceCount } from '../src/crawler/stack.ts';
import { ENTRY, EXIT, HEIGHT, WIDTH, layout, legalRoom, predictorFeatures, stageStripWaves } from '../src/crawler/planner.ts';
import type { Planner, Rect, RoomPlan, Shell } from '../src/crawler/planner.ts';
import { CHAMBER_WALLS, SHRINE_POINTS } from '../src/crawler/simulation.ts';
import { BELL_ORIGIN, LEGACY_OPTIONS, STRIP_WALL, stripHash, roomPoint } from '../src/crawler/strip.ts';
import { generateStripLayout, measureStripLayout, stripRoutes, validateStripLayout } from '../src/crawler/stripLayouts.ts';
import { createStripController, planInWorker } from '../src/crawler/stripPlanning.ts';
import type { PlanWorker } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { stripFightDepth } from '../src/crawler/difficulty.ts';
import { roomTheme } from '../src/crawler/rooms.ts';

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

test('live room themes produce deterministic, distinct navigable wall layouts', () => {
  const source=createStripController(seed).initial[0].plan, build=createStripController(seed).run.game.player.build!;
  const themes=['market','archive','cistern','foundry','crypt','boiler'] as const;
  assert.ok(themes.includes(roomTheme(seed,2)));
  const layouts=themes.map(theme=>generateStripLayout({...source,theme,walls:[],waves:[]},seed,build));
  for(const room of layouts) assert.ok(validateStripLayout(room),room.theme);
  assert.equal(new Set(layouts.map(room=>JSON.stringify(room.walls))).size,themes.length);
  for(const theme of themes) {
    const fixed=generateStripLayout({...source,theme,walls:[],waves:[]},seed,build,false);
    assert.ok(fixed.walls.length>0,theme);
    assert.ok(validateStripLayout(fixed),theme);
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
  assert.deepEqual(authored(commit.plan).walls,generateStripLayout({...base,theme:commit.plan.theme},parseInt(reply.key,16)^3,job.req.build).walls);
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

test('live motifs keep a west and an east way round a blocked centre line', () => {
  const controller=createStripController(seed), source=controller.initial[0].plan, build=controller.run.game.player.build!;
  for(const theme of ['market','archive','cistern','foundry','crypt','boiler'] as const) {
    const room=generateStripLayout({...source,theme,walls:[],waves:[]},seed,build);
    assert.deepEqual(stripRoutes(room.walls),{west:true,east:true},theme);
    assert.ok(room.walls.some(wall=>wall.x<WIDTH/2+40 && wall.x+wall.w>WIDTH/2-40),theme);
  }
  assert.deepEqual(stripRoutes([{x:STRIP_WALL,y:200,w:WIDTH/2,h:24}]),{west:false,east:true});
});

test('live motifs survive real encounter spawn pads on development seeds', () => {
  for(const devSeed of [1001,1002,1003]) {
    const controller=createStripController(devSeed,undefined,undefined,options), source=controller.initial[0].plan;
    for(const theme of ['market','archive','cistern','foundry','crypt','boiler'] as const) {
      const room=generateStripLayout({...authored(source),theme},devSeed,controller.run.game.player.build!);
      assert.ok(room.walls.some(wall=>wall.x<WIDTH/2+40 && wall.x+wall.w>WIDTH/2-40),`${devSeed} ${theme}`);
      assert.deepEqual(stripRoutes(room.walls),{west:true,east:true},`${devSeed} ${theme}`);
      assert.ok(validateStripLayout(room),`${devSeed} ${theme}`);
    }
  }
});

test('roomier free play adds real fight floor without changing landmarks, experiment, or replay', () => {
  const seed=1002, baseline=createStripController(seed,undefined,undefined,options);
  const wideOptions={...options,roomier:true as const};
  const opened=createStripController(seed,undefined,undefined,wideOptions);
  assert.equal(opened.initial[0].plan.h,560);
  assert.equal(baseline.initial[0].plan.h,undefined);
  for(const [index,entry] of opened.initial.entries()) {
    const room=entry.plan, base=baseline.initial[index].plan;
    if(entry.landmark) { assert.deepEqual(entry,baseline.initial[index]); continue; }
    assert.equal(room.h,Math.min(896,(base.h??HEIGHT)+112));
    assert.deepEqual(authored(room).waves,authored(base).waves);
    assert.ok(validateStripLayout(room));
  }
  const experiment={...options,experiment:true as const};
  const control=createStripController(seed,undefined,undefined,experiment);
  assert.deepEqual(createStripController(seed,undefined,undefined,{...wideOptions,experiment:true}).initial,control.initial);
  let commitRequest:Parameters<PlanWorker['postMessage']>[0]|undefined;
  const worker:PlanWorker={onmessage:null,onerror:null,postMessage:job=>{commitRequest=job;},terminate() {}};
  const tracked=createStripController(seed,()=>worker,undefined,wideOptions);
  const first=tracked.run.chunks[0];
  first.cursors=first.plan.waves.map(wave=>wave.spawns.length);
  tracked.run.game.enemies.forEach(enemy=>enemy.hp=0);
  tracked.step({});
  assert.equal(commitRequest?.strip?.roomier,true);
  const job=commitRequest!;
  const regular=planInWorker({...job,strip:{...job.strip!,roomier:undefined}}).commit!;
  const bigger=planInWorker(job).commit!;
  assert.equal(bigger.plan.h,Math.min(896,(regular.plan.h??HEIGHT)+112));
  assert.ok(validateStripLayout(bigger.plan));
  for(const index of [5,9]) {
    const landmark=planInWorker({...job,strip:{...job.strip!,index}}).commit!;
    assert.ok(landmark.landmark);
    assert.equal(landmark.plan.h,undefined);
  }
  for(let i=0;i<60;i++) opened.step({});
  const replay=JSON.parse(JSON.stringify(recordStrip(opened)));
  assert.equal(stripHash(replayStrip(replay)),replay.hash);
});

test('shrine stack strips must hold whole square slices', () => {
  const png=readFileSync(new URL('../public/sprites/renewed/shrine-stack.png',import.meta.url));
  assert.equal(sliceCount(png.readUInt32BE(16),png.readUInt32BE(20)),20);
  assert.equal(sliceCount(481,24),0);
});
