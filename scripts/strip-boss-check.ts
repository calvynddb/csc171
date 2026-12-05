// Measure minimax on states emitted by the strip simulation, with setup and cloning outside the timer.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { dodgy, mobile } from '../src/crawler/bots.ts';
import { chooseBossAction } from '../src/crawler/champion.ts';
import type { BossSnapshot, Decision } from '../src/crawler/champion.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { BELL_CHUNK, LEGACY_OPTIONS, chunkAt, toWorld } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';

const legacy = process.argv.includes('--legacy');
const fights = [
  {seed:171,weapon:'reed',x:200,bot:mobile,depth:1},
  {seed:172,weapon:'echo',x:400,bot:dodgy,depth:2},
  {seed:173,weapon:'fan',x:600,bot:dodgy,depth:4},
  {seed:174,weapon:'echo',x:235,bot:mobile,depth:3},
  {seed:175,weapon:'reed',x:440,bot:dodgy,depth:5},
  {seed:176,weapon:'fan',x:565,bot:mobile,depth:7},
] as const;
const samples:{snapshot:BossSnapshot; profile:Profile; decision:Decision}[] = [];
const live:number[] = [];
for (const {seed,weapon,x,bot,depth} of legacy ? fights.slice(0,3) : fights) {
  const controller = createStripController(seed,undefined,undefined,{...LEGACY_OPTIONS,weapon,...(legacy ? {} : {gated:true})});
  const {run} = controller, {game} = run;
  game.cheats.invulnerable = true;
  const bossRoom = legacy ? BELL_CHUNK : depth*STRIP_SETTINGS.rooms.bossEvery-1;
  // Stage the approach. The real strip controller builds the arena and spawns the timed Keeper.
  for (let room=0; room<=bossRoom; room++) {
    if (room || !legacy) {
      Object.assign(game.player,toWorld(room,{x:400,y:360}));
      controller.step({});
    }
    for (let tick=0; !legacy && room<bossRoom && chunkAt(run,room)?.gateOpen===false; tick++) {
      assert.ok(tick<900, `Seed ${seed}: approach stalled in room ${room+1}`);
      for (const enemy of [...game.enemies,...run.parked]) enemy.hp = 0;
      if (game.boss) game.boss.hp = 0;
      controller.step({});
    }
  }
  assert.equal(game.boss?.id,'keeper');
  if (legacy) delete game.bossPolicy; // Benchmark the former strip geometry with minimax enabled.
  assert.equal(game.bossPolicy,undefined);
  Object.assign(game.player,toWorld(bossRoom,{x,y:340}));
  const start = samples.length;
  let stepStart = 0;
  game.onBossDecision = (snapshot,decision) => {
    live.push(performance.now()-stepStart);
    samples.push({snapshot:structuredClone(snapshot),profile:structuredClone(game.profile),decision});
  };
  const cleared = () => legacy ? run.finished : chunkAt(run,bossRoom)?.gateOpen === true;
  for (let tick=0; tick<24000 && !cleared(); tick++) {
    const input = bot(game);
    stepStart = performance.now();
    controller.step(input);
  }
  assert.ok(cleared(),`Seed ${seed}: Keeper has ${game.boss?.hp} HP remaining`);
  assert.ok(samples.length>start,`Seed ${seed}: Keeper made no decisions`);
  console.log(`Strip seed ${seed}, room ${bossRoom+1}, depth ${game.depth}: ${samples.length-start} decisions, ${game.walls.length} solids, Keeper defeated`);
  controller.dispose();
}

const full:number[] = [], local:number[] = [];
const digest = createHash('sha256');
for (let repeat=0; repeat<5; repeat++) {
  for (const {snapshot,profile,decision} of samples) {
    // Alternate which version runs first on the same snapshot.
    for (const cull of repeat%2 === 0 ? [false,true] : [true,false]) {
      const start = performance.now();
      const result = chooseBossAction(snapshot,profile,cull);
      (cull ? local : full).push(performance.now()-start);
      assert.deepEqual(result,decision);
      if (cull && repeat === 0) digest.update(JSON.stringify(result));
    }
  }
}
const quantile = (times:number[],q:number) => times.sort((a,b) => a-b)[Math.ceil(q*times.length)-1];
for (const [name,times] of [['Live tick start to decision (upper bound)',live],['Full geometry',full],['Culled geometry',local]] as const)
  console.log(`${name}: p50 ${quantile(times,0.5).toFixed(2)} ms, p95 ${quantile(times,0.95).toFixed(2)} ms (n=${times.length})`);
console.log(`${samples.length} unique snapshots, ${samples.filter(s => s.decision.plies === 2).length} two-ply, full decision parity`);
console.log(`Decision SHA-256: ${digest.digest('hex')}`);
if (quantile(local,0.95) >= 8) {
  console.error('Culled minimax missed the p95 budget of under 8 ms.');
  process.exitCode = 1;
}
