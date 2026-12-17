import test from 'node:test';
import assert from 'node:assert/strict';
import {bankAim,tally,weaponInput} from './three-weapon-proxy.mjs';

test('Echo aims at a valid wall face and rejects blocked or overlong paths',()=>{
  const wall={x:100,y:0,w:12,h:120},origin={x:0,y:30},target={x:0,y:90};
  const aim=bankAim(origin,target,[wall]);
  assert.deepEqual([aim.aimX,aim.aimY],[97,60]);
  assert.equal(bankAim(origin,target,[wall,{x:40,y:37,w:5,h:16}]),null);
  assert.equal(bankAim({x:-300,y:30},{x:-300,y:90},[wall]),null);
});

test('weapon input respects Fan distance, preserves dodge and tracks only recent visible Reed targets',()=>{
  const view={p:{x:0,y:0,shots:0,shotCooldown:0,dodgeTime:0},solids:[],tick:10,ordinary:true};
  const base={fire:true,aimX:142,aimY:0};
  const fan={hold:5,wait:0,closeRange:140};
  assert.equal(weaponInput(base,fan,{cadence:{}},view).input.fire,false);
  assert.equal(weaponInput({...base,aimX:130},fan,{cadence:{}},view).input.fire,true);
  assert.deepEqual(weaponInput({...base,dodge:true},fan,{cadence:{}},view).input,{...base,dodge:true});
  const state={cadence:{}},reed={hold:5,wait:0,track:true};
  assert.equal(weaponInput(base,reed,state,{...view,target:{id:1,x:142,y:0}}).track,false);
  const tracked=weaponInput(base,reed,state,{...view,tick:11,target:{id:1,x:142,y:2}});
  assert.equal(tracked.track,true);
  assert.ok(tracked.input.aimY>2);
  assert.equal(weaponInput(base,reed,state,{...view,tick:13,target:{id:1,x:142,y:3}}).track,false);
});

test('the audit preserves missing outcomes and separates choice, admission and an observed effect',()=>{
  const room={room:9,qualification:{families:[{family:'bait'}]},selected:'bait',
    decision:{alternatives:[{family:'bait'}],admitted:[1,2]},births:[{id:1},{id:2}],status:'observed'};
  const incomplete=tally([room,{status:'missing'}]);
  assert.equal(incomplete.loggedQualifiedLegalAlternatives,1);
  assert.deepEqual(incomplete.selectedAdmissions,['bait']);
  assert.equal(incomplete.hasVerifiedNativeEvent,null);
  const verified=tally([{...room,effect:{tick:123,type:'paired-bait-release'}}]);
  assert.equal(verified.hasVerifiedNativeEvent,true);
  assert.equal(verified.verifiedNativeEvents[0].observedTacticOverlap,true);
  assert.equal(verified.compatibleHistoricalFitAndExecution,null);
});
