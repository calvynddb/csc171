import assert from 'node:assert/strict';
import test from 'node:test';
import {roomSetLayout} from '../src/crawler/roomSetpieces.ts';
import type {SetTheme} from '../src/crawler/roomSetpieces.ts';

const themes:SetTheme[]=['market','archive','cistern','foundry','crypt','boiler','descent','shrine','bell','forge'];
test('setpieces place stable, differently composed landmarks away from entry and exit',()=>{
  const plans=themes.map(theme=>roomSetLayout(theme,448,1001));
  assert.ok(new Set(plans.map(p=>[p.hero.side,p.hero.y,p.rear].join('/'))).size>=8);
  for(const h of [448,672,896])for(const theme of themes) {
    const p=roomSetLayout(theme,h,1001);
    assert.deepEqual(p,roomSetLayout(theme,h,1001));
    assert.ok(p.hero.length>0);
    for(const s of [p.hero,p.accent]) {
      assert.ok(s.y-s.length/2>=48,'clear north scenery seam');
      assert.ok(s.y+s.length/2<=h-42,'clear south scenery seam');
    }
    assert.notEqual(p.hero.side,p.accent.side);
  }
});
test('fixtures relocate or leave an opening instead of occupying existing trap nozzles',()=>{
  for(const theme of themes) {
    const p=roomSetLayout(theme,448,1001);
    const ports=[{side:p.hero.side,y:p.hero.y},{side:p.accent.side,y:p.accent.y}];
    const moved=roomSetLayout(theme,448,1001,ports);
    for(const spot of [moved.hero,moved.accent])for(const port of ports) {
      if(spot.length&&spot.side===port.side)assert.ok(Math.abs(spot.y-port.y)>=spot.length/2+29);
    }
  }
});
