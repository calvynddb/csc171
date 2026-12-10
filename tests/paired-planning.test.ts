import assert from 'node:assert/strict';
import test from 'node:test';
import { AFFIXES, ENEMIES } from '../src/crawler/content.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { planInWorker, prepareStripOpening } from '../src/crawler/stripPlanning.ts';

test('paired opening uses exactly the same committed rooms at the same Gate 1 seed',()=>{
  const opts={gated:true,tide:false,living:true,memory:null,weapon:'echo' as const};
  const a=prepareStripOpening(1001,{...opts,pairedResearch:'adaptive'});
  const b=prepareStripOpening(1001,{...opts,pairedResearch:'depth'});
  assert.deepEqual(a.initial,b.initial);
});

test('paired depth shaping ignores live habits and keeps the same room and wave spending as adaptive',()=>{
  const budget=(room:RoomPlan)=>room.waves.map(w=>[w.trigger,w.spawns.reduce((sum,s)=>sum+ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0),0)]);
  let searched=0;
  for(const index of [3,4,6,7,10,11,13]) {
    const build={...upgradedBuild('echo'),renewed:true as const};
    const req:PlanRequest={seed:1001,runId:1,revision:index,depth:Math.floor(index/8)+1,build,
      profile:{...structuredClone(EMPTY_PROFILE),rooms:7,dodgesPerMin:20,fireShare:.65},
      frozen:[null,null,null],adaptiveBudget:true,budgetBias:5,difficulty:2,liveStrip:true,elites:true};
    const strip={index,side:null};
    const control=planInWorker({req,strip,pairedResearch:'depth'});
    const changed=planInWorker({req:{...req,profile:{...req.profile,dodgesPerMin:0,fireShare:.9}},strip,pairedResearch:'depth'});
    assert.equal(control.key,control.commit?.key); assert.equal(changed.key,changed.commit?.key);
    assert.deepEqual(control.commit?.plan,changed.commit?.plan);
    const candidate=planInWorker({req,strip,pairedResearch:'adaptive'});
    assert.equal(candidate.key,candidate.commit?.key);
    assert.equal(candidate.commit?.plan.budget,control.commit?.plan.budget);
    assert.deepEqual(budget(candidate.commit!.plan),budget(control.commit!.plan));
    searched+=Number(candidate.plan.proposals>0);
  }
  assert.ok(searched>0,'Study must actually run hill climbing after its common opening');
});

