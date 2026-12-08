import test from 'node:test';
import assert from 'node:assert/strict';
import { enemyEntryPose, alternateEnemyRow, alternateBossRow } from '../src/crawler/enemyEntryArt.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { ENEMIES } from '../src/crawler/content.ts';
import type { Kind } from '../src/crawler/content.ts';
import { readFileSync } from 'node:fs';

test('spawn visual breaks the water, rises, then rejoins the exact reserved pad on time',()=>{
  const {splashTicks,hopTicks,landingTicks,edgeX}=STRIP_SETTINGS.entry;
  const width=800,pad=260;
  const view=(t:number,motion=true)=>enemyEntryPose('warden','left',t,pad,width,motion);
  assert.equal(view(splashTicks-1).stage,'warn');
  assert.equal(view(splashTicks).stage,'flight');
  assert.equal(view(splashTicks).x,edgeX);
  assert.ok(view(splashTicks).pose>0);
  const apex=view(splashTicks+hopTicks/2), low=view(splashTicks+hopTicks/2,false);
  assert.ok(apex.lift>40 && apex.lift>low.lift);
  assert.ok(apex.x>edgeX && apex.x<pad);
  assert.equal(view(splashTicks+hopTicks).stage,'land');
  assert.equal(view(splashTicks+hopTicks).x,pad);
  assert.equal(view(splashTicks+hopTicks).lift,0);
  assert.equal(view(splashTicks+hopTicks+landingTicks).land,1);
  const mirror=enemyEntryPose('warden','right',splashTicks+hopTicks/2,width-pad,width,true);
  assert.ok(Math.abs(width-apex.x-mirror.x)<1e-9);
  assert.equal(mirror.facing,Math.PI);
  assert.ok(enemyEntryPose('harrier','left',splashTicks+hopTicks/2,pad,width,true).lift>apex.lift);
});

test('the three alternate phases are stable visual variations and legacy rows remain unchanged',()=>{
  for(const phase of ['telegraph','active','recover']) {
    for (const kind of Object.keys(ENEMIES) as Kind[]) {
      if(kind==='mender') {
        // This support actor selects by action (heal vs. bolt), not throw number.
        assert.equal(alternateEnemyRow(kind,4,phase,true),undefined);
        continue;
      }
      assert.equal(alternateEnemyRow(kind,4,phase,true),phase+'Alt2');
      assert.equal(alternateEnemyRow(kind,5,phase,true),phase+'Alt');
      assert.equal(alternateEnemyRow(kind,6,phase,true),phase+'Alt');
      assert.equal(alternateEnemyRow(kind,4,phase,false),undefined);
    }
  }
  assert.equal(alternateEnemyRow('warden',4,'idle',true),undefined);
  assert.equal(alternateEnemyRow('harrier',4,'hop',true),undefined);
});

test('the promoted and fresh boss clips cover only compatible moves',()=>{
  for(const row of ['telegraph','active','recover']) {
    for(const [sheet,action] of [['choir','chord'],['keeper','slam'],['floodSmith','quake'],['matron','toll'],['sluiceRegent','sweep']]) {
      assert.equal(alternateBossRow(sheet,action,1,row,true),row+'Alt');
      assert.equal(alternateBossRow(sheet,action,3,row,true),row+'Alt2');
      assert.equal(alternateBossRow(sheet,action,3,row,false),undefined);
    }
    assert.equal(alternateBossRow('floodSmith','volley',3,row,true),undefined);
    assert.equal(alternateBossRow('sluiceRegent','charge',3,row,true),undefined);
  }
});

test('every enemy and boss has all alternate phases with the same frame counts',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/sprites/manifest.json',import.meta.url),'utf8'));
  const actors=[...Object.keys(ENEMIES),'keeper','matron','choir','sluiceRegent','floodSmith'];
  for(const actor of actors)for(const phase of ['telegraph','active','recover']){
    assert.equal(manifest[actor].dirs,8,actor);
    assert.equal(manifest[actor].frames[phase+'Alt'],manifest[actor].frames[phase],actor+'/'+phase);
    if(actor==='mender') {
      assert.equal(manifest[actor].frames[phase],12,'healing '+phase);
      assert.equal(manifest[actor].frames[phase+'Alt'],12,'bolt '+phase);
      assert.equal(manifest[actor].frames[phase+'Alt2'],undefined,'no randomized Mender heal tell');
    } else assert.equal(manifest[actor].frames[phase+'Alt2'],manifest[actor].frames[phase],actor+'/'+phase);
  }
});
