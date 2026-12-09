import test from 'node:test';
import assert from 'node:assert/strict';
import { forgeDamage, forgePathChoices, forgeRank, forgeRecovery, forgeUltimate, forgeWindup, installForgePicks } from '../src/crawler/forgePath.ts';
import { forgeForms } from '../src/crawler/relicCatalog.ts';
import { chunkAt, isForgeStop, LEGACY_OPTIONS, roomPoint, shrineOptions, stripHash } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { STRIP_CONTENT, recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { SHRINE_POINTS } from '../src/crawler/simulation.ts';
import type { Build, Weapon } from '../src/crawler/content.ts';

const pathBuild=(weapon:Weapon):Build=>({weapon,perks:{},item:null,maxHp:100});
const weapons:Weapon[]=['echo','reed','fan','lance','mortar','chakram'];
const picks=(ids:string[],i:number,j:number):[string,string]=>[ids[i],ids[j]];

for(const weapon of weapons) test(weapon+' can finish both paths and keeps mixed early upgrades',()=>{
  for(const winner of [0,1] as const) {
    const build=pathBuild(weapon);
    for(let level=0;level<3;level++) {
      const ids=forgePathChoices(weapon,build).map(o=>o.id);
      assert.equal(ids.length,4);
      assert.equal(installForgePicks(weapon,build,[ids[0],ids[0]]),undefined);
      assert.equal(forgeRank(build),level);
      assert.ok(installForgePicks(weapon,build,level===0?picks(ids,0,2):picks(ids,winner*2,winner*2+1)));
    }
    assert.ok(forgeDamage(build)>1);assert.ok(forgeWindup(build)<1);assert.ok(forgeRecovery(build)<1);
    assert.equal(build.forgePath?.locked,winner);
    assert.equal(build.forgeForm,forgeForms(weapon)[winner].id);
    const final=forgePathChoices(weapon,build);
    assert.equal(final.length,3);assert.ok(final.every(o=>o.branch===winner&&o.ultimate));
    assert.ok(installForgePicks(weapon,build,[final[0].id,final[1].id]));
    assert.equal(build.forgeTune,final[0].tune);
    assert.equal(forgeRank(build),4);
    assert.match(forgeUltimate(build)!,/Ascendant$/);
    assert.deepEqual(forgePathChoices(weapon,build),[]);
  }
});

test('tied paths can choose their ultimate branch, but cannot split the last pair',()=>{
  const b=pathBuild('chakram');
  for(let level=0;level<3;level++) {
    const ids=forgePathChoices(b.weapon,b).map(o=>o.id);
    installForgePicks(b.weapon,b,picks(ids,0,2));
  }
  assert.deepEqual(b.forgePath?.votes,[3,3]);assert.equal(b.forgePath?.locked,undefined);
  const ids=forgePathChoices(b.weapon,b).map(o=>o.id);
  assert.equal(ids.length,6);
  assert.equal(installForgePicks(b.weapon,b,picks(ids,1,4)),undefined);
  assert.equal(forgeRank(b),3);
  assert.equal(installForgePicks(b.weapon,b,picks(ids,3,5)),'Orbit Hitch Ascendant');
  assert.equal(b.forgePath?.locked,1);
});

const setup=()=>createStripController(1002,undefined,undefined,{...LEGACY_OPTIONS,gated:true,mods:true,hookDisk:true,combatPacing:true,relics:true,simpleKit:true,weapon:'chakram'});

test('simple shrine and four distinct Forge stops work through live strip input',()=>{
  const c=setup(), {run}=c, p=run.game.player;
  let rank=0;
  for(let index=0;index<=26;index++) {
    const chunk=chunkAt(run,index)!;
    assert.ok(chunk,'committed chunk '+index);
    Object.assign(p,roomPoint(chunk,SHRINE_POINTS[index===2?0:1]),{hp:100,invulnerable:100});
    c.step({});
    if(index===2) {
      const offered=shrineOptions(run,chunk);
      assert.equal(offered.length,3);
      c.step({interact:true});
      assert.deepEqual(p.build!.simpleRelics,[offered[0]]);
      assert.equal(p.build!.relics,undefined);
      assert.equal(run.forgeChoice,undefined);
      assert.equal(run.modChoice,undefined);
    }
    if(!isForgeStop(chunk)) continue;
    c.step({interact:true});
    assert.ok(run.forgeChoice);
    const ids=forgePathChoices(p.build!.weapon,p.build!).map(o=>o.id);
    const tick=run.game.tick;
    c.step({forgeForm:'wallPin',forgeTune:'deepHook'});
    assert.equal(run.game.tick,tick);
    assert.equal(forgeRank(p.build),rank);
    c.step({forgePicks:picks(ids,0,1)});
    assert.ok(chunk.used);assert.equal(run.forgeChoice,undefined);
    assert.equal(forgeRank(p.build),++rank);
    if(rank===4) break;
  }
  assert.equal(rank,4);
  assert.equal(forgeUltimate(p.build),'Wall Pin Ascendant');
});

test('current and strip 31 through 33 accept the classic Forge path; strip 30 does not',()=>{
  const c=setup();
  for(let i=0;i<12;i++) c.step({moveX:1});
  const record=recordStrip(c);
  assert.equal(record.contentVersion,STRIP_CONTENT);
  assert.equal(stripHash(replayStrip(record)),record.hash);
  assert.equal(stripHash(replayStrip({...record,contentVersion:STRIP_CONTENT.replace(/^strip-[0-9]+\+/,'strip-33+')})),record.hash);
  assert.equal(stripHash(replayStrip({...record,contentVersion:STRIP_CONTENT.replace(/^strip-[0-9]+\+/,'strip-32+')})),record.hash);
  assert.equal(stripHash(replayStrip({...record,contentVersion:STRIP_CONTENT.replace(/^strip-[0-9]+\+/,'strip-31+')})),record.hash);
  assert.throws(()=>replayStrip({...record,contentVersion:STRIP_CONTENT.replace(/^strip-[0-9]+\+/,'strip-30+')}),/Incompatible simple shrine and Forge path replay/);
});
