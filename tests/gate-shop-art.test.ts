import test from 'node:test';
import assert from 'node:assert/strict';
import {descentBellFrame, DESCENT_STRIKE, paintDescentToll,gateOpeningAge,observeGate,paintGateOpening} from '../src/crawler/vfx/gateShopArt.ts';

test('a gate release begins only at a real closed-to-open edge and cannot replay on repaint',()=>{
  const seen=observeGate(undefined,true,77);
  assert.equal(gateOpeningAge(seen,77),undefined);
  const closed=observeGate(seen,false,90);
  assert.equal(gateOpeningAge(closed,90),undefined);
  const released=observeGate(closed,true,110);
  assert.equal(gateOpeningAge(released,110),0);
  assert.equal(observeGate(released,true,117),released);
  assert.equal(gateOpeningAge(released,117),7);
  assert.equal(gateOpeningAge(released,152),undefined);
  assert.equal(gateOpeningAge(observeGate(released,true,200),200),undefined);
});

test('Descent bell winds up, strikes, and sends staggered resonance without forcing reduced motion',()=>{
  assert.equal(descentBellFrame(7,true),1);
  assert.equal(descentBellFrame(DESCENT_STRIKE,true),3);
  assert.equal(descentBellFrame(80,true),0);
  assert.equal(descentBellFrame(DESCENT_STRIKE,false),0);
  const marks:number[][]=[];
  const c={save(){},restore(){},fillRect(...r:number[]){marks.push(r);}};
  paintDescentToll(c as unknown as CanvasRenderingContext2D,400,589,DESCENT_STRIKE-1,true);
  assert.equal(marks.length,0);
  paintDescentToll(c as unknown as CanvasRenderingContext2D,400,589,42,true);
  assert.ok(marks.length>104);
});

test('reduced-motion gate signal is static, clips both sides of and never paints across the threshold',()=>{
  const gate={x:352,y:20,w:96,h:48};
  const clips:number[][]=[], drawn:number[][]=[];
  const c={save(){},restore(){},beginPath(){},clip(){},rect(...r:number[]){clips.push(r)},fillRect(...r:number[]){drawn.push(r)}};
  paintGateOpening(c as unknown as CanvasRenderingContext2D, gate,1,false,true);
  const first=drawn.slice();
  paintGateOpening(c as unknown as CanvasRenderingContext2D, gate,21,false,true);
  assert.deepEqual(first,drawn.slice(first.length));
  assert.ok([...clips,...drawn].every(([x,y,w,h])=>x+w<=gate.x||x>=gate.x+gate.w));
});
