import test from 'node:test';
import assert from 'node:assert/strict';
import { planStretch, requestKey } from '../src/crawler/planner.ts';
import type { Planner, PlanRequest, StretchPlan } from '../src/crawler/planner.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import type { PlanWorker, StripController } from '../src/crawler/stripPlanning.ts';

/** A cheap deterministic stand-in whose output depends on the whole request. */
const fake:Planner = req => {
  const key = requestKey(req);
  const rooms = [0,1,2].map(slot => ({shell:'court' as const,cover:1,walls:[{x:100+slot*10,y:200,w:20,h:20}],waves:[],budget:6,target:0.1,
    opportunity:key+'/'+slot,counters:[],predictedLoss:0.2,score:0,fallback:false})) as unknown as StretchPlan['rooms'];
  return {key,depth:1,revision:req.revision,rooms,offers:[{type:'heart'},{type:'heart'},{type:'heart'}],energy:0,proposals:0,legalProposals:0,fallback:false};
};
function fakeWorker() {
  const sent:PlanRequest[] = [];
  const worker:PlanWorker & {terminated:boolean} = {onmessage:null,onerror:null,terminated:false,
    postMessage:({req}) => sent.push(structuredClone(req)),terminate() { this.terminated = true; }};
  const reply = (req:PlanRequest) => { const plan = fake(req); worker.onmessage?.({data:{key:plan.key,plan}}); };
  return {worker,sent,reply};
}
function start(make?:()=>PlanWorker|null, planner:Planner=fake): StripController {
  const controller = createStripController(171,make,planner);
  controller.run.game.cheats.invulnerable = true;
  return controller;
}
/** Teleports 62 px or more into a chunk and advances one step. */
function visit(controller:StripController, index:number, y=300): void {
  controller.run.game.player.x = 400;
  controller.run.game.player.y = y-448*index;
  controller.step({});
}
const plans = (controller:StripController) => controller.run.chunks.map(chunk => JSON.stringify(chunk.plan));
const kept = (before:string[], controller:StripController) => assert.deepEqual(plans(controller).slice(0,before.length),before);

test('startup exposes chunks zero through two before the first frame', () => {
  const {worker,sent} = fakeWorker();
  const controller = start(() => worker);
  assert.deepEqual(controller.run.chunks.map(chunk => chunk.index),[0,1,2]);
  assert.deepEqual(controller.initial.map(commit => commit.plan.opportunity.split('/')[1]),['0','1','2']);
  assert.deepEqual(sent.map(req => [req.revision,req.depth,req.budgetBias,req.frozen]),[[3,1,0,[null,null,null]]]);
  assert.equal(controller.inputs.length,0);
});

test('each new furthest chunk has two successors before the next step or draw', () => {
  const controller = start();
  for (let index=0; index<24; index++) {
    visit(controller,index,440);
    assert.equal(controller.run.chunks.length,Math.min(24,index+3),'on entry to '+index);
    visit(controller,index,300);
  }
});

test('early late failed and absent workers commit the same local plan', () => {
  const walk = (controller:StripController, after:(index:number)=>void=()=>{}) => {
    for (let index=0; index<5; index++) { visit(controller,index); const before = plans(controller); after(index); kept(before,controller); }
    return plans(controller);
  };
  const absent = walk(start());
  const early = fakeWorker();
  let calls = 0;
  const counting:Planner = req => { calls++; return fake(req); };
  const eager = start(() => early.worker,counting);
  early.reply(early.sent[0]);
  const eagerPlans = walk(eager,() => early.reply(early.sent.at(-1)!));
  assert.equal(calls,1,'every later chunk came from the cache');
  const late = fakeWorker();
  let seen = 0;
  const delayed = start(() => late.worker);
  walk(delayed,() => { while (seen < late.sent.length-1) late.reply(late.sent[seen++]); });
  // A late live worker now defers the commit until its reply arrives.
  late.reply(late.sent.at(-1)!);
  delayed.step({});
  const latePlans = plans(delayed);
  const broken = fakeWorker();
  const failed = start(() => broken.worker);
  broken.worker.onerror!(null);
  assert.equal(broken.worker.terminated,true);
  const throwing = start(() => { throw new Error('no workers'); });
  for (const result of [eagerPlans,latePlans,walk(failed),walk(throwing)]) assert.deepEqual(result,absent);
});

test('old-generation duplicate and post-restart replies are ignored', () => {
  const old = fakeWorker(), fresh = fakeWorker();
  const first = start(() => old.worker);
  const stale = old.worker.onmessage!;
  first.dispose();
  assert.equal(old.worker.terminated,true);
  const second = start(() => fresh.worker);
  const before = plans(second);
  const wrong = fake({...fresh.sent[0],budgetBias:5});
  stale({data:{key:wrong.key,plan:wrong}});
  fresh.worker.onmessage!({data:{key:wrong.key,plan:wrong}});
  fresh.worker.onmessage!({data:{key:requestKey(fresh.sent[0]),plan:wrong}});
  fresh.reply(fresh.sent[0]);
  const duplicate = structuredClone(fake(fresh.sent[0]));
  duplicate.rooms[0].budget = 99;
  fresh.worker.onmessage!({data:{key:duplicate.key,plan:duplicate}});
  assert.deepEqual(plans(second),before);
  visit(second,1);
  assert.equal(second.run.chunks[3].plan.budget,6);
  assert.equal(second.run.chunks[3].plan.opportunity,requestKey(fresh.sent[0])+'/0');
  first.step({});
  assert.equal(first.inputs.length,0);
});

test('only future requests receive a closed-window profile', () => {
  const {worker,sent} = fakeWorker();
  const controller = start(() => worker);
  const game = controller.run.game;
  visit(controller,0);
  game.live.damageTaken = 30;
  assert.equal(sent.length,1);
  const before = plans(controller);
  visit(controller,1,440);
  assert.deepEqual([controller.run.windowsClosed,sent.length],[0,1]);
  visit(controller,1,300);
  assert.deepEqual([controller.run.windowsClosed,sent.map(req => req.revision)],[1,[3,4]]);
  assert.equal(sent[0].profile.rooms,0);
  assert.equal(sent[1].profile.rooms,1);
  assert.equal(sent[1].profile.lossFraction,0.3);
  assert.equal(sent[1].budgetBias,game.roomState.budgetBias);
  kept(before,controller);
});

test('retreat and final lookahead neither rewrite terrain nor request chunk 24', () => {
  const {worker,sent,reply} = fakeWorker();
  const controller = start(() => worker);
  for (let index=0; index<24; index++) { reply(sent.at(-1)!); visit(controller,index); }
  const before = plans(controller), count = sent.length;
  for (let index=23; index>=0; index--) visit(controller,index);
  for (let index=0; index<24; index++) visit(controller,index);
  assert.deepEqual(plans(controller),before);
  assert.equal(sent.length,count);
  assert.deepEqual(sent.map(req => req.revision),Array.from({length:21},(_,i) => i+3));
});

test('the real planner round trips through the worker protocol', () => {
  const {worker,sent} = fakeWorker();
  let calls = 0;
  const controller = start(() => worker,req => { calls++; return planStretch(req); });
  const result = planStretch(sent[0]);
  worker.onmessage!({data:structuredClone({key:result.key,plan:result})});
  visit(controller,1);
  assert.equal(calls,1,'only startup plans synchronously');
  assert.deepEqual(controller.run.chunks[3].plan,result.rooms[0]);
  assert.equal(controller.commits[0].key,requestKey(sent[0]));
});
