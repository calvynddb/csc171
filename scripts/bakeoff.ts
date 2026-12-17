// node scripts/bakeoff.ts [--quick | --played]. Writes research/results/bakeoff.md and .json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { close, cover, dodgy, mobile } from '../src/crawler/bots.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { fitPlanner, pairedBootstrap, runStrip } from '../src/crawler/experiment.ts';
import { planRules, stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { plannerFor, search } from '../src/crawler/search.ts';
import type { Algorithm, Budget } from '../src/crawler/search.ts';

const ALGORITHMS:Algorithm[] = ['rules','random','hill','sa','genetic','elites'];
const quick = process.argv.includes('--quick'), played = process.argv.includes('--played');
const mean = (v:number[]) => v.reduce((a,b) => a+b,0)/v.length;
const quantile = (v:number[],q:number) => [...v].sort((a,b) => a-b)[Math.floor(q*(v.length-1))];
const four = (v:number) => v.toFixed(4);
const interval = (p:{diff:number;low:number;high:number}) => `${four(p.diff)} [${four(p.low)}, ${four(p.high)}]`;

function problems():PlanRequest[] {
  return STRIP_SETTINGS.seeds.dev.slice(0,quick ? 2 : 12).flatMap(seed => (['echo','reed','fan'] as Weapon[]).flatMap(weapon => [1,3,6].flatMap(depth => [3,2].map(unseen => {
    const req:PlanRequest = {seed,runId:1,revision:0,depth,build:{weapon,perks:{},item:null,maxHp:100},profile:structuredClone(EMPTY_PROFILE),
      frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,experiment:true,difficulty:2};
    return unseen === 3 ? req : {...req,frozen:[planRules(req).rooms[0],null,null]};
  }))));
}

interface Row { seed:number; energy:number; error:number; evaluations:number; legal:number; ms:number; cells?:number }
function run(req:PlanRequest, algorithm:Algorithm, budget:Budget):Row {
  const problem = stretchProblem(req), result = search(algorithm,problem,parseInt(problem.key,16),budget);
  return {seed:req.seed,energy:result.energy,error:mean(problem.mutable.map(i => Math.abs(result.best.rooms[i].predictedLoss-result.best.rooms[i].target))),
    evaluations:result.evaluations,legal:result.legal,ms:result.ms,cells:result.cells};
}
function summarise(phase:'A'|'B', rows:Record<Algorithm,Row[]>) {
  return ALGORITHMS.map(algorithm => {
    const own = rows[algorithm], evaluations = own.reduce((sum,r) => sum+r.evaluations,0);
    return {phase,algorithm,energy:mean(own.map(r => r.energy)),
      vsSa:pairedBootstrap(own.map((r,i) => ({seed:r.seed,diff:r.energy-rows.sa[i].energy}))),
      error:mean(own.map(r => r.error)),legalRate:evaluations ? own.reduce((sum,r) => sum+r.legal,0)/evaluations : null,
      p50:quantile(own.map(r => r.ms),0.5),p95:quantile(own.map(r => r.ms),0.95),
      cells:algorithm === 'elites' ? mean(own.map(r => r.cells ?? 0)) : null,evaluations:mean(own.map(r => r.evaluations))};
  });
}

function write(data:{problems:number;table:ReturnType<typeof summarise>;played?:string[]}) {
  const lines = [`# Bake-off (${data.problems} problems)`,'',
    'Phase A: 900 attempted evaluations, reproducible. Phase B: equal time (SA Phase A ms per problem), machine-dependent and NOT reproducible.',
    'Error is the mean room |predicted - target| over unfrozen rooms. Differences are paired, bootstrapped by seed.','',
    '| phase | algorithm | energy | minus SA [95%] | error | legal rate | ms p50 | ms p95 | cells | evaluations |','|---|---|---|---|---|---|---|---|---|---|',
    ...data.table.map(r => `| ${r.phase} | ${r.algorithm} | ${four(r.energy)} | ${interval(r.vsSa)} | ${four(r.error)} | ${r.legalRate === null ? '-' : r.legalRate.toFixed(3)} | ${r.p50.toFixed(1)} | ${r.p95.toFixed(1)} | ${r.cells === null ? '-' : r.cells.toFixed(1)} | ${r.evaluations.toFixed(0)} |`),
    ...(data.played ? ['','## Played (dev seeds, echo, rotating bots)','',...data.played] : [])];
  mkdirSync('research/results',{recursive:true});
  writeFileSync('research/results/bakeoff.json',JSON.stringify(data,null,2)+'\n');
  writeFileSync('research/results/bakeoff.md',lines.join('\n')+'\n');
  console.log(lines.join('\n'));
}

if (played) {
  const data = JSON.parse(readFileSync('research/results/bakeoff.json','utf8'));
  const top = (data.table as ReturnType<typeof summarise>).filter(r => r.phase === 'A').sort((a,b) => a.energy-b.energy).slice(0,2).map(r => r.algorithm);
  const bots = [mobile,cover,close,dodgy];
  const runs = top.map(algorithm => STRIP_SETTINGS.seeds.dev.map((seed,i) =>
    ({seed,...runStrip(seed,'echo',bots[i%4],SETTINGS.bots.default,fitPlanner(plannerFor(algorithm)))})));
  const metrics = {target:'|observed - target|',predicted:'|observed - predicted|'} as const;
  const lines:string[] = [];
  for (const key of ['target','predicted'] as const) {
    const gap = (r:(typeof runs)[number][number]) => r.windows.map(w => Math.abs(w.observed-w[key]));
    const pairs = runs[0].flatMap((r,i) => r.windows.length && runs[1][i].windows.length ? [{seed:r.seed,diff:mean(gap(r))-mean(gap(runs[1][i]))}] : []);
    lines.push(`- mean ${metrics[key]}: ${top[0]} ${four(mean(runs[0].flatMap(gap)))}, ${top[1]} ${four(mean(runs[1].flatMap(gap)))}; ${top[0]} minus ${top[1]} by run ${interval(pairedBootstrap(pairs))}, n ${pairs.length}`);
  }
  top.forEach((name,i) => lines.push(`- ${name}: ${runs[i].flatMap(r => r.windows).length} windows, ${runs[i].filter(r => r.timedOut).length} timeouts, ${runs[i].filter(r => r.died).length} deaths`));
  write({...data,played:lines});
} else {
  const set = problems();
  const rows = () => Object.fromEntries(ALGORITHMS.map(a => [a,[] as Row[]])) as Record<Algorithm,Row[]>;
  const a = rows(), b = rows();
  for (const req of set) for (const algorithm of ALGORITHMS) a[algorithm].push(run(req,algorithm,{evaluations:SETTINGS.proposals,ms:Infinity}));
  set.forEach((req,i) => { for (const algorithm of ALGORITHMS) b[algorithm].push(run(req,algorithm,{evaluations:Infinity,ms:a.sa[i].ms})); });
  write({problems:set.length,table:[...summarise('A',a),...summarise('B',b)]});
}
