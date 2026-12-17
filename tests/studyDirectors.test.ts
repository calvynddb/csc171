import test from 'node:test';
import assert from 'node:assert/strict';
import { legalRoom, planPerformance, planRules, planStretch, requestKey } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createStripController, planForDirector, planInWorker } from '../src/crawler/stripPlanning.ts';
import type { Director } from '../src/crawler/studyOrder.ts';
import type { PlanWorker } from '../src/crawler/stripPlanning.ts';
import { toWorld } from '../src/crawler/strip.ts';

const request=():PlanRequest=>({seed:171,runId:1,revision:0,depth:1,difficulty:2,
  build:{weapon:'echo',perks:{},item:null,maxHp:100},profile:{...structuredClone(EMPTY_PROFILE),rooms:4,
    range:{close:0.9,mid:0.1,far:0},lossFraction:0.3,clearTime:18,skill:1.4},
  frozen:[null,null,null],adaptiveBudget:true,budgetBias:2});

test('live directors plan legal rooms and retain their specified algorithms',()=>{
  const req=request();
  for(const director of ['neutral','performance','adaptive'] as Director[]) {
    const plan=planForDirector(req,director);
    plan.rooms.forEach(room=>assert.ok(legalRoom(room,req.build),director));
    assert.deepEqual(planInWorker({req,director}),{key:plan.key,plan});
  }
  assert.deepEqual(planForDirector(req,'performance'),planPerformance(req));
  assert.deepEqual(planForDirector(req,'adaptive'),planStretch(req));
  assert.deepEqual(planForDirector(req),planStretch(req));
  const neutral=planForDirector(req,'neutral');
  assert.deepEqual(neutral,planRules({...req,profile:structuredClone(EMPTY_PROFILE),adaptiveBudget:false,budgetBias:0}));
  assert.equal(neutral.proposals,0);
});

test('neutral ignores learned profile and performance budget bias',()=>{
  const req=request(), other={...req,profile:{...structuredClone(EMPTY_PROFILE),rooms:20,
    range:{close:0,mid:0.1,far:0.9},lossFraction:0.01,clearTime:3,skill:0.6},budgetBias:-3};
  assert.deepEqual(planForDirector(req,'neutral'),planForDirector(other,'neutral'));
});

test('strip lookahead forwards the selected director and accepts its worker key',()=>{
  const sent:Parameters<typeof planInWorker>[0][]=[];
  const worker:PlanWorker={onmessage:null,onerror:null,postMessage:message=>sent.push(message),terminate() {}};
  const controller=createStripController(171,()=>worker,undefined,{tide:false,living:false,memory:null,director:'neutral'});
  assert.equal(sent[0].director,'neutral');
  sent[0].req.profile={...structuredClone(EMPTY_PROFILE),rooms:5,lossFraction:0.4};
  // The neutral worker key depends only on the neutral planning request.
  const reply=planInWorker(sent[0]);
  assert.notEqual(reply.key,requestKey(sent[0].req));
  worker.onmessage!({data:reply});
  Object.assign(controller.run.game.player,toWorld(1,{x:400,y:300}));
  controller.step({});
  assert.equal(controller.commits[0].key,reply.key);
  assert.deepEqual(controller.run.chunks[3].plan,reply.plan.rooms[0]);
  controller.dispose();
});
