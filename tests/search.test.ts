import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { planRules, planStretch, stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest, StretchProblem } from '../src/crawler/planner.ts';
import { crossover, search } from '../src/crawler/search.ts';
import type { Algorithm } from '../src/crawler/search.ts';
import { chooseBossAction, mctsBossAction, ROLLOUTS } from '../src/crawler/champion.ts';
import type { BossSnapshot } from '../src/crawler/champion.ts';
import { spawnBoss } from '../src/crawler/bosses.ts';
import { CHAMBER_WALLS, createGame, step } from '../src/crawler/simulation.ts';
import { mobile } from '../src/crawler/bots.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { makeRng } from '../src/crawler/planner.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';

const ALGORITHMS:Algorithm[] = ['rules','random','hill','sa','genetic','elites'];
const BUDGET = {evaluations:900,ms:Infinity};
const request:PlanRequest = {seed:SETTINGS.seeds.dev[0],runId:1,revision:0,depth:3,build:{weapon:'echo',perks:{},item:null,maxHp:100},
  profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,experiment:true,difficulty:2};
const seedOf = (problem:StretchProblem) => parseInt(problem.key,16);
const run = (algorithm:Algorithm, problem=stretchProblem(request)) => search(algorithm,problem,seedOf(problem),BUDGET);

test('every algorithm stops at exactly 900 attempted evaluations, rules at 0', () => {
  for (const algorithm of ALGORITHMS) {
    const problem = stretchProblem(request);
    let calls = 0;
    const result = run(algorithm,{...problem,evaluate:s => { calls++; return problem.evaluate(s); }});
    const expected = algorithm === 'rules' ? 0 : 900;
    assert.deepEqual([calls-1,result.evaluations],[expected,expected],algorithm);
  }
});

test('every algorithm returns energy at most the initial energy and a stretch the evaluator accepts', () => {
  const problem = stretchProblem(request), start = problem.evaluate(problem.initial)!;
  for (const algorithm of ALGORITHMS) {
    const result = run(algorithm);
    assert.ok(result.energy <= start,algorithm);
    assert.equal(problem.evaluate(result.best),result.energy,algorithm);
  }
});

test('eval-bounded search is deterministic per seed', () => {
  for (const algorithm of ALGORITHMS) {
    const a = run(algorithm), b = run(algorithm);
    assert.deepEqual([a.best,a.energy],[b.best,b.energy],algorithm);
  }
});

test('hill search equals planStretch', () => {
  const result = run('hill'), plan = planStretch(request);
  assert.deepEqual([result.best.rooms,result.best.offers,result.energy],[plan.rooms,plan.offers,plan.energy]);
});

test('seam crossover takes rooms only from the parents and never alters frozen slots', () => {
  const req:PlanRequest = {...request,frozen:[planRules(request).rooms[0],null,null]};
  const problem = stretchProblem(req), a = run('random',problem).best, b = run('hill',problem).best, rng = makeRng(1,'test');
  for (let i=0; i<50; i++) {
    const child = crossover(a,b,problem.mutable,rng);
    child.rooms.forEach((room,slot) => assert.ok(room === a.rooms[slot] || room === b.rooms[slot]));
    assert.equal(child.rooms[0],req.frozen[0]);
  }
});

test('MAP-Elites fills at least 2 cells on a 3-unseen problem', () => {
  assert.ok(run('elites').cells! >= 2);
});

test('mcts respects its rollout budget and is deterministic', () => {
  const game = createGame(171);
  game.player.build = {weapon:'echo',perks:{},item:null,maxHp:100};
  Object.assign(game.player,{x:200,y:340});
  Object.assign(game,{depth:4,room:'boss',walls:CHAMBER_WALLS,doorOpen:false,boss:spawnBoss('keeper',4)});
  let snapshot:BossSnapshot|undefined;
  game.onBossDecision = s => { snapshot ??= structuredClone(s); };
  while (!snapshot && game.tick < 9000) step(game,mobile(game));
  for (const budget of [1,40,81]) {
    const from = ROLLOUTS.count, first = mctsBossAction(snapshot!,game.profile,budget), used = ROLLOUTS.count-from;
    assert.ok(used > 0 && used <= budget,`${used}/${budget}`);
    assert.deepEqual(mctsBossAction(snapshot!,game.profile,budget),first);
    assert.ok(snapshot!.legal.includes(first.action));
  }
  assert.equal(mctsBossAction(snapshot!,game.profile).plies,chooseBossAction(snapshot!,game.profile).plies);
});

test('only paired planning calls research search and uses hill climbing', () => {
  const dir = new URL('../src/crawler/',import.meta.url);
  for (const name of readdirSync(dir).filter(name => /\.tsx?$/.test(name))) {
    const source=readFileSync(new URL(name,dir),'utf8');
    if(name!=='stripPlanning.ts') assert.doesNotMatch(source,/['"]\.\/search\.ts['"]/,name);
    else {
      const paired=source.slice(source.indexOf('function planPaired('),source.indexOf('function shapePairedCommit('));
      assert.match(paired,/researchSearch\('hill',/);
      assert.equal(source.match(/researchSearch\(/g)?.length,1);
    }
  }
  assert.ok(readFileSync(new URL('stripPlanning.ts',dir),'utf8').includes('planner:Planner=planStretch'));
});
