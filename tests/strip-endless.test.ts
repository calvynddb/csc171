import test from 'node:test';
import assert from 'node:assert/strict';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { chunkAt, chunkIndexAt, nextChunkIndex, stripHash, roomPoint } from '../src/crawler/strip.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { requestKey } from '../src/crawler/planner.ts';
import type { Planner, RoomPlan } from '../src/crawler/planner.ts';
import { dodgy, stripBot } from '../src/crawler/bots.ts';
import { PLAYER_RADIUS } from '../src/crawler/simulation.ts';

const options = {tide:true,living:false,memory:null,gated:true};
const room = ():RoomPlan => ({shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,
  opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const fake:Planner = req => ({key:requestKey(req),depth:req.depth,revision:req.revision,
  rooms:[room(),room(),room()],offers:[{type:'heart'},{type:'heart'},{type:'heart'}],
  energy:0,proposals:0,legalProposals:0,fallback:false});

test('endless rooms keep a bounded suffix and rotates locked bosses at the configured interval', () => {
  const controller=createStripController(171,undefined,fake,options), {run}=controller;
  run.game.cheats.invulnerable=true;
  const bosses:number[]=[], shrines:number[]=[], health:number[]=[];
  const rooms=Math.ceil((STRIP_SETTINGS.stream.replayCommits+1)/STRIP_SETTINGS.rooms.bossEvery)*STRIP_SETTINGS.rooms.bossEvery;
  for(let index=0;index<rooms;index++) {
    Object.assign(run.game.player,roomPoint(chunkAt(run,index)!,{x:400,y:320}));
    controller.step({});
    const chunk=chunkAt(run,index)!;
    assert.ok(chunk,'committed room '+index);
    if(chunk.landmark==='bell') {
      bosses.push(index); health.push(run.game.boss!.maxHp);
      const variant = [undefined,'sluiceRegent','floodSmith'][(bosses.length-1)%3];
      assert.equal(run.game.boss!.variant,variant);
      assert.equal(run.game.boss!.id,variant==='floodSmith'?'matron':'keeper');
      assert.equal(run.game.bossPolicy,undefined);
      assert.equal(chunk.gateOpen,false);
      assert.equal(run.windowsClosed,index);
      run.game.boss!.hp=0;
      controller.step({});
      assert.equal(chunk.gateOpen,true);
      assert.equal(run.windowsClosed,index+1);
      assert.equal(run.finished,false);
    } else if(chunk.landmark==='shrine') shrines.push(index);
    assert.ok(run.chunks.length<=STRIP_SETTINGS.stream.keepBehind+3);
    assert.ok(run.windows.length<=STRIP_SETTINGS.stream.windowLogs);
    assert.ok(run.game.walls.length<=64);
    assert.equal(nextChunkIndex(run),index+3);
  }
  assert.deepEqual(bosses,Array.from({length:rooms/STRIP_SETTINGS.rooms.bossEvery},(_,i)=>(i+1)*STRIP_SETTINGS.rooms.bossEvery-1));
  assert.ok(health.every((hp,i)=>i<3||hp>health[i-3]),'each returning boss scales with depth');
  assert.deepEqual(shrines.slice(0,6),[2,5,8,12,15,18]);
  assert.ok(run.chunks[0].index>200);
  assert.equal(controller.replayAvailable,false,'passing the commit recording limit keeps the run playing');
  assert.deepEqual([controller.inputs.length,controller.commits.length],[0,0]);
  assert.throws(()=>recordStrip(controller),/recording limit/);
  const first=run.chunks[0].index;
  for(let tick=0;tick<600;tick++) controller.step({moveY:1});
  assert.equal(run.chunks[0].index,first);
  assert.ok(run.game.player.y<=run.game.arena!.perimeter[2].y-PLAYER_RADIUS+1e-8,'retired rooms have a solid south boundary');
  assert.ok(chunkAt(run,chunkIndexAt(run.game.player.y,true,run.chunks)),'retreat remains in retained terrain');
  run.game.cheats.invulnerable=false;
  run.game.time=1e6;
  run.tideY=run.game.player.y+10;
  for(let tick=0;tick<60;tick++) controller.step({});
  assert.ok(run.tideY<run.game.player.y);
  assert.equal(run.finished,false);
});

test('bounded recording explicitly becomes unavailable and releases its stored history', () => {
  const controller=createStripController(171,undefined,fake,options);
  for(let tick=0;tick<=STRIP_SETTINGS.stream.replayInputs;tick++) controller.step({pause:true});
  assert.equal(controller.replayAvailable,false);
  assert.deepEqual([controller.inputs.length,controller.commits.length],[0,0]);
  assert.throws(()=>recordStrip(controller),/recording limit/);
  assert.ok(controller.inputCount>STRIP_SETTINGS.stream.replayInputs);
});

test('idle paused frames preserve the bounded recording budget', () => {
  const controller=createStripController(171,undefined,fake,options);
  controller.step({pause:true});
  for(let tick=0;tick<STRIP_SETTINGS.stream.replayInputs+1;tick++) controller.step({});
  assert.equal(controller.inputCount,1);
  assert.equal(controller.inputs.length,1);
  assert.equal(controller.replayAvailable,true);
  controller.step({pause:true});
  assert.equal(controller.run.game.paused,false);
  assert.equal(stripHash(replayStrip(JSON.parse(JSON.stringify(recordStrip(controller))))),stripHash(controller.run));
});

test('endless replay retains deterministic hashes with a discarded dungeon prefix', () => {
  const controller=createStripController(171,undefined,fake,{...options,tide:false});
  // Empty fights open immediately, so ordinary walking reaches a discarded prefix using inputs alone.
  for(let tick=0;tick<1800;tick++) controller.step({moveY:-1});
  assert.ok(controller.run.chunks[0].index>0);
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(record)),record.hash);
});

test('an actual first strip boss kill opens its gate once and replays deterministically', () => {
  const controller=createStripController(171,undefined,fake,{...options,tide:false,upgrades:{vigor:20,edge:10,stride:0,mending:0}}), {run}=controller; // strip bosses carry 2.5x hp: the scripted bot needs vigor and edge to finish the longer fight
  const traverse = stripBot(dodgy);
  for(let tick=0;tick<10000 && run.game.status==='playing';tick++) {
    const boss=run.game.boss;
    controller.step(boss && boss.hp>0 ? dodgy(run.game) : traverse(run.game));
    if(run.game.boss && run.game.boss.hp<=0) break;
  }
  assert.equal(run.game.status,'playing');
  assert.equal(run.game.boss?.hp,0);
  assert.ok(run.game.boss!.decisions>0);
  assert.equal(run.game.kills,1);
  assert.equal(chunkAt(run,STRIP_SETTINGS.rooms.bossEvery-1)?.gateOpen,true);
  const closed=run.windowsClosed;
  controller.step({});
  assert.equal(run.windowsClosed,closed);
  assert.equal(run.game.kills,1);
  assert.equal(run.finished,false);
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  const played=replayStrip(record);
  assert.equal(stripHash(played),record.hash);
  assert.equal(played.game.kills,1);
});
