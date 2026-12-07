import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFit, updateFit } from '../src/crawler/profile.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { planRules, predictLoss, predictorFeatures, PREDICTOR_COEFFICIENTS, requestKey } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

test('one update uses the specified log-scale and residual smoothing rates',()=>{
  const scale=Math.exp(0.3*Math.log(2));
  assert.deepEqual(updateFit({scale:1,bias:0},0.2,0.4),{scale,bias:0.2*(0.4-0.2*scale)});
});

test('strip fit uses its wider scale clamp, faster gain and finite ratio floor',()=>{
  const tuning=STRIP_SETTINGS.director.fit;
  const next=updateFit({scale:1,bias:0},0.2,0,tuning.scaleClamp,tuning.logGain,tuning.ratioFloor);
  assert.ok(Math.abs(next.scale-Math.sqrt(tuning.ratioFloor))<1e-12);
  let fit=next;
  for(let i=0;i<20;i++) fit=updateFit(fit,0.2,0,tuning.scaleClamp,tuning.logGain,tuning.ratioFloor);
  assert.equal(fit.scale,tuning.scaleClamp[0]);
  for(let i=0;i<20;i++) fit=updateFit(fit,0.2,2,tuning.scaleClamp,tuning.logGain,tuning.ratioFloor);
  assert.equal(fit.scale,tuning.scaleClamp[1]);
});

test('online scale converges toward a constant true ratio across synthetic rooms',()=>{
  let fit={scale:1,bias:0};
  for(let i=0;i<400;i++) {
    const base=[0.08,0.3,0.6][i%3];
    fit=updateFit(fit,base,1.5*base);
  }
  assert.ok(Math.abs(fit.scale-1.5)<0.001,JSON.stringify(fit));
  assert.ok(Math.abs(fit.bias)<0.001,JSON.stringify(fit));
});

test('online fit stays within scale and bias bounds',()=>{
  for(const observed of [0,100]) {
    let fit={scale:1,bias:0};
    for(let i=0;i<100;i++) {
      fit=updateFit(fit,0.5,observed);
      assert.ok(fit.scale>=0.5 && fit.scale<=2);
      assert.ok(fit.bias>=-0.1 && fit.bias<=0.1);
    }
    assert.equal(fit.bias,observed===0 ? -0.1 : 0.1);
  }
});

test('bias absorbs a constant offset when scale reaches its bound',()=>{
  let fit={scale:1,bias:0};
  for(let i=0;i<100;i++) {
    const base=[0,0.02,0.04][i%3];
    fit=updateFit(fit,base,2*base+0.04);
  }
  assert.ok(Math.abs(fit.scale-2)<0.001,JSON.stringify(fit));
  assert.ok(Math.abs(fit.bias-0.04)<0.001,JSON.stringify(fit));
  assert.ok(Math.abs(applyFit(0.03,fit)-0.1)<0.001);
});

test('zero-base observations fit an additive floor without changing scale',()=>{
  let fit={scale:1,bias:0};
  for(let i=0;i<100;i++) fit=updateFit(fit,0,0.06);
  assert.equal(fit.scale,1);
  assert.ok(Math.abs(fit.bias-0.06)<0.001,JSON.stringify(fit));
});

test('invalid observations and base predictions leave the fit untouched',()=>{
  const fit={scale:1.2,bias:0.02};
  for(const observed of [null,NaN,Infinity,-Infinity,-0.1]) assert.equal(updateFit(fit,0.2,observed),fit);
  for(const base of [NaN,Infinity,-Infinity,-0.1]) assert.equal(updateFit(fit,base,0.2),fit);
  assert.deepEqual(fit,{scale:1.2,bias:0.02});
  assert.deepEqual(updateFit({scale:1,bias:0},0,0.05),{scale:1,bias:0.010000000000000002});
});

test('fit updates are deterministic and do not mutate their input',()=>{
  const start={scale:1,bias:0};
  const run=()=>[0.1,0.3,0,0.7,0.02].reduce((fit,base)=>updateFit(fit,base,0.8*base+0.03),start);
  assert.deepEqual(run(),run());
  assert.deepEqual(start,{scale:1,bias:0});
});

test('neutral fit preserves the old prediction and request keys include bias',()=>{
  const req:PlanRequest={seed:171,runId:1,revision:0,depth:1,build:{weapon:'echo',perks:{},item:null,maxHp:100},
    profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0};
  for(const difficulty of [undefined,2] as const) {
    const request={...req,...(difficulty ? {difficulty} : {})},room=planRules(request).rooms[0];
    const coefficients=difficulty ? STRIP_SETTINGS.predictor : PREDICTOR_COEFFICIENTS;
    const base=predictorFeatures(room,request).reduce((sum,value,i)=>sum+value*coefficients[i],0);
    assert.equal(predictLoss(room,request),Math.max(0,Math.min(1,base)));
    const changed={...request,profile:{...request.profile,fit:{scale:1,bias:0.03}}};
    assert.notEqual(requestKey(request),requestKey(changed));
    assert.equal(predictLoss(room,changed),Math.max(0,Math.min(1,base+0.03)));
    const legacy={...request,profile:{...request.profile,fit:undefined,skill:1.4}};
    assert.equal(predictLoss(room,legacy),Math.max(0,Math.min(1,base*1.4)));
  }
});
