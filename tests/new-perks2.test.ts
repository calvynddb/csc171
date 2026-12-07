import test from 'node:test';
import assert from 'node:assert/strict';
import type { Perk, Weapon } from '../src/crawler/content.ts';
import { createGame, applyReward, spawnEnemy, stepActors } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { damageMultiplier, ITEM_USE, onDodgeEnd, onPlayerHit, WEAPON_FIRE } from '../src/crawler/arsenal.ts';
import { advanceProjectiles, spawnProjectile } from '../src/crawler/combat.ts';
import { distance } from '../src/crawler/geometry.ts';

function game(perks:Partial<Record<Perk,number>>={}, weapon:Weapon='reed',live=true):Game {
  const g=createGame(); g.room='combat'; g.walls=[]; g.doorOpen=true;
  if(live) g.liveKit=true;
  Object.assign(g.player,{x:400,y:220,angle:0,build:{weapon,perks:{...perks},item:null,maxHp:100}});
  return g;
}
const enemy=(g:Game,x=500,y=220,affix:null|'anchored'=null) => spawnEnemy(g,{kind:'warden',affix,x,y});
const shot=(g:Game,bounced=false) => spawnProjectile(g,{x:400,y:220,vx:580,vy:0,life:1,bounces:1,damage:10,owner:'player',source:'reed',motion:'shot',pierce:0,...(bounced?{bounced:true}:{})});

test('pressure shell and hunters tally scale damage in the live strip',()=>{
  const g=game({pressureShell:1,huntersTally:1}); const target=enemy(g);
  assert.equal(damageMultiplier(g,target,shot(g)),1.25);
  g.player.hp=79.99; g.live.kills=4;
  assert.equal(damageMultiplier(g,target,shot(g)),1.12);
  g.live.kills=20; assert.equal(damageMultiplier(g,target,shot(g)),1.3);
});

test('skipping stone adds a bounce and boosts bounced hits',()=>{
  const g=game({skippingStone:1},'echo'); WEAPON_FIRE.echo(g,true,false);
  const fired=g.projectiles.find(p=>p.owner==='player')!;
  assert.equal(fired.bounces,2);
  const bounced=shot(g); bounced.bounced=true;
  assert.equal(damageMultiplier(g,enemy(g),bounced),1.25);
});

test('bell debt boosts damage and removes reward healing',()=>{
  const g=game({bellDebt:1}),target=enemy(g); g.player.hp=50;
  assert.equal(damageMultiplier(g,target,shot(g)),1.3);
  applyReward(g,{type:'heart'}); assert.equal(g.player.hp,50);
});

test('cursed pearl boosts damage for three seconds and expires',()=>{
  const g=game(),target=enemy(g); g.player.hp=50;
  assert.equal(ITEM_USE.cursedPearl(g),true);
  assert.equal(damageMultiplier(g,target,shot(g)),1.6);
  g.time=3; assert.equal(damageMultiplier(g,target,shot(g)),1);
});

test('salt crust reduces incoming damage by stack and second tide triggers once',()=>{
  const g=game({saltCrust:2,secondTide:1}); g.player.hp=20;
  assert.equal(onPlayerHit(g,25),0);
  assert.equal(g.player.hp,30);
  assert.equal(g.player.invulnerable,1.5);
  assert.equal(g.player.tideSpent,true);
  g.player.hp=10; g.player.invulnerable=0;
  assert.equal(onPlayerHit(g,100),80);
  assert.equal(g.player.hp,10);
  const crust=game({saltCrust:2}); assert.equal(onPlayerHit(crust,25),20);
});

test('barnacle plate grants health and lengthens dodge cooldown; undercurrent leaves flood',()=>{
  const g=game({undercurrent:1}); g.player.hp=50;
  applyReward(g,{type:'perk',perk:'barnaclePlate'});
  assert.equal(g.player.maxHp,135); assert.equal(g.player.hp,83.75);
  stepActors(g,{dodge:true});
  assert.ok(Math.abs(g.player.dodgeCooldown-1.74)<1e-9);
  onDodgeEnd(g);
  assert.ok(g.zones.some(z=>z.kind==='flood'&&z.owner==='player'&&z.r===50&&z.slow===0.5&&z.dps===0&&z.life===2));
});

test('lodestone turns shots toward the nearest enemy without changing speed',()=>{
  const g=game({lodestone:1}); enemy(g,500,260);
  const s=shot(g),speed=Math.hypot(s.vx,s.vy),before=Math.atan2(s.vy,s.vx);
  advanceProjectiles(g);
  const after=Math.atan2(s.vy,s.vx);
  assert.ok(after>before && after-before<=1.5/60+1e-12); assert.ok(Math.abs(Math.hypot(s.vx,s.vy)-speed)<1e-9);
});

test('new item false cases and successful uses',()=>{
  const fish=game(); assert.equal(ITEM_USE.lanternFish(fish),false);
  const pearl=game(); pearl.player.hp=10; assert.equal(ITEM_USE.cursedPearl(pearl),false);
  const magnet=game(); assert.equal(ITEM_USE.pearlMagnet(magnet),false);
  const g=game(); const a=enemy(g,450,220), b=enemy(g,470,220), c=enemy(g,490,220), d=enemy(g,700,220);
  assert.equal(ITEM_USE.lanternFish(g),true);
  assert.equal(g.projectiles.filter(p=>p.source==='lanternFish').length,3);
  const cursed=game(); cursed.player.hp=50; assert.equal(ITEM_USE.cursedPearl(cursed),true);
  assert.equal(cursed.player.hp,40); assert.equal(cursed.player.curseUntil,3);
  const pulled=game(); const p=enemy(pulled,440,220), anchored=enemy(pulled,440,240,'anchored');
  assert.equal(ITEM_USE.pearlMagnet(pulled),true);
  assert.equal(p.stun,0.3); assert.equal(anchored.stun,0); assert.ok(distance(p,{x:400,y:220})>40);
  assert.ok([a,b,c,d].every(e=>e.hp===70));
});

test('non-live games ignore all new perk effects',()=>{
  const g=game({pressureShell:1,huntersTally:1,skippingStone:1,bellDebt:1,saltCrust:2,secondTide:1,barnaclePlate:1,undercurrent:1,lodestone:1},'reed',false);
  g.player.hp=50; g.live.kills=20;
  const ordinary=shot(g); ordinary.bounced=true;
  assert.equal(damageMultiplier(g,enemy(g),ordinary),1);
  assert.equal(onPlayerHit(g,20),20); assert.equal(g.player.tideSpent,undefined);
  onDodgeEnd(g); assert.equal(g.zones.length,0);
  WEAPON_FIRE.reed(g,true,false); assert.equal(g.projectiles.at(-1)?.bounces,0);
  const guided=game({lodestone:1},'reed',false), straight=shot(guided); enemy(guided,500,260);
  advanceProjectiles(guided); assert.equal(Math.atan2(straight.vy,straight.vx),0);
  g.player.build!.perks={};
  const cooldown=applyReward(g,{type:'perk',perk:'barnaclePlate'});
  assert.equal(cooldown,'Barnacle Plate'); assert.equal(g.player.maxHp,100);
  const before=g.player.hp; applyReward(g,{type:'perk',perk:'bellDebt'}); assert.equal(g.player.hp,before+25);
});
