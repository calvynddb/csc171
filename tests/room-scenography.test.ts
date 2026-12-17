import test from 'node:test';
import assert from 'node:assert/strict';
import {dressedCoverBounds,traceDressedCover,seamJambs,seamJambBounds} from '../src/crawler/roomScenography.ts';
import {WIDTH,HEIGHT} from '../src/crawler/planner.ts';
import {buildStripArena,stripGate,roomTop} from '../src/crawler/strip.ts';
import type {StripChunk} from '../src/crawler/strip.ts';

test('the six room identities preserve the collision base and project height only north',()=>{
  const themes=['market','archive','cistern','foundry','crypt','boiler'] as const;
  for(const base of [{x:35,y:89,w:37,h:28},{x:136,y:-110,w:180,h:85},{x:80,y:0,w:8,h:8}]) {
    for(const theme of themes){
      const b=dressedCoverBounds(base,theme);
      assert.equal(b.x,base.x);
      assert.equal(b.w,base.w);
      assert.equal(b.y+b.h,base.y+base.h);
      assert.ok(b.y<base.y&&b.h-base.h<=48);
      const coords:number[][]=[];
      const path={moveTo:(x:number,y:number)=>coords.push([x,y]),lineTo:(x:number,y:number)=>coords.push([x,y]),closePath:()=>{}};
      traceDressedCover(path as unknown as Path2D,base,theme);
      assert.equal(Math.min(...coords.map(v=>v[0])),base.x);
      assert.equal(Math.max(...coords.map(v=>v[0])),base.x+base.w);
      assert.equal(Math.min(...coords.map(v=>v[1])),b.y);
      assert.equal(Math.max(...coords.map(v=>v[1])),base.y+base.h);
    }
  }
});

test('rendered sewer jambs exactly cover collision slabs without masking the gate opening',()=>{
  const north={index:1,top:-HEIGHT*2,plan:{walls:[],h:HEIGHT*2},gateOpen:false} as unknown as StripChunk;
  const south={index:0,top:0,plan:{walls:[],h:HEIGHT},gateOpen:true} as unknown as StripChunk;
  const arena=buildStripArena([south,north],true,true);
  for(const gate of [stripGate(-1),stripGate(south.index,roomTop(south)),stripGate(north.index,roomTop(north))]) {
    const [west,east]=seamJambs(gate,WIDTH);
    for(const foot of [west,east]) {
      assert.ok(arena.perimeter.some(r=>r.x===foot.x&&r.y===foot.y&&r.w===foot.w&&r.h===foot.h));
      const bounds=seamJambBounds(foot);
      assert.equal(bounds.x,foot.x);
      assert.equal(bounds.w,foot.w);
      assert.equal(bounds.y+bounds.h,foot.y+foot.h);
    }
    assert.equal(west.x+west.w,gate.x);
    assert.equal(east.x,gate.x+gate.w);
  }
  assert.equal(roomTop(north),-HEIGHT*2);
  const openNorth:StripChunk={...north,gateOpen:true};
  assert.deepEqual(seamJambs(stripGate(north.index,roomTop(north)),WIDTH),
    seamJambs(stripGate(openNorth.index,roomTop(openNorth)),WIDTH));
});
