import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceProjectiles, spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import { stepActors, createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import { canDeploySluice, createSluiceTender, stepSluiceTender, sluiceKeys } from '../src/crawler/sluiceTender.ts';

function setup() {
  const game=createGame(1001);
  game.room='combat';game.liveKit=game.tacticalKit=game.choreographedKit=true;game.walls=[];
  Object.assign(game.player,{x:440,y:218,angle:0});
  const enemy=spawnEnemy(game,{kind:'siltMortar',x:220,y:218,affix:null});
  enemy.phase='idle';enemy.timer=0;
  const tender=enemy.sluiceTender=createSluiceTender();
  return {game,enemy,tender};
}
test('Tender waits for a normal attack slot, warns in an open lane, then controls movement without damage',()=>{
  const {game,enemy,tender}=setup();
  assert.equal(canDeploySluice(game,enemy),true);
  assert.equal(stepSluiceTender(game,enemy,()=>false),true);
  assert.equal(tender.stage,'ready');
  assert.equal(stepSluiceTender(game,enemy,()=>true),true);
  assert.equal(tender.stage,'windup');
  assert.equal(game.zones.length,0);
  assert.equal(sluiceKeys(game).length,1);
  const hp=game.player.hp;
  game.tick=tender.until;
  assert(stepSluiceTender(game,enemy,()=>false));
  assert.equal(tender.stage,'current');
  assert.equal(enemy.phase,'active');
  assert.equal(game.zones[0].slow,.25);
  assert.equal(game.zones[0].dps,0);
  assert.equal(sluiceKeys(game).length,0);
  tickZones(game);
  assert.equal(game.player.hp,hp);
  game.tick=tender.until;
  assert(stepSluiceTender(game,enemy,()=>false));
  assert.equal(enemy.phase,'recover');
});
test('hitting the actual exposed key with a projectile cancels the current without damaging its owner',()=>{
  const {game,enemy,tender}=setup();
  stepSluiceTender(game,enemy,()=>true);
  const key=sluiceKeys(game)[0].key;
  const hp=enemy.hp;
  spawnProjectile(game,{x:key.x+20,y:key.y,vx:-900,vy:0,life:1,bounces:0,
    damage:24,owner:'player',source:'echo',motion:'shot'});
  advanceProjectiles(game);
  assert.equal(sluiceKeys(game).length,0);
  assert.equal(tender.stage,'recover');
  assert.equal(enemy.hp,hp);
  assert.equal(game.zones.length,0);
});
test('a choke without a clear adjacent runway cannot be selected',()=>{
  const {game,enemy,tender}=setup();
  game.walls=[{x:96,y:45,w:608,h:148},{x:96,y:243,w:608,h:155}];
  assert(!canDeploySluice(game,enemy));
  assert.equal(stepSluiceTender(game,enemy,()=>true),false);
  assert.equal(tender.stage,'ready');
});
test('a lane that loses its last escape before release is cancelled',()=>{
  const {game,enemy,tender}=setup();
  assert(stepSluiceTender(game,enemy,()=>true));
  game.walls=[{x:96,y:45,w:608,h:148},{x:96,y:243,w:608,h:155}];
  game.tick=tender.until;
  stepSluiceTender(game,enemy,()=>true);
  assert.equal(tender.stage,'recover');
  assert.equal(game.zones.length,0);
});
test('live AI calls the Tender and leaves the base mortar unchanged when not opted in',()=>{
  const {game,enemy,tender}=setup();
  stepActors(game,{});
  assert.equal(tender.stage,'windup');
  const base=setup();delete base.enemy.sluiceTender;
  stepActors(base.game,{});
  assert.equal(sluiceKeys(base.game).length,0);
  assert.equal(base.game.zones.some(z=>z.sluiceCurrent),false);
});

test('walking inside the wash is slowed, but ordinary dodge distance is not changed',()=>{
  const {game,enemy,tender}=setup();
  stepSluiceTender(game,enemy,()=>true);game.tick=tender.until;
  stepSluiceTender(game,enemy,()=>false);
  const base=setup().game;base.enemies=[];
  game.enemies=[];
  const before=game.player.x;
  stepActors(game,{moveX:1});stepActors(base,{moveX:1});
  assert(Math.abs((game.player.x-before)/(base.player.x-before)-.75)<1e-8);
  const wetX=game.player.x,dryX=base.player.x;
  stepActors(game,{moveX:1,dodge:true});stepActors(base,{moveX:1,dodge:true});
  assert(Math.abs((game.player.x-wetX)-(base.player.x-dryX))<1e-8);
});
