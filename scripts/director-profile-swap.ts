import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { finish, hasOpening, relevantTactics, stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { search } from '../src/crawler/search.ts';
import { habitShare } from './adaptation-study.ts';

const seeds = [1001, 1006, 1012, 1024] as const;
const weapons = ['echo', 'reed', 'fan'] as const;
const methods = ['rules', 'hill', 'sa', 'genetic', 'elites'] as const;
const tactics = ['sustain', 'dodge'] as const;
assert.ok(seeds.every(seed => STRIP_SETTINGS.seeds.dev.includes(seed)));
const flexible = process.argv.includes('--flex');
const rows = [];
for (const seed of seeds) for (const weapon of weapons) for (const method of methods) {
  const build = { ...upgradedBuild(weapon), renewed: true as const };
  const pressure = tactics.map(tactic => {
    const profile: Profile = { ...structuredClone(EMPTY_PROFILE), rooms: 6, skill: 1,
      clearTime: 12, lossFraction: .22, coverShare: 0, bankShare: 0, range: { close: .2, mid: .6, far: .2 },
      fireShare: tactic === 'sustain' ? .95 : .50, dodgesPerMin: tactic === 'dodge' ? 18 : 0 };
    const req: PlanRequest = { seed, runId: 1, revision: 5, depth: 4, build, profile,
      frozen: [null, null, null], adaptiveBudget: false, budgetBias: 0, difficulty: 2,
      liveStrip: true, elites: true, simpleKit: true };
    const problem = stretchProblem(req);
    assert.equal(relevantTactics(req)[0], tactic);
    // Same proposal RNG stream for both input profiles within each matched case.
    const startingBudgets = problem.initial.rooms.map(room => room.budget);
    const evaluate: typeof problem.evaluate = candidate =>
      candidate.rooms.every((room,i)=>room.budget===startingBudgets[i]) ? problem.evaluate(candidate) : null;
    const selected = search(method, flexible ? problem : { ...problem, evaluate }, seed,
      { evaluations: SETTINGS.proposals, ms: Infinity });
    const plan = finish(req, problem.key, selected.best, problem.counters, problem.fallback);
    return { tactic, counters: problem.counters, proposals: selected.evaluations,
      budgets: plan.rooms.map(room => room.budget),
      openings: plan.rooms.map(room => hasOpening(room, weapon)),
      sustain: plan.rooms.map(room => habitShare(room, 'sustain')),
      dodge: plan.rooms.map(room => habitShare(room, 'dodge')) };
  });
  const budgetMatched = pressure[0].budgets.every((n,i)=>n===pressure[1].budgets[i]);
  const avg = (a: number[]) => a.reduce((x,y)=>x+y,0)/a.length;
  if (!flexible) assert.ok(budgetMatched, 'Fixed spending must match in each profile pair');
  const newGain = avg(pressure[1].dodge) - avg(pressure[0].dodge);
  const oldDrop = avg(pressure[0].sustain) - avg(pressure[1].sustain);
  rows.push({ seed, weapon, method, pressure, budgetMatched, newGain, oldDrop, shift: newGain + oldDrop });
}
const path = process.argv.slice(2).find(arg=>arg !== '--flex') ?? 'research/results/adaptation-metric-recheck-2026-12-09/snapshots';
mkdirSync(path, { recursive: true });
writeFileSync(path+(flexible ? '/profile-swap.json' : '/profile-swap-fixed.json'), JSON.stringify({ seeds, weapons, methods, budget: SETTINGS.proposals, flexible,
  purpose: 'Synthetic current live planner request pairs, after planner postprocessing but before world-room shaping. Not behavior detection, adaptation latency, or played outcomes.',
  rows }, null, 2)+'\n', { flag: 'wx' });
for (const method of methods) {
  const all = rows.filter(r=>r.method===method);
  const arm = all.filter(r=>r.budgetMatched);
  const mean = (k:'newGain'|'oldDrop'|'shift') => (100*arm.reduce((s,r)=>s+r[k],0)/arm.length).toFixed(2);
  console.log(method, arm.length, '/', all.length, mean('newGain'), mean('oldDrop'), mean('shift'), arm.filter(r=>r.shift>0).length);
}




