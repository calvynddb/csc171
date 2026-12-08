import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The offline sprite-baker exports untyped JavaScript.
import { poseIntent } from '../scripts/art/rig3d/intent.js';
import { ATTACK_CLIPS } from '../src/crawler/weaponMotion.ts';

test('everyone holds readable but different whole-body accents through the existing combat phases', () => {
  const ids=['caster','lamprey','acolyte','diver','siltMortar','mirrorCrab','netWeaver','swarmling',
    'barbel','harrier','snapjaw','bellows','shellDrake','keeper','matron','choir','sluiceRegent','floodSmith'];
  assert.equal(new Set(ids.map(id=>JSON.stringify(poseIntent(id,'active',.26)))).size,ids.length);
  for(const id of ids) {
    assert.deepEqual(poseIntent(id,'telegraph',1),poseIntent(id,'active',0));
    assert.ok(poseIntent(id,'active',1).every((n:number,i:number)=>Math.abs(n-poseIntent(id,'recover',0)[i])<1e-12),id);
    assert.deepEqual(poseIntent(id,'recover',1),[0,0,0]);
    assert.deepEqual(poseIntent(id,'idle',.42),[0,0,0]);
  }
});

test('equipped rig accents reach impact on the existing gameplay release frame', () => {
  for(const [weapon,{strike}] of Object.entries(ATTACK_CLIPS)) {
    const pose=poseIntent('player-'+weapon,'attack_'+weapon,strike/11);
    assert.ok(pose[0]>0,weapon);
    assert.deepEqual(poseIntent('player-'+weapon,'attack_'+weapon,1),[0,0,0]);
  }
  assert.deepEqual(poseIntent('warden','active',.3),[0,0,0]);
  assert.deepEqual(poseIntent('mudskipper','active',.3),[0,0,0]);
});
