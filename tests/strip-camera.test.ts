import test from 'node:test';
import assert from 'node:assert/strict';
import { backingPoint, screenToWorld, stripCamera } from '../src/crawler/render.ts';

test('camera clamps at both finite ends', () => {
  assert.deepEqual(stripCamera(386),{x:0,y:0});
  assert.deepEqual(stripCamera(0),{x:0,y:-224});
  assert.deepEqual(stripCamera(-1e6),{x:0,y:-23*448});
});

test('endless camera keeps following below the former north cap', () => {
  assert.deepEqual(stripCamera(-1e6,true),{x:0,y:-1000224});
});

test('world to screen to world round trips across a seam', () => {
  const camera = stripCamera(10);
  for (const point of [{x:400,y:30},{x:400,y:0},{x:12,y:-180}]) {
    assert.deepEqual(screenToWorld({x:point.x-camera.x,y:point.y-camera.y},camera),point);
  }
});

test('stationary CSS-scaled pointer changes world aim as the camera advances', () => {
  const pointer = backingPoint(210,62,{left:10,top:12,width:400,height:224});
  assert.deepEqual(pointer,{x:400,y:100});
  const before = screenToWorld(pointer,stripCamera(-100)), after = screenToWorld(pointer,stripCamera(-160));
  assert.deepEqual([before,after],[{x:400,y:-224},{x:400,y:-284}]);
});
