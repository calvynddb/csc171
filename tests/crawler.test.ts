import test from 'node:test';
import assert from 'node:assert/strict';
import { EXIT, makeRng, legalRoom, planStretch, requestKey } from '../src/crawler/planner.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { minimax, chooseChampionAction } from '../src/crawler/champion.ts';
import { createGame, step, restart, equipWeapon, spawnEnemy, planRequest, stateHash, DT, DODGE_COOLDOWN } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { addZone, advanceProjectiles, damageEnemy, hurtPlayer, spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import { distance, lineOfSight } from '../src/crawler/geometry.ts';
import { bossFor, MIN_TELEGRAPH, roomBudget, scaleFor } from '../src/crawler/difficulty.ts';
import { createLiveStats, EMPTY_PROFILE, foldRoom, tacticWeights } from '../src/crawler/profile.ts';
import { close, cover, mobile, walk } from '../src/crawler/bots.ts';
import { spawnBoss } from '../src/crawler/bosses.ts';

function enterCombat(seed=171, weapon:Weapon='reed'):Game {
  const game = createGame(seed,planStretch,{invulnerable:true});
  equipWeapon(game,weapon);
  Object.assign(game.player,EXIT);
  step(game);
  assert.equal(game.room,'combat');
  return game;
}

function sandbox():Game {
  const game = createGame();
  equipWeapon(game,'reed');
  game.room = 'combat'; game.walls = []; game.doorOpen = true;
  game.live = createLiveStats();
  return game;
}

function shot(game:Game, x:number, y:number, vx:number, vy:number, extra={}) {
  return spawnProjectile(game,{x,y,vx,vy,life:2,bounces:0,damage:10,owner:'player',source:'reed',motion:'shot',pierce:0,...extra});
}

test('P0 stretch adapter is deterministic, spends new budgets and freezes visited rooms', () => {
  const request:PlanRequest = {seed:171,runId:1,revision:0,depth:1,build:{weapon:'reed',perks:{},item:null,maxHp:100},profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0};
  const first = planStretch(request);
  assert.deepEqual(first,planStretch(request));
  assert.deepEqual(first.rooms.map(room => room.budget),[6,7,8]);
  assert.equal(first.offers.length,3);
  for (const room of first.rooms) assert.equal(legalRoom(room,request.build),true);
  const revised = planStretch({...request,revision:1,frozen:[first.rooms[0],null,null]});
  assert.deepEqual(revised.rooms[0],first.rooms[0]);
  assert.equal(requestKey({...request,build:{item:null,maxHp:100,perks:{},weapon:'reed'}}),requestKey(request));
  const expected = makeRng(171,'combat')(), decoration = makeRng(171,'decoration');
  for (let i=0; i<100; i++) decoration();
  assert.equal(makeRng(171,'combat')(),expected);
  for (const depth of [5,10,40]) {
    const deep = planStretch({...request,depth});
    for (const room of deep.rooms) assert.equal(legalRoom(room,request.build),true);
  }
});

test('minimax preserves the four-action regression through the new signature', () => {
  const table = {charge:{stand:6,dodge:-4},pulse:{stand:2,dodge:1}};
  assert.equal(minimax(table,['stand','dodge'],['charge','pulse']),'pulse');
  assert.equal(minimax(table,['stand'],['charge','pulse']),'charge');
  const snapshot = {distance:150,dodgeReady:true,dodgeLegal:true,lineOfSight:true,incomingShots:0,healthFraction:1,lastAction:null,cooldowns:{pulse:0,shield:0,charge:0,hold:0}};
  assert.equal(chooseChampionAction(snapshot),'pulse');
  assert.equal(chooseChampionAction({...snapshot,dodgeReady:false}),'charge');
});

test('landing controls equip, practice and complete three rooms, shrine, boss and depth 2', () => {
  const game = createGame(171,planStretch,{invulnerable:true});
  const seen = new Set<string>();
  let rewarded = false, practiced = false;
  for (let tick=0; tick<30000 && game.depth < 2; tick++) {
    seen.add(game.room === 'combat' ? `combat${game.slot}` : game.room);
    if (game.room === 'landing' && game.player.build && !practiced) {
      for (let i=0; i<60; i++) step(game,{fire:true,aimX:400,aimY:150});
      assert.ok(game.bellHits > 0);
      practiced = true;
    }
    if (game.room === 'shrine' && game.shrineUsed) rewarded = true;
    step(game,mobile(game));
  }
  assert.equal(game.status,'playing');
  assert.equal(game.depth,2,`Stuck in ${game.room} with ${game.enemies.length} enemies and boss ${game.boss?.hp}`);
  assert.ok(rewarded);
  assert.deepEqual([...seen],['landing','combat0','combat1','shrine','combat2','boss']);
  assert.equal(game.rooms.filter(room => room.depth === 1 && room.cleared).length,3);
  assert.ok(game.profile.rooms >= 3);
  assert.ok(game.kills > 0);
  assert.equal(game.room,'combat'); assert.equal(game.slot,0);
});

test('3000 seeded input ticks replay with identical state hashes', () => {
  function replay() {
    const game = enterCombat(19), random = makeRng(71,'inputs');
    for (let tick=0; tick<3000; tick++) step(game,{moveX:random()*2-1,moveY:random()*2-1,aimX:40+random()*720,aimY:40+random()*368,
      fire:random()<0.8,dodge:random()<0.025,interact:random()<0.01,item:random()<0.01});
    return stateHash(game);
  }
  assert.equal(replay(),replay());
});

test('difficulty curves are monotone and telegraphs respect the depth-40 floor', () => {
  for (let depth=1; depth<40; depth++) {
    const a = scaleFor(depth), b = scaleFor(depth+1);
    for (const key of ['hp','damage','speed','affixShare'] as const) assert.ok(b[key] >= a[key]);
    for (const key of ['telegraph','recover'] as const) assert.ok(b[key] <= a[key]);
    for (const slot of [0,1,2] as const) assert.ok(roomBudget(depth+1,slot) >= roomBudget(depth,slot));
  }
  assert.deepEqual([roomBudget(5,0),roomBudget(10,0)],[14,25]);
  assert.deepEqual([bossFor(1),bossFor(2),bossFor(3),bossFor(4)],['keeper','matron','choir','keeper']);
  const game = sandbox(); game.depth = 40;
  Object.assign(game.player,{x:400,y:300,invulnerable:0});
  const enemy = spawnEnemy(game,{kind:'swarmling',affix:null,x:400,y:250});
  enemy.phase = 'idle'; enemy.timer = 0; step(game);
  assert.equal(enemy.phase,'telegraph'); assert.ok(enemy.timer >= MIN_TELEGRAPH);
});

test('close and cover bots produce their observed profile signatures', () => {
  const game = enterCombat();
  for (let i=0; i<12000 && !game.doorOpen; i++) step(game,close(game));
  assert.ok(game.doorOpen); assert.ok(game.profile.range.close > 0.6,JSON.stringify(game.profile.range));
  const bank = enterCombat(171,'echo');
  for (let i=0; i<12000 && !bank.doorOpen; i++) step(bank,cover(bank));
  const share = bank.doorOpen ? bank.profile.coverShare ?? 0 : bank.live.coverShots/Math.max(1,bank.live.coverOpportunities);
  assert.ok(share > 0.4,String(share));
  assert.equal(tacticWeights(EMPTY_PROFILE,{weapon:'echo',perks:{},item:null,maxHp:100}).bank,WEAPONS.echo.prior.bank);
});

test('reveal time permits no enemy damage', () => {
  const game = enterCombat(); game.cheats.invulnerable = false; game.player.invulnerable = 0;
  const hp = game.player.hp;
  for (let i=0; i<50; i++) step(game);
  assert.equal(game.player.hp,hp); assert.ok(game.enemies.every(enemy => enemy.phase === 'reveal'));
});

test('reinforcements choose distant pads, reveal and keep no more than nine alive', () => {
  const game = sandbox(); game.doorOpen = false;
  const spawns = Array.from({length:10},(_,i) => ({kind:'mudskipper' as const,affix:null,x:100+i*60,y:100}));
  const plan:RoomPlan = {shell:'court',cover:0,walls:[],waves:[{trigger:'entry',at:0,spawns,altPads:[{x:400,y:340},{x:150,y:100},{x:650,y:100}]}],budget:10,target:0.1,opportunity:'',counters:[],predictedLoss:0.1,score:0,fallback:false};
  game.plan = plan; step(game); assert.equal(game.enemies.length,9);
  damageEnemy(game,game.enemies[0],1000,null); step(game);
  assert.equal(game.enemies.length,9);
  const reinforcement = game.enemies[game.enemies.length-1];
  assert.ok(distance(reinforcement,game.player) >= 180); assert.equal(reinforcement.phase,'reveal');
  assert.ok(reinforcement.timer >= 0.9); assert.ok(game.events.some(event => event.type === 'wave'));
});

test('swept wall and corner rebounds consume exactly one bounce', () => {
  const game = sandbox();
  let projectile = shot(game,770,300,600,0,{bounces:1}); advanceProjectiles(game);
  assert.equal(projectile.vx,-600); assert.equal(projectile.bounces,0); assert.ok(projectile.bounced);
  game.projectiles = [];
  projectile = shot(game,770,418,600,600,{bounces:1}); advanceProjectiles(game);
  assert.equal(projectile.vx,-600); assert.equal(projectile.vy,-600); assert.equal(projectile.bounces,0);
  game.projectiles = []; shot(game,770,300,600,0); advanceProjectiles(game);
  assert.equal(game.projectiles.length,0);
  game.walls = [{x:200,y:100,w:20,h:200}]; Object.assign(game.player,{x:188,y:150});
  game.player.build!.weapon = 'echo'; step(game,{aimX:300,aimY:150,fire:true}); step(game);
  assert.ok(game.projectiles[0].vx < 0);
});

test('pierce hits each actor once and lob ignores walls with a flight marker', () => {
  const game = sandbox();
  const a = spawnEnemy(game,{kind:'mudskipper',affix:null,x:200,y:200}), b = spawnEnemy(game,{kind:'mudskipper',affix:null,x:280,y:200});
  shot(game,100,200,900,0,{motion:'pierce',life:1});
  for (let i=0; i<15; i++) advanceProjectiles(game);
  assert.equal(a.hp,24); assert.equal(b.hp,24);
  game.projectiles = []; game.walls = [{x:150,y:100,w:20,h:200}];
  const lob = shot(game,100,200,0,0,{motion:'lob',tx:200,ty:200,flight:0.6,radius:48,damage:20});
  assert.equal(game.zones[0].kind,'mark');
  for (let i=0; i<36; i++) advanceProjectiles(game);
  assert.equal(lob.life,0); assert.equal(a.hp,4); assert.equal(b.hp,24);
});

test('boomerang resets hit ids on return and survives a frontal block', () => {
  const game = sandbox(); Object.assign(game.player,{x:100,y:220});
  const enemy = spawnEnemy(game,{kind:'mudskipper',affix:null,x:200,y:220});
  shot(game,100,220,400,0,{motion:'boomerang',life:1.3});
  for (let i=0; i<78; i++) advanceProjectiles(game);
  assert.equal(enemy.hp,14);
  game.enemies = []; game.projectiles = [];
  const warden = spawnEnemy(game,{kind:'warden',affix:null,x:180,y:220}); warden.angle = Math.PI;
  const guarded = shot(game,100,220,400,0,{motion:'boomerang',life:1.3});
  for (let i=0; i<20; i++) advanceProjectiles(game);
  assert.ok(guarded.life > 0); assert.equal(warden.hp,70);
});

test('boss body contacts keep stable identities and receive distant lob and zone damage', () => {
  const game = sandbox();
  game.boss = spawnBoss('choir',1);
  game.boss.x = 650; game.boss.y = 100;
  game.boss.bodies = [{x:200,y:200,hp:180},{x:260,y:200,hp:180}];
  shot(game,100,200,900,0,{motion:'pierce',life:1});
  for (let i=0; i<7; i++) advanceProjectiles(game);
  assert.equal(game.boss.hp,530);
  game.boss.bodies[0].hp = 0;
  for (let i=0; i<5; i++) advanceProjectiles(game);
  assert.equal(game.boss.hp,520,'Removing body 0 must not hide body 1 behind its previous hit id');
  game.projectiles = [];
  shot(game,100,200,0,0,{motion:'lob',tx:260,ty:200,flight:0.6,radius:30,damage:20});
  for (let i=0; i<36; i++) advanceProjectiles(game);
  assert.equal(game.boss.hp,500);
  const hits = game.live.hitShots.size;
  addZone(game,{kind:'mine',x:260,y:200,r:50,life:3,maxLife:3,owner:'player',slow:0,dps:0,blocksSight:false,armIn:0});
  tickZones(game);
  assert.equal(game.boss.hp,460);
  assert.equal(game.live.hitShots.size,hits,'Zone contacts must not count as weapon accuracy');
});

test('smoke blocks sight, zones preserve DPS and nets slow movement and dodge distance', () => {
  const game = sandbox(); Object.assign(game.player,{x:400,y:300,invulnerable:0});
  const smoke = addZone(game,{kind:'smoke',x:400,y:220,r:70,life:3,maxLife:3,owner:'player',slow:0,dps:0,blocksSight:true,armIn:0});
  assert.equal(lineOfSight({x:400,y:100},game.player,[],[smoke]),false); game.zones = [];
  addZone(game,{kind:'flood',x:400,y:300,r:200,life:2,maxLife:2,owner:'enemy',slow:0.3,dps:12,blocksSight:false,armIn:0});
  for (let i=0; i<60; i++) tickZones(game);
  assert.ok(Math.abs(game.player.hp-88) < 1e-8); game.zones = [];
  addZone(game,{kind:'net',x:400,y:300,r:200,life:3,maxLife:3,owner:'enemy',slow:0.45,dps:0,blocksSight:false,armIn:0});
  step(game,{moveX:1}); assert.ok(Math.abs(game.player.x-400-166*DT*0.55) < 1e-8);
  const x = game.player.x; step(game,{moveX:1,dodge:true}); assert.ok(Math.abs(game.player.x-x-510*DT*0.5) < 1e-8);
  const netted = sandbox(), free = sandbox();
  Object.assign(netted.player,{x:400,y:300}); Object.assign(free.player,{x:400,y:300});
  addZone(netted,{kind:'net',x:400,y:300,r:0,w:30,h:300,life:3,maxLife:3,owner:'enemy',slow:0.45,dps:0,blocksSight:false,armIn:0});
  step(netted,{moveX:1,dodge:true}); step(free,{moveX:1,dodge:true});
  while (free.player.dodgeTime > 0) { step(netted); step(free); }
  assert.ok(Math.abs((netted.player.x-400)*2-(free.player.x-400)) < 1e-8,'A dodge launched within a narrow net keeps its reduced distance');
});

test('dodge cooldown and pause preserve fixed-step control', () => {
  const game = createGame(); step(game,{dodge:true,moveX:1}); assert.equal(game.player.dodgeCooldown,DODGE_COOLDOWN);
  for (let i=0; i<15; i++) step(game);
  assert.equal(game.player.dodgeTime,0); step(game,{dodge:true,moveX:-1}); assert.equal(game.player.dodgeTime,0);
  const time = game.time; step(game,{pause:true});
  for (let i=0; i<60; i++) step(game,{fire:true,moveY:1});
  assert.equal(game.time,time); step(game,{pause:true});
  for (let i=0; i<100; i++) step(game);
  assert.equal(game.player.dodgeCooldown,0);
});

test('ported perks, active items and lance release use the public hooks', () => {
  const game = sandbox(); game.player.build!.perks = {secondEcho:1,quickRecovery:2};
  step(game,{fire:true}); assert.equal(game.projectiles[0].bounces,1);
  assert.ok(Math.abs(game.player.shotCooldown-0.12*0.72**2) < 1e-9);
  game.player.build!.item = 'smokeLantern'; step(game,{item:true}); assert.equal(game.player.itemCooldown,12);
  assert.ok(game.zones.some(zone => zone.kind === 'smoke'));
  game.player.build!.weapon = 'lance'; game.player.shotCooldown = 0; game.projectiles = [];
  for (let i=0; i<20; i++) step(game,{fire:true});
  assert.equal(game.projectiles.length,0); assert.ok(game.player.charge > 0);
  step(game,{fire:false}); assert.equal(game.projectiles.length,1); assert.equal(game.player.charge,0);
});

test('player damage has 0.4 second invulnerability and clears heal six before replanning', () => {
  const game = enterCombat(); game.cheats.invulnerable = false; game.player.invulnerable = 0;
  assert.equal(hurtPlayer(game,12,'mudskipper'),true); assert.equal(game.player.invulnerable,0.4);
  assert.equal(hurtPlayer(game,12,'caster'),false); game.cheats.invulnerable = true;
  const current = game.plan;
  for (const enemy of game.enemies) damageEnemy(game,enemy,1000,null);
  // Later waves arrive as earlier ones fall.
  for (let i=0; i<2000 && !game.doorOpen; i++) { step(game); for (const enemy of game.enemies) damageEnemy(game,enemy,1000,null); }
  assert.ok(game.doorOpen); assert.equal(game.player.hp,94); assert.equal(game.rooms[0].observed,0.12);
  assert.equal(game.stretch!.rooms[0],current);
  assert.equal(game.stretch!.key,requestKey(planRequest(game)!));
});

test('death restart clears commitments and returns immediate landing control', () => {
  const game = createGame();
  for (let tick=0; tick<300 && !game.player.build; tick++) step(game,walk(game));
  assert.ok(game.player.build); game.player.hp = 0; step(game); assert.equal(game.status,'dead');
  const runId = game.runId; restart(game);
  assert.equal(game.room,'landing'); assert.equal(game.status,'playing'); assert.equal(game.player.build,null);
  assert.equal(game.player.hp,100); assert.equal(game.runId,runId+1); assert.equal(game.stretch,null);
  assert.equal(game.profile.rooms,0); assert.deepEqual(game.rooms,[]);
  const x = game.player.x; step(game,{moveX:1}); assert.ok(game.player.x > x);
});
