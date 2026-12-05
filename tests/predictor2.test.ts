import test from 'node:test';
import assert from 'node:assert/strict';
import { anneal, budgetFor, ENTRY, layout, legalRoom, planRules, planStretch, predictLoss, predictorFeatures, PREDICTOR2_FEATURES, stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { lossTarget, SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createStrip, stepStrip, stripHash } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { cases } from '../scripts/strip-cases.ts';

const weapons = Object.keys(WEAPONS) as Weapon[];
const request = (weapon:Weapon, depth=1, extra:Partial<PlanRequest>={}):PlanRequest => ({
  seed:171,runId:1,revision:0,depth,build:{weapon,perks:{},item:null,maxHp:100},profile:structuredClone(EMPTY_PROFILE),
  frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,experiment:true,...extra,
});
const v2 = (weapon:Weapon, depth=1) => request(weapon,depth,{difficulty:2});
const feature = (room:RoomPlan, req:PlanRequest, name:string) => predictorFeatures(room,req)[PREDICTOR2_FEATURES.indexOf(name)];

test('v2 empty room predicts bias only, below every target', () => {
  for (const weapon of weapons) {
    const req = v2(weapon), room = planRules(req).rooms[0];
    const empty:RoomPlan = {...room,waves:[{trigger:'entry',at:0,spawns:[],altPads:[]}]};
    const loss = predictLoss(empty,req);
    assert.ok(loss <= STRIP_SETTINGS.biasCap && loss < lossTarget(1,0),weapon+' '+loss);
  }
});

test('layout, timing and placement move v2 features', () => {
  const req = v2('echo'), room = planRules(req).rooms[0];
  const moved = (a:RoomPlan, b:RoomPlan) => {
    const x = predictorFeatures(a,req), y = predictorFeatures(b,req);
    if (x.some((value,i) => value !== y[i] && STRIP_SETTINGS.predictor[i] > 0)) assert.notEqual(predictLoss(a,req),predictLoss(b,req));
  };
  const shell = (name:'court'|'elbow'):RoomPlan => ({...room,shell:name,walls:layout(name,1).walls});
  const court = shell('court'), elbow = shell('elbow');
  assert.ok(['open','chokes','exposure'].some(name => feature(court,req,name) !== feature(elbow,req,name)));
  moved(court,elbow);
  const timed = (at:number):RoomPlan => ({...room,waves:room.waves.map((wave,i) => i === 1 ? {...wave,trigger:'time',at} : wave)});
  assert.ok(feature(timed(6),req,'early') > feature(timed(14),req,'early'));
  moved(timed(6),timed(14));
  const placed = (y:number):RoomPlan => ({...room,walls:[{x:40,y:90,w:300,h:20}],
    waves:[{trigger:'entry',at:0,spawns:[{x:120,y,kind:'mudskipper',affix:null}],altPads:[]}]});
  assert.ok(feature(placed(60),req,'exposure') < feature(placed(150),req,'exposure'));
  moved(placed(60),placed(150));
});

test('flex spend stays within 50-150% and legal; v1 spend is exact', () => {
  for (const weapon of weapons) for (const depth of [1,3,6]) {
    const req = v2(weapon,depth);
    planStretch(req).rooms.forEach((room,i) => {
      const budget = budgetFor(req,i as 0|1|2);
      assert.ok(room.budget >= Math.ceil(0.5*budget) && room.budget <= Math.min(40,Math.floor(1.5*budget)),`${weapon} ${depth} ${i}: ${room.budget}/${budget}`);
      assert.ok(legalRoom(room,req.build));
    });
    const old = request(weapon,depth);
    planStretch(old).rooms.forEach((room,i) => assert.equal(room.budget,budgetFor(old,i as 0|1|2)));
  }
});

test('stretchProblem plus anneal reproduces planStretch', () => {
  for (const req of [request('echo'),v2('reed',3),request('fan',6,{experiment:undefined}),v2('lance',6)]) {
    const {key,initial,evaluate,propose} = stretchProblem(req), mode = req.experiment ? SETTINGS.experiment : SETTINGS.live;
    const result = anneal(initial,evaluate,propose,parseInt(key,16),SETTINGS.proposals,mode.tStart,mode.tEnd), plan = planStretch(req);
    assert.deepEqual([result.best.rooms,result.energy],[plan.rooms,plan.energy]);
  }
});

test('strip window log records each forward window and stays out of the hash', () => {
  const plan:RoomPlan = {shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
  const run = createStrip(171,[0,1,2].map(index => ({index,key:'k'+index,plan})));
  run.game.cheats.invulnerable = true;
  run.game.live.damageTaken = 20;
  const entryHp = run.game.entryHp;
  Object.assign(run.game.player,{x:400,y:ENTRY.y-448});
  stepStrip(run,{});
  assert.equal(run.windows.length,1);
  assert.deepEqual([run.windows[0].index,run.windows[0].observed,run.windows[0].died],[0,20/entryHp,false]);
  const hash = stripHash(run);
  run.windows.length = 0;
  assert.equal(stripHash(run),hash);
});

test('weapon option equips the strip and replays to the same hash', () => {
  const controller = createStripController(171,undefined,undefined,{tide:true,living:true,memory:null,weapon:'reed'});
  assert.equal(controller.run.game.player.build!.weapon,'reed');
  for (let i=0; i<120; i++) controller.step({moveY:-1,fire:true,aimX:400,aimY:0});
  const record = JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(stripHash(replayStrip(record)),record.hash);
});

test('calibration never touches held-out seeds', () => {
  assert.throws(() => cases([STRIP_SETTINGS.seeds.heldOut[0]],['x']),/Held-out/);
  const used = [STRIP_SETTINGS.seeds.fit,STRIP_SETTINGS.seeds.dev].flatMap(seeds => cases(seeds,['x']).map(c => c.seed));
  assert.ok(used.every(seed => !STRIP_SETTINGS.seeds.heldOut.includes(seed)));
});
