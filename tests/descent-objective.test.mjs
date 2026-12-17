import test from 'node:test';
import assert from 'node:assert/strict';
import {formationRead,formationCost,requestKey,planningSeed,stretchProblem,planStretch} from '../src/crawler/planner.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {recordStrip,replayStrip,EXECUTION_CONTENT,ROSTER_CONTENT} from '../src/crawler/stripReplay.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {EMPTY_PROFILE} from '../src/crawler/profile.ts';

const spawn=(kind,x,y)=>({kind,x,y,affix:null});
const pair=(a,b)=>({waves:[{spawns:[a,b]}],walls:[]});
for(const [role,tactic,a,b] of [
  ['screen','sustain',spawn('warden',400,160),spawn('caster',400,75)],
  ['crossfire','strafe',spawn('harrier',280,150),spawn('lamprey',520,150)],
  ['bait','close',spawn('barbel',280,150),spawn('harrier',520,150)],
]){
  test(role+' requires a compatible pair, sight, space and an answer',()=>{
    const room=pair(a,b),read=x=>formationRead(x,[tactic]);
    assert.deepEqual(read(room).ready,[role]);
    assert.equal(read(pair(a,{...b,kind:'mudskipper'})).ready.length,0);
    assert.equal(read(pair(a,{...b,approach:'ambush'})).infeasible,1);
    assert.equal(read({...room,walls:[{x:25,y:25,w:750,h:320}]}).infeasible,1);
    assert.equal(read(pair(a,{...b,x:a.x,y:a.y})).infeasible,1);
    assert.equal(read(pair(a,{...a,x:a.x+80})).stacked,true);
    assert.ok(formationCost([room,room],[tactic])>formationCost([room],[tactic]));
    assert.equal(formationCost([room],[]),0);
  });
}
test('identical seed and initial room constraints, deterministic objective, single-slot mutation',()=>{
  const req={seed:1001,revision:4,runId:1,depth:1,profile:structuredClone(EMPTY_PROFILE),build:upgradedBuild('reed'),
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true};
  const next={...req,executionPlan:true};
  assert.notEqual(requestKey(req),requestKey(next));
  assert.equal(planningSeed(req,requestKey(req)),planningSeed(next,requestKey(next)));
  const single=stretchProblem(next,1);
  assert.deepEqual(single.initial,stretchProblem(req).initial);
  assert.deepEqual(single.mutable,[1]);
  assert.deepEqual(planStretch(next),planStretch(structuredClone(next)));
});
test('fresh and prior replay envelopes round trip and refuse a changed objective flag',()=>{
  for(const fresh of [false,true]){
    const c=createStripController(1001,undefined,undefined,{weapon:'reed',living:true,gated:true,nativeRoles:true,plantedScreen:true,rosterSafety:true,...(fresh?{executionPlan:true}:{})});
    c.step({});
    const p=recordStrip(c);
    assert.equal(p.contentVersion,fresh?EXECUTION_CONTENT:ROSTER_CONTENT);
    assert.equal(stripHash(replayStrip(JSON.parse(JSON.stringify(p)))),p.hash);
    assert.throws(()=>replayStrip({...p,options:{...p.options,executionPlan:!fresh}}),/objective/);
  }
});
