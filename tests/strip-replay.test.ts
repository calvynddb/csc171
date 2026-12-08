import test from 'node:test';
import assert from 'node:assert/strict';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import type { StripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import type { StripReplay } from '../src/crawler/stripReplay.ts';
import { createStrip, stepStrip, stripHash } from '../src/crawler/strip.ts';
import type { StripRun } from '../src/crawler/strip.ts';
import type { Input } from '../src/crawler/simulation.ts';
import { waypoint } from '../src/crawler/geometry.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { liveBosses, markLegacyStripBosses, markLegacyStripGeometry } from '../src/crawler/bosses.ts';

/** Inputs only, so playback can reproduce them: steer north (or south) and shoot ahead. */
function drive(controller:StripController, direction:1|-1): Input {
  const {player,arena} = controller.run.game;
  const next = waypoint(player,{x:400,y:player.y-direction*500},11,[],arena);
  return {moveX:next.x-player.x,moveY:next.y-player.y,aimX:player.x,aimY:player.y-100,fire:true,dodge:controller.inputs.length%90 === 0};
}
const hashes:string[] = [];
const appliedAt:number[] = [];
function record(): {controller:StripController; json:string} {
  const controller = createStripController(171);
  hashes.length = 0;
  appliedAt.length = 0;
  const step = (input:Input) => {
    const before = controller.commits.length;
    controller.step(input);
    if (controller.commits.length > before) { hashes.push(stripHash(controller.run)); appliedAt.push(controller.inputs.length-1); }
  };
  const go = (direction:1|-1, done:()=>boolean) => {
    for (let i=0; i<3000 && !done() && controller.run.game.status === 'playing'; i++) step(drive(controller,direction));
    assert.ok(done(),'reached the target');
  };
  go(1,() => controller.run.furthestChunk >= 1);
  step({pause:true}); step({}); step({moveY:-1}); step({pause:true}); step({});
  go(-1,() => controller.run.game.player.y > 100);
  // Several inputs applied back to back, as one animation frame would.
  go(1,() => controller.run.furthestChunk >= 3);
  return {controller,json:JSON.stringify(recordStrip(controller))};
}
const state = ({game,parked,chunks,windowsClosed}:StripRun) => JSON.parse(JSON.stringify(
  {player:game.player,enemies:game.enemies,parked,cursors:chunks.map(chunk => chunk.cursors),windowsClosed}));
let recorded:{controller:StripController; json:string};
const recording = () => recorded ??= record();

test('JSON replay reproduces per-commit and final hashes without a planner', () => {
  const {controller,json} = recording(), data = JSON.parse(json) as StripReplay;
  assert.ok(data.commits.length >= 3);
  const seen:string[] = [];
  const run = replayStrip(data,(replayed) => seen.push(stripHash(replayed)));
  assert.deepEqual(seen,hashes);
  assert.equal(stripHash(run),data.hash);
  assert.deepEqual(state(run),state(controller.run));
});

test('finite strip recordings retain compatibility with earlier content envelopes', () => {
  for (const version of ['strip-2+','strip-3+','strip-4+','strip-5+','strip-6+','strip-7+']) {
    const data = JSON.parse(recording().json) as StripReplay;
    data.contentVersion = version+SETTINGS.contentVersion;
    assert.equal(stripHash(replayStrip(data)),data.hash);
    data.options.gated = true;
    assert.throws(() => replayStrip(data),/Incompatible strip replay/);
  }
});

test('pause retreat and multiple steps in one frame preserve commit ordering', () => {
  const {controller,json} = recording(), data = JSON.parse(json) as StripReplay;
  assert.ok(data.inputs.some(input => input.pause));
  const order = data.commits.map(commit => [commit.index,commit.afterInput]);
  assert.deepEqual(order.map(([index]) => index),order.map((_,i) => i+3));
  assert.ok(order.every(([,after],i) => !i || after >= order[i-1][1]));
  // Pause inputs share a simulation tick, so input indices outrun ticks.
  assert.ok(data.inputs.length > controller.run.game.tick);
  const applied:number[][] = [];
  replayStrip(data,(run,commit,input) => applied.push([commit.index,input]));
  assert.deepEqual(applied,order);
  assert.deepEqual(order.map(([,after]) => after),appliedAt);
});

test('missing duplicate or incompatible commits fail playback', () => {
  const {json} = recording();
  const broken = (edit:(data:StripReplay)=>void) => { const data = JSON.parse(json) as StripReplay; edit(data); return () => replayStrip(data); };
  assert.throws(broken(data => { data.commits.splice(0,1); }));
  assert.throws(broken(data => { data.commits.pop(); }),/Missing commit/);
  assert.throws(broken(data => { data.commits.splice(1,0,data.commits[0]); }));
  assert.throws(broken(data => { data.commits.reverse(); }));
  assert.throws(broken(data => { data.commits.at(-1)!.afterInput = data.inputs.length+5; }));
  assert.throws(broken(data => { data.initial.pop(); }));
  assert.throws(broken(data => { data.contentVersion = 'strip-0'; }),/Incompatible/);
  assert.throws(broken(data => { data.mode = 'room' as 'strip'; }),/Incompatible/);
});

test('a commit is accepted only at the input where the run first needs it', () => {
  const {json} = recording();
  for (const shift of [(after:number) => 0,(after:number) => after-1,(after:number) => after+1]) {
    const data = JSON.parse(json) as StripReplay;
    data.commits[0].afterInput = shift(data.commits[0].afterInput);
    assert.throws(() => replayStrip(data),/commit/i);
  }
});

test('an edited input fails the final hash check', () => {
  const data = JSON.parse(recording().json) as StripReplay;
  data.inputs[data.inputs.length-1] = {...data.inputs.at(-1),aimX:0,aimY:0};
  assert.throws(() => replayStrip(data),/hash/);
});

test('options round-trip through the replay record and an edited option fails the hash', () => {
  const controller = createStripController(171,undefined,undefined,{tide:true,living:false,memory:null});
  for (let i=0; i<30; i++) controller.step({moveY:-1});
  const json = JSON.stringify(recordStrip(controller)), data = JSON.parse(json) as StripReplay;
  assert.deepEqual(data.options,{tide:true,living:false,memory:null});
  assert.equal(stripHash(replayStrip(data)),data.hash);
  data.options.tide = false;
  assert.throws(() => replayStrip(data),/hash/);
});

function bossReplay(version:'strip-14'|'strip-15'):StripReplay {
  const controller=createStripController(171,undefined,undefined,{gated:true,tide:false,living:false,memory:null});
  const {seed,initial,options}=controller, inputs=[{moveY:-1}];
  const legacy=createStrip(seed,initial,options,true);
  if(version==='strip-14') markLegacyStripBosses(legacy.game);
  else markLegacyStripGeometry(legacy.game);
  stepStrip(legacy,inputs[0]);
  controller.dispose();
  return {version:1,mode:'strip',contentVersion:version+'+'+SETTINGS.contentVersion,
    seed,initial,options,inputs,commits:[],hash:stripHash(legacy)};
}

test('strip-14 live replays retain legacy boss actions', () => {
  const data=bossReplay('strip-14');
  const run=replayStrip(data);
  assert.equal(stripHash(run),data.hash);
  assert.equal(liveBosses(run.game),false);
});

test('strip-15 live replays retain live boss actions with their recorded geometry mode', () => {
  const data=bossReplay('strip-15');
  const run=replayStrip(data);
  assert.equal(stripHash(run),data.hash);
  assert.equal(liveBosses(run.game),true);
});

test('strip-20 live replays keep tactical combat and the prior weapon kit', () => {
  const controller=createStripController(171,undefined,undefined,{gated:true,tide:false,living:false,memory:null,weapon:'fan'});
  const {seed,initial,options}=controller;
  const inputs=Array.from({length:20},()=>({fire:true,aimX:400,aimY:0}));
  const previous=createStrip(seed,initial,options,false,false);
  for (const input of inputs) stepStrip(previous,input);
  controller.dispose();
  const data:StripReplay={version:1,mode:'strip',contentVersion:'strip-20+'+SETTINGS.contentVersion,
    seed,initial,options,inputs,commits:[],hash:stripHash(previous)};
  const run=replayStrip(data);
  assert.equal(stripHash(run),data.hash);
  assert.equal(run.game.tacticalKit,true);
  assert.equal(run.game.renewedKit,undefined);
});

test('strip-21 recordings keep their original instant release', () => {
  const controller=createStripController(171,undefined,undefined,{gated:true,tide:false,living:false,memory:null,weapon:'echo'});
  const {seed,initial,options}=controller;
  const inputs=[{fire:true,aimX:400,aimY:0}];
  const previous=createStrip(seed,initial,options,false,true,false);
  stepStrip(previous,inputs[0]);
  controller.dispose();
  const data:StripReplay={version:1,mode:'strip',contentVersion:'strip-21+'+SETTINGS.contentVersion,
    seed,initial,options,inputs,commits:[],hash:stripHash(previous)};
  const run=replayStrip(data);
  assert.equal(stripHash(run),data.hash);
  assert.equal(run.game.player.shots,1);
});
