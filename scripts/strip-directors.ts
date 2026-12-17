// One serial dev shard of the gated endless strip comparison.
// node scripts/strip-directors.ts --algorithm hill --weapon echo --bot mobile --seeds 1001-1024 --out research/results/shards/hill-echo-mobile.json [--windows 8]
// Search matches the planner's fixed 900 attempted evaluations, with no wall-clock cutoff.
// Measured p95 and 400 ms latency overruns vary by machine. Played outcomes are deterministic.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { close, cover, dodgy, mobile } from '../src/crawler/bots.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { fitPlanner, runStrip } from '../src/crawler/experiment.ts';
import { planPerformance, planRules } from '../src/crawler/planner.ts';
import type { Planner } from '../src/crawler/planner.ts';
import { plannerFor } from '../src/crawler/search.ts';

export const ALGORITHMS = ['rules','perf','hill','sa','genetic','elites'] as const;
const BOTS = {mobile,cover,close,dodgy};
export type Algorithm = typeof ALGORITHMS[number];
export interface ShardOptions { algorithm:Algorithm; weapon:Weapon; bot:keyof typeof BOTS; seeds:number[]; out:string; windows:number }
export interface Row {
  algorithm:Algorithm; weapon:Weapon; bot:keyof typeof BOTS; seed:number; absError:number;
  windows:number; plannerP95Ms:number; timeouts:number; died:boolean; stalled:boolean; encounterVariety:number;
}

function devSeed(seed:number):number {
  if (!Number.isInteger(seed) || !STRIP_SETTINGS.seeds.dev.includes(seed))
    throw new Error(`Seed ${seed} outside strip dev seeds 1001-1024. Strip held-out and room calibration seeds are refused.`);
  return seed;
}

export function parseSeeds(value:string):number[] {
  const range = /^(\d+)-(\d+)$/.exec(value);
  if (range) {
    // Validate endpoints before expanding, including enormous or reversed ranges.
    const first = devSeed(Number(range[1])), last = devSeed(Number(range[2]));
    if (first > last) throw new Error('Seed range must be ascending');
    return Array.from({length:last-first+1},(_,index) => first+index);
  }
  const parts = value.split(',').map(part => part.trim());
  if (parts.some(part => !/^\d+$/.test(part))) throw new Error('Seeds must be an ascending range or comma-separated integers');
  return [...new Set(parts.map(part => devSeed(Number(part))))].sort((a,b) => a-b);
}

export function parseArgs(args:string[]):ShardOptions {
  const values = new Map<string,string>();
  for (let index=0; index<args.length; index+=2) {
    const flag = args[index], value = args[index+1];
    if (!['--algorithm','--weapon','--bot','--seeds','--out','--windows'].includes(flag)) throw new Error(`Unknown option ${flag}`);
    if (values.has(flag)) throw new Error(`Repeated option ${flag}`);
    if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for ${flag}`);
    values.set(flag,value);
  }
  for (const flag of ['--algorithm','--weapon','--bot','--seeds','--out']) if (!values.has(flag)) throw new Error(`Missing required option ${flag}`);
  const algorithm = values.get('--algorithm')!, weapon = values.get('--weapon')!, bot = values.get('--bot')!;
  if (!(ALGORITHMS as readonly string[]).includes(algorithm)) throw new Error(`Unknown algorithm ${algorithm}`);
  if (!Object.hasOwn(WEAPONS,weapon)) throw new Error(`Unknown weapon ${weapon}`);
  if (!Object.hasOwn(BOTS,bot)) throw new Error(`Unknown bot ${bot}`);
  const count = values.get('--windows') ?? '8', windows = Number(count);
  if (!/^\d+$/.test(count) || !Number.isSafeInteger(windows) || windows < 1) throw new Error('--windows must be a positive safe integer');
  const out = values.get('--out')!;
  if (extname(out).toLowerCase() !== '.json') throw new Error('--out must name a .json shard');
  return {algorithm:algorithm as Algorithm,weapon:weapon as Weapon,bot:bot as keyof typeof BOTS,seeds:parseSeeds(values.get('--seeds')!),out,windows};
}

function runOne(options:Pick<ShardOptions,'algorithm'|'weapon'|'bot'|'windows'>, seed:number):Row {
  devSeed(seed);
  const {algorithm,weapon,bot,windows:roomLimit} = options;
  const base = algorithm === 'rules' ? planRules : algorithm === 'perf' ? planPerformance :
    plannerFor(algorithm,{evaluations:SETTINGS.proposals,ms:Infinity});
  const research = fitPlanner(base), times:number[] = [];
  const measured:Planner = req => {
    const from = performance.now(), plan = research(req);
    times.push(performance.now()-from);
    return plan;
  };
  const result = runStrip(seed,weapon,BOTS[bot],SETTINGS.bots.default,measured,
    {gated:true,tide:true,living:true,memory:null},roomLimit);
  times.sort((a,b) => a-b);
  // A row with windows:0 uses 0 as a placeholder for the undefined mean.
  const absError = result.windows.length ? result.windows.reduce((sum,window) => sum+Math.abs(window.observed-window.target),0)/result.windows.length : 0;
  return {algorithm,weapon,bot,seed,absError,windows:result.windows.length,
    plannerP95Ms:times[Math.ceil(times.length*0.95)-1] ?? 0,
    timeouts:times.filter(ms => ms >= SETTINGS.experiment.latencyMs).length,
    died:result.died,stalled:result.stalled ?? false,encounterVariety:result.encounterVariety ?? 0};
}

function runShard(options:ShardOptions):Row[] {
  const rows:Row[] = [];
  for (const seed of options.seeds) {
    const from = performance.now();
    rows.push(runOne(options,seed));
    console.error(`${options.algorithm} ${options.weapon} ${options.bot} seed ${seed}: ${((performance.now()-from)/1000).toFixed(3)} s`);
  }
  mkdirSync(dirname(options.out),{recursive:true});
  writeFileSync(options.out,JSON.stringify(rows,null,2)+'\n');
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    console.error(`Search budget: ${SETTINGS.proposals} attempted evaluations, no wall-clock cutoff; latency overruns counted at ${SETTINGS.experiment.latencyMs} ms.`);
    runShard(options);
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
