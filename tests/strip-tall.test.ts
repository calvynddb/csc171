import test from 'node:test';
import assert from 'node:assert/strict';
import { HEIGHT, planRules } from '../src/crawler/planner.ts';
import type { RoomPlan, PlanRequest } from '../src/crawler/planner.ts';
import { buildStripArena, chunkIndexAt, createStrip, roomHeight, roomPoint, roomTop, stripGate } from '../src/crawler/strip.ts';
import { createStripController, shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import { stretchRoom } from '../src/crawler/rooms.ts';
import { validateStripLayout } from '../src/crawler/stripLayouts.ts';
import { collides, move, waypoint } from '../src/crawler/geometry.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { dodgy, stripBot } from '../src/crawler/bots.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

const base:RoomPlan={shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
const options={gated:true,tide:true,living:false,memory:null,weapon:'reed' as const};
const mixed=()=>createStrip(171,[448,896,672,448].map((h,index)=>({index,key:String(index),plan:h===HEIGHT?base:{...base,h}})),options);

test('mixed heights own their south seam and extrapolate beyond the retained range',()=>{
  const run=mixed(),chunks=run.chunks;
  assert.deepEqual(chunks.map(roomTop),[-0,-896,-1568,-2016]);
  assert.deepEqual(chunks.map(roomHeight),[448,896,672,448]);
  assert.equal('top' in chunks[0],false);
  for(const chunk of chunks) {
    assert.equal(chunkIndexAt(roomTop(chunk)+roomHeight(chunk),true,chunks),chunk.index);
    assert.equal(chunkIndexAt(roomTop(chunk)+0.01,true,chunks),chunk.index);
    assert.equal(chunkIndexAt(roomTop(chunk),true,chunks),chunk.index+1);
  }
  const retained=chunks.slice(1,3);
  assert.equal(chunkIndexAt(1,true,retained),0);
  assert.equal(chunkIndexAt(-1568,true,retained),3);
  assert.equal(chunkIndexAt(-2016,true,retained),4);
});

test('arena gates, jambs, bounds and cover use the variable north seams',()=>{
  const run=mixed(),cover={x:160,y:620,w:48,h:48};
  run.chunks[1].plan={...run.chunks[1].plan,walls:[cover]};
  const arena=buildStripArena(run.chunks,true);
  assert.deepEqual(arena.rooms,run.chunks.map(chunk=>({top:roomTop(chunk),h:roomHeight(chunk)})));
  assert.equal(arena.bounds.y,roomTop(run.chunks.at(-1)!));
  assert.equal(arena.bounds.y+arena.bounds.h,HEIGHT);
  assert.ok(arena.solids.some(wall=>wall.x===cover.x&&wall.y===roomTop(run.chunks[1])+cover.y&&wall.w===cover.w&&wall.h===cover.h));
  for(const chunk of run.chunks) {
    const gate=stripGate(chunk.index,roomTop(chunk));
    assert.ok(arena.perimeter.some(wall=>wall.x===0&&wall.y===gate.y));
    if(chunk.gateOpen===false) assert.ok(arena.perimeter.some(wall=>wall.x===gate.x&&wall.y===gate.y));
  }
});

test('stretched live plans remain connected over development seeds and preserve planner features',()=>{
  let tall=0;
  const committedHeights=new Set<number>();
  for(let seed=1;seed<=80;seed++) {
    const req:PlanRequest={seed,runId:1,revision:3,depth:1,build:{weapon:'reed',perks:{},item:null,maxHp:100},
      profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true};
    const plan=planRules(req);
    for(const room of plan.rooms) for(const h of [672,896]) {
      const stretched=stretchRoom(room,h);
      assert.ok(validateStripLayout(stretched),`seed ${seed}, height ${h}`);
      assert.deepEqual(stretched.features,room.features);
      if(stretched.h) tall++;
    }
    const committed=shapeStripCommit(3,plan,req,true,null,false).plan;
    assert.ok(validateStripLayout(committed),`committed seed ${seed}`);
    committedHeights.add(committed.h??HEIGHT);
    for(const index of [0,2,5,9]) assert.equal(shapeStripCommit(index,plan,req,true,null,false).plan.h,undefined,'opening and landmarks stay 1x');
    assert.equal(shapeStripCommit(3,plan,{...req,experiment:true},true,null,false).plan.h,undefined,'experiment remains 1x');
  }
  assert.ok(tall>100,'many valid rooms actually stretch');
  assert.deepEqual([...committedHeights].sort((a,b)=>a-b),[448,672,896]);
});

test('waypoint crosses a two-height room around cover and through its north seam',()=>{
  const run=mixed(),chunk=run.chunks[1];
  chunk.gateOpen=true;
  run.chunks[0].gateOpen=true;
  const point=roomPoint(chunk,{x:400,y:820}),goal=roomPoint(run.chunks[2],{x:400,y:600});
  const arena=buildStripArena(run.chunks,true);
  const wall={x:320,y:roomTop(chunk)+400,w:160,h:64};
  arena.solids=[...arena.solids,wall];
  for(let tick=0;tick<1200&&point.y>goal.y+5;tick++) {
    const next=waypoint(point,goal,11,[],arena),length=Math.hypot(next.x-point.x,next.y-point.y)||1;
    move(point,(next.x-point.x)/length*3,(next.y-point.y)/length*3,11,[],arena);
    assert.equal(collides(point,11,[],arena),false);
  }
  assert.ok(point.y<roomTop(chunk),'crossed the north seam');
  assert.ok(Math.hypot(point.x-goal.x,point.y-goal.y)<8);
});

test('a live bot clears six rooms with tall rooms on development seeds',()=>{
  const seed=1014;
  assert.ok(STRIP_SETTINGS.seeds.dev.includes(seed)&&seed<3001,'held-out seeds are excluded');
  // The scripted bot uses the normal maximum permanent upgrades, with no simulation cheats.
  const controller=createStripController(seed,undefined,undefined,{...options,weapon:'echo',upgrades:{vigor:3,edge:3,stride:2,mending:3}});
  const run=controller.run,bot=stripBot(dodgy);
  let tall=false;
  for(let tick=0;tick<18000&&run.game.status==='playing'&&run.windowsClosed<6;tick++) {
    tall ||= run.chunks.some(chunk=>chunk.entered&&roomHeight(chunk)>HEIGHT);
    controller.step(bot(run.game));
  }
  assert.ok(tall,'entered a tall room');
  assert.ok(run.windowsClosed>=6,'cleared six rooms');
  assert.equal(run.game.status,'playing');
  controller.dispose();
});
