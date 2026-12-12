import {createHash} from 'node:crypto';
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
import assert from 'node:assert/strict';
import {finish,makeRng,planningSeed,stretchProblem} from '../src/crawler/planner.ts';
import type {PlanRequest,Stretch} from '../src/crawler/planner.ts';
import {planResearchDepth,researchDepthRequest} from '../src/crawler/researchDepth.ts';
import {planInWorker,shapeStripCommit} from '../src/crawler/stripPlanning.ts';
import {requestKey} from '../src/crawler/planner.ts';
import {isDeepStrictEqual as equal} from 'node:util';

export function audit(req:PlanRequest){
  const index=req.revision,slot=index%3;
  const depth=planResearchDepth(req);
  const live=planInWorker({req,strip:{index,side:null},pairedResearch:'adaptive',decisionTrace:true});
  const run=(walk:boolean,limit:number)=>{
    const p=stretchProblem(structuredClone(req)),rng=makeRng(planningSeed(req,p.key),'proposals');
    const score=(s:Stretch)=>s.rooms.every((r,i)=>r.budget===depth.rooms[i].budget)?p.evaluate(s):null;
    let current=p.initial,best=current;
    const initial=score(current);
    if(initial===null)return;
    let end=initial,min=end,valid=0,strict=0,ties=0,attempts=0;
    const initialized=digest(current);
    const start=performance.now();
    for(;attempts<900&&valid<limit;attempts++){
      const next=p.propose(current,rng,attempts),v=score(next);
      if(v===null||!Number.isFinite(v))continue;
      valid++;
      if(v<end)strict++;
      if(v===end)ties++;
      if(walk||v<=end){current=next;end=v;}
      if(v<=min){best=next;min=v;}
    }
    const ms=performance.now()-start;
    const error=(s:Stretch)=>Math.abs(s.rooms[slot].predictedLoss-s.rooms[slot].target);
    const plan=finish(req,p.key,best,p.counters,p.fallback);
    return {plan,stats:{initialized,initial,min,end,valid,attempts,strict,ties,ms,startError:error(p.initial),bestError:error(best)}};
  };
  const hc=run(false,Infinity),walk=run(true,Infinity);
  if(!hc||!walk)return {index,fallback:'invalid-start'};
  assert.deepEqual(hc.plan.rooms,live.plan.rooms);
  assert.equal(hc.stats.valid,live.plan.legalProposals);
  const n=Math.min(hc.stats.valid,walk.stats.valid);
  const matched=[run(false,n)!,run(true,n)!].map(r=>r.stats);
  assert.ok(matched.every(s=>s.valid===n&&s.initial===hc.stats.initial&&s.initialized===hc.stats.initialized));
  const neutral=researchDepthRequest(req);
  const raw=shapeStripCommit(index,{...hc.plan,key:requestKey(neutral)},neutral,true,null,true);
  const control=planInWorker({req,strip:{index,side:null},pairedResearch:'depth',decisionTrace:true}).commit!;
  const kinds=(c:typeof raw)=>c.plan.waves.flatMap(w=>w.spawns.map(s=>s.kind)).sort();
  return {index,requestHash:digest(req),workerPlanHash:digest(live.commit!.plan),hc:hc.stats,walk:walk.stats,matched,fallback:!equal(raw.plan,live.commit!.plan),
    committed:kinds(live.commit!),control:kinds(control)};
}
