import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, spawnEnemy, stepActors } from '../src/crawler/simulation.ts';
import { advanceHookDisc, releaseHookDisc, turnHookDisc } from '../src/crawler/combat.ts';
import type { Build, Weapon } from '../src/crawler/content.ts';

const arena=(weapon:Weapon,forgeForm?:Build['forgeForm'],forgeTune?:Build['forgeTune'])=>{
  const g=createGame(1001);
  g.liveKit=g.tacticalKit=g.renewedKit=g.choreographedKit=g.hookDiskKit=g.relicKit=true;
  g.room='combat'; g.walls=[]; g.cheats.invulnerable=true;
  Object.assign(g.player,{x:280,y:220,angle:0,build:{weapon,perks:{},item:null,maxHp:100,forgeForm,forgeTune}});
  return g;
};
type Arena=ReturnType<typeof arena>;
const step=(g:Arena,fire=false,aimY=220)=>stepActors(g,{fire,aimX:590,aimY});
function ticks(g:Arena,limit:number,until:()=>boolean,fire=false){
  for(let i=0;i<limit&&!until();i++) step(g,fire);
  assert.ok(until(),'timed out on fixed ticks');
}

test('Wallringer hangs one bell and the second committed press rings it from the wall',()=>{
  const g=arena('echo','wallringer','longClapper');
  g.walls=[{x:380,y:100,w:16,h:240}];
  const enemy=spawnEnemy(g,{kind:'siltMortar',affix:null,x:345,y:277});
  enemy.stun=15; enemy.hp=enemy.maxHp=200;
  step(g,true);
  ticks(g,90,()=>g.projectiles[0]?.forgePhase==='hung',true);
  const bell=g.projectiles[0]; assert.ok(bell.x>370&&bell.x<380); assert.equal(bell.radius,108);
  for(let i=0;i<20;i++) step(g,true);
  assert.equal(enemy.hp,200); assert.equal(g.player.shots,1);
  step(g,false); step(g,true);
  assert.ok(g.player.attackReleaseTick);
  ticks(g,22,()=>!g.projectiles.includes(bell));
  assert.ok(enemy.hp<200); assert.equal(g.player.shots,1);
  assert.ok(g.events.some(e=>e.type==='forgeRecall'&&e.tag==='wallringer'));
});

test('Pendulum continues swinging while held, releases exactly one loaded bell, and Quick Clapper changes timing',()=>{
  const g=arena('echo','pendulum','quickClapper');
  for(let i=0;i<125;i++) step(g,true);
  assert.ok(g.player.charge>2); assert.equal(g.projectiles.length,0);
  step(g,false);
  assert.equal(g.player.charge,0); assert.equal(g.projectiles.length,1);
  assert.equal(g.projectiles[0].forgeForm,'pendulum'); assert.ok(Math.abs(g.projectiles[0].vy)>1);
  const slow=arena('echo','wallringer'), quick=arena('echo','wallringer','quickClapper');
  step(slow,true); step(quick,true);
  assert.ok(quick.player.attackReleaseTick!<slow.player.attackReleaseTick!);
});

test('Bank Kiln rolls on the floor, banks once, then shatters at its next collision',()=>{
  const g=arena('mortar','bankKiln','hardClay');
  g.walls=[{x:174,y:100,w:12,h:240},{x:381,y:100,w:12,h:240}];
  step(g,true);
  ticks(g,35,()=>g.projectiles.some(s=>s.forgePhase==='rolling'));
  const pot=g.projectiles[0];
  assert.ok(pot.damage>40);
  ticks(g,50,()=>pot.bounced);
  assert.ok(pot.vx<0); assert.equal(g.projectiles.includes(pot),true);
  ticks(g,70,()=>!g.projectiles.includes(pot));
  assert.ok(g.effects.some(e=>e.kind==='wake'&&e.x<212));
});

test('Cold Kiln lands intact; a fresh press cracks that wide pot without throwing a replacement',()=>{
  const g=arena('mortar','coldKiln','wideClay');
  step(g,true);
  ticks(g,75,()=>g.projectiles[0]?.forgePhase==='staged',true);
  const pot=g.projectiles[0]; assert.equal(pot.radius,53*1.24);
  assert.equal(g.zones.some(z=>z.kind==='flood'),false);
  step(g,false); step(g,true);
  ticks(g,30,()=>!g.projectiles.includes(pot));
  assert.ok(g.zones.some(z=>z.kind==='flood'&&z.x===pot.x));
  assert.equal(g.player.shots,1);
});

test('Wall Pin parks the same disk until a fresh click and Quick Catch catches from farther out',()=>{
  const g=arena('chakram','wallPin','quickCatch');
  g.walls=[{x:382,y:110,w:16,h:230}];
  step(g,true);
  ticks(g,75,()=>g.hookDisc?.forgePhase==='pinned',true);
  const d=g.hookDisc!;
  for(let i=0;i<30;i++) step(g,true);
  assert.equal(g.hookDisc,d); assert.equal(d.forgePhase,'pinned'); assert.equal(d.vx,0);
  step(g,false); step(g,true);
  assert.equal(d.phase,'return'); assert.equal(d.forgePhase,undefined);
  ticks(g,55,()=>!g.hookDisc);
  assert.equal(g.projectiles.length,0); assert.equal(g.player.shots,1);
  const event=g.events.find(e=>e.type==='discCatch')!;
  assert.ok(Math.hypot(event.x-g.player.x,event.y-g.player.y)>19);
});

test('Orbit Hitch gives the same returning disk one last swept dodge arc; Deep Hook bends it more',()=>{
  const g=arena('chakram','orbitHitch','deepHook'), base=arena('chakram','orbitHitch');
  const disc=releaseHookDisc(g,28,true), plain=releaseHookDisc(base,28,true);
  assert.ok(disc.curve!>plain.curve!);
  disc.x=g.player.x+76;
  turnHookDisc(g,disc);
  g.tick++; g.player.dodgeAt=g.tick; g.player.dodgeY=1;
  advanceHookDisc(g);
  assert.equal(g.hookDisc,disc); assert.equal(disc.forgePhase,'orbit');
  assert.ok(Math.abs(disc.vy)>Math.abs(disc.vx)); assert.equal(g.projectiles.length,0);
  for(let i=0;i<58&&g.hookDisc;i++) { g.tick++; g.player.dodgeAt=g.tick; advanceHookDisc(g); }
  assert.equal(g.hookDisc,undefined);
  assert.equal(g.events.filter(e=>e.type==='forgeRecall'&&e.tag==='orbitHitch').length,1);
});

test('legacy mode ignores forged build metadata',()=>{
  const g=arena('echo','pendulum','quickClapper');
  delete g.relicKit;
  step(g,true);
  ticks(g,35,()=>g.projectiles.length>0);
  assert.equal(g.projectiles[0].forgeForm,undefined);
});

