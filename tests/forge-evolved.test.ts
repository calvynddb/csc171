import assert from 'node:assert/strict';
import test from 'node:test';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { createGame, equipWeapon, spawnEnemy } from '../src/crawler/simulation.ts';
import { damageEnemy, hurtPlayer, spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import { enterForgeEncounter, forgeStride, stopForgeShot } from '../src/crawler/forgeEffects.ts';
import type { ForgeEffect } from '../src/crawler/forgeEffects.ts';
import { forgeForms } from '../src/crawler/relicCatalog.ts';
import { forgeDodge, forgePathChoices, forgeRank, forgeUltimate, installForgePicks } from '../src/crawler/forgePath.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { LEGACY_OPTIONS, stripHash } from '../src/crawler/strip.ts';
import { recordStrip,replayStrip } from '../src/crawler/stripReplay.ts';
import type { Weapon } from '../src/crawler/content.ts';

const weapons:Weapon[]=['echo','reed','fan','lance','mortar','chakram'];
function fixture(...effects:ForgeEffect[]){
  const g=createGame(1002);equipWeapon(g,'reed');g.walls=[];g.room='combat';g.player.invulnerable=0;
  g.player.build!.forgePath={rank:3,votes:[4,2],locked:0,damage:1,windup:1,recovery:1,effects};
  enterForgeEncounter(g,1,true);
  const enemy=(x=400,hp=50)=>{const a=spawnEnemy(g,{kind:'mudskipper',x,y:205,affix:null});Object.assign(a,{hp,maxHp:50,phase:'idle',homeChunk:1});return a;};
  const shot=spawnProjectile(g,{x:380,y:205,vx:10,vy:0,life:1,bounces:0,damage:4,owner:'player',source:'reed',motion:'shot',pierce:0});
  return {g,enemy,shot};
}

test('all six weapons have four different fittings per path and mix effects before locking',()=>{
  for(const weapon of weapons)for(const branch of [0,1] as const){
    const {g}=fixture();const b=g.player.build!;b.weapon=weapon;
    delete b.forgePath;
    for(let rank=0;rank<3;rank++){
      const choices=forgePathChoices(weapon,b,true);
      assert.equal(choices.length,4);
      if(rank===0){
        assert.equal(new Set(choices.map(o=>o.damage?'damage':o.recovery?'recovery':o.windup?'windup':'dodge')).size,4);
        assert.ok(installForgePicks(weapon,b,[choices[0].id,choices[3].id],true));
        assert.equal(forgeDodge(b),.88);
      } else {
        assert.equal(new Set(choices.map(o=>o.effect)).size,4);
        assert.ok(choices.every(o=>o.effect&&!o.damage&&!o.recovery&&!o.windup));
        assert.ok(installForgePicks(weapon,b,[choices[branch*2].id,choices[branch*2+1].id],true));
      }
    }
    assert.equal(b.forgeForm,forgeForms(weapon)[branch].id);
    const last=forgePathChoices(weapon,b,true);
    assert.equal(last.length,4);assert.equal(new Set(last.map(o=>o.effect??o.tune)).size,4);
    assert.equal(installForgePicks(weapon,b,[last[0].id,last[1].id]),undefined,'old catalogue does not accept new IDs');
    assert.ok(installForgePicks(weapon,b,[last[0].id,last[1].id],true));
    assert.match(forgeUltimate(b)!,/Ascendant$/);
    assert.equal(b.forgePath?.effects?.length,5);assert.equal(b.forgeTune,last[0].tune);
  }
});

test('tied final shows four choices per branch and rejects mixed final picks',()=>{
  const {g}=fixture();const b=g.player.build!;b.forgePath={rank:3,votes:[3,3],damage:1,windup:1,recovery:1};
  const choices=forgePathChoices(b.weapon,b,true);
  assert.deepEqual([choices.filter(o=>o.branch===0).length,choices.filter(o=>o.branch===1).length],[4,4]);
  assert.equal(installForgePicks(b.weapon,b,[choices[0].id,choices[4].id],true),undefined);assert.equal(forgeRank(b),3);
  assert.ok(installForgePicks(b.weapon,b,[choices[4].id,choices[6].id],true));
  assert.ok(b.forgePath.effects?.includes('lastLight'));
});

test('Hook snares only once per target and Breaker cancels one real wind-up per room',()=>{
  const {g,enemy,shot}=fixture('hunterHook','breaker');
  const a=enemy(),b=enemy(425);a.phase=b.phase='telegraph';
  damageEnemy(g,a,4,shot);assert.equal(a.phase,'recover');assert.equal(a.forgeSnareUntil,54);
  tickZones(g);assert.equal(a.slow,.4);g.tick=55;
  damageEnemy(g,a,4,shot);tickZones(g);assert.equal(a.slow,0);
  damageEnemy(g,b,4,shot);assert.equal(b.phase,'telegraph');
});
test('Red Seal heals two kills, Runner accelerates, and Seize Ground leaves a bounded non-ward zone',()=>{
  const {g,enemy,shot}=fixture('redSeal','runner','seizeGround');g.player.hp=55;
  for(let i=0;i<3;i++) damageEnemy(g,enemy(400+i*30,2),8,shot);
  assert.equal(g.player.hp,59);assert.equal(g.healing,4);assert.ok(forgeStride(g)>1);
  assert.equal(g.zones.length,1);assert.equal(g.zones[0].kind,'forgeField');assert.ok(g.zones[0].slow>0);
  g.tick+=106;assert.equal(forgeStride(g),1);
});
test('Return Step refunds once per dodge; Brand marks on the third landed hit',()=>{
  const {g,enemy,shot}=fixture('returnStep','brand');g.player.dodgeAt=2;g.player.dodgeCooldown=1.1;g.tick=8;
  const a=enemy();damageEnemy(g,a,4,shot);damageEnemy(g,a,4,shot);
  assert.ok(Math.abs(g.player.dodgeCooldown-.65)<1e-8);assert.equal(a.marked,0);
  damageEnemy(g,a,4,shot);assert.ok(a.marked>2);
});
test('Shock Clamp hits nearby foes once without recursively proccing; Verdict executes once',()=>{
  const {g,enemy,shot}=fixture('shockClamp','verdict');
  const a=enemy(400,9),b=enemy(440),c=enemy(680,9);
  damageEnemy(g,a,1,shot);assert.equal(a.hp,0);assert.equal(b.hp,42);assert.equal(c.hp,9);
  damageEnemy(g,c,1,shot);assert.equal(c.hp,8);
});
test('Rain Ward is one actual incoming projectile; Last Light spares one lethal hit per run',()=>{
  const {g,shot}=fixture('rainWard','lastLight');const hostile={...shot,owner:'enemy' as const};
  g.player.dodgeTime=.1;assert.equal(stopForgeShot(g,hostile),false);
  g.player.dodgeTime=0;assert.equal(stopForgeShot(g,hostile),true);assert.equal(stopForgeShot(g,hostile),false);
  g.player.hp=7;assert.equal(hurtPlayer(g,20,'zone'),true);assert.equal(g.player.hp,1);assert.ok(g.player.invulnerable>=.8);
  enterForgeEncounter(g,3,true);g.player.invulnerable=0;hurtPlayer(g,20,'zone');assert.equal(g.player.hp,0);
});
test('new Forge option is recorded without changing old envelopes',()=>{
  const c=createStripController(1002,undefined,undefined,{...LEGACY_OPTIONS,gated:true,mods:true,relics:true,simpleKit:true,evolvedForge:true,weapon:'reed'});
  for(let i=0;i<20;i++)c.step({moveY:-1});
  const r=recordStrip(c);
  assert.equal(stripHash(replayStrip(r)),r.hash);
  const v32='strip-32+'+SETTINGS.contentVersion,v33='strip-33+'+SETTINGS.contentVersion;
  assert.equal(stripHash(replayStrip({...r,contentVersion:v33})),r.hash);
  assert.throws(()=>replayStrip({...r,contentVersion:v32}),/Incompatible evolved Forge replay/);
  const old=createStripController(1002,undefined,undefined,{...LEGACY_OPTIONS,gated:true,mods:true,relics:true,simpleKit:true,weapon:'reed'});
  for(let i=0;i<20;i++)old.step({moveY:-1});
  const legacy=recordStrip(old);
  assert.equal(stripHash(replayStrip({...legacy,contentVersion:v32})),legacy.hash);
  old.dispose();
  c.dispose();
});
