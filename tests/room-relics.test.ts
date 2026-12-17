import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceProjectiles, spawnProjectile } from '../src/crawler/combat.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { captureRoomRelicActors, interactRoomRelic, stepRoomRelics } from '../src/crawler/roomRelics.ts';
import { spawnEnemy } from '../src/crawler/simulation.ts';
import { createStrip, stripHash } from '../src/crawler/strip.ts';
import { stepTraps } from '../src/crawler/traps.ts';

const plan:RoomPlan={shell:'court',cover:1,walls:[{x:264,y:200,w:50,h:100}],waves:[],budget:6,target:0.1,
  opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false,traps:[{x:510,y:260,kind:'spikes',phase:0}]};
function fixture(id:'borrowedTrap'|'sluiceChalk'|'locksmithChalk'|'floodSalvage') {
  const run=createStrip(1001,[{key:'environment',index:0,plan}],{tide:true,living:true,memory:null,gated:true});
  run.game.relicKit=true;
  run.game.liveKit=true;
  run.game.player.build!.relics=[id];
  run.chunks[0].entered=true;
  run.chunks[0].gateOpen=false;
  return run;
}
function spawn(run:ReturnType<typeof fixture>,x:number,y:number) {
  const enemy=spawnEnemy(run.game,{kind:'siltMortar',affix:null,x,y},{x,y},0);
  enemy.phase='idle';
  return enemy;
}
test('Borrowed Trap flips exactly its next active cycle, one hit per grounded enemy',()=>{
  const run=fixture('borrowedTrap'), {game}=run;
  Object.assign(game.player,{x:510,y:260,invulnerable:0});
  const enemy=spawn(run,510,260);
  game.tick=100;
  assert.equal(interactRoomRelic(run),true);
  assert.equal(interactRoomRelic(run),false);
  const hp=enemy.hp, playerHp=game.player.hp;
  game.tick=229;
  stepTraps(run);
  assert.ok(enemy.hp<hp);
  assert.equal(game.player.hp,playerHp);
  const hurt=enemy.hp;
  stepTraps(run);
  assert.equal(enemy.hp,hurt);
  game.tick=409;
  stepTraps(run);
  assert.ok(game.player.hp<playerHp);
});
test('Sluice Chalk only triggers on actual hostile cover impact and releases one outward current',()=>{
  const run=fixture('sluiceChalk'), {game}=run;
  Object.assign(game.player,{x:341,y:250});
  assert.equal(interactRoomRelic(run),true);
  captureRoomRelicActors(run);
  Object.assign(game.player,{x:370,y:365});
  function fire(owner:'player'|'enemy',y:number) {
    spawnProjectile(game,{owner,x:327,y,vx:-1800,vy:0,life:1,bounces:0,damage:1,source:'siltMortar',motion:'shot',pierce:0});
    advanceProjectiles(game);
  }
  fire('player',250);
  fire('enemy',175);
  assert.equal(game.zones.length,0);
  fire('enemy',250);
  assert.equal(game.zones.length,1);
  assert.ok(game.zones[0].x>314);
  assert.equal(game.zones[0].owner,'player');
  fire('enemy',250);
  assert.equal(game.zones.length,1);
});
test('Locksmith admits the first enemy then suppresses later crossings, never adding player solids',()=>{
  const run=fixture('locksmithChalk'), {game}=run;
  Object.assign(game.player,{x:510,y:260,angle:-Math.PI/2});
  const oldSolids=game.walls;
  assert.equal(interactRoomRelic(run),true);
  const seal=run.chunks[0].relics!.locksmith!, threshold=seal.y;
  const first=spawn(run,510,threshold-2), second=spawn(run,510,threshold-2);
  const before=captureRoomRelicActors(run);
  first.y=threshold+2;
  second.y=threshold+2;
  stepRoomRelics(run,before);
  assert.equal(first.y,threshold+2);
  assert.equal(second.y,threshold-2);
  assert.ok(second.stun>0);
  assert.equal(game.walls,oldSolids);
  assert.equal(run.chunks[0].gateOpen,false);
  const next=captureRoomRelicActors(run);
  second.y=threshold+2;
  game.tick=seal.closedUntil+1;
  stepRoomRelics(run,next);
  assert.equal(second.y,threshold+2);
});
test('Flood Salvage creates deterministic retreat loot after clear, claimable once',()=>{
  function clear() {
    const run=fixture('floodSalvage');
    Object.assign(run.game.player,{x:400,y:170,hp:70,itemCooldown:3});
    run.tideY=384;
    stepRoomRelics(run,undefined);
    assert.equal(run.chunks[0].relics,undefined);
    run.chunks[0].gateOpen=true;
    stepRoomRelics(run,undefined);
    return run;
  }
  const run=clear(), cache=run.chunks[0].relics!.salvage!;
  assert.equal(stripHash(run),stripHash(clear()));
  assert.ok(cache.y>run.game.player.y+60&&cache.y<run.tideY);
  assert.equal(interactRoomRelic(run),false);
  Object.assign(run.game.player,{x:cache.x,y:cache.y});
  assert.equal(interactRoomRelic(run),true);
  assert.equal(run.game.player.hp,82);
  assert.equal(run.game.player.itemCooldown,0);
  assert.equal(interactRoomRelic(run),false);
  stepRoomRelics(run,undefined);
  assert.equal(run.chunks[0].relics!.salvage,cache);
});
test('Disabled room relic kit cannot change strip state',()=>{
  const run=fixture('floodSalvage');
  delete run.game.relicKit;
  const hash=stripHash(run);
  assert.equal(interactRoomRelic(run),false);
  assert.equal(captureRoomRelicActors(run),undefined);
  stepRoomRelics(run,undefined);
  assert.equal(stripHash(run),hash);
});
