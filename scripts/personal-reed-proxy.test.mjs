import assert from 'node:assert/strict';
import test from 'node:test';
import {cadenceGate,measure} from './personal-reed-proxy.mjs';

test('cadence preserves movement and spends its wait only on ready firing inputs',()=>{
  const settings={hold:3,wait:2},state={};
  const fire={fire:true,moveX:.5,aimX:120},idle={fire:false},dodge={...fire,dodge:true};
  const step=(input,shots,ready,ordinary=true)=>cadenceGate(input,{shots,ready,ordinary},settings,state);
  assert.equal(step(fire,0,true),fire);
  assert.equal(step(fire,1,false),fire);
  assert.equal(step(fire,1,false),fire);
  assert.deepEqual(step(fire,1,false),{...fire,fire:false});
  assert.equal(step(idle,1,true),idle);
  assert.equal(step(dodge,1,true),dodge);
  assert.equal(step(fire,1,true).fire,false);
  assert.equal(step(fire,1,true).fire,false);
  assert.equal(step(fire,1,true),fire);
  step(fire,2,false);
  assert.equal(step(fire,2,true,false),fire);
  assert.equal(step(fire,2,true),fire);
});

test('missing readiness stays missing and empty rooms have undefined firing share',()=>{
  assert.equal(measure([]).fireShare,null);
  const mixed=measure([{ticks:12,firing:6,triggers:2,ready:0},{ticks:24,firing:6,triggers:2,ready:null}]);
  assert.equal(mixed.fireShare,1/3);
  assert.equal(mixed.ready,0);
  assert.equal(mixed.readinessRooms,1);
  assert.equal(mixed.readyPerTrigger,null);
});
