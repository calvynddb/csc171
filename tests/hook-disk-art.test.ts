import test from 'node:test';
import assert from 'node:assert/strict';
import {hookDiskFlightPose} from '../src/crawler/vfx/hookDiskArt.ts';

const disk={x:378,y:146,phase:'outbound' as const,releaseTick:100,phaseTick:100,angle:0};

test('Hook Disk leaves the projected glove but settles on physical XY in four ticks',()=>{
  const palm={x:350,y:120};
  const released=hookDiskFlightPose(disk,100,true,palm);
  assert.deepEqual([released.x,released.y],[palm.x,palm.y]);
  const airborne=hookDiskFlightPose(disk,104,true,palm);
  assert.equal(airborne.x,disk.x);
  assert.equal(airborne.y+airborne.lift,disk.y);
  assert.deepEqual(disk,{x:378,y:146,phase:'outbound',releaseTick:100,phaseTick:100,angle:0});
});

test('the returning disk banks flatter without introducing another silhouette',()=>{
  const outbound=hookDiskFlightPose(disk,125,true);
  const inbound=hookDiskFlightPose({...disk,phase:'return',phaseTick:112,angle:Math.PI},125,true);
  assert.ok(inbound.tilt<outbound.tilt);
  assert.ok(inbound.lift<outbound.lift);
  assert.equal(inbound.x,outbound.x);
  assert.equal(hookDiskFlightPose(disk,155,false).spin,0);
});
