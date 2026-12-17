import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrip, stepStrip, stripHash, toWorld } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { requestKey } from '../src/crawler/planner.ts';
import type { Planner, RoomPlan, Spawn, Wave } from '../src/crawler/planner.ts';
import { DT, enemyAirborne, spawnEnemy, stateHash } from '../src/crawler/simulation.ts';
import { addZone, advanceProjectiles, damageEnemy, spawnProjectile, tickZones } from '../src/crawler/combat.ts';
import { MIN_REVEAL, SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

const options:StripOptions = {tide:false,living:false,memory:null,gated:true};
const spawn:Spawn = {x:120,y:100,kind:'mudskipper',affix:null};
const entry = (...spawns:Spawn[]):Wave => ({trigger:'entry',at:0,spawns,altPads:[{x:680,y:100},{x:120,y:180}]});
const plan = (waves:Wave[]=[]):RoomPlan => ({shell:'court',cover:1,walls:[],waves,budget:6,target:0.1,
  opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const strip = (waves:Wave[]=[entry(spawn)], extra:Partial<StripOptions>={}) => createStrip(171,
  [0,1,2,3].map(index => ({index,key:'k'+index,plan:plan(index===0 ? waves : [])})),{...options,...extra});
const {splashTicks,hopTicks,landingTicks} = STRIP_SETTINGS.entry;
const airborneTicks = splashTicks+hopTicks, totalTicks = airborneTicks+landingTicks;

test('side-water entry completes in bounded fixed ticks, including stunned and parked enemies', () => {
  for (const living of [false,true]) {
    const run=strip(undefined,{living}), enemy=run.game.enemies[0];
    const pad={x:enemy.x,y:enemy.y};
    assert.deepEqual(enemy.entry,{side:'left',tick:0});
    for (let tick=1;tick<totalTicks;tick++) {
      stepStrip(run,{});
      assert.equal(enemy.entry?.tick,tick);
      assert.deepEqual({x:enemy.x,y:enemy.y},pad);
      assert.equal(run.chunks[0].gateOpen,false);
    }
    stepStrip(run,{});
    assert.equal(enemy.entry,undefined);
    assert.equal(run.game.player.hp,100);
    assert.equal(enemy.phase,'idle'); // landed enemies hunt at once; no sleepers in gated play
  }
  const parked=strip(), enemy=parked.game.enemies[0];
  Object.assign(parked.game.player,toWorld(3,{x:400,y:300}));
  for (let tick=0;tick<totalTicks;tick++) stepStrip(parked,{});
  assert.ok(parked.parked.includes(enemy));
  assert.equal(enemy.entry,undefined);
  assert.equal(parked.chunks[0].gateOpen,false);
});

test('planned side metadata wins and deterministic pad-x fallback survives alternate landing safety', () => {
  const right = {...spawn,side:'right'};
  const run=strip([entry(right,{...spawn,x:680})]);
  assert.deepEqual(run.game.enemies.map(enemy=>enemy.entry?.side),['right','right']);
  assert.deepEqual(run.game.enemies.map(enemy=>({x:enemy.x,y:enemy.y})),[{x:120,y:100},{x:680,y:100}]);
  const unsafe=strip([entry({...spawn,x:400,y:400})]);
  const enemy=unsafe.game.enemies[0];
  assert.deepEqual({x:enemy.x,y:enemy.y},{x:680,y:100});
  assert.equal(enemy.entry?.side,'right');
  assert.equal(unsafe.chunks[0].cursors[0],1);
  // A reserved alternate pad cannot admit a second overlapping arrival.
  const crowded=strip([entry({...spawn,x:400,y:400},{...spawn,x:400,y:400})]);
  assert.equal(crowded.game.enemies.length,2);
  assert.notDeepEqual({x:crowded.game.enemies[0].x,y:crowded.game.enemies[0].y},
    {x:crowded.game.enemies[1].x,y:crowded.game.enemies[1].y});
});

test('airborne enemies neither deal damage nor receive direct, shot, lob, zone or dodge damage', () => {
  const run=strip(), game=run.game, enemy=game.enemies[0], hp=enemy.hp;
  Object.assign(game.player,{x:enemy.x,y:enemy.y,invulnerable:0});
  game.player.build!.perks.wakeStep=1;
  enemy.phase='active'; enemy.timer=10; enemy.angle=0;
  for (let tick=0;tick<airborneTicks-1;tick++) {
    damageEnemy(game,enemy,1000,null);
    stepStrip(run,{dodge:tick===0});
    assert.equal(enemy.hp,hp);
    assert.equal(game.player.hp,100);
  }
  assert.ok(enemyAirborne(enemy));
  enemy.phase='reveal';
  const shot=spawnProjectile(game,{x:enemy.x-10,y:enemy.y,vx:1200,vy:0,life:1,bounces:0,
    damage:1000,owner:'player',source:'reed',motion:'shot',pierce:0});
  spawnProjectile(game,{x:enemy.x,y:enemy.y,vx:0,vy:0,tx:enemy.x,ty:enemy.y,flight:DT,
    life:1,radius:48,bounces:0,damage:1000,owner:'player',source:'mortar',motion:'lob',pierce:0});
  const mine=addZone(game,{kind:'mine',x:enemy.x,y:enemy.y,r:50,life:10,maxLife:10,owner:'player',slow:0,dps:0,blocksSight:false,armIn:0});
  addZone(game,{kind:'flood',x:enemy.x,y:enemy.y,r:50,life:10,maxLife:10,owner:'player',slow:0.5,dps:1000,blocksSight:false,armIn:0});
  tickZones(game);
  advanceProjectiles(game);
  assert.equal(enemy.hp,hp);
  assert.deepEqual(shot.hitIds,[]);
  assert.ok(mine.life>0);
  assert.equal(enemy.slow,0);
  game.projectiles=[];
  game.zones=[];
  stepStrip(run,{});
  assert.equal(enemyAirborne(enemy),false);
  assert.equal(enemy.entry?.tick,airborneTicks);
  damageEnemy(game,enemy,1,null);
  assert.equal(enemy.hp,hp-1);
});

test('landing is vulnerable and non-damaging before enemies begin normal actions', () => {
  const run=strip([entry({...spawn,kind:'warden'})]), game=run.game, enemy=game.enemies[0];
  for (let tick=0;tick<airborneTicks;tick++) stepStrip(run,{});
  Object.assign(game.player,{x:enemy.x+1,y:enemy.y,invulnerable:0});
  enemy.phase='active'; enemy.timer=1; enemy.angle=0;
  const hp=enemy.hp;
  damageEnemy(game,enemy,1,null);
  assert.equal(enemy.hp,hp-1);
  for (let tick=airborneTicks;tick<totalTicks;tick++) stepStrip(run,{});
  assert.equal(game.player.hp,100);
  stepStrip(run,{});
  assert.ok(game.player.hp<100);
});

test('pending admissions, airborne arrivals and landed survivors each hold the room gate', () => {
  const wave=entry(...Array.from({length:10},(_,i)=>({...spawn,x:80+i*65,y:80})));
  const run=strip([wave]);
  assert.equal(run.chunks[0].cursors[0],STRIP_SETTINGS.tactical.bodies[0]);
  assert.equal(run.chunks[0].gateOpen,false);
  for (let tick=0;tick<totalTicks;tick++) stepStrip(run,{});
  assert.ok(run.game.enemies.every(enemy=>!enemy.entry));
  assert.equal(run.chunks[0].gateOpen,false);
  run.game.enemies.forEach(enemy=>{enemy.hp=0;});
  stepStrip(run,{});
  assert.equal(run.chunks[0].cursors[0],STRIP_SETTINGS.tactical.bodies[0]*2);
  assert.equal(run.chunks[0].gateOpen,false);
  run.game.enemies.forEach(enemy=>{enemy.hp=0;});
  stepStrip(run,{});
  assert.equal(run.chunks[0].cursors[0],10);
  for (let tick=0;tick<airborneTicks;tick++) stepStrip(run,{});
  run.game.enemies.forEach(enemy=>damageEnemy(run.game,enemy,10000,null));
  stepStrip(run,{});
  assert.equal(run.chunks[0].gateOpen,true);
});

test('entry preserves the paused tide behind a locked gate and the boss room simulation', () => {
  const wet=strip(undefined,{tide:true}), dry=strip();
  wet.game.cheats.invulnerable=dry.game.cheats.invulnerable=true;
  for (let tick=0;tick<400;tick++) { stepStrip(wet,{}); stepStrip(dry,{}); }
  assert.equal(wet.tideY,dry.tideY);
  const flooded=strip(undefined,{tide:true});
  flooded.tideY=0;
  Object.assign(flooded.game.player,{x:400,y:420,hp:1});
  for (let tick=0;tick<totalTicks;tick++) stepStrip(flooded,{});
  assert.equal(flooded.game.player.hp,1);
  assert.equal(flooded.game.enemies[0].entry,undefined);
  const boss=() => createStrip(171,[{index:0,key:'boss',plan:plan(),landmark:'bell'}],options);
  const a=boss(), b=boss();
  const summoned=spawnEnemy(a.game,{...spawn,kind:'swarmling'});
  assert.equal(summoned.entry,undefined);
  assert.equal(summoned.timer,MIN_REVEAL);
  a.game.enemies=[];
  a.game.nextId=b.game.nextId;
  assert.equal(stateHash(a.game),stateHash(b.game));
  for (let tick=0;tick<totalTicks;tick++) { stepStrip(a,{}); stepStrip(b,{}); }
  assert.equal(stripHash(a),stripHash(b));
  assert.equal(a.game.enemies.some(enemy=>enemy.entry),false);
});

test('R7 records side metadata and entry clocks and rejects earlier gated replay content', () => {
  const explicit={...spawn,side:'right' as const};
  const fake:Planner=req=>({key:requestKey(req),depth:1,revision:req.revision,
    rooms:[plan([entry(explicit)]),plan(),plan()],offers:[{type:'heart'},{type:'heart'},{type:'heart'}],
    energy:0,proposals:0,legalProposals:0,fallback:false});
  const controller=createStripController(171,undefined,fake,options);
  for (let tick=0;tick<30;tick++) controller.step({});
  const record=JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.equal(record.contentVersion,STRIP_CONTENT);
  assert.match(STRIP_CONTENT,/^strip-51\+/);
  assert.equal(record.initial[0].plan.waves[0].spawns[0].side,'right');
  const played=replayStrip(record);
  assert.deepEqual(played.game.enemies[0].entry,{side:'right',tick:30});
  assert.equal(stripHash(played),record.hash);
  for (const version of ['strip-5+','strip-6+']) {
    assert.throws(()=>replayStrip({...record,contentVersion:version+SETTINGS.contentVersion}),/Incompatible/);
  }
});
