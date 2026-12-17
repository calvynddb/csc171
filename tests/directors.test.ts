import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTORS, legalRoom, planPerformance, planRules, planStretch } from '../src/crawler/planner.ts';
import type { PlanRequest, StretchPlan } from '../src/crawler/planner.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { Profile } from '../src/crawler/profile.ts';

const weapons = Object.keys(WEAPONS) as Weapon[];
const request = (seed:number, weapon:Weapon, depth:number, profile:Profile = structuredClone(EMPTY_PROFILE)):PlanRequest =>
  ({seed,runId:1,revision:0,depth,build:{weapon,perks:{},item:null,maxHp:100},profile,frozen:[null,null,null],adaptiveBudget:false,budgetBias:0});
const cases = [1,2,3,4,5,6,7,8].flatMap(seed => weapons.flatMap(weapon => [1,4].map(depth => request(seed,weapon,depth))));
// The request key hashes the profile, so profile-only comparisons exclude it.
const withoutKey = (plan:StretchPlan) => ({...plan,key:''});

test('every director emits legal rooms and deterministic plans', () => {
  for (const req of cases) for (const [name,planner] of Object.entries(DIRECTORS)) {
    const plan = planner(req);
    for (const room of plan.rooms) assert.ok(legalRoom(room,req.build),`${name} ${req.build.weapon} seed ${req.seed} depth ${req.depth}`);
    assert.deepEqual(planner(req),planner(structuredClone(req)),name);
  }
});

test('frozen slot 0 is returned identical by every director', () => {
  for (const req of cases) for (const [name,planner] of Object.entries(DIRECTORS)) {
    const frozen = planner(req).rooms[0];
    assert.deepEqual(planner({...req,frozen:[frozen,null,null]}).rooms[0],frozen,name);
  }
});

test('directors share per-slot room budgets', () => {
  for (const req of cases) {
    const budgets = Object.values(DIRECTORS).map(planner => planner(req).rooms.map(room => room.budget));
    for (const budget of budgets) assert.deepEqual(budget,budgets[0]);
  }
});

test('annealing never ends above the rules baseline energy', () => {
  for (const req of cases) assert.ok(planStretch(req).energy <= planRules(req).energy,`seed ${req.seed} ${req.build.weapon} depth ${req.depth}`);
});

test('catalog director ignores range while no rooms are observed', () => {
  const close = {...structuredClone(EMPTY_PROFILE),range:{close:1,mid:0,far:0}}, far = {...structuredClone(EMPTY_PROFILE),range:{close:0,mid:0,far:1}};
  for (const seed of [1,2,3,4,5,6,7,8]) for (const weapon of weapons) for (const depth of [1,4])
    assert.deepEqual(withoutKey(planPerformance(request(seed,weapon,depth,close))),withoutKey(planPerformance(request(seed,weapon,depth,far))));
});

test('catalog director uses medium behaviour for an empty profile', () => {
  const unseen = {...structuredClone(EMPTY_PROFILE),lossFraction:5,clearTime:500};
  for (const seed of [1,2,3,4,5,6,7,8]) for (const weapon of weapons) for (const depth of [1,4])
    assert.deepEqual(withoutKey(planPerformance(request(seed,weapon,depth))),withoutKey(planPerformance(request(seed,weapon,depth,unseen))));
});
