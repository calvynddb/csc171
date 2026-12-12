import test from 'node:test';
import assert from 'node:assert/strict';
import {arc,lineUp,escape,driverV2} from '../scripts/paired-bot-v2.mjs';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {matchedDecisionOptions} from '../src/crawler/decisionTrace.ts';

const p={x:0,y:0,vy:0,dodgeCooldown:0};
for(const speed of [0,60])test('curve intercept with lateral speed '+speed,()=>{
  const a=arc(p,{x:150,y:0},0,speed);
  let angle=Math.atan2(a.aimY,a.aimX),x=0,y=0;
  for(let i=0;i<24;i++){
    angle+=1.1/60;x+=375/60*Math.cos(angle);y+=375/60*Math.sin(angle);
  }
  assert.ok(Math.hypot(x-150,y-speed*.4)<5);
});
test('return crosses target only with disc beyond it',()=>{
  const e={x:120,y:0};
  assert.deepEqual(lineUp(p,e,{x:190,y:0}),{x:-5,y:0});
  assert.equal(lineUp(p,e,{x:20,y:0}),undefined);
});
for(const action of ['slam','quake'])test(action+' avoids blocked routes and respects cooldown',()=>{
  const b={action,x:-90,y:0,angle:0,aimX:0,aimY:0,timer:.1,phase:'telegraph'};
  const pick=(player,clear)=>escape(player,b,action==='slam'?64:270,clear);
  assert.equal(pick(p,()=>false),undefined);
  const clear=q=>q.y>0;
  assert.ok(pick(p,clear).moveY>0);
  assert.ok(pick(p,clear).dodge);
  assert.equal(pick({...p,dodgeCooldown:1},clear).dodge,false);
});
test('same scene gives identical ordinary inputs across labels and fresh drivers',()=>{
  const c=createStripController(1018,undefined,undefined,{...matchedDecisionOptions('depth'),weapon:'chakram',plantedScreen:true,matchedRewards:{ordinaryLimit:8}});
  try{
    const r=c.run;
    const sample=arm=>driverV2('chakram','survival')({...r,options:{...r.options,pairedResearch:arm}});
    const input=sample('depth');
    assert.deepEqual(input,sample('adaptive'));
    assert.deepEqual(input,sample('depth'));
  }finally{c.dispose();}
});
