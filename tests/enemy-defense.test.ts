import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceProjectiles, spawnProjectile } from '../src/crawler/combat.ts';
import type { Projectile } from '../src/crawler/combat.ts';
import { spawnBoss } from '../src/crawler/bosses.ts';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import type { Affix, Kind } from '../src/crawler/content.ts';

const arena=(modern=true)=>{
  const g=createGame(1001); g.room='combat'; g.walls=[];
  g.liveKit=g.tacticalKit=g.renewedKit=g.choreographedKit=true;
  if(modern) g.simpleKit=true;
  Object.assign(g.player,{x:305,y:220,build:{weapon:'reed',perks:{},item:null,maxHp:100}});
  return g;
};
type G=ReturnType<typeof arena>;
function target(g:G,kind:Kind,affix:Affix|null=null,x=420,y=220){
  const e=spawnEnemy(g,{kind,affix,x,y});
  e.phase='idle'; e.angle=Math.PI; e.timer=0; e.hp=e.maxHp=100;
  return e;
}
function fire(g:G,{x=350,y=220,vx=560,bounced=false,motion='shot'}:Partial<Projectile>={}){
  const shot=spawnProjectile(g,{x,y,vx,vy:0,damage:20,owner:'player',source:'reed',motion,life:.5,bounces:0,pierce:0});
  shot.bounced=bounced;
  for(let i=0;i<20;i++) advanceProjectiles(g);
  return shot;
}

test('body armor and Acolyte aura never grant frontal immunity, but side hits exploit openings',()=>{
  const g=arena(), fitted=target(g,'barbel','armored');
  fire(g);
  assert.equal(fitted.hp,85.2);
  assert.ok(g.events.some(e=>e.type==='armorHit'&&e.amount===14.8));
  fire(g,{x:487,vx:-560});
  assert.equal(fitted.hp,65.2);
  const aura=arena(), ally=target(aura,'lamprey');
  target(aura,'acolyte',null,435,273);
  fire(aura);
  assert.equal(ally.hp,84);
  assert.ok(aura.events.some(e=>e.type==='armorHit'&&e.tag==='acolyte'));
  const both=arena(), protectedOne=target(both,'barbel','armored');
  target(both,'acolyte',null,435,273);
  fire(both); assert.ok(protectedOne.hp<100&&protectedOne.hp>80);
});
test('Bellows loads its return burst while still taking damage; Mirror Crab has a warned counter but the shot lands',()=>{
  const g=arena(), b=target(g,'bellows');
  fire(g);
  assert.ok(b.hp<100 && b.hp>80); assert.equal(b.charge,1);
  assert.ok(!g.events.some(e=>e.type==='block'));
  const crab=arena(), c=target(crab,'mirrorCrab');
  const shot=fire(crab);
  assert.equal(c.hp,86); assert.equal(c.phase,'telegraph');
  assert.equal(c.scratch,10); assert.equal(shot.owner,'player');
  assert.ok(crab.events.some(e=>e.tag==='mirrorCrab:reflect'));
  c.phase='recover'; c.scratch=0; fire(crab);
  assert.equal(c.hp,66); assert.equal(c.scratch,0);
});
test('deflecting coating only softens bank hits and the Warden still uses its real door shield',()=>{
  const g=arena(), coated=target(g,'caster','deflecting');
  fire(g,{bounced:true});
  assert.ok(coated.hp<100 && coated.hp>80);
  const ward=arena(), w=target(ward,'warden');
  fire(ward);
  assert.equal(w.hp,100); assert.ok(ward.events.some(e=>e.type==='block'));
  w.phase='recover';
  fire(ward);
  assert.equal(w.hp,80);
});
test('the Keeper’s bronze body and Choir leader remain hittable even in their guard actions',()=>{
  const g=arena(); g.room='boss';
  const keeper=g.boss=spawnBoss('keeper',1); Object.assign(keeper,{x:420,y:220,angle:Math.PI,action:'shield',phase:'active'});
  const before=keeper.hp; fire(g);
  assert.ok(keeper.hp<before && keeper.hp>=before-20);
  assert.ok(!g.events.some(e=>e.type==='block'));
  const h=arena(); h.room='boss';
  const choir=h.boss=spawnBoss('choir',1);
  Object.assign(choir,{action:'shield',phase:'active',x:420,y:220});
  choir.bodies.forEach((b,i)=>Object.assign(b,{x:420,y:155+i*65}));
  const center=choir.bodies[1], total=choir.hp;
  fire(h);
  assert.equal(choir.hp,total-16); assert.ok(center.hp>0);
  assert.ok(h.events.some(e=>e.type==='armorHit'));
});
test('old modes retain armored blocking and submerged enemies are still physically out of reach',()=>{
  const old=arena(false), armored=target(old,'barbel','armored');
  fire(old); assert.equal(armored.hp,100);
  const g=arena(), diver=target(g,'diver'); diver.phase='submerged';
  fire(g); assert.equal(diver.hp,100); assert.equal(g.events.some(e=>e.type==='hit'),false);
});

