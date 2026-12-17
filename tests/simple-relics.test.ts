import assert from 'node:assert/strict';
import test from 'node:test';
import { damageEnemy, hurtPlayer, spawnProjectile } from '../src/crawler/combat.ts';
import { offerRelics, offerSimpleRelics, SIMPLE_RELICS, SIMPLE_RELIC_CAP } from '../src/crawler/relicCatalog.ts';
import type { SimpleRelicId } from '../src/crawler/relicCatalog.ts';
import { createGame, DODGE_COOLDOWN, equipWeapon, spawnEnemy, stepActors } from '../src/crawler/simulation.ts';
import { claimSimpleRelic, healAfterSimpleClear } from '../src/crawler/simpleRelics.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';

function setup(weapon:Weapon='reed',simple=true) {
  const game=createGame(497);
  if(simple)game.simpleKit=true;
  equipWeapon(game,weapon);
  game.walls=[];
  Object.assign(game.player,{x:400,y:300,invulnerable:0});
  return game;
}
const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-6, `expected ${expected}, got ${actual}`);

test('simple shrines draw three deterministic, fresh choices until six are chosen; older catalog untouched',()=>{
  const owned:SimpleRelicId[]=[];
  let layouts=new Set();
  for(let i=0;i<16;i++)layouts.add(offerSimpleRelics(497,i).join());
  assert.ok(layouts.size>1);
  for(let i=0;i<SIMPLE_RELIC_CAP;i++) {
    const offer=offerSimpleRelics(497,i,owned);
    assert.deepEqual(offer,offerSimpleRelics(497,i,owned));
    assert.equal(new Set(offer).size,3);
    assert.ok(offer.every(id=>!owned.includes(id)));
    owned.push(offer[0]);
  }
  assert.deepEqual(offerSimpleRelics(497,6,owned),[]);
  assert.equal(Object.keys(SIMPLE_RELICS).length,8);
  assert.ok(offerRelics(497,0).every(id=>!Object.hasOwn(SIMPLE_RELICS,id)));
});

test('health rewards heal by the printed amount with clamping; Quiet Rest is a separate 5 HP award',()=>{
  const g=setup();g.player.hp=60;
  assert.equal(claimSimpleRelic(g,'deepBreath'),true);
  assert.equal(g.player.maxHp,120);
  assert.equal(g.player.hp,80);
  assert.equal(claimSimpleRelic(g,'deepBreath'),false);
  assert.equal(claimSimpleRelic(g,'mendingSalts'),true);
  assert.equal(g.player.hp,115);
  assert.equal(healAfterSimpleClear(g),0);
  assert.equal(claimSimpleRelic(g,'quietRest'),true);
  assert.equal(healAfterSimpleClear(g),5);
  assert.equal(healAfterSimpleClear(g),0);
  assert.equal(g.healing,60);
  assert.equal(g.player.build!.relics,undefined);
});

test('Light Boots boosts actual walk and sprint; Long Step and Quick Step change real dodge',()=>{
  const walking=setup(),fast=setup();
  claimSimpleRelic(fast,'lightBoots');
  stepActors(walking,{moveX:1},true);stepActors(fast,{moveX:1},true);
  near(fast.player.vx,walking.player.vx*1.12);
  stepActors(walking,{moveX:1,sprint:true},true);stepActors(fast,{moveX:1,sprint:true},true);
  near(fast.player.vx,walking.player.vx*1.12);
  claimSimpleRelic(fast,'quickStep');claimSimpleRelic(fast,'longStep');
  stepActors(walking,{moveX:1,dodge:true},true);stepActors(fast,{moveX:1,dodge:true},true);
  near(fast.player.vx,walking.player.vx*1.18);
  near(fast.player.dodgeCooldown,DODGE_COOLDOWN*.8);
  near(fast.player.dodgeTime,walking.player.dodgeTime);
});

test('Heavy Strike amplifies every weapon, including damage delivered without a direct shot, and Hard Coat reduces enemy damage',()=>{
  for(const weapon of Object.keys(WEAPONS) as Weapon[]) {
    const normal=setup(weapon),strong=setup(weapon);
    claimSimpleRelic(strong,'heavyStrike');
    function hit(g:ReturnType<typeof setup>) {
      const target=spawnEnemy(g,{kind:'mudskipper',x:480,y:300});
      const shot=spawnProjectile(g,{x:410,y:300,vx:100,vy:0,life:1,bounces:0,damage:10,owner:'player',source:weapon,motion:'shot',pierce:0});
      damageEnemy(g,target,10,shot);
      return target.maxHp-target.hp;
    }
    near(hit(strong),hit(normal)*1.12);
    const dummy=spawnEnemy(strong,{kind:'mudskipper',x:470,y:300});
    damageEnemy(strong,dummy,10,null);
    near(dummy.maxHp-dummy.hp,11.2);
  }
  const g=setup();claimSimpleRelic(g,'hardCoat');
  hurtPlayer(g,10,'mudskipper');
  near(g.player.hp,91);near(g.grossDamage,9);
});

test('claim cap and mode toggle do not affect original modes',()=>{
  const g=setup();
  for(const id of Object.keys(SIMPLE_RELICS).slice(0,SIMPLE_RELIC_CAP) as SimpleRelicId[]) assert.equal(claimSimpleRelic(g,id),true);
  assert.equal(claimSimpleRelic(g,'quietRest'),false);
  const old=setup('reed',false);
  assert.equal(claimSimpleRelic(old,'hardCoat'),false);
  old.player.build!.simpleRelics=['hardCoat'];
  hurtPlayer(old,10,'mudskipper');
  assert.equal(old.player.hp,90);
});

