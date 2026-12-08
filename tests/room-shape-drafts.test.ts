import test from 'node:test';
import assert from 'node:assert/strict';
import { validateStripLayout } from '../src/crawler/stripLayouts.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import type { RoomTheme } from '../src/crawler/rooms.ts';
import {abstractRoomDrafts,abstractRoomWalls} from '../src/crawler/roomShapeDrafts.ts';

test('all abstract room drafts preserve both gates, connected fight pockets and clear sewer banks',()=>{
  const themes=Object.keys(abstractRoomDrafts) as RoomTheme[];
  assert.equal(themes.length,6);
  assert.equal(new Set(themes.map(theme=>JSON.stringify(abstractRoomWalls(theme,448)))).size,6);
  for(const h of [448,672,896]) for(const theme of themes){
    const walls=abstractRoomWalls(theme,h);
    const required=abstractRoomDrafts[theme].clearance.map(([x,y])=>({x,y:y*h/448}));
    assert.ok(walls.every(w=>w.x>=95&&w.x+w.w<=705),theme);
    assert.ok(required.every(p=>walls.every(w=>{
      const dx=Math.max(w.x-p.x,0,p.x-w.x-w.w),dy=Math.max(w.y-p.y,0,p.y-w.y-w.h);
      return Math.hypot(dx,dy)>=28;
    })),theme+' has a clear minimum-radius pocket');
    assert.ok(validateStripLayout({walls,waves:[],h} as RoomPlan,required),theme+' connects both gates and pockets at '+h);
  }
});
