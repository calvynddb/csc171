import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceProjectiles, spawnProjectile } from '../src/crawler/combat.ts';
import { collides, lineOfSight } from '../src/crawler/geometry.ts';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import { cancelSiltMason, createSiltMason, siltBerms, stepSiltMason } from '../src/crawler/siltMason.ts';

function setup(){
  const game=createGame(1001);
  game.room='combat';game.walls=[];game.liveKit=true;
  Object.assign(game.player,{x:440,y:220});
  const e=spawnEnemy(game,{kind:'mudskipper',x:230,y:220,affix:null});
  e.phase='idle';e.timer=0;
  const s=e.siltMason=createSiltMason(game,e)!;assert(s);
  return {game,e,s};
}
function build({game,e,s}:ReturnType<typeof setup>){
  assert(stepSiltMason(game,e,()=>true));
  assert.equal(s.stage,'windup');
  assert.equal(siltBerms(game).length,0);
  game.tick=s.until;
  assert(stepSiltMason(game,e,()=>false));
  assert.equal(siltBerms(game).length,1);
}
test('Mason reserves a native turn and gives low cover a readable windup and expiry',()=>{
  const f=setup(),{game,e,s}=f;
  assert(stepSiltMason(game,e,()=>false));assert.equal(s.stage,'ready');build(f);
  assert.equal(e.phase,'recover');
  assert.equal(game.zones[0].blocksSight,true);
  assert.equal(game.zones[0].dps,0);
  assert.equal(game.zones[0].slow,0);
  assert.equal(lineOfSight(game.player,e,game.walls,game.zones),false);
  assert.equal(collides({x:s.rect.x+3,y:s.rect.y+4},14,game.walls),false);
  game.tick=(s.releaseTick??0)+181;stepSiltMason(game,e,()=>false);stepSiltMason(game,e,()=>false);
  assert.equal(siltBerms(game).length,0);
  assert.equal(game.zones[0].life,0);
});
test('low cover banks Echo and a later shot breaks it',()=>{
  const f=setup(),{game,e,s}=f;build(f);
  const y=s.rect.y+s.rect.h/2;
  const echo=spawnProjectile(game,{x:s.rect.x+s.rect.w+18,y,vx:-1800,vy:0,life:1,bounces:1,
    damage:16,owner:'player',source:'echo',motion:'shot'});
  advanceProjectiles(game);
  assert(echo.bounced);assert(echo.vx>0);
  assert.equal(s.hp,26);
  const original=e.hp;
  spawnProjectile(game,{x:s.rect.x+s.rect.w+18,y,vx:-1800,vy:0,life:1,bounces:0,
    damage:32,owner:'player',source:'reed',motion:'shot'});
  advanceProjectiles(game);
  assert.equal(siltBerms(game).length,0);
  assert.equal(e.hp,original);
  assert.equal(lineOfSight(game.player,e,game.walls,game.zones),true);
});
test('lob flight clears the berm and a nearby detonation can damage it',()=>{
  const f=setup(),{game,s}=f;build(f);
  const y=s.rect.y+s.rect.h/2;
  const lob=spawnProjectile(game,{x:game.player.x,y,vx:0,vy:0,life:.41,flight:.4,tx:s.rect.x-22,ty:y,radius:38,bounces:0,
    damage:50,owner:'player',source:'mortar',motion:'lob'});
  for(let i=0;i<30&&lob.life>0;i++)advanceProjectiles(game);
  assert.equal(siltBerms(game).length,0);
});
test('blocks in both paths prevent placement, and a newly obstructed berm is cancelled',()=>{
  const {game,e,s}=setup();stepSiltMason(game,e,()=>true);
  game.walls=[{x:150,y:44,w:210,h:126},{x:150,y:269,w:210,h:145}];
  assert.equal(createSiltMason(game,e),undefined);
  game.tick=s.until;stepSiltMason(game,e,()=>true);
  assert.equal(siltBerms(game).length,0);
  assert(s.interruptedTick!==undefined);
});
test('killing the Mason clears temporary cover, even during placement recovery',()=>{
  const f=setup(),{game,e}=f;build(f);
  e.hp=0;cancelSiltMason(game,e);
  assert.equal(siltBerms(game).length,0);
  assert.equal(game.zones[0].life,0);
});
