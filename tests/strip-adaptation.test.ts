import test from 'node:test';
import assert from 'node:assert/strict';
import { planningSeed, planStretch, requestKey, relevantTactics, stretchEnergy, stretchProblem } from '../src/crawler/planner.ts';
import type { Planner, PlanRequest, RoomPlan, StretchPlan } from '../src/crawler/planner.ts';
import { createStripController, shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import type { PlanWorker, StripController } from '../src/crawler/stripPlanning.ts';
import { createStrip, stepStrip, stripHash, roomPoint, chunkAt } from '../src/crawler/strip.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { Reward } from '../src/crawler/content.ts';
import { SHRINE_POINTS } from '../src/crawler/simulation.ts';

const options = {tide:false,living:false,memory:null,gated:true};
const OFFERS:[Reward,Reward,Reward]=[{type:'heart'},{type:'perk',perk:'undertow'},{type:'item',item:'tideWard'}];
const room = ():RoomPlan => ({shell:'court',cover:1,walls:[],budget:6,target:0.1,predictedLoss:0.2,score:0,
  opportunity:'',counters:[],fallback:false,waves:[{trigger:'entry',at:0,
    spawns:[{x:400,y:100,kind:'siltMortar',affix:null}],altPads:[{x:120,y:100},{x:680,y:100}]}]});
const fake:Planner = req => ({key:requestKey(req),depth:req.depth,revision:req.revision,rooms:[room(),room(),room()],
  offers:OFFERS,energy:0,proposals:0,legalProposals:0,fallback:false});
function worker() {
  const sent:PlanRequest[] = [];
  const value:PlanWorker = {onmessage:null,onerror:null,postMessage:({req}) => sent.push(structuredClone(req)),terminate() {}};
  const reply = (req:PlanRequest, planner:Planner=fake) => {
    const plan = planner(req);
    value.onmessage?.({data:{key:plan.key,plan}});
  };
  return {value,sent,reply};
}
function clear(controller:StripController):void {
  controller.run.game.enemies.forEach(enemy => { enemy.hp=0; });
  controller.step({});
}

test('gated difficulty window closes on the final kill and excludes travel and shrine habits', () => {
  const run=createStrip(171,[0,1,2].map(index => ({index,key:'k'+index,plan:room(),
    ...(index===2 ? {landmark:'shrine' as const,offers:OFFERS} : {})})),options);
  // This run supplies offers directly, so no planner is needed.
  run.game.live.damageTaken=20;
  run.game.live.range={close:40,mid:0,far:0}; run.game.live.rangeSamples=40;
  run.game.live.ticks=60;
  run.game.enemies[0].hp=0;
  stepStrip(run,{});
  assert.equal(run.windowsClosed,1);
  assert.equal(run.game.profile.rooms,1);
  assert.equal(run.game.profile.lossFraction,0.2);
  assert.equal(run.game.profile.range.close,1);
  assert.equal(run.windows[0].index,0);
  const profile=structuredClone(run.game.profile);
  for(let tick=0;tick<30;tick++) stepStrip(run,{fire:true});
  assert.deepEqual(run.game.profile,profile);
  Object.assign(run.game.player,roomPoint(chunkAt(run,1)!,{x:400,y:380}));
  stepStrip(run,{});
  assert.equal(run.game.live.damageTaken,0);
  assert.equal(run.game.live.ticks,0);
  run.game.enemies.forEach(enemy => { enemy.hp=0; });
  stepStrip(run,{});
  assert.equal(run.windowsClosed,2);
  Object.assign(run.game.player,roomPoint(chunkAt(run,2)!,{x:400,y:380}));
  stepStrip(run,{});
  assert.equal(run.windowsClosed,2);
  Object.assign(run.game.player,roomPoint(chunkAt(run,2)!,SHRINE_POINTS[1]));
  stepStrip(run,{interact:true});
  assert.equal(run.windowsClosed,3);
  assert.equal(run.game.profile.rooms,2);
});

test('cleared-room performance and habits reach the first uncommitted room without changing the opening', () => {
  function next(damage:number, range:'close'|'far') {
    const remote=worker();
    const controller=createStripController(171,()=>remote.value,fake,options);
    const opening=structuredClone(controller.run.chunks.map(chunk => chunk.plan));
    Object.assign(controller.run.game.live,{damageTaken:damage,ticks:60,rangeSamples:60,range:{close:0,mid:0,far:0}});
    controller.run.game.live.range[range]=60;
    clear(controller);
    assert.equal(remote.sent.length,1,'first request waits for a completed fight');
    const req=remote.sent[0];
    assert.equal(req.revision,3);
    assert.equal(req.profile.rooms,1);
    const plan=planStretch(req);
    remote.reply(req,() => plan);
    Object.assign(controller.run.game.player,roomPoint(chunkAt(controller.run,1)!,{x:400,y:380}));
    controller.step({});
    assert.deepEqual(controller.run.chunks.slice(0,3).map(chunk => chunk.plan),opening);
    assert.deepEqual(controller.run.chunks[3].plan,shapeStripCommit(3,plan,req,true,null,false).plan);
    // The third teaching fight has a constrained roster. Check budget and counter selection
    // on the worker's first request for a fight after the tutorial.
    clear(controller);
    const laterReq=remote.sent[1];
    assert.equal(laterReq.revision,4);
    assert.equal(laterReq.profile.rooms,2);
    const laterPlan=planStretch(laterReq);
    controller.dispose();
    return {req:laterReq,room:laterPlan.rooms[laterReq.revision%3]};
  }
  const easy=next(0,'close'), struggling=next(60,'far');
  assert.ok(easy.req.budgetBias>struggling.req.budgetBias);
  assert.notEqual(easy.room.budget,struggling.room.budget);
  assert.notDeepEqual(easy.room,struggling.room);
  const close=next(20,'close'), far=next(20,'far');
  assert.equal(close.req.budgetBias,far.req.budgetBias);
  assert.notDeepEqual(relevantTactics(close.req),relevantTactics(far.req));
  assert.notDeepEqual(close.room.counters,far.room.counters);
});

test('live search learns from repeated warnings and direct damage on the equipped weapon', () => {
  const remote=worker();
  const controller=createStripController(171,()=>remote.value,fake,{...options,counterLearning:true,weapon:'fan'});
  const {run}=controller;
  for (let index=0;index<2;index++) {
    Object.assign(run.game.live,{enemyAttacks:{netWeaver:2,siltMortar:2},damageTakenBy:{siltMortar:10}});
    clear(controller);
    if (index===0) {
      assert.equal(remote.sent[0].counterEvidence,undefined);
      Object.assign(run.game.player,roomPoint(chunkAt(run,1)!,{x:400,y:380}));
      controller.step({});
    }
  }
  const req=remote.sent[1];
  assert.deepEqual(req.counterEvidence,{netWeaver:{attacks:4,loss:0},siltMortar:{attacks:4,loss:0.2}});
  const baseline={...req,counterEvidence:undefined};
  assert.notEqual(requestKey(req),requestKey(baseline));
  assert.equal(planningSeed(req,requestKey(req)),planningSeed(baseline,requestKey(baseline)));
  controller.dispose();
});

test('repeated misses raise a live plan’s cost and landed attacks lower it', () => {
  const req:PlanRequest={seed:171,runId:1,revision:10,depth:3,build:{weapon:'fan',perks:{},item:null,maxHp:100},
    profile:{...structuredClone(EMPTY_PROFILE),rooms:6},frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true};
  const problem=stretchProblem(req), plan=problem.initial;
  const kind=plan.rooms[1].waves[0].spawns[0].kind;
  const baseline=stretchEnergy(plan,req,problem.counters)!;
  assert.ok(stretchEnergy(plan,{...req,counterEvidence:{[kind]:{attacks:4,loss:0}}},problem.counters)!>baseline);
  assert.ok(stretchEnergy(plan,{...req,counterEvidence:{[kind]:{attacks:4,loss:0.2}}},problem.counters)!<baseline);
});

test('late worker replies never run search in a play step and preserve queued room snapshots', () => {
  const remote=worker();
  let calls=0;
  const controller=createStripController(171,()=>remote.value,req => { calls++; return fake(req); },options);
  clear(controller);
  const first=structuredClone(remote.sent[0]);
  Object.assign(controller.run.game.player,roomPoint(chunkAt(controller.run,1)!,{x:400,y:380}));
  controller.step({});
  assert.equal(controller.run.chunks.length,3);
  assert.equal(calls,1);
  clear(controller);
  assert.deepEqual(remote.sent.map(req => req.revision),[3,4]);
  assert.deepEqual(remote.sent[0],first);
  remote.reply(remote.sent[1]);
  controller.step({});
  assert.equal(controller.run.chunks.length,3,'out-of-order reply waits for the contiguous prefix');
  remote.reply(remote.sent[0]);
  controller.step({});
  assert.equal(controller.run.chunks.length,4);
  assert.equal(calls,1);
  assert.equal(controller.commits[0].key,requestKey(first));
});

test('shrine search snapshots include the chosen upgrade and skip shrine performance', () => {
  const remote=worker();
  const controller=createStripController(171,()=>remote.value,fake,options), {run}=controller;
  clear(controller);
  remote.reply(remote.sent[0]);
  Object.assign(run.game.player,roomPoint(chunkAt(run,1)!,{x:400,y:380}));
  controller.step({});
  clear(controller);
  Object.assign(run.game.player,roomPoint(chunkAt(run,2)!,{x:400,y:380}));
  controller.step({});
  assert.deepEqual(remote.sent.map(req => req.revision),[3,4]);
  Object.assign(run.game.player,roomPoint(chunkAt(run,2)!,SHRINE_POINTS[1]));
  controller.step({interact:true});
  const req=remote.sent.find(req => req.revision===5)!;
  assert.equal(req.build.perks.undertow,1);
  assert.equal(req.profile.rooms,2);
  assert.equal(req.searchOffers,true);
  assert.ok(remote.sent.slice(0,2).every(req => req.searchOffers===undefined));
});

test('a delayed live worker recording replays with its actual commit input', () => {
  const remote=worker();
  const controller=createStripController(171,()=>remote.value,fake);
  for(let tick=0;tick<180;tick++) controller.step({moveY:-1});
  assert.equal(controller.run.furthestChunk,1);
  assert.equal(controller.run.chunks.length,3);
  const before=controller.inputs.length;
  remote.reply(remote.sent[0]);
  controller.step({});
  assert.equal(controller.commits[0].afterInput,before);
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(record)),record.hash);
});

test('gated clear and delayed worker commit replay from player inputs', () => {
  const remote=worker();
  const controller=createStripController(171,()=>remote.value,fake,options), {run}=controller;
  for(let tick=0;tick<900 && run.furthestChunk<1;tick++) {
    const enemy=run.game.enemies.find(enemy => enemy.hp>0);
    controller.step({aimX:enemy?.x??400,aimY:enemy?.y??-100,fire:true,moveY:run.chunks[0].gateOpen ? -1 : 0});
  }
  assert.equal(run.windowsClosed,1);
  assert.equal(run.furthestChunk,1);
  assert.equal(run.chunks.length,3);
  remote.reply(remote.sent[0]);
  controller.step({});
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(record)),record.hash);
});

test('strip offer energy rewards useful tools and recovery, and annealing improves the offering', () => {
  const req:PlanRequest={seed:171,runId:1,revision:5,depth:1,build:{weapon:'echo',perks:{},item:null,maxHp:100},
    profile:{...structuredClone(EMPTY_PROFILE),rooms:3,lossFraction:0.5},frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,searchOffers:true};
  const problem=stretchProblem(req), rooms=problem.initial.rooms;
  const weak=[{type:'perk',perk:'undertow'},{type:'perk',perk:'lanternHeart'},{type:'item',item:'tideWard'}] as StretchPlan['offers'];
  const recovery=[...weak.slice(0,2),{type:'heart'}] as StretchPlan['offers'];
  const frozen={...req,frozen:rooms};
  assert.ok(stretchEnergy({rooms,offers:recovery},frozen,problem.counters)! < stretchEnergy({rooms,offers:weak},frozen,problem.counters)!);
  const result=planStretch(req);
  assert.ok(result.energy<problem.evaluate(problem.initial)!);
  assert.notDeepEqual(result.offers,problem.initial.offers);
  const resultFrozen={...req,frozen:result.rooms};
  assert.ok(stretchEnergy(result,resultFrozen,problem.counters)! <
    stretchEnergy({rooms:result.rooms,offers:problem.initial.offers},resultFrozen,problem.counters)!);
  assert.equal(new Set(result.offers.map(offer => JSON.stringify(offer))).size,3);
  assert.ok(result.offers.some(offer => offer.type==='heart'));
  assert.deepEqual(planStretch(req),result);
});
