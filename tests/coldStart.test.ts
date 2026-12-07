import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetFor } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { roomBudget, stripFightDepth, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';

const request=(depth=1):PlanRequest=>({seed:171,runId:1,revision:0,depth,
  build:{weapon:'echo',perks:{lanternHeart:1},item:null,maxHp:110},profile:structuredClone(EMPTY_PROFILE),
  frozen:[null,null,null],adaptiveBudget:true,budgetBias:2});

test('cold start scales only live strip budgets, preserving room and experiment budgets',()=>{
  for(const depth of [1,3,20]) for(const slot of [0,1,2] as const) {
    const req=request(depth), budget=roomBudget(depth,slot)+3, capped=Math.max(1,Math.min(40,budget));
    assert.equal(budgetFor(req,slot),capped);
    assert.equal(budgetFor({...req,experiment:true},slot),capped);
    assert.equal(budgetFor({...req,difficulty:2,experiment:true},slot),capped);
    const scale=STRIP_SETTINGS.coldStart.budgetScale+STRIP_SETTINGS.director.rampPerDepth*(stripFightDepth(slot)-1);
    assert.equal(budgetFor({...req,difficulty:2,liveStrip:true},slot),Math.max(1,Math.min(40,Math.round(budget*scale))));
  }
});

test('live strip cold start rounds before applying existing budget bounds',()=>{
  const req=request();
  assert.equal(budgetFor({...req,difficulty:2,liveStrip:true,budgetBias:0},0),13);
  assert.equal(budgetFor({...req,difficulty:2,liveStrip:true,depth:20,budgetBias:12},0),40);
  assert.equal(budgetFor({...req,difficulty:2,liveStrip:true,skillAware:true,budgetBias:-3,
    build:{...req.build,perks:{}},profile:{...req.profile,skill:100}},0),1);
  assert.equal(STRIP_SETTINGS.coldStart.targetScale,1);
});
