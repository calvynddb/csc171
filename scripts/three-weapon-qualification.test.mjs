import test from 'node:test';
import assert from 'node:assert/strict';
import {observer,profileInput,styleAt} from './three-weapon-qualification.mjs';

test('Fan fires across the spaced tactic band without a ready pause',()=>{
  const base={aimX:155,aimY:0,fire:false};
  const p={x:0,y:0,shots:1,shotCooldown:0,dodgeTime:0};
  const context={p,target:{id:1,x:155,y:0},solids:[],zones:[],tick:1,ordinary:true};
  const state={cadence:{shots:0}};
  assert.equal(profileInput('fan',base,state,context).input.fire,true);
  assert.equal(profileInput('fan',base,state,{...context,target:{id:1,x:181,y:0}}).input.fire,false);
  assert.equal(profileInput('fan',base,state,{...context,solids:[{x:60,y:-20,w:5,h:40}]}).input.fire,false);
});

test('Both switch schedules change at tick 90 and classify actual shots or range',()=>{
  for(const [name,before,after] of [['close-sustain','close','sustain'],['sustain-close','sustain','close']]){
    const watch=observer(name);
    for(let tick=0;tick<150;tick++){
      const style=tick<90?before:after;
      watch.sample({tick,home:0,range:style==='close'?110:150,shots:Number(tick%20===0),angle:0});
    }
    assert.equal(watch.anchor,90);
    assert.equal(styleAt(name,89,90),before);
    assert.equal(styleAt(name,90,90),after);
    assert.ok(watch.metrics.before.fit);
    assert.ok(watch.metrics.after.fit);
    assert.ok(watch.metrics.after.fit.tick>=134);
  }
});

test('Sustain rejects empty fire, unrelated headings, stale samples and samples split across rooms',()=>{
  const sample=(watch,tick,range,shots,angle,home=0)=>watch.sample({tick,home,range,shots,angle});
  for(const mode of ['no-shots','opposed','stale','split']){
    const watch=observer('sustain-stay');
    sample(watch,0,150,0,0);
    for(let tick=90;tick<260;tick++){
      const shots=mode!=='no-shots'&&[90,mode==='stale'?230:240].includes(tick)?1:0;
      const heading=mode==='opposed'&&tick===240?Math.PI:0;
      sample(watch,tick,150,shots,heading,mode==='split'?Math.floor(tick/40):0);
    }
    assert.equal(watch.metrics.after.fit,null,mode);
  }
});

test('Close requires 45 samples and includes the exact distance and near-share boundaries',()=>{
  const watch=observer('close-stay');
  for(let tick=0;tick<45;tick++){
    watch.sample({tick,home:0,range:tick<27?110:111,shots:0,angle:0});
    if(tick===43)assert.equal(watch.metrics.before.fit,null);
  }
  assert.equal(watch.metrics.before.fit.tick,44);
  assert.equal(watch.metrics.before.fit.near,27);
});
