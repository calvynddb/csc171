import test from 'node:test';
import assert from 'node:assert/strict';
import type { Weapon } from '../src/crawler/content.ts';
import type { Build } from '../src/crawler/content.ts';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { advanceProjectiles, hurtPlayer, spawnProjectile } from '../src/crawler/combat.ts';
import { WEAPON_FIRE } from '../src/crawler/arsenal.ts';
import { fillRunningReservoir, forgeLineWall, inputCountertine, pullHarborVault, reservoirNeed, shapeLineVolley, tickLineForge } from '../src/crawler/forgeLine.ts';

function run(weapon:Weapon,forgeForm:Build['forgeForm'],forgeTune?:Build['forgeTune']):Game {
  const g=createGame(1002);
  g.relicKit=g.liveKit=g.renewedKit=true;
  g.room='combat'; g.walls=[];
  Object.assign(g.player,{x:370,y:220,angle:0,build:{weapon,forgeForm,forgeTune,maxHp:100,perks:{},item:null}});
  return g;
}
function fly(g:Game,ticks:number) {
  while(ticks-->0) { ++g.tick; advanceProjectiles(g); }
}

test('Tackline needs two actual wall pins; one target consumes the wire and another is not staggered',()=>{
  const g=run('reed','tackline','barbedPins');
  g.walls=[{x:250,y:175,w:10,h:90},{x:500,y:175,w:10,h:90}];
  g.player.angle=Math.PI;
  WEAPON_FIRE.reed(g,true,false); fly(g,20);
  assert.ok(g.lineForge?.pin); assert.equal(g.lineForge?.wire,undefined);
  g.player.angle=0; g.player.shotCooldown=0;
  WEAPON_FIRE.reed(g,true,false); fly(g,25);
  assert.ok(g.lineForge?.wire);
  const a=spawnEnemy(g,{kind:'mudskipper',x:310,y:220,affix:null});
  const b=spawnEnemy(g,{kind:'mudskipper',x:440,y:220,affix:null});
  tickLineForge(g);
  assert.ok(a.stun>=.62);
  assert.equal(b.stun,0);
  assert.equal(g.lineForge?.wire,undefined);
});

test('Running Reservoir stores only while sprinting without fire and spends exactly one vent',()=>{
  const g=run('reed','runningReservoir','overpressure');
  g.player.vx=166;
  for(let i=0;i<90;i++) fillRunningReservoir(g,false);
  assert.equal(g.lineForge?.pressure,undefined);
  g.player.vx=215;
  for(let i=0;i<reservoirNeed(g);i++) fillRunningReservoir(g,true);
  assert.equal(g.lineForge?.pressure,undefined);
  for(let i=0;i<reservoirNeed(g);i++) fillRunningReservoir(g,false);
  assert.equal(g.lineForge?.pressure,54);
  WEAPON_FIRE.reed(g,true,false);
  assert.equal(g.projectiles.length,7);
  assert.equal(g.player.shots,1);
  assert.equal(g.lineForge?.pressure,0);
  g.player.shotCooldown=0;
  WEAPON_FIRE.reed(g,true,false);
  assert.equal(g.projectiles.length,8);
});

test('Reef Maker cover comes from an actual pellet impact and absorbs hostile rounds only',()=>{
  const g=run('fan','reefMaker','saddleReef');
  g.walls=[{x:500,y:130,w:10,h:180}];
  WEAPON_FIRE.fan(g,true,false); fly(g,30);
  const reef=g.lineForge?.reefs?.[0];
  assert.ok(reef); assert.equal(reef.blocks,4);
  assert.equal(g.walls.length,1);
  const enemy=spawnProjectile(g,{x:reef.x-38,y:reef.y,vx:400,vy:0,life:1,bounces:0,damage:9,owner:'enemy',source:'caster',motion:'shot',pierce:0});
  const player=spawnProjectile(g,{x:reef.x-38,y:reef.y,vx:400,vy:0,life:1,bounces:0,damage:9,owner:'player',source:'lance',motion:'shot',pierce:0});
  fly(g,5);
  assert.ok(!g.projectiles.includes(enemy));
  assert.ok(g.projectiles.includes(player));
  assert.equal(reef.blocks,3);
});

test('Split Jaw has two wings and a real center gap; alternate tuning can add a one-use reef',()=>{
  const g=run('fan','splitJaw','wideBite');
  WEAPON_FIRE.fan(g,true,false);
  const angles=g.projectiles.map(p=>Math.atan2(p.vy,p.vx));
  assert.equal(angles.length,6);
  assert.equal(angles.filter(a=>a<=-.4).length,3);
  assert.equal(angles.filter(a=>a>=.4).length,3);
  const alternate=run('fan','splitJaw','saddleReef');
  const shaped=shapeLineVolley(alternate,'fan',[0],17,.4,false);
  const shot=spawnProjectile(alternate,{x:465,y:220,vx:330,vy:0,life:1,bounces:0,damage:9,owner:'player',source:'fan',motion:'shot',pierce:0,lineForge:shaped.marker});
  forgeLineWall(alternate,shot,{t:1,nx:-1,ny:0});
  assert.equal(alternate.lineForge?.reefs?.[0]?.blocks,1);
});

test('Countertine answers one frontal attack, not a rear hit; Dockline retreats within the same collision system',()=>{
  const g=run('lance','countertine','dockline');
  g.tick=0; inputCountertine(g,true,false); g.tick=15; inputCountertine(g,true,false);
  assert.equal(hurtPlayer(g,10,'caster',{x:300,y:220}),true);
  assert.equal(g.player.hp,90);
  g.player.invulnerable=0;
  assert.equal(hurtPlayer(g,10,'caster',{x:480,y:220}),false);
  assert.equal(g.projectiles.length,1); assert.ok(g.projectiles[0].vx>0);
  assert.ok(g.player.x<370); assert.equal(g.player.hp,90);
  g.player.invulnerable=0;
  assert.equal(hurtPlayer(g,10,'caster',{x:480,y:220}),true);
  assert.equal(g.projectiles.length,1);
});

test('Harbor Vault requires real charged terrain; Dockline increases anchor reach but cannot phase through it',()=>{
  const g=run('lance','harborVault','dockline');
  assert.equal(pullHarborVault(g),false); assert.equal(g.player.x,370);
  g.walls=[{x:550,y:130,w:12,h:180}];
  g.player.charge=10;
  WEAPON_FIRE.lance(g,false,true);
  assert.ok(g.player.x>455&&g.player.x<=472.00001);
  assert.equal(g.projectiles[0].x,370,'thrust still leaves the original point before the pull');
  const disabled=run('lance','harborVault','dockline');
  delete disabled.relicKit;
  disabled.walls=g.walls;
  assert.equal(pullHarborVault(disabled),false);
});


test('both tuning choices remain useful on either form of the same weapon',()=>{
  const pins=run('reed','tackline','overpressure');
  const pin={kind:'pin' as const,volley:1,tune:'overpressure' as const};
  const a=spawnProjectile(pins,{x:208,y:220,vx:0,vy:0,life:1,bounces:0,damage:9,owner:'player',source:'reed',motion:'shot',pierce:0,lineForge:{...pin}});
  const b=spawnProjectile(pins,{x:520,y:220,vx:0,vy:0,life:1,bounces:0,damage:9,owner:'player',source:'reed',motion:'shot',pierce:0,lineForge:{...pin,volley:2}});
  forgeLineWall(pins,a,{t:1,nx:0,ny:1}); forgeLineWall(pins,b,{t:1,nx:0,ny:1});
  assert.ok(pins.lineForge?.wire,'Overpressure links beyond the standard span');
  const vent=run('reed','runningReservoir','barbedPins');
  Object.assign(vent,{lineForge:{pressure:reservoirNeed(vent)}});
  assert.equal(shapeLineVolley(vent,'reed',[0],12,.4,false).marker?.tune,'barbedPins');

  const reef=run('fan','reefMaker','wideBite');
  const marker=shapeLineVolley(reef,'fan',[0],17,.4,false).marker;
  const pellet=spawnProjectile(reef,{x:440,y:220,vx:400,vy:0,life:.4,bounces:0,damage:9,owner:'player',source:'fan',motion:'shot',pierce:0,lineForge:marker});
  forgeLineWall(reef,pellet,{t:1,nx:-1,ny:0});
  assert.ok(reef.lineForge?.reefs?.[0]?.radius===26,'Wide Bite makes the reef wider');

  const answer=run('lance','countertine','steelAnswer');
  inputCountertine(answer,true,false); answer.tick=15; inputCountertine(answer,true,false);
  assert.equal(hurtPlayer(answer,10,'caster',{x:answer.player.x+80,y:answer.player.y+62}),false,'Steel Answer covers a wider angle than the base guard');
  const vault=run('lance','harborVault','steelAnswer');
  assert.ok(shapeLineVolley(vault,'lance',[0],56,.35,true).life>.35,'Steel Answer extends a charged vault thrust');
});

