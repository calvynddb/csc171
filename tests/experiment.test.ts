import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scriptedBossAction } from '../src/crawler/champion.ts';
import { pairedBootstrap } from '../src/crawler/experiment.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { counterShare, planRules, planStretch, PREDICTOR_FEATURES, requestKey } from '../src/crawler/planner.ts';
import type { PlanRequest, StretchPlan } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';

const request:PlanRequest = {seed:7,runId:1,revision:1,depth:3,build:{weapon:'reed',perks:{},item:null,maxHp:100},
  profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,experiment:true};

// The plan document's objective, recomputed from the rooms alone.
function documented(plan:StretchPlan):number {
  const errors = plan.rooms.map(room => Math.abs(room.predictedLoss-room.target));
  const keys = plan.rooms.map(room => room.shell+'/'+[...new Set(room.waves.flatMap(w => w.spawns).map(s => s.kind))].sort().join('/'));
  let repetition = 0;
  for (let i=0;i<3;i++) for (let j=i+1;j<3;j++) if (keys[i] === keys[j]) repetition += 1/3;
  return errors.reduce((a,b) => a+b,0)/3+0.5*Math.max(...errors)+0.15*repetition;
}

test('experiment energy is the documented objective and counter spend stays capped', () => {
  const c = planStretch(request), b = planRules(request);
  // noOpening is a multiple of 0.05 and not derivable from the room text alone.
  const rest = c.energy-documented(c);
  assert.ok([0,0.05,0.1,0.15].some(value => Math.abs(rest-value) < 1e-9),`unexplained energy ${rest}`);
  c.rooms.forEach((room,i) => assert.ok(counterShare(room) <= Math.max(SETTINGS.experiment.counterCap,counterShare(b.rooms[i]))+1e-9));
});

test('skillAware gives a rules director smaller rooms to a struggling player', () => {
  const at = (skill:number) => planRules({...request,skillAware:true,profile:{...request.profile,skill}}).rooms[0].budget;
  assert.ok(at(2) < at(1));
});

test('unset flags do not change the live request key', () => {
  const {experiment:_,...live} = request;
  assert.equal(requestKey(live),requestKey({...live,experiment:undefined}));
});

test('settings are frozen and the coefficient table matches the features', () => {
  assert.ok(Object.isFrozen(SETTINGS) && Object.isFrozen(SETTINGS.predictor) && Object.isFrozen(SETTINGS.experiment.weights));
  assert.equal(SETTINGS.predictor.length,PREDICTOR_FEATURES.length);
});

test('paired bootstrap recovers a known mean difference', () => {
  const pairs = Array.from({length:12},(_,i) => ({seed:i%4,diff:-0.1+0.01*(i%3)}));
  const result = pairedBootstrap(pairs);
  assert.ok(Math.abs(result.diff+0.09) < 1e-9);
  assert.ok(result.low <= result.diff+1e-9 && result.diff <= result.high+1e-9 && result.high < 0);
});

test('the scripted champion only picks ready, legal attacks', () => {
  const base = {id:'keeper' as const,depth:1,phase2:false,boss:{x:400,y:132},bodies:[],hpFraction:1,
    player:{x:400,y:270,hp:100,maxHp:100,dodgeCooldown:0,vx:0,vy:0},walls:[],incoming:0,lastActions:[],legal:['pulse','shield','charge','hold'] as const};
  for (const hpFraction of [1,0.2]) {
    const pick = scriptedBossAction({...base,legal:[...base.legal],hpFraction,cooldowns:{pulse:3}}).action;
    assert.ok(pick !== 'pulse' && (base.legal as readonly string[]).includes(pick));
  }
});

test('EXPERIMENT.md embeds the current settings', () => {
  const text = readFileSync(new URL('../research/EXPERIMENT.md',import.meta.url),'utf8');
  const block = text.split('<!-- SETTINGS -->')[1].split('```json')[1].split('```')[0];
  assert.deepEqual(JSON.parse(block),JSON.parse(JSON.stringify(SETTINGS)));
});
