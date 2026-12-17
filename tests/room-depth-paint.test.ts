import test from 'node:test';
import assert from 'node:assert/strict';
import { canalCameraOffsets, depthShadowGeometry } from '../src/crawler/roomScenography.ts';

test('raised props use one finite down-right key without shifting the floor footprint',()=>{
  const foot={x:35,y:40,w:36,h:18};
  const standard=depthShadowGeometry(foot,30);
  assert.deepEqual(standard.points[0],[35,40]); assert.deepEqual(standard.points[1],[71,40]);
  assert.deepEqual(standard.points.at(-1),[35,58]);
  assert.ok(standard.dx>0&&standard.dy>0);
  for(const rise of [8,30,60,1000]) {
    const shadow=depthShadowGeometry(foot,rise);
    assert.ok(shadow.dx<=35);
    assert.ok(Math.abs(shadow.dy/shadow.dx-.64)<.13);
  }
  assert.deepEqual(foot,{x:35,y:40,w:36,h:18});
});
test('water reflection and near trim separate around the fixed plane; reduced motion freezes both',()=>{
  assert.deepEqual(canalCameraOffsets(-400,true),{far:-32,near:32});
  assert.deepEqual(canalCameraOffsets(400,true),{far:32,near:-32});
  assert.deepEqual(canalCameraOffsets(-400,false),{far:0,near:0});
});

