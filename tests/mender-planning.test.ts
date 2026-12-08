import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/crawler/content.ts';
import { draftMender, legalRoom, planStretch } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { shapeStripCommit } from '../src/crawler/stripPlanning.ts';

function request(seed:number,revision:number):PlanRequest {
  return {seed,runId:1,revision,depth:2,build:{weapon:'echo',perks:{},item:null,maxHp:100},
    profile:{...EMPTY_PROFILE,rooms:3},frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,simpleKit:true};
}
function commit(req:PlanRequest) {
  return shapeStripCommit(req.revision,planStretch(req),req,true,null,true,true);
}
const healer=(plan:ReturnType<typeof commit>['plan'])=>plan.waves.find(w=>w.spawns.some(s=>s.kind==='mender'));

test('new free play drafts deterministic single Mender support compositions on spaced beats',()=>{
  for (const [seed,index] of [[1002,4],[1001,10],[1003,14]]) {
    const req=request(seed,index),first=commit(req),wave=healer(first.plan);
    assert.deepEqual(commit(req),first);
    assert.ok(wave,index+' should offer a draftable support composition');
    assert.ok(wave.spawns.filter(s=>s.kind!=='mender').length>=2);
    assert.equal(first.plan.waves.flatMap(w=>w.spawns).filter(s=>s.kind==='mender').length,1);
    assert.equal(first.plan.waves.flatMap(w=>w.spawns).reduce((sum,s)=>sum+ENEMIES[s.kind].cost+Number(s.affix!==null),0),first.plan.budget);
    assert.ok(!healer(commit({...req,revision:index+1}).plan));
  }
});
test('same planner keeps Menders out of legacy, research, and opening fights',()=>{
  const req=request(1002,4);
  assert.ok(healer(commit(req).plan));
  const {simpleKit,...legacy}=req;
  assert.equal(simpleKit,true);
  assert.equal(healer(commit(legacy).plan),undefined);
  assert.equal(healer(commit({...req,experiment:true}).plan),undefined);
  assert.equal(healer(commit({...req,revision:0}).plan),undefined);
});
test('existing support, a solitary wave, and a tiny budget cannot be forced into a healer fight',()=>{
  const req=request(1002,4),staged=commit(req).plan;
  assert.equal(draftMender(staged,req,4),staged);
  const altPads=[{x:200,y:170},{x:300,y:170},{x:500,y:170},{x:600,y:170}],center=altPads[0],baseline={
    ...staged,budget:ENEMIES.caster.cost,walls:[],counters:[],
    waves:[{trigger:'entry' as const,at:0,altPads,spawns:[{...center,kind:'caster' as const,affix:null}]}],
  };
  assert.ok(legalRoom(baseline,req.build,true));
  assert.equal(draftMender(baseline,req,4),baseline);
});
