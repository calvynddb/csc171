import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrip, stepStrip, stripHash, toWorld, chunkAt, roomPoint, chosenOffering } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { requestKey } from '../src/crawler/planner.ts';
import type { Planner, RoomPlan, Wave } from '../src/crawler/planner.ts';
import type { Reward } from '../src/crawler/content.ts';
import { spawnEnemy, SHRINE_POINTS } from '../src/crawler/simulation.ts';
import { offeringFragment } from '../src/crawler/vfx/shrineOffer.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

const options:StripOptions = {tide:false,living:false,memory:null,gated:true};
const spawn = {x:400,y:100,kind:'siltMortar' as const,affix:null};
const entry:Wave = {trigger:'entry',at:0,spawns:[spawn],altPads:[{x:120,y:100},{x:680,y:100}]};
const OFFERS:[Reward,Reward,Reward] = [{type:'heart'},{type:'perk',perk:'undertow'},{type:'item',item:'tideWard'}];
const plan = (waves:Wave[]=[]):RoomPlan => ({shell:'court',cover:1,walls:[],waves,budget:6,target:0.1,
  opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const fake:Planner = req => ({key:requestKey(req),depth:1,revision:req.revision,
  rooms:[plan([entry]),plan([entry]),plan([entry])],offers:OFFERS,
  energy:0,proposals:0,legalProposals:0,fallback:false});
test('unchosen offering tiles peel off and fall away without sim randomness', () => {
  assert.deepEqual(offeringFragment(3,5,0,0),{x:-0,y:0,alpha:1});
  const fleck=offeringFragment(3,5,0,410);
  assert.ok(fleck.alpha>0&&fleck.alpha<1);
  assert.ok(fleck.y>0);
  assert.notDeepEqual(fleck,offeringFragment(3,5,2,410));
  assert.equal(offeringFragment(3,5,0,760).alpha,0);
});

const strip = (waves:Wave[]=[entry], extra:Partial<StripOptions>={}) => createStrip(171,
  [0,1,2].map(index => ({index,key:'k'+index,plan:plan(index===0 ? waves : [])})),{...options,...extra});

test('a locked north gate blocks walking, dodge, Blink Shell and projectiles', () => {
  const run = strip(), game = run.game;
  Object.assign(game.player,{x:400,y:60});
  for (let tick=0; tick<30; tick++) stepStrip(run,{moveY:-1,dodge:tick===0,aimX:400,aimY:-100,fire:true});
  assert.ok(game.player.y>=35,String(game.player.y));
  assert.equal(run.furthestChunk,0);
  assert.equal(run.chunks[0].gateOpen,false);
  assert.ok(game.projectiles.filter(shot => shot.owner==='player').every(shot => shot.y>=24));
  const blink=strip();
  Object.assign(blink.game.player,{x:400,y:60});
  blink.game.player.build!.item='blinkShell';
  stepStrip(blink,{aimX:400,aimY:-100,item:true});
  assert.ok(blink.game.player.y>=35,String(blink.game.player.y));
  assert.equal(blink.furthestChunk,0);
});

test('pending waves and living parked children keep the gate closed until the last kill', () => {
  const run = strip([entry,{...entry,trigger:'time',at:10}]);
  run.game.enemies[0].hp=0;
  stepStrip(run,{});
  assert.equal(run.chunks[0].cursors[1],1);
  assert.equal(run.chunks[0].gateOpen,false);
  run.game.enemies.forEach(enemy => { enemy.hp=0; });
  const child = spawnEnemy(run.game,{...spawn,kind:'swarmling'},toWorld(2,spawn),0);
  run.game.enemies.splice(run.game.enemies.indexOf(child),1);
  run.parked.push(child);
  stepStrip(run,{});
  assert.equal(run.chunks[0].gateOpen,false);
  child.hp=0;
  stepStrip(run,{});
  assert.equal(run.chunks[0].gateOpen,true);
  Object.assign(run.game.player,{x:400,y:60});
  for (let tick=0; tick<30; tick++) stepStrip(run,{moveY:-1});
  assert.ok(run.game.player.y<0);
});

test('a wave exceeding the living cap keeps the gate locked while spawns are pending', () => {
  const wave:Wave={...entry,spawns:Array.from({length:10},(_,i)=>({...spawn,x:110+i*60,y:80})),
    altPads:Array.from({length:10},(_,i)=>({x:110+i*60,y:140}))};
  const run=strip([wave]);
  const cap=STRIP_SETTINGS.tactical.bodies[0];
  for(let admitted=cap;admitted<wave.spawns.length+cap;admitted+=cap) {
    assert.equal(run.chunks[0].cursors[0],Math.min(admitted,wave.spawns.length));
    assert.ok(run.game.enemies.filter(enemy=>enemy.hp>0).length<=cap);
    assert.equal(run.chunks[0].gateOpen,false);
    if(admitted>=wave.spawns.length) break;
    run.game.enemies.forEach(enemy=>{enemy.hp=0;});
    stepStrip(run,{});
  }
  run.game.enemies.forEach(enemy=>{enemy.hp=0;});
  stepStrip(run,{});
  assert.equal(run.chunks[0].gateOpen,true);
});

test('controller repeats two fights and an empty shrine offering around inserted bosses', () => {
  const controller=createStripController(171,undefined,fake,options), {run}=controller;
  const shrines:number[]=[], bells:number[]=[];
  for(let index=0;index<24;index++) {
    Object.assign(run.game.player,roomPoint(chunkAt(run,index)!,{x:400,y:300}));
    run.game.enemies.forEach(enemy=>{enemy.hp=0;});
    controller.step({});
    const chunk=chunkAt(run,index)!;
    if(chunk.landmark==='bell') {
      bells.push(index); run.game.boss!.hp=0; controller.step({});
    }
    if(chunk.landmark==='shrine') {
      shrines.push(index);
      assert.deepEqual(chunk.plan.waves,[]);
      assert.deepEqual(chunk.plan.walls,[]);
      // The last offering is swapped for a new perk or item in live strip play; the first two are the planner's.
      assert.deepEqual(chunk.offers!.slice(0,2),OFFERS.slice(0,2));
    }
    if(index===2) {
      assert.equal(chosenOffering(chunk),undefined);
      Object.assign(run.game.player,roomPoint(chunkAt(run,2)!,SHRINE_POINTS[1]));
      controller.step({interact:true});
      assert.equal(run.game.player.build!.perks.undertow,1);
      assert.equal(chosenOffering(chunk),1);
      assert.equal(chosenOffering(structuredClone(chunk)),undefined,'visual selection does not enter recorded state');
      controller.step({}); controller.step({interact:true});
      assert.equal(run.game.player.build!.perks.undertow,1);
    }
  }
  assert.deepEqual(shrines,[2,5,8,12,15,18,22]);
  assert.deepEqual(bells,[9,19]);
});

test('live tide waits while a room is locked and pending waves remain admissible', () => {
  const run=strip([entry,{...entry,trigger:'time',at:80}],{tide:true});
  run.game.enemies[0].stun=1e6;
  Object.assign(run.game.player,{x:400,y:350});
  for(let tick=0;tick<1800;tick++) stepStrip(run,{});
  assert.equal(run.tideY,578);
  assert.equal(run.game.player.hp,100);
  assert.equal(run.chunks[0].gateOpen,false);
  run.game.enemies[0].hp=0;
  stepStrip(run,{});
  assert.equal(run.chunks[0].cursors[1],1);
  assert.equal(run.chunks[0].gateOpen,false);
});

test('gated lock, final kill, crossing and commits replay to the recorded hash', () => {
  const controller=createStripController(171,undefined,fake,options), {run}=controller;
  let locked=false, opened=false;
  for(let tick=0;tick<900 && run.furthestChunk<1 && run.game.status==='playing';tick++) {
    locked ||= run.chunks[0].gateOpen===false;
    opened ||= run.chunks[0].gateOpen===true;
    const enemy=run.game.enemies.find(enemy=>enemy.hp>0);
    controller.step({aimX:enemy?.x??400,aimY:enemy?.y??-100,fire:true,moveY:run.chunks[0].gateOpen ? -1 : 0});
  }
  assert.ok(locked && opened);
  assert.equal(run.furthestChunk,1);
  assert.equal(controller.commits.length,1);
  const recording=JSON.parse(JSON.stringify(recordStrip(controller)));
  const played=replayStrip(recording);
  assert.equal(stripHash(played),recording.hash);
  assert.equal(played.chunks[0].gateOpen,true);
  recording.initial[0].plan.waves[0].spawns=[];
  assert.throws(()=>replayStrip(recording),/hash|commit/i);
});
