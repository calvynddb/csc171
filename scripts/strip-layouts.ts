import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { planStretch } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { BELL_ORIGIN } from '../src/crawler/strip.ts';
import { measureStripLayout, validateStripLayout } from '../src/crawler/stripLayouts.ts';
import { shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import { SHRINE_POINTS } from '../src/crawler/simulation.ts';

const weapons = Object.keys(WEAPONS) as Weapon[];
const seeds = STRIP_SETTINGS.seeds.dev;
const roomCount = STRIP_SETTINGS.rooms.bossEvery;
const baselineMs:number[] = [], searchedMs:number[] = [], extraMs:number[] = [];
const metrics = {score:0,exposure:0,attackLanes:0,coverDistance:0};
const fixed = {...metrics}, searched = {...metrics};
let fights=0, improved=0, changed=0, fixedValid=0, searchedValid=0, shrines=0, bosses=0, validLandmarks=0;

function request(seed:number,weapon:Weapon,revision:number):PlanRequest {
  const offers = revision===0 || (revision<roomCount-1 && (revision+1)%(STRIP_SETTINGS.rooms.fightsPerShrine+1)===0);
  return {seed,runId:1,revision,depth:1,build:{weapon,perks:{},item:null,maxHp:100},profile:EMPTY_PROFILE,
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,
    ...(offers ? {searchOffers:true as const} : {})};
}

function compare(req:PlanRequest,indices:number[]):void {
  const start=performance.now(), result=planStretch(req), planned=performance.now();
  const layouts = indices.map(index => shapeStripCommit(index,result,req,true,null,true));
  const end=performance.now();
  baselineMs.push(planned-start);
  extraMs.push(end-planned);
  searchedMs.push(end-start);

  for (const {index,plan,landmark} of layouts) {
    if (landmark) {
      if (landmark==='bell') bosses++;
      else shrines++;
      validLandmarks += Number(validateStripLayout(plan,landmark==='bell' ? [BELL_ORIGIN] : SHRINE_POINTS));
      continue;
    }
    const base=shapeStripCommit(index,result,req,true,null,false).plan;
    const before=measureStripLayout(base), after=measureStripLayout(plan);
    for (const key of Object.keys(metrics) as (keyof typeof metrics)[]) {
      fixed[key] += before[key];
      searched[key] += after[key];
    }
    fights++;
    fixedValid += Number(validateStripLayout(base));
    searchedValid += Number(validateStripLayout(plan));
    improved += Number(after.score < before.score);
    changed += Number(JSON.stringify(plan.walls) !== JSON.stringify(base.walls));
  }
}

// Use an unmeasured strip-fit request to warm up the same code paths before timing.
const warmup=request(STRIP_SETTINGS.seeds.fit[0],weapons[0],0), first=planStretch(warmup);
shapeStripCommit(0,first,warmup,true,null,true);
for (const [i,seed] of seeds.entries()) {
  const weapon=weapons[i%weapons.length];
  compare(request(seed,weapon,0),[0,1,2]);
  for (let index=3;index<roomCount;index++) compare(request(seed,weapon,index),[index]);
}

function timing(values:number[]) {
  const sorted=[...values].sort((a,b) => a-b);
  return {p50Ms:sorted[Math.ceil(0.5*values.length)-1],p95Ms:sorted[Math.ceil(0.95*values.length)-1],
    maxMs:sorted.at(-1),overBudget:values.filter(ms => ms>SETTINGS.experiment.latencyMs).length};
}
const mean = (totals:typeof metrics) => Object.fromEntries(Object.entries(totals).map(([key,value]) => [key,value/fights]));
console.log(JSON.stringify({seeds,fights,shrines,bosses,validLandmarks,changed,improved,fixedValid,searchedValid,
  fixed:mean(fixed),searched:mean(searched),requests:baselineMs.length,budgetMs:SETTINGS.experiment.latencyMs,
  fixedTiming:timing(baselineMs),searchedTiming:timing(searchedMs),layoutTiming:timing(extraMs)},null,2));
