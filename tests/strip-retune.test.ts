import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetFor, planRules } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { lossTarget, stripFightDepth, stripLossTarget } from '../src/crawler/difficulty.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createGame, foldOutcome } from '../src/crawler/simulation.ts';
import { updateFit } from '../src/crawler/onlineFit.ts';
import { fitPlanner } from '../src/crawler/experiment.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { stripHash } from '../src/crawler/strip.ts';
const req:PlanRequest={seed:1001,runId:1,revision:0,depth:1,build:{weapon:'reed',perks:{},item:null,maxHp:100},
  profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true};

test('strip ramp counts fight rooms while skipping shrines and bosses',()=>{
  assert.deepEqual(Array.from({length:12},(_,i)=>stripFightDepth(i)),[1,2,2,3,4,4,5,6,6,6,7,8]);
  assert.equal(budgetFor(req,0),11);
  assert.equal(budgetFor(req,1),13);
  assert.equal(budgetFor({...req,revision:4},1),14);
  assert.equal(budgetFor({...req,budgetBias:100},0),40);
  assert.equal(budgetFor({...req,budgetBias:-100},0),4);
});

test('strip target and budget tuning stay behind the live-strip request gate',()=>{
  const live=planRules(req);
  assert.equal(live.rooms[0].target,stripLossTarget(1,0));
  assert.equal(live.rooms[1].target,stripLossTarget(2,1));
  for(const request of [{...req,experiment:true},{...req,liveStrip:undefined},{...req,difficulty:undefined}]) {
    assert.equal(budgetFor(request,0),6);
    assert.equal(planRules(request).rooms[0].target,lossTarget(1,0));
  }
});

test('strip outcome tuning opts in, while default room outcomes keep legacy fit and bias',()=>{
  const plan=planRules({...req,experiment:true}).rooms[0];
  const room=createGame(1001),strip=createGame(1001);
  foldOutcome(room,plan,0,0.2);
  foldOutcome(strip,plan,0,0.2,true);
  assert.deepEqual(room.profile.fit,updateFit({scale:1,bias:0},0.2,0));
  assert.equal(room.roomState.budgetBias,2);
  assert.ok(strip.profile.fit!.scale<0.5);
  assert.equal(strip.roomState.budgetBias,8);
});

test('research strip planners propagate their experiment mode to the strip engine',()=>{
  const research=fitPlanner(planRules);
  const controller=createStripController(1001,undefined,request=>research(request),{gated:true,tide:false,living:true,memory:null});
  try {
    assert.equal(controller.options.experiment,true);
    assert.equal(controller.run.options.experiment,true);
    assert.equal(controller.initial[0].plan.target,lossTarget(1,0));
    const withoutMetadata={...controller.run,options:{...controller.run.options}};
    delete withoutMetadata.options.experiment;
    assert.equal(stripHash(controller.run),stripHash(withoutMetadata));
  } finally { controller.dispose(); }
});
