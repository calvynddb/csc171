import assert from 'node:assert/strict';
import test from 'node:test';
import type { Trap } from '../src/crawler/traps.ts';
import { trapHit, trapState } from '../src/crawler/traps.ts';
import { trapSwing, trapZone } from '../src/crawler/vfx/trapModel.ts';

test('drawn trap boundaries use the active geometry for both jet directions and floor hazards',()=>{
  const traps:Trap[]=[
    {x:50,y:90,kind:'jet',side:'west',phase:0},
    {x:750,y:90,kind:'jet',side:'east',phase:0},
    {x:300,y:300,kind:'steam',phase:0},
    {x:300,y:300,kind:'spikes',phase:0},
    {x:300,y:300,kind:'crumble',phase:0},
  ];
  for(const trap of traps) {
    const start=trap.kind==='crumble'?0:undefined;
    const tick=Array.from({length:240},(_,i)=>i).find(i=>trapState(trap,i,start)==='active')!;
    const {x,y,w,h}=trapZone(trap);
    assert.equal(trapHit(trap,{x,y:y+h/2},tick,start,0),true,trap.kind);
    assert.equal(trapHit(trap,{x:x+w,y:y+h/2},tick,start,0),true,trap.kind);
    assert.equal(trapHit(trap,{x:x-1,y:y+h/2},tick,start,0),false,trap.kind);
    assert.equal(trapHit(trap,{x:x+w/2,y:y+h+1},tick,start,0),false,trap.kind);
  }
});

test('the clapper render sweep follows the simulation and wraps its bounded mesh cache',()=>{
  const trap:Trap={x:200,y:300,kind:'clapper',phase:-1.2};
  for(const tick of [0,1,73,9999]) {
    const end=trapSwing(trap,tick);
    assert.ok(end.pose>=0&&end.pose<48);
    assert.equal(trapHit(trap,end,tick),true);
  }
});
