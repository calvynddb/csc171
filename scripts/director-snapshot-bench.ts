import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { search } from '../src/crawler/search.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

const seeds=[1001,1006,1012,1024] as const;
assert.ok(seeds.every(seed=>STRIP_SETTINGS.seeds.dev.includes(seed)));
const methods=['rules','hill','sa','genetic','elites'] as const;
const selected=[
  {style:'distance',weapon:'reed',depth:2,patch:{range:{close:.1,mid:.2,far:.7},meanRange:320,coverShare:.10,accuracy:.51}},
  {style:'inward dodge',weapon:'fan',depth:3,patch:{range:{close:.75,mid:.2,far:.05},meanRange:105,dodgesPerMin:10,dodgeDir:{toward:.75,lateral:.15,away:.1},reactiveDodge:.45}},
  {style:'cover and bank',weapon:'echo',depth:4,patch:{range:{close:.2,mid:.5,far:.3},meanRange:205,coverShare:.65,bankShare:.55,accuracy:.6}},
] as const;
function req(seed:number,i:number):PlanRequest {
  const {weapon,depth,patch}=selected[i];
  const profile:Profile={...structuredClone(EMPTY_PROFILE),...patch,rooms:6,clearTime:12,lossFraction:.22,fireShare:.6};
  return {seed,runId:1,revision:5,depth,build:{...upgradedBuild(weapon),renewed:true},profile,
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,elites:true,simpleKit:true};
}
const num=(n:number)=>Number(n.toFixed(6));
function go(seed:number,i:number,method:typeof methods[number]){
  // Each optimizer gets its own seeded proposal stream and caches.
  const problem=stretchProblem(req(seed,i));
  const initial=problem.evaluate(problem.initial);
  assert.ok(initial!==null&&Number.isFinite(initial));
  const {best,energy,evaluations,legal}=search(method,problem,parseInt(problem.key,16),{evaluations:SETTINGS.proposals,ms:Infinity});
  assert.ok(Number.isFinite(energy)&&energy<=initial+1e-12);
  const meanError=best.rooms.reduce((s,r)=>s+Math.abs(r.predictedLoss-r.target),0)/3;
  const worstError=Math.max(...best.rooms.map(r=>Math.abs(r.predictedLoss-r.target)));
  return {method,seed,style:selected[i].style,weapon:selected[i].weapon,requestKey:problem.key,initial:num(initial),energy:num(energy),
    gain:num(initial-energy),meanPredictedError:num(meanError),worstPredictedError:num(worstError),evaluations,legal};
}
const rows=[];
for(const [n,seed] of seeds.entries()) for(let i=0;i<selected.length;i++){
  const offset=(i+n)%methods.length;
  for(let j=0;j<methods.length;j++)rows.push(go(seed,i,methods[(offset+j)%methods.length]));
}
const means=methods.map(method=>{
 const arm=rows.filter(r=>r.method===method);
 const avg=(k:'gain'|'meanPredictedError'|'worstPredictedError')=>num(arm.reduce((s,r)=>s+r[k],0)/arm.length);
 return {method,requests:arm.length,meanEnergyImprovement:avg('gain'),meanPredictedError:avg('meanPredictedError'),meanWorstPredictedError:avg('worstPredictedError')};
});
const folder='research/results/director-snapshot-2026-12-09';
mkdirSync(folder,{recursive:true});
writeFileSync(folder+'/snapshot.json',JSON.stringify({node:process.version,purpose:'synthetic same-request plan selection, before live postprocessing; not played outcomes or measured wall-clock',seeds,budget:SETTINGS.proposals,rows,means},null,2)+'\n',{flag:'wx'});
console.table(means);
