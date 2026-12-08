import test from 'node:test';
import assert from 'node:assert/strict';
import { weaponCharge } from '../src/crawler/vfx/weaponCharge.ts';

const input={weapon:'lance',tick:100,charge:0,held:true,renewed:true,channelBeam:false,active:true} as const;
test('Pike charge stages follow the real release threshold, including Channel Beam',()=>{
  assert.equal(weaponCharge(input),undefined);
  assert.equal(weaponCharge({...input,charge:.15})?.stage,'gather');
  assert.equal(weaponCharge({...input,charge:.4})?.stage,'build');
  assert.equal(weaponCharge({...input,charge:.4,channelBeam:true})?.stage,'ready');
  assert.equal(weaponCharge({...input,charge:.63})?.stage,'ready');
  assert.equal(weaponCharge({...input,charge:.63,held:false}),undefined);
  assert.equal(weaponCharge({...input,charge:.63,active:false}),undefined);
});
test('Bamboo spin-up shows visual readiness but short automatic attacks only wind up',()=>{
  assert.equal(weaponCharge({...input,weapon:'reed',spin:.24})?.stage,'gather');
  assert.equal(weaponCharge({...input,weapon:'reed',spin:1})?.stage,'ready');
  for (const weapon of ['echo','fan','mortar','chakram'] as const) {
    assert.equal(weaponCharge({...input,weapon}),undefined);
    assert.equal(weaponCharge({...input,weapon,releaseTick:input.tick+1,held:false})?.stage,'build');
    assert.equal(weaponCharge({...input,weapon,releaseTick:input.tick})?.stage,'build');
  }
});

