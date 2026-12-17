import test from 'node:test';
import assert from 'node:assert/strict';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { hasOpening, isExperimentPlan, legalRoom, planRules, requestKey } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { planResearchDepth, researchDepthRequest } from '../src/crawler/researchDepth.ts';
import type { Weapon } from '../src/crawler/content.ts';

function request(revision:number,weapon:Weapon='echo'):PlanRequest {
  return {seed:1001, runId:1,revision,depth:Math.floor(revision/10)+1,
    build:{...upgradedBuild(weapon),renewed:true},profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],
    adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,simpleKit:true};
}

test('depth control uses neither habit history nor adaptive pressure and retains the incoming key',()=>{
  const req=request(10);
  const changed={...req,budgetBias:20,skillAware:true,elites:true as const,
    counterEvidence:{caster:{attacks:5,loss:1}},
    profile:{...req.profile,rooms:8,range:{close:.9,mid:.1,far:0},skill:.4,fit:{scale:.4,bias:.09}}};
  const a=planResearchDepth(req),b=planResearchDepth(changed);
  assert.equal(b.key,requestKey(changed));
  assert.notEqual(a.key,b.key);
  assert.deepEqual(a.rooms,b.rooms);
  assert.deepEqual(a.offers,b.offers);
  assert.equal(a.energy,b.energy);
  const normalized=researchDepthRequest(changed);
  assert.equal(normalized.counterEvidence,undefined);
  assert.equal(normalized.adaptiveBudget,false);
  assert.equal(normalized.budgetBias,0);
  assert.equal(normalized.noCounters,true);
});

test('depth roster preserves each neutral reserve budget, target, geometry, and legal weapon opening',()=>{
  let changed=0;
  for (const weapon of ['echo','reed','fan','lance','mortar','chakram'] as const) for (const revision of [0,3,6,10,16,27]) {
    const req=request(revision,weapon),a=planRules(researchDepthRequest(req)),b=planResearchDepth(req);
    assert.equal(b.proposals,0);
    assert.equal(b.legalProposals,0);
    assert.deepEqual(b,planResearchDepth(req));
    for (const [i,after] of b.rooms.entries()) {
      const before=a.rooms[i];
      assert.equal(after.budget,before.budget);
      assert.equal(after.target,before.target);
      assert.deepEqual(after.walls,before.walls);
      assert.deepEqual(after.counters,[]);
      assert.equal(legalRoom(after,req.build),true);
      assert.equal(hasOpening(after,weapon),true);
      if (revision===0&&i<2) assert.deepEqual(after,before);
      if (JSON.stringify(before.waves)!==JSON.stringify(after.waves)) changed++;
    }
  }
  assert.ok(changed>10,`expected meaningful seeded roster variation, got ${changed}`);
});

test('frozen slots and archived experiment metadata are not restamped',()=>{
  const req=request(8), frozen=planResearchDepth(req).rooms[1];
  const result=planResearchDepth({...req,experiment:true,frozen:[null,frozen,null]});
  assert.equal(result.rooms[1],frozen);
  assert.ok(isExperimentPlan(result));
});
