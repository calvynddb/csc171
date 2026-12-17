import test from 'node:test';
import assert from 'node:assert/strict';
import { damageEnemy, spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import { ENEMY_AI } from '../src/crawler/enemies.ts';
import { warningBarFill, warningFront, paintWarningLaneFill, paintWarningRadiusFill, paintWarningBandFill, paintFootWarning } from '../src/crawler/vfx/enemyWarning.ts';
import { DT, createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import { STRIP_CONTENT, recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';

function scenario(modern=true) {
  const game=createGame(1001);
  game.room='combat'; game.walls=[];
  game.liveKit=game.tacticalKit=game.choreographedKit=true;
  if(modern) game.warningCleanup=true;
  Object.assign(game.player,{x:360,y:220});
  const enemy=spawnEnemy(game,{kind:'netWeaver',x:520,y:220,affix:null});
  enemy.phase='idle'; enemy.timer=0;
  ENEMY_AI.netWeaver.update(game,enemy);
  assert.equal(enemy.phase,'telegraph');
  return {game,enemy,net:game.zones[0]};
}

test('killing a winding Net Weaver clears its tell, not fired lobs or their landing marks',()=>{
  const {game,enemy,net}=scenario();
  assert.equal(net.pendingCast,true);
  const lob=spawnProjectile(game,{x:530,y:210,vx:0,vy:0,tx:355,ty:230,flight:.45,life:.5,
    owner:'enemy',source:'siltMortar',motion:'lob',damage:15,bounces:0,pierce:0});
  damageEnemy(game,enemy,enemy.hp,null);
  assert.equal(game.zones.includes(net),false);
  assert.equal(game.projectiles.includes(lob),true);
  assert.ok(game.zones.some(z=>z.kind==='mark'&&z.x===355));
  const old=scenario(false);
  damageEnemy(old.game,old.enemy,old.enemy.hp,null);
  assert.equal(old.game.zones.includes(old.net),true,'older study and replay retain original lifecycle');
});
test('a stun cannot prematurely arm a pending net; killing the caster after release leaves the deployed net',()=>{
  const {game,enemy,net}=scenario();
  for(let i=0;i<100;i++) tickZones(game);
  assert.ok(net.armIn>0 && net.pendingCast);
  enemy.timer=DT;
  ENEMY_AI.netWeaver.update(game,enemy);
  assert.equal(net.pendingCast,undefined);
  assert.equal(net.armIn,0);
  damageEnemy(game,enemy,enemy.hp,null);
  assert.equal(game.zones.includes(net),true);
});
test('orphaned warnings from interrupted casts clear without waiting for their old duration',()=>{
  const {game,enemy,net}=scenario();
  enemy.phase='recover';
  tickZones(game);
  assert.equal(game.zones.includes(net),false);
});
test('wind-up fill tracks remaining time and reduced motion uses four static steps',()=>{
  assert.deepEqual([1,.75,.5,.25,0,-1].map(t=>warningBarFill(t,1)),[0,.25,.5,.75,1,1]);
  assert.deepEqual([1,.8,.6,.4,.2,0].map(t=>warningBarFill(t,1,false)),[0,0,.25,.5,.75,1]);
});
test('new warning kit round trips while strip-35 Keeper playback remains accepted',()=>{
  assert.match(STRIP_CONTENT,/^strip-51\+/);
  const controller=createStripController(1001,undefined,undefined,{tide:false,living:false,memory:null,gated:true,mods:true,
    warningCleanup:true,keeperNavigation:true});
  const latest=recordStrip(controller);
  assert.equal(replayStrip(latest).game.warningCleanup,true);
  assert.equal(replayStrip({...latest,contentVersion:'strip-36+'+SETTINGS.contentVersion}).game.warningCleanup,true);
  assert.throws(()=>replayStrip({...latest,contentVersion:'strip-35+'+SETTINGS.contentVersion}),/warning replay/);
  const old=createStripController(1001,undefined,undefined,{tide:false,living:false,memory:null,gated:true,mods:true,keeperNavigation:true});
  const prior=recordStrip(old);
  assert.equal(replayStrip({...prior,contentVersion:'strip-35+'+SETTINGS.contentVersion}).game.keeperNavigation,true);
});


test('the world-space lane fills downrange; an empty outline never paints the far end early',()=>{
  const strokes:number[][]=[];
  const c={save(){},restore(){},fillStyle:'',fillRect(...rect:number[]){strokes.push(rect);}} as unknown as CanvasRenderingContext2D;
  paintWarningLaneFill(c,0,-6,160,12,0,false);
  assert.deepEqual(strokes,[]);
  paintWarningLaneFill(c,0,-6,160,12,.25,false);
  assert.deepEqual(strokes,[[0,-6,40,12],[36,-6,4,12]]);
  strokes.length=0;
  paintWarningLaneFill(c,0,-6,160,12,2,true);
  assert.deepEqual(strokes,[[0,-6,160,12],[156,-6,4,12]]);
});
test('rings and cones fill within the original footprint or safe gap',()=>{
  const arcs:number[][]=[];
  const c={save(){},restore(){},beginPath(){},closePath(){},fill(){},stroke(){},moveTo(){},setLineDash(){},arc(...a:number[]){arcs.push(a);}} as unknown as CanvasRenderingContext2D;
  paintWarningRadiusFill(c,{x:2,y:3},80,.25,false,-.4,.4);
  assert.deepEqual(arcs[0],[2,3,20,-.4,.4]);
  assert.equal(warningFront(80,NaN),0);
  arcs.length=0;
  paintWarningBandFill(c,{x:2,y:3},80,1,5,.5,true);
  assert.deepEqual(arcs[0],[2,3,80,1,3]);
});

test('the warning meter is centered below the sprite and never wider than its silhouette',()=>{
  const strokes:number[][]=[];
  const c={save(){},restore(){},fillStyle:'',fillRect(...rect:number[]){strokes.push(rect);}} as unknown as CanvasRenderingContext2D;
  paintFootWarning(c,100,80,24,100,0,false);
  assert.deepEqual(strokes,[[94,104,13,6],[95,105,11,4],[96,106,9,2]]);
  strokes.length=0;
  paintFootWarning(c,100,80,24,100,.5,false);
  assert.deepEqual(strokes.at(-1),[96,106,5,2]);
  strokes.length=0;
  paintFootWarning(c,100,80,110,83,1,true,false,true);
  assert.deepEqual(strokes[0],[86,94,28,6]);
  assert.deepEqual(strokes.at(-1),[88,96,24,2]);
});
