import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES, ITEMS, WEAPONS } from '../src/crawler/content.ts';
import type { Affix, Item, Kind, Weapon } from '../src/crawler/content.ts';
import { DT, DODGE_COOLDOWN, SHRINE_POINTS, createGame, spawnEnemy, step } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { addZone, advanceProjectiles, damageEnemy, hurtPlayer, spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import type { Projectile } from '../src/crawler/combat.ts';
import { damageMultiplier, onDodgeEnd, WEAPON_FIRE } from '../src/crawler/arsenal.ts';
import { ENEMY_AI } from '../src/crawler/enemies.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { MIN_REVEAL, MIN_TELEGRAPH, scaleFor } from '../src/crawler/difficulty.ts';
import { distance, lineOfSight } from '../src/crawler/geometry.ts';
import { createLiveStats, EMPTY_PROFILE, foldRoom, recordTick } from '../src/crawler/profile.ts';

function sandbox(weapon:Weapon='reed', depth=1):Game {
  const game = createGame();
  game.room = 'combat';
  game.depth = depth;
  game.walls = [];
  game.doorOpen = true;
  Object.assign(game.player,{x:470,y:220,angle:Math.PI,build:{weapon,perks:{},item:null,maxHp:100}});
  return game;
}

function target(game:Game, kind:Kind, x=250, y=220, affix:Affix|null=null) {
  return spawnEnemy(game,{kind,x,y,affix});
}

function projectile(game:Game, extra:Partial<Projectile>={}) {
  return spawnProjectile(game,{
    x:game.player.x,y:game.player.y,vx:-580,vy:0,life:1.2,bounces:0,damage:7,
    owner:'player',source:'reed',motion:'shot',pierce:0,...extra,
  });
}

function fly(game:Game, ticks:number) {
  for (let i=0;i<ticks;i++) advanceProjectiles(game);
}

function closeTo(actual:number, expected:number) {
  assert.ok(Math.abs(actual-expected) < 1e-8,`Expected ${expected}, got ${actual}`);
}

test('endless room accuracy retires spent shots and counts multi-hit shots once', () => {
  const game = sandbox('lance');
  game.live = createLiveStats(true);
  const dummies = [410,330].map(x => target(game,'siltMortar',x));
  for (let i=0; i<512; i++) {
    game.events = [];
    const shot = projectile(game,{motion:'pierce'});
    for (const dummy of dummies) {
      damageEnemy(game,dummy,1,shot);
      dummy.hp = dummy.maxHp;
    }
    projectile(game); // A miss also contributes to the denominator.
    recordTick(game,{});
    assert.equal(game.live.hitShots.size,1);
    game.events = [];
    game.projectiles = [];
    recordTick(game,{});
    assert.equal(game.live.hitShots.size,0);
  }
  assert.equal(game.live.expiredHitShots,512);
  assert.equal(foldRoom(EMPTY_PROFILE,game.live,100).accuracy,0.5);
});

const positions:Partial<Record<Kind,number>> = {
  mudskipper:275,warden:425,caster:195,lamprey:360,acolyte:390,
  diver:300,siltMortar:180,mirrorCrab:425,netWeaver:255,swarmling:435,
};
for (const depth of [1,10]) {
  for (const kind of Object.keys(positions) as Kind[]) {
    test(`${kind} at depth ${depth} observes the full reveal and telegraph`, () => {
      const game = sandbox('reed',depth);
      target(game,kind,positions[kind]);
      const warning = Math.max(MIN_TELEGRAPH,ENEMIES[kind].telegraph*scaleFor(depth).telegraph);
      let telegraphTick = Infinity, hitTick = Infinity;
      for (let i=0;i<900;i++) {
        step(game);
        if (game.events.some(event => event.type === 'telegraph' && event.tag === kind)) {
          telegraphTick = Math.min(telegraphTick,game.tick);
        }
        if (game.player.hp < 100) { hitTick = game.tick; break; }
      }
      assert.ok(Number.isFinite(telegraphTick),`${kind} did not show a warning`);
      assert.ok(telegraphTick >= Math.round(MIN_REVEAL/DT));
      if (ENEMIES[kind].damage === 0) {
        assert.equal(hitTick,Infinity);
      } else {
        assert.ok(Number.isFinite(hitTick),`${kind} did not punish standing still`);
        assert.ok(hitTick > Math.round(MIN_REVEAL/DT)+Math.floor(warning/DT+1e-8));
        assert.ok(hitTick-telegraphTick >= Math.floor(warning/DT+1e-8));
      }
    });
  }
}

test('lance charges before release, pierces three enemies, and taps for 12', () => {
  const game = sandbox('lance');
  const dummies = [410,330,250].map(x => target(game,'siltMortar',x));
  for (let i=0;i<45;i++) step(game,{fire:true});
  assert.equal(game.projectiles.length,0);
  step(game);
  assert.equal(game.projectiles[0].motion,'pierce');
  assert.equal(game.projectiles[0].damage,55);
  fly(game,20);
  assert.ok(dummies.every(enemy => enemy.hp === 0));

  const tap = sandbox('lance');
  const front = target(tap,'siltMortar',410), back = target(tap,'siltMortar',335);
  step(tap,{fire:true});
  step(tap);
  assert.equal(tap.projectiles[0].damage,12);
  fly(tap,20);
  assert.equal(front.hp,32);
  assert.equal(back.hp,44);
});

test('mortar lobs over cover, arms outside 90 pixels, and refuses an aim with insufficient range', () => {
  const game = sandbox('mortar');
  const far = target(game,'warden',210), near = target(game,'mudskipper',405);
  game.walls = [{x:320,y:130,w:25,h:180}];
  WEAPON_FIRE.mortar(game,true,false);
  assert.equal(game.zones[0].kind,'mark');
  assert.equal(game.projectiles[0].flight,0.6);
  fly(game,35);
  assert.equal(far.hp,70);
  fly(game,1);
  assert.equal(far.hp,40);
  assert.equal(near.hp,34);
  game.player.x = 96;
  game.player.shotCooldown = 0;
  WEAPON_FIRE.mortar(game,true,false);
  assert.equal(game.projectiles.length,0);
  assert.equal(game.player.shotCooldown,0);

  const edge = sandbox('mortar');
  edge.player.x = 145;
  const unarmed = target(edge,'mudskipper',80), armed = target(edge,'mudskipper',49);
  WEAPON_FIRE.mortar(edge,true,false);
  assert.equal(edge.projectiles.length,1);
  fly(edge,36);
  assert.equal(unarmed.hp,34);
  assert.equal(armed.hp,4);
});

test('chakram hits on each pass and cannot be fired while in flight', () => {
  const game = sandbox('chakram');
  const dummy = target(game,'siltMortar',350);
  WEAPON_FIRE.chakram(game,true,false);
  const blade = game.projectiles[0];
  fly(game,39);
  closeTo(distance(game.player,blade),260);
  assert.equal(dummy.hp,30);
  game.player.shotCooldown = 0;
  WEAPON_FIRE.chakram(game,true,false);
  assert.deepEqual(game.projectiles,[blade]);
  fly(game,45);
  assert.equal(dummy.hp,16);
  assert.equal(game.projectiles.length,0);
});

test('tactical mortar aims its landing over cover at the cursor', () => {
  const game = sandbox('mortar');
  game.liveKit = game.tacticalKit = true;
  game.walls = [{x:365,y:130,w:20,h:180}];
  step(game,{fire:true,aimX:310,aimY:220});
  const shell = game.projectiles.find(shot => shot.source === 'mortar');
  assert.ok(shell?.tx !== undefined && shell.ty !== undefined);
  closeTo(shell.tx,310);
  closeTo(shell.ty,220);
});

test('a deliberate Echo bank drops a target that survives a direct hit', () => {
  for (const bank of [false,true]) {
    const game = sandbox('echo');
    game.liveKit = game.tacticalKit = true;
    game.walls = [{x:570,y:100,w:20,h:240}];
    game.player.angle = bank ? 0 : Math.PI;
    const dummy = target(game,'siltMortar',350);
    WEAPON_FIRE.echo(game,true,false);
    fly(game,100);
    if (bank) {
      assert.equal(dummy.hp,0);
      assert.ok(game.live.bouncedDamage>0);
    } else assert.equal(dummy.hp,dummy.maxHp-34);
  }
});

test('catching a tactical chakram clears recovery while throwing into a wall does not', () => {
  for (const blocked of [false,true]) {
    const game = sandbox('chakram');
    game.liveKit = game.tacticalKit = true;
    if (blocked) game.walls = [{x:350,y:140,w:25,h:160}];
    step(game,{fire:true,aimX:210,aimY:220});
    for (let tick=0; tick<82; tick++) step(game,{});
    assert.equal(game.projectiles.length,0);
    if (blocked) assert.ok(game.player.shotCooldown>0);
    else assert.equal(game.player.shotCooldown,0);
  }
});

test('mirror crab warns before returning half damage, and its rear takes a reed shot', () => {
  const game = sandbox();
  const crab = target(game,'mirrorCrab',380);
  crab.phase = 'idle';
  crab.angle = 0;
  projectile(game);
  fly(game,10);
  assert.equal(crab.hp,60);
  assert.equal(game.player.hp,100);
  assert.ok(game.events.some(event => event.type === 'reflect'));
  assert.ok(game.events.some(event => event.type === 'telegraph'));
  for (let i=0;i<Math.ceil(ENEMIES.mirrorCrab.telegraph/DT)-1;i++) step(game);
  assert.equal(game.player.hp,100);
  for (let i=0;i<35 && game.player.hp === 100;i++) step(game);
  assert.equal(game.player.hp,96.5);

  crab.angle = 0;
  projectile(game,{x:310,vx:580});
  fly(game,12);
  assert.equal(crab.hp,53);
});

test('deflecting stops bounced Echo and takes full damage from a direct shot', () => {
  const game = sandbox('echo');
  const enemy = target(game,'mudskipper',370,220,'deflecting');
  const shot = projectile(game,{source:'echo',damage:22});
  shot.bounced = true;
  fly(game,12);
  assert.equal(enemy.hp,34);
  projectile(game,{source:'echo',damage:22});
  fly(game,12);
  assert.equal(enemy.hp,12);
});

test('submerged diver ignores shots and during exposure takes 1.5× damage', () => {
  const game = sandbox();
  const diver = target(game,'diver',370);
  diver.phase = 'submerged';
  projectile(game);
  fly(game,12);
  assert.equal(diver.hp,38);
  game.projectiles = [];
  diver.phase = 'recover';
  projectile(game);
  fly(game,12);
  assert.equal(diver.hp,27.5);
});

test('net weaver warns before arming the slow that halves the full dodge distance', () => {
  const game = sandbox(), free = sandbox();
  target(game,'netWeaver',255);
  for (let i=0;i<360 && !game.zones.some(zone => zone.kind === 'net');i++) step(game);
  const net = game.zones.find(zone => zone.kind === 'net');
  assert.ok(net);
  assert.ok(net.armIn >= ENEMIES.netWeaver.telegraph-DT);
  assert.ok([net.w,net.h].includes(30));
  assert.ok([net.w,net.h].includes(300));
  while (net.armIn > 0) step(game);
  const before = game.player.y;
  step(game,{moveY:1,dodge:true});
  step(free,{moveY:1,dodge:true});
  while (free.player.dodgeTime > 0) { step(game); step(free); }
  closeTo(2*(game.player.y-before),free.player.y-220);
});

test('living acolyte reduces allied damage by 20%, adds front guard, and dies with its aura', () => {
  const game = sandbox();
  const ally = target(game,'mudskipper',370);
  const acolyte = target(game,'acolyte',370,260);
  ally.angle = 0;
  acolyte.phase = 'idle';
  const front = projectile(game), rear = projectile(game,{vx:580});
  assert.equal(ENEMY_AI.mudskipper.onShot?.(game,ally,front),'block');
  damageEnemy(game,ally,10,rear);
  assert.equal(ally.hp,26);
  damageEnemy(game,acolyte,100,null);
  damageEnemy(game,ally,10,rear);
  assert.equal(ally.hp,16);
  assert.equal(ENEMY_AI.mudskipper.onShot?.(game,ally,front),'hit');
});

test('vengeful ring warns for at least half a second and can be escaped', () => {
  for (const dodge of [false,true]) {
    const game = sandbox();
    const enemy = target(game,'mudskipper',430,220,'vengeful');
    damageEnemy(game,enemy,100,null);
    assert.ok(game.events.some(event => event.type === 'telegraph' && event.tag === 'vengeful'));
    for (let i=0;i<29;i++) step(game,dodge ? {moveX:1,dodge:i === 18} : {});
    assert.equal(game.player.hp,100);
    for (let i=0;i<5;i++) step(game);
    assert.equal(game.player.hp,dodge ? 100 : 88);
  }
});

test('silt mortar punishes cover camping but a lateral escape leaves the marker', () => {
  for (const strafe of [false,true]) {
    const game = sandbox('reed',10);
    game.walls = [{x:300,y:140,w:28,h:160}];
    const mortar = target(game,'siltMortar',210);
    assert.equal(lineOfSight(mortar,game.player,game.walls),false);
    for (let i=0;i<300 && !game.zones.some(zone => zone.kind === 'mark');i++) step(game);
    assert.ok(game.zones.some(zone => zone.kind === 'mark' && zone.owner === 'enemy'));
    for (let i=0;i<Math.ceil(ENEMIES.siltMortar.telegraph/DT)+1;i++) step(game,strafe ? {moveY:1} : {});
    closeTo(game.player.hp,strafe ? 100 : 100-16*scaleFor(10).damage);
  }
});

test('mudskipper threatens the edge of its lunge range and commits to a sidesteppable lane', () => {
  for (const strafe of [false,true]) {
    const game = sandbox();
    const enemy = target(game,'mudskipper',275);
    while (enemy.phase !== 'telegraph') step(game);
    const aim = {x:enemy.aimX,y:enemy.aimY};
    for (let i=0;i<70;i++) step(game,strafe && i < 28 ? {moveY:1} : {});
    assert.deepEqual({x:enemy.aimX,y:enemy.aimY},aim);
    assert.equal(game.player.hp,strafe ? 100 : 86);
  }
});

test('armored blocks the front only, and swift trades 20% health for 35% more movement', () => {
  const game = sandbox();
  const guard = target(game,'mudskipper',370,220,'armored');
  guard.angle = 0;
  assert.equal(ENEMY_AI.mudskipper.onShot?.(game,guard,projectile(game)),'block');
  assert.equal(ENEMY_AI.mudskipper.onShot?.(game,guard,projectile(game,{vx:580})),'hit');
  assert.equal(ENEMY_AI.mudskipper.onShot?.(game,guard,projectile(game,{motion:'lob'})),'hit');

  for (const affix of [null,'swift'] as const) {
    const runner = target(game,'mudskipper',210,220,affix);
    runner.phase = 'idle';
    runner.timer = 0.2;
    ENEMY_AI.mudskipper.update(game,runner);
    closeTo(runner.x-210,ENEMIES.mudskipper.speed*DT*(affix ? 1.35 : 1));
    closeTo(runner.hp,ENEMIES.mudskipper.hp*(affix ? 0.8 : 1));
  }
});

test('swarmling packs and splitting children reveal individually within the living cap', () => {
  const game = sandbox();
  target(game,'swarmling',250);
  const splitter = target(game,'warden',370,220,'splitting');
  const fillers = Array.from({length:5},(_,i) => target(game,'caster',100+i*110,90));
  step(game);
  assert.equal(game.enemies.filter(enemy => enemy.kind === 'swarmling').length,3);
  const packmates = game.enemies.filter(enemy => enemy.kind === 'swarmling' && enemy.born > 0);
  for (let i=1;i<Math.round(MIN_REVEAL/DT);i++) {
    step(game);
    assert.ok(packmates.every(enemy => enemy.phase === 'reveal'));
  }
  damageEnemy(game,fillers[0],100,null);
  damageEnemy(game,splitter,100,null);
  const living = game.enemies.filter(enemy => enemy.hp > 0);
  assert.equal(living.length,9);
  const children = living.filter(enemy => enemy.kind === 'swarmling' && distance(enemy,splitter) < 40);
  assert.equal(children.length,2);
  assert.ok(children.every(enemy => enemy.phase === 'reveal' && enemy.timer >= MIN_REVEAL));
});

test('second echo, quick recovery, heavy shell and piercing modify real weapon fire', () => {
  const game = sandbox();
  Object.assign(game.player.build!.perks,{secondEcho:1,quickRecovery:2,heavyShell:1,piercing:1});
  const a = target(game,'siltMortar',415), b = target(game,'siltMortar',340), c = target(game,'siltMortar',265);
  WEAPON_FIRE.reed(game,true,false);
  assert.equal(game.projectiles[0].bounces,1);
  closeTo(game.projectiles[0].damage,7*1.15);
  closeTo(game.player.shotCooldown,WEAPONS.reed.cooldown*0.72**2);
  fly(game,26);
  closeTo(a.hp,44-7*1.15);
  closeTo(b.hp,44-7*1.15);
  assert.equal(c.hp,44);
  game.player.shotCooldown = 0;
  WEAPON_FIRE.fan(game,true,false);
  assert.equal(game.projectiles.length,7);
  assert.ok(game.projectiles.every(shot => shot.damage === 10));
});

test('wake step pulses for 14 at dodge end and leaves anchored and submerged enemies alone', () => {
  const game = sandbox();
  game.player.build!.perks.wakeStep = 1;
  const a = target(game,'mudskipper',550,260), anchored = target(game,'mudskipper',550,267,'anchored');
  const diver = target(game,'diver',550,253);
  diver.phase = 'submerged';
  diver.timer = 2;
  step(game,{moveX:1,dodge:true});
  assert.equal(a.hp,34);
  while (game.player.dodgeTime > 0) step(game);
  assert.equal(a.hp,20);
  assert.equal(anchored.hp,34);
  assert.equal(diver.hp,38);
  assert.ok(game.effects.some(effect => effect.kind === 'wake' && effect.radius === 74));
  const direct = projectile(game);
  assert.equal(damageMultiplier(game,anchored,direct),1.15);
  direct.bounced = true;
  assert.equal(damageMultiplier(game,anchored,direct),1);
});

test('undertow reduces dodge cooldown by 35%, and brine skin absorbs one hit per room', () => {
  const game = sandbox();
  Object.assign(game.player.build!.perks,{undertow:1,brineSkin:1});
  step(game,{dodge:true,moveY:1});
  closeTo(game.player.dodgeCooldown,DODGE_COOLDOWN*0.65);
  while (game.player.dodgeTime > 0) step(game);
  assert.equal(hurtPlayer(game,12,'mudskipper'),false);
  assert.equal(game.player.hp,100);
  assert.equal(hurtPlayer(game,12,'mudskipper'),true);
  assert.equal(game.player.hp,88);
  game.live = sandbox().live;
  game.player.invulnerable = 0;
  assert.equal(hurtPlayer(game,12,'mudskipper'),false);
});

test('lantern heart increases maximum health by 25 at the shrine', () => {
  const game = sandbox();
  const room:RoomPlan = {shell:'court',cover:0,walls:[],waves:[],budget:0,target:0,opportunity:'',counters:[],predictedLoss:0,score:0,fallback:false};
  game.room = 'shrine';
  game.doorOpen = false;
  game.stretch = {key:'shrine',depth:1,revision:0,rooms:[room,room,room],offers:[
    {type:'perk',perk:'lanternHeart'},{type:'heart'},{type:'item',item:'anchorMine'},
  ],energy:0,proposals:0,legalProposals:0,fallback:false};
  game.planner = () => game.stretch!;
  Object.assign(game.player,SHRINE_POINTS[0],{hp:60});
  step(game,{interact:true});
  assert.equal(game.player.build!.perks.lanternHeart,1);
  assert.equal(game.player.build!.maxHp,125);
  assert.equal(game.player.maxHp,125);
  assert.equal(game.player.hp,91.25);
});

test('riptide, still water, and echo mark respect their distance, time and damage bonuses', () => {
  const game = sandbox();
  const near = target(game,'warden',250), far = target(game,'warden',249);
  const shot = projectile(game);
  Object.assign(game.player.build!.perks,{riptide:1,stillWater:1});
  game.player.still = 0.49;
  assert.equal(damageMultiplier(game,near,shot),1);
  assert.equal(damageMultiplier(game,far,shot),1.25);
  game.player.still = 0.5;
  assert.equal(damageMultiplier(game,near,shot),1.3);
  game.player.build!.perks = {echoMark:1};
  damageEnemy(game,near,10,shot);
  assert.equal(near.hp,60);
  assert.equal(near.marked,3);
  damageEnemy(game,near,10,shot);
  assert.equal(near.hp,48);
  for (let i=0;i<181;i++) ENEMY_AI[near.kind].update(game,near);
  assert.equal(near.marked,0);
});

test('bell toll stuns on projectile six even after seven is fired, and anchored resists', () => {
  for (const affix of [null,'anchored'] as const) {
    const game = sandbox();
    game.player.build!.perks.bellToll = 1;
    const enemy = target(game,'siltMortar',360,220,affix);
    for (let i=1;i<=7;i++) {
      game.player.shotCooldown = 0;
      WEAPON_FIRE.reed(game,true,false);
      const shot = game.projectiles.pop()!;
      if (i === 5) {
        damageEnemy(game,enemy,shot.damage,shot);
        assert.equal(enemy.stun,0);
      }
      if (i === 6) game.projectiles.push(shot);
    }
    fly(game,16);
    assert.equal(enemy.stun,affix ? 0 : 0.4);
  }
});

function use(game:Game, item:Item) {
  game.player.build!.item = item;
  step(game,{item:true});
}

test('smoke lantern blocks sight within its 70-radius cloud for 3 seconds', () => {
  const game = sandbox();
  use(game,'smokeLantern');
  const smoke = game.zones[0];
  assert.equal(smoke.r,70);
  assert.equal(smoke.maxLife,3);
  assert.equal(game.player.itemCooldown,ITEMS.smokeLantern.cooldown);
  assert.equal(lineOfSight({x:200,y:220},game.player,game.walls,game.zones),false);
  for (let i=0;i<180;i++) tickZones(game);
  assert.equal(lineOfSight({x:200,y:220},game.player,game.walls,game.zones),true);
});

test('tide ward blocks projectiles for 1.5 seconds', () => {
  const game = sandbox();
  use(game,'tideWard');
  assert.equal(game.zones[0].maxLife,1.5);
  assert.equal(game.player.itemCooldown,14);
  const shoot = () => projectile(game,{x:440,vx:360,damage:12,owner:'enemy',source:'caster'});
  shoot(); fly(game,8);
  assert.equal(game.player.hp,100);
  for (let i=0;i<90;i++) tickZones(game);
  shoot(); fly(game,8);
  assert.equal(game.player.hp,88);
});

test('anchor mine arms after half a second and deals 40 in its 50-radius area', () => {
  const game = sandbox();
  const inRange = target(game,'warden',510), outOfRange = target(game,'siltMortar',525);
  use(game,'anchorMine');
  assert.equal(game.player.itemCooldown,8);
  for (let i=0;i<28;i++) tickZones(game);
  assert.equal(inRange.hp,70);
  for (let i=0;i<2;i++) tickZones(game);
  assert.equal(inRange.hp,30);
  assert.equal(outOfRange.hp,44);
  assert.equal(game.zones.length,0);
});

test('blink shell travels 140 pixels along aim, stops at walls, and fails in armed nets', () => {
  const open = sandbox();
  use(open,'blinkShell');
  closeTo(open.player.x,330);
  assert.equal(open.player.itemCooldown,10);

  const walled = sandbox();
  walled.walls = [{x:380,y:160,w:20,h:120}];
  use(walled,'blinkShell');
  closeTo(walled.player.x,411);

  const netted = sandbox();
  addZone(netted,{kind:'net',x:470,y:220,r:100,life:3,maxLife:3,owner:'enemy',slow:0.45,dps:0,blocksSight:false,armIn:0});
  use(netted,'blinkShell');
  assert.equal(netted.player.x,470);
  assert.equal(netted.player.itemCooldown,0);
});
