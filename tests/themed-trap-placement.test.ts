import test from 'node:test';
import assert from 'node:assert/strict';
import { planStretch } from '../src/crawler/planner.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { hasDryTrapRoute, placeThemedTraps, THEME_TRAPS } from '../src/crawler/rooms.ts';
import type { RoomTheme } from '../src/crawler/rooms.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createStripController, shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { stripHash } from '../src/crawler/strip.ts';

function request(seed:number,revision:number):PlanRequest {
  return {seed,runId:1,revision,depth:2,build:{weapon:'echo',perks:{},item:null,maxHp:100},
    profile:{...EMPTY_PROFILE,rooms:3},frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,simpleKit:true};
}
const base:RoomPlan={shell:'court',cover:0,walls:[],waves:[],budget:0,target:0.2,counters:[],opportunity:'',predictedLoss:0,score:0,fallback:false};

test('each theme picks only its fittings; every full hazard footprint leaves a dry route',()=>{
  for(const theme of Object.keys(THEME_TRAPS) as RoomTheme[]) {
    const room={...base,h:672,walls:[{x:324,y:224,w:152,h:96}]};
    const traps=placeThemedTraps(room,theme,6,1004);
    assert.deepEqual(traps,placeThemedTraps(room,theme,6,1004));
    assert.ok(traps.length>=1 && traps.length<=2,theme);
    assert.ok(traps.every(trap=>THEME_TRAPS[theme].includes(trap.kind)));
    assert.ok(hasDryTrapRoute(room,traps),theme);
    for(const trap of traps) if(trap.kind==='jet') assert.equal(trap.x,trap.side==='west'?32:768);
  }
});

test('current free-play commits place hazards safely on the final room footprint, not the base layout',()=>{
  for(const [seed,indices] of [[1001,[4,6,7,10,11,13,14]],[1004,[4,6,7,10,11,13,14]]] as const) for(const index of indices) {
    const req=request(seed,index), result=planStretch(req), first=shapeStripCommit(index,result,req,true,null,true,true);
    assert.deepEqual(first,shapeStripCommit(index,result,req,true,null,true,true));
    assert.ok(!first.landmark && first.plan.theme && first.plan.traps?.length,[seed,index].join('/'));
    assert.ok(first.plan.traps.every(trap=>THEME_TRAPS[first.plan.theme!].includes(trap.kind)));
    assert.ok(hasDryTrapRoute(first.plan,first.plan.traps),[seed,index].join('/'));
  }
});

test('no hazards are forced across an impossible route, and research skips themed dressing',()=>{
  const room={...base,walls:[{x:24,y:184,w:752,h:80}]};
  assert.deepEqual(placeThemedTraps(room,'boiler',6,1001),[]);
  const req={...request(1001,6),experiment:true};
  const commit=shapeStripCommit(6,planStretch(req),req,true,null,true,true);
  assert.equal(commit.plan.traps,undefined);
});

test('recorded strip-33 plans still replay unchanged',()=>{
  const controller=createStripController(1001,undefined,undefined,{tide:false,memory:null,gated:true,living:true,
    dryRun:true,mods:true,relics:true,simpleKit:true,evolvedForge:true});
  for(let i=0;i<60;i++) controller.step({moveX:i<30?1:-1});
  const record=recordStrip(controller);
  assert.equal(record.contentVersion,STRIP_CONTENT);
  assert.equal(stripHash(replayStrip({...record,contentVersion:'strip-33+'+SETTINGS.contentVersion})),record.hash);
  controller.dispose();
});

