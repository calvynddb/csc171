import test from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { modLabel } from '../src/crawler/mods.ts';
import { LEGACY_OPTIONS, stripHash } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';

const options={...LEGACY_OPTIONS,gated:true,mods:true as const,weapon:'chakram' as const};
const aim={aimX:650,aimY:385,fire:true};

test('free play records the physical Hook Disk and plays it back deterministically',()=>{
  const controller=createStripController(1002,undefined,undefined,{...options,hookDisk:true});
  const {game}=controller.run;
  let sawDisk=false, caught=false;
  for(let frame=0;frame<150;frame++) {
    controller.step(frame<26 ? aim : {moveX:frame%32<16?-1:1});
    sawDisk ||= !!game.hookDisc;
    caught ||= game.events.some(event=>event.type==='discCatch');
    assert.ok(!game.projectiles.some(shot=>shot.source==='chakram'),'the physical disc is not a projectile or side shot');
  }
  assert.equal(game.hookDiskKit,true);
  assert.ok(sawDisk && caught,'threw the disk once and recovered it');
  assert.equal(game.player.shots,1);
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(record.contentVersion,STRIP_CONTENT);
  assert.equal(stripHash(replayStrip({...record,contentVersion:'strip-28+'+SETTINGS.contentVersion})),record.hash);
  assert.equal(stripHash(replayStrip(record)),record.hash);
  assert.throws(()=>replayStrip({...record,contentVersion:'strip-27+'+SETTINGS.contentVersion}),/Incompatible Hook Disk replay/);
});

test('strip-27 Hook Disc runs still reproduce their projectile and sprint behavior',()=>{
  const controller=createStripController(1002,undefined,undefined,options);
  let oldShot=false;
  for(let frame=0;frame<35;frame++) {
    controller.step({...aim,moveX:1,sprint:true});
    oldShot ||= controller.run.game.projectiles.some(shot=>shot.source==='chakram');
  }
  assert.ok(oldShot);
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  record.contentVersion='strip-27+'+SETTINGS.contentVersion;
  assert.equal(stripHash(replayStrip(record)),record.hash);
  assert.equal(controller.run.game.hookDiskKit,undefined);
  assert.equal(createStripController(1002,undefined,undefined,{...options,hookDisk:true,experiment:true}).run.game.hookDiskKit,undefined);
  assert.equal(modLabel('twinRings').name,'Twin Rings');
  assert.equal(modLabel('twinRings',true).name,'Back Cut');
});

