import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPON_FIRE } from '../src/crawler/arsenal.ts';
import { advanceHookDisc, releaseHookDisc, turnHookDisc } from '../src/crawler/combat.ts';
import { createGame, spawnEnemy, stepActors } from '../src/crawler/simulation.ts';
import type { WeaponMod } from '../src/crawler/mods.ts';
import { recordTick } from '../src/crawler/profile.ts';

function arena(mods:WeaponMod[]=[]){
  const game=createGame(1001);
  game.liveKit=game.tacticalKit=game.renewedKit=game.choreographedKit=game.hookDiskKit=true;
  game.room='combat'; game.walls=[];
  Object.assign(game.player,{x:280,y:220,angle:0,build:{weapon:'chakram',perks:{},item:null,maxHp:100,mods}});
  return game;
}
const advance=(g:ReturnType<typeof arena>,ticks:number)=>{
  for(let i=0;i<ticks && g.hookDisc;i++){g.tick++; advanceHookDisc(g);}
};

test('tap commits a timed physical throw, a held or repeated input cannot duplicate the disk, and catch readies it',()=>{
  const g=arena();
  stepActors(g,{fire:true});
  const release=g.player.attackReleaseTick!;
  assert.ok(release>g.tick && !g.hookDisc);
  while(g.tick<release) stepActors(g,{});
  const d=g.hookDisc!;
  assert.equal(d.releaseTick,release); assert.equal(g.player.shots,1); assert.equal(g.projectiles.length,0);
  for(let i=0;i<15;i++) stepActors(g,{fire:true});
  assert.equal(g.hookDisc,d); assert.equal(g.player.shots,1); assert.equal(g.projectiles.length,0);
  advance(g,110);
  assert.equal(g.hookDisc,undefined); assert.equal(g.player.shotCooldown,0);
  const caught=g.events.find(e=>e.type==='discCatch')!;
  assert.ok(caught && Math.hypot(caught.x-g.player.x,caught.y-g.player.y)>1);
});

test('the same swept disk damages once per leg, edge contact counts and return damage is stronger',()=>{
  const run=(mods:WeaponMod[])=>{
    const g=arena(mods);
    const target=spawnEnemy(g,{kind:'siltMortar',x:380,y:238,affix:null}); target.hp=target.maxHp=200;
    const d=releaseHookDisc(g,20,true); d.curve=0;
    advance(g,23);
    assert.equal(target.hp,180);
    assert.equal(d.phase,'outbound');
    advance(g,90);
    assert.equal(g.hookDisc,undefined);
    return target.hp;
  };
  assert.equal(run([]),154);
  assert.equal(run(['twinRings']),147);
});

test('cover sweeps the disk and blocks hits behind it; a vault transition cannot strand the weapon',()=>{
  const g=arena();
  g.walls.push({x:325,y:180,w:18,h:96});
  const target=spawnEnemy(g,{kind:'siltMortar',x:365,y:220,affix:null});
  const d=releaseHookDisc(g,20,false); d.curve=0;
  advance(g,7);
  assert.equal(d.phase,'return'); assert.ok(d.x<325);
  assert.ok(g.events.some(e=>e.type==='discBank')); assert.equal(target.hp,target.maxHp);
  advance(g,30); assert.equal(g.hookDisc,undefined);
  const second=releaseHookDisc(g,20,true);
  second.y=1200;
  g.arena={bounds:{x:0,y:0,w:800,h:560},solids:g.walls,perimeter:[]};
  advance(g,1);
  assert.equal(g.hookDisc,undefined); assert.equal(g.player.shotCooldown,0);
});

test('return follows a relocated owner around cover rather than cutting through or getting stranded',()=>{
  const g=arena();
  g.walls.push({x:347,y:167,w:35,h:108});
  const d=releaseHookDisc(g,20,false);
  Object.assign(d,{x:440,y:220});
  turnHookDisc(g,d);
  let wentAround=false;
  for(let i=0;i<150 && g.hookDisc;i++){
    advance(g,1);
    if(d.x>347-8 && d.x<382+8) assert.ok(d.y<=167-8+.01 || d.y>=275+8-.01,'never cut through cover');
    wentAround ||= d.y<159 || d.y>283;
  }
  assert.ok(wentAround);
  assert.equal(g.hookDisc,undefined);
});

test('recall needs a new press, short hook turns sooner, and Return Wire really widens catch',()=>{
  const g=arena(['recall']);
  const d=releaseHookDisc(g,20,true);
  WEAPON_FIRE.chakram(g,true,false);
  assert.equal(d.phase,'outbound');
  WEAPON_FIRE.chakram(g,false,true);
  WEAPON_FIRE.chakram(g,true,false);
  assert.equal(d.phase,'return');
  const short=arena(['shortHook']), regular=arena();
  const a=releaseHookDisc(short,20,false), b=releaseHookDisc(regular,20,false);
  advance(short,21); advance(regular,21);
  assert.equal(a.phase,'return'); assert.equal(b.phase,'outbound');
  const catches=(mods:WeaponMod[])=>{
    const g=arena(mods); const disc=releaseHookDisc(g,20,false);
    Object.assign(disc,{x:g.player.x+29,y:g.player.y}); turnHookDisc(g,disc); advance(g,1); return !g.hookDisc;
  };
  assert.equal(catches([]),false);
  assert.equal(catches(['returnWire']),true);
});


test('Hook Weight increases the lateral bend without spawning another disk',()=>{
  const standard=arena(), weighted=arena(['hookWeight']);
  const plain=releaseHookDisc(standard,20,true), heavy=releaseHookDisc(weighted,20,true);
  advance(standard,20); advance(weighted,20);
  assert.ok(heavy.y-220>1.6*(plain.y-220));
  assert.equal(weighted.projectiles.length,0);
});

test('dodging cancels an unfinished throw and a frontal shield banks the disk without a phantom cut',()=>{
  const g=arena();
  stepActors(g,{fire:true});
  stepActors(g,{dodge:true});
  assert.equal(g.player.attackReleaseTick,undefined); assert.equal(g.hookDisc,undefined);
  const guarded=arena();
  const guard=spawnEnemy(guarded,{kind:'warden',x:340,y:220,affix:null});
  guard.angle=Math.PI;
  const disc=releaseHookDisc(guarded,20,true); disc.curve=0;
  advance(guarded,22);
  assert.equal(guard.hp,guard.maxHp);
  assert.ok(guarded.events.some(e=>e.type==='block'));
  assert.ok(guarded.events.some(e=>e.type==='discBank'));
  assert.equal(guarded.hookDisc,undefined);
});

test('endless accuracy records one hit for the same disk cutting on both legs',()=>{
  const g=arena();
  g.live.expiredHitShots=0;
  const target=spawnEnemy(g,{kind:'siltMortar',x:380,y:238,affix:null});
  target.hp=target.maxHp=200;
  const disk=releaseHookDisc(g,20,false); disk.curve=0;
  recordTick(g,{});
  while(g.hookDisc){
    g.events=[];
    advance(g,1);
    recordTick(g,{});
  }
  assert.equal(target.hp,154);
  assert.equal(g.live.shots,1);
  assert.equal(g.live.expiredHitShots,1);
  assert.equal(g.live.hitShots.size,0);
});
