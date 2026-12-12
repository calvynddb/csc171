import assert from 'node:assert/strict';
import test from 'node:test';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { chunkAt, isForgeStop, LEGACY_OPTIONS, roomPoint, shrineRelics, stripHash } from '../src/crawler/strip.ts';
import { FORGE_FORMS, FORGE_TUNES, RELICS, forgeForms, forgeTunes, offerRelics, validForge } from '../src/crawler/relicCatalog.ts';
import { recordStrip, replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { SHRINE_POINTS } from '../src/crawler/simulation.ts';
import type { Weapon } from '../src/crawler/content.ts';

const allWeapons:Weapon[]=['echo','reed','fan','lance','mortar','chakram'];

test('full catalog: 20 shrine powers, 12 forms and 12 tunes, with independent valid pairs',()=>{
  assert.equal(Object.keys(RELICS).length,20);
  assert.equal(Object.keys(FORGE_FORMS).length,12);
  assert.equal(Object.keys(FORGE_TUNES).length,12);
  for(const weapon of allWeapons){
    assert.equal(forgeForms(weapon).length,2);
    assert.equal(forgeTunes(weapon).length,2);
    for(const form of forgeForms(weapon)) for(const tune of forgeTunes(weapon)) assert.ok(validForge(weapon,form.id,tune.id));
    assert.equal(validForge(weapon,undefined,forgeTunes(weapon)[0].id),false);
  }
  assert.equal(validForge('chakram','wallPin','hardClay'),false);
});

test('shrines are seeded, offer two categories, and do not offer owned or mutually exclusive moves',()=>{
  const first=offerRelics(1002,2);
  assert.deepEqual(first,offerRelics(1002,2));
  assert.equal(new Set(first).size,3);
  assert.ok(first.some(id=>RELICS[id].category==='weapon'));
  assert.ok(first.some(id=>RELICS[id].category!=='weapon'));
  for(let i=0;i<9;i++){
    const offered=offerRelics(1002,i,['anchorStep',first[0]]);
    assert.ok(!offered.includes('anchorStep')&&!offered.includes('lowDoor')&&!offered.includes(first[0]));
  }
});

function setup(relics=true){
  return createStripController(1002,undefined,undefined,{...LEGACY_OPTIONS,gated:true,mods:true,hookDisk:true,combatPacing:true,weapon:'chakram',...(relics?{relics:true as const}:{})});
}

test('one shrine pick never opens a forge, and the next marked safe stop installs exactly one form and one tune',()=>{
  const c=setup(), {run}=c, p=run.game.player;
  const enter=(index:number,point=SHRINE_POINTS[1])=>{
    const room=chunkAt(run,index)!;
    assert.ok(room,"committed room "+index);
    Object.assign(p,roomPoint(room,point),{hp:100,invulnerable:100});
    c.step({});
    return room;
  };
  for(let index=0;index<2;index++) enter(index);
  const shrine=enter(2,SHRINE_POINTS[0]);
  assert.equal(shrine.landmark,'shrine');
  assert.equal(isForgeStop(shrine),false);
  const expected=shrineRelics(run,shrine)[0];
  c.step({interact:true});
  assert.deepEqual(p.build?.relics,[expected]);
  assert.equal(run.forgeChoice,undefined);
  assert.equal(run.modChoice,undefined);
  assert.equal(shrine.relicTaken,expected);

  enter(3); enter(4);
  const forge=enter(5);
  assert.ok(isForgeStop(forge));
  c.step({interact:true});
  assert.deepEqual(run.forgeChoice,{index:5,weapon:'chakram'});
  const now=run.game.tick;
  c.step({fire:true});
  assert.equal(run.game.tick,now);
  c.step({forgeForm:'wallPin',forgeTune:'hardClay'});
  assert.ok(run.forgeChoice);
  assert.equal(p.build?.forgeForm,undefined);
  c.step({forgeLeave:true});
  assert.equal(run.forgeChoice,undefined);
  assert.ok(!forge.used);
  c.step({}); c.step({interact:true});
  c.step({forgeForm:'wallPin',forgeTune:'deepHook'});
  assert.ok(forge.used);
  assert.equal(p.build?.forgeForm,'wallPin');
  assert.equal(p.build?.forgeTune,'deepHook');
  assert.deepEqual(p.build?.relics,[expected]);
  assert.equal(run.modChoice,undefined);
});

test('strip-30 replays the replacement feature, and older versions cannot opt into it',()=>{
  const c=setup();
  for(let i=0;i<24;i++) c.step({moveX:1});
  const r=JSON.parse(JSON.stringify(recordStrip(c)));
  assert.equal(r.contentVersion,STRIP_CONTENT);
  assert.equal(stripHash(replayStrip(r)),r.hash);
  assert.equal(stripHash(replayStrip({...r,contentVersion:'strip-30+'+SETTINGS.contentVersion})),r.hash);
  assert.throws(()=>replayStrip({...r,contentVersion:'strip-29+'+SETTINGS.contentVersion}),/Incompatible shrine and forge replay/);
  const before=setup(false);
  const old={...recordStrip(before),contentVersion:'strip-29+'+SETTINGS.contentVersion};
  assert.equal(stripHash(replayStrip(old)),old.hash);
  assert.equal(before.run.game.relicKit,undefined);
});

