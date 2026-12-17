import test from 'node:test';
import assert from 'node:assert/strict';
import { backingPoint, screenToWorld, stripCamera } from '../src/crawler/render.ts';
import { canvasViewport, MAX_BACKING_SCALE } from '../src/crawler/viewport.ts';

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

test('physical integer scaling letterboxes and caps the backing store', () => {
  assert.deepEqual(canvasViewport(1920,1080),{
    scale:2,pixelWidth:1600,pixelHeight:896,width:1600,height:896,left:160,top:92,
  });
  assert.deepEqual(canvasViewport(1536,864,1.25),{
    scale:2,pixelWidth:1600,pixelHeight:896,width:1280,height:716.8,left:128,top:73.6,
  });
  const large=canvasViewport(7680,4320,2);
  assert.equal(large.scale,MAX_BACKING_SCALE);
  assert.ok(large.pixelWidth<=3840 && large.pixelHeight<=2160);
});

test('sub-native fits preserve aspect and keep each backing pixel at device resolution', () => {
  for(const [width,height,dpr] of [[320,180,1],[375,812,1],[319,173,1.25],[400,224,1]]) {
    const size=canvasViewport(width,height,dpr);
    assert.equal(size.pixelWidth/size.pixelHeight,800/448);
    assert.equal(size.width*dpr,size.pixelWidth);
    assert.equal(size.height*dpr,size.pixelHeight);
    assert.ok(size.width<=width && size.height<=height);
    assert.ok(Number.isInteger(size.left*dpr) && Number.isInteger(size.top*dpr));
  }
  assert.equal(canvasViewport(0,0).scale,0);
  assert.equal(canvasViewport(800,448,NaN).scale,1);
});

test('letterboxed DPR pointer and snapped camera use the same logical projection', () => {
  for(const dpr of [1,1.25,1.5,2,3]) {
    const size=canvasViewport(1920,1080,dpr);
    const bounds={left:10+size.left,top:20+size.top,width:size.width,height:size.height};
    const camera=stripCamera(-100.17,true,size.scale);
    assert.equal(camera.y*size.scale,Math.round(camera.y*size.scale));
    const world={x:321.5,y:camera.y+123.25};
    const clientX=bounds.left+world.x*size.scale/dpr;
    const clientY=bounds.top+(world.y-camera.y)*size.scale/dpr;
    const aim=screenToWorld(backingPoint(clientX,clientY,bounds),camera);
    assert.ok(Math.abs(aim.x-world.x)<1e-9);
    assert.ok(Math.abs(aim.y-world.y)<1e-9);
    assert.deepEqual(backingPoint(bounds.left,bounds.top,bounds),{x:0,y:0});
    const corner=backingPoint(bounds.left+bounds.width,bounds.top+bounds.height,bounds);
    assert.ok(Math.abs(corner.x-800)<1e-9 && Math.abs(corner.y-448)<1e-9);
  }
});

test('a stationary client pointer is reprojected after a viewport resize', () => {
  const client={x:600,y:200};
  const first=canvasViewport(1920,1080), second=canvasViewport(1200,800);
  const before=backingPoint(client.x,client.y,{...first});
  const after=backingPoint(client.x,client.y,{...second});
  assert.deepEqual(before,{x:220,y:54});
  assert.deepEqual(after,{x:400,y:24});
});
