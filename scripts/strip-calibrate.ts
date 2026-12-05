// node scripts/strip-calibrate.ts [--probe | --report | --ablate | --headroom | --baseline | --human <file> | --final]
// No flag: fit predictor v2 on the fit seeds and report fit and dev error.
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { close, cover, dodgy, mobile } from '../src/crawler/bots.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { fitPlanner, pairedBootstrap, runStrip } from '../src/crawler/experiment.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { planRules, planStretch, PREDICTOR2_FEATURES as names } from '../src/crawler/planner.ts';
import type { Planner, PlanRequest } from '../src/crawler/planner.ts';
import type { WindowLog } from '../src/crawler/strip.ts';
import { cases, weapons } from './strip-cases.ts';
import type { Case } from './strip-cases.ts';

const bots = [mobile,cover,close,dodgy];
const v1:Planner = ({difficulty,...req}) => planStretch(req);
// shipped: the v1 strip as played. matched: v1 under the same fixed-budget, skill-1 request as v2.
const PLANNERS = {stretch:fitPlanner(planStretch),rules:fitPlanner(planRules),shipped:v1,
  matched:((req) => planStretch({...req,experiment:true,adaptiveBudget:false,profile:{...req.profile,skill:1}})) as Planner,live:(req => planStretch({...req,difficulty:2})) as Planner};
type Name = keyof typeof PLANNERS;
// A planner that throws loses its run; it is counted and reported, never dropped silently.
function one(c:Case<Name>) {
  try { return {...c,error:'',...runStrip(c.seed,c.weapon,bots[c.bot],SETTINGS.bots.default,PLANNERS[c.planner])}; }
  catch (error) { return {...c,error:String(error),windows:[] as WindowLog[],timedOut:false,died:false,ticks:0,ms:0}; }
}
type Result = ReturnType<typeof one>;

/** Runs are independent and deterministic, so they are spread over worker threads. */
async function collect(label:string, set:Case<Name>[]):Promise<Result[]> {
  const from = performance.now(), jobs = Math.max(1,Math.min(set.length,Math.floor(availableParallelism()/2)));
  const parts = await Promise.all(Array.from({length:jobs},(_,job) => new Promise<Result[]>((resolve,reject) => {
    const worker = new Worker(new URL(import.meta.url),{workerData:set.filter((_,i) => i%jobs === job)});
    worker.once('message',resolve); worker.once('error',reject);
  })));
  const results = set.map((_,i) => parts[i%jobs][Math.floor(i/jobs)]);
  const count = (test:(r:Result)=>boolean) => results.filter(test).length;
  console.log(`${label}: ${results.length} runs, ${results.flatMap(r => r.windows).length} windows, ${count(r => r.timedOut)} timeouts, ${count(r => r.died)} deaths, ${((performance.now()-from)/1000).toFixed(0)} s on ${jobs} threads`);
  for (const r of results.filter(r => r.error)) console.log(`  crashed: seed ${r.seed} ${r.weapon} bot ${r.bot}: ${r.error}`);
  return results;
}

const mean = (v:number[]) => v.reduce((a,b) => a+b,0)/v.length;
const loss = (w:WindowLog) => Math.min(1,w.observed);
const predict = (w:WindowLog, c:readonly number[]) => Math.max(0,Math.min(1,w.features.reduce((sum,f,i) => sum+f*c[i],0)));
const mae = (set:WindowLog[], c:readonly number[]) => mean(set.map(w => Math.abs(predict(w,c)-loss(w))));
const guessError = (set:WindowLog[], guess:number) => mean(set.map(w => Math.abs(guess-loss(w))));

// Coordinate descent, as in calibrate-predictor.ts: non-negative least squares, with the bias also capped.
function fit(samples:WindowLog[], keep:readonly number[]=names.map((_,i) => i)):number[] {
  const columns = names.map((_,index) => samples.map(s => s.features[index]));
  const norms = columns.map(column => column.reduce((sum,value) => sum+value*value,0));
  const residual = samples.map(loss), coefficients = names.map(() => 0);
  for (let iteration=0; iteration<2000; iteration++) {
    let largest = 0;
    for (const index of keep) {
      if (!norms[index]) continue;
      const column = columns[index];
      let updated = Math.max(0,coefficients[index]+column.reduce((sum,v,row) => sum+v*residual[row],0)/norms[index]);
      if (index === 0) updated = Math.min(STRIP_SETTINGS.biasCap,updated);
      const change = updated-coefficients[index];
      coefficients[index] = updated;
      largest = Math.max(largest,Math.abs(change));
      for (let row=0; row<residual.length; row++) residual[row] -= change*column[row];
    }
    if (largest < 1e-10) break;
  }
  return coefficients;
}

const {fit:fitSeeds,dev:devSeeds,heldOut} = STRIP_SETTINGS.seeds;
const fitCases = () => cases(fitSeeds,['stretch','rules'] as Name[]);
const devCases = (planner:Name='stretch') => cases(devSeeds,[planner]);
const windows = (r:Result[]) => r.flatMap(x => x.windows);
function report(label:string, set:WindowLog[], c:readonly number[], guess:number) {
  const model = mae(set,c), constant = guessError(set,guess);
  console.log(`${label}: ${set.length} windows, MAE ${model.toFixed(4)}, constant-guess MAE ${constant.toFixed(4)}, ratio ${(model/constant).toFixed(3)}`);
}
function perWeapon(set:WindowLog[]) {
  for (const weapon of weapons) {
    const own = set.filter(w => w.weapon === weapon);
    console.log(`  ${weapon}: ${own.length} windows, mean observed ${mean(own.map(loss)).toFixed(4)}, mean target ${mean(own.map(w => w.target)).toFixed(4)}, mean |obs-target| ${mean(own.map(w => Math.abs(loss(w)-w.target))).toFixed(4)}`);
  }
}

function headroom() {
  for (const difficulty of [2,undefined] as const) {
    const errors = weapons.flatMap(weapon => [1,3,6].flatMap(depth => {
      const req:PlanRequest = {seed:devSeeds[0],runId:1,revision:0,depth,build:{weapon,perks:{},item:null,maxHp:100},profile:structuredClone(EMPTY_PROFILE),
        frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,experiment:true,...(difficulty ? {difficulty} : {})};
      return planStretch(req).rooms.map(room => Math.abs(room.predictedLoss-room.target));
    }));
    console.log(`${difficulty ? 'v2' : 'v1'}: ${errors.length} rooms, mean |pred-target| ${mean(errors).toFixed(4)}, max ${Math.max(...errors).toFixed(4)}, over 0.05: ${errors.filter(e => e > 0.05).length}`);
  }
}

async function baseline() {
  const v2 = await collect('dev v2',devCases()), gap = (r:Result) => mean(r.windows.map(w => Math.abs(loss(w)-w.target)));
  for (const [label,name] of [['v1 shipped strip (criterion)','shipped'],['v1 matched request','matched'],['v2 live request (informational)','live']] as const) {
    // `live` is the post-2.7 shipping request.
    const other = await collect(label,devCases(name));
    const pairs = v2.flatMap((r,i) => r.windows.length && other[i].windows.length ? [{seed:r.seed,diff:gap(r)-gap(other[i])}] : []);
    const all = (set:Result[]) => mean(windows(set).map(w => Math.abs(loss(w)-w.target)));
    const paired = pairedBootstrap(pairs);
    console.log(`  mean |obs-target|: v2 ${all(v2).toFixed(4)}, ${label} ${all(other).toFixed(4)}; paired v2 minus other by run ${paired.diff.toFixed(4)} [${paired.low.toFixed(4)}, ${paired.high.toFixed(4)}], n ${paired.n}`);
  }
}

function human(file:string) {
  const data = JSON.parse(readFileSync(file,'utf8'));
  if (JSON.stringify(data.featureNames) !== JSON.stringify(names)) throw new Error('Feature list differs from this build.');
  const set:WindowLog[] = data.windows.filter((w:WindowLog) => !w.landmark && w.features?.length && Number.isFinite(w.observed));
  if (set.length < 2) throw new Error('Need at least two windows with features.');
  const total = set.reduce((sum,w) => sum+loss(w),0);
  console.log(`human: ${set.length} windows, stored-prediction MAE ${mean(set.map(w => Math.abs(w.predicted-loss(w)))).toFixed(4)}, current-coefficient MAE ${mae(set,STRIP_SETTINGS.predictor).toFixed(4)}, leave-one-out constant MAE ${mean(set.map(w => Math.abs((total-loss(w))/(set.length-1)-loss(w)))).toFixed(4)}`);
}

async function main(flag:string|undefined) {
  if (flag === '--probe') {
    for (const [i,bot] of bots.entries()) {
      const r = runStrip(fitSeeds[i],'echo',bot,SETTINGS.bots.default,fitPlanner(planStretch));
      console.log(`${bot.name}: ${r.ms.toFixed(0)} ms, ${r.ticks} ticks, ${r.windows.length} windows${r.timedOut ? ', timeout' : ''}${r.died ? ', died' : ''}`);
    }
  } else if (flag === '--headroom') headroom();
  else if (flag === '--baseline') await baseline();
  else if (flag === '--human') human(process.argv[3]);
  else {
    const train = windows(await collect('fit',fitCases())), guess = mean(train.map(loss));
    const coefficients = flag === '--report' || flag === '--final' ? [...STRIP_SETTINGS.predictor] : fit(train);
    if (flag === '--ablate') {
      const dev = windows(await collect('dev',devCases()));
      const threatOnly = fit(train,names.map((n,i) => [n,i] as const).filter(([n]) => n === 'bias' || n.startsWith('threat:')).map(([,i]) => i));
      console.log('full ',JSON.stringify(coefficients.map(v => Number(v.toFixed(5)))));
      console.log('threat-only',JSON.stringify(threatOnly.map(v => Number(v.toFixed(5)))));
      console.log(`dev MAE full ${mae(dev,coefficients).toFixed(4)}, threat-only ${mae(dev,threatOnly).toFixed(4)}, full minus threat-only ${(mae(dev,coefficients)-mae(dev,threatOnly)).toFixed(4)}`);
    } else if (flag === '--final') {
      report('held-out',windows(await collect('held-out',cases(heldOut,['stretch'] as Name[],true))),coefficients,guess);
    } else {
      console.log(JSON.stringify(coefficients.map(v => Number(v.toFixed(5)))));
      console.log(`constant guess ${guess.toFixed(4)}`);
      report('fit',train,coefficients,guess);
      const dev = windows(await collect('dev',devCases()));
      report('dev',dev,coefficients,guess);
      perWeapon(dev);
    }
  }
}

if (isMainThread) await main(process.argv[2]);
else parentPort!.postMessage((workerData as Case<Name>[]).map(one));
