import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrip, stepStrip, stripHash } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { hillClimb, legalRoom, planStretch, relevantTactics, stretchEnergy, stretchProblem } from '../src/crawler/planner.ts';
import type { Kind } from '../src/crawler/content.ts';
import { ENEMIES } from '../src/crawler/content.ts';
import { STRIP_SETTINGS, SETTINGS } from '../src/crawler/difficulty.ts';
import { replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { distance, unit } from '../src/crawler/geometry.ts';
import { createGame, DT, step } from '../src/crawler/simulation.ts';
import { bossLegalActions, floodGeometry, liveBosses, markLegacyStripBosses, spawnBoss } from '../src/crawler/bosses.ts';
import { ACTIONS } from '../src/crawler/champion.ts';
import type { BossAction } from '../src/crawler/champion.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';

const kinds=Object.keys(ENEMIES) as Kind[];
const options:StripOptions={gated:true,tide:false,living:false,memory:null,weapon:'reed'};
function arena(kind:Kind,extra:Partial<StripOptions>={}) {
  const room:RoomPlan={shell:'court',cover:1,walls:[],waves:[{trigger:'entry',at:0,
    spawns:[{kind,x:400,y:180,affix:null}],altPads:[{x:120,y:100},{x:680,y:100}]}],
    budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
  const initial=[0,1,2].map(index=>({index,key:'k'+index,plan:index?{...room,waves:[]}:room}));
  const run=createStrip(171,initial,{...options,...extra}),enemy=run.game.enemies[0];
  delete enemy.entry;
  Object.assign(enemy,{x:400,y:224,hp:1e6,maxHp:1e6});
  if(kind==='swarmling') enemy.scratch=-1; // Isolate one attacker rather than its pack.
  Object.assign(run.game.player,{x:600,y:224,invulnerable:0});
  return {run,enemy,initial};
}

function drive(kind:Kind,bot:'orbit'|'kite') {
  const {run,enemy}=arena(kind,kind==='mender'?{simpleKit:true,relics:true,mods:true}:{}),player=run.game.player;
  const radius=kind==='barbel'?50:kind==='snapjaw'?100:180;
  for(let tick=0;tick<1200;tick++) {
    player.hp=player.maxHp; // Keep damage observable without ending the run.
    const away=unit(player.x-enemy.x,player.y-enemy.y),range=distance(player,enemy);
    const correction=(radius-range)/40;
    let moveX=bot==='orbit'?-away.y+away.x*correction:away.x-away.y*0.6;
    let moveY=bot==='orbit'?away.x+away.y*correction:away.y+away.x*0.6;
    const dodge=bot==='orbit' && player.dodgeCooldown<=0 && (enemy.phase==='telegraph' || (kind==='snapjaw' && range<160));
    if(dodge) { moveX=-away.x; moveY=-away.y; }
    stepStrip(run,{moveX,moveY,aimX:enemy.x,aimY:enemy.y,fire:true,dodge});
  }
  return run.game.grossDamage;
}

for(const kind of kinds) test(`live ${kind} reaches a firing orbit or kiting player`,()=>{
  const orbit=drive(kind,'orbit'),kite=drive(kind,'kite');
  assert.ok(orbit>0 || kite>0,`${kind}: orbit=${orbit}, kite=${kite}`);
});

test('a dodge after the aim locks avoids one live caster cast',()=>{
  const {run,enemy}=arena('caster'),player=run.game.player;
  enemy.phase='idle'; enemy.timer=0;
  for(let tick=0;tick<180 && enemy.phase!=='telegraph';tick++) stepStrip(run,{});
  assert.equal(enemy.phase,'telegraph');
  assert.ok((enemy.lock ?? 0)>0);
  while((enemy.lock ?? 0)>0) stepStrip(run,{});
  const aim=[enemy.aimX,enemy.aimY,enemy.angle];
  stepStrip(run,{moveY:1,dodge:true});
  while(enemy.phase==='telegraph') {
    assert.deepEqual([enemy.aimX,enemy.aimY,enemy.angle],aim);
    stepStrip(run,{moveY:1});
  }
  assert.equal(enemy.phase,'active');
  assert.equal(run.game.projectiles.filter(shot=>shot.owner==='enemy').length,STRIP_SETTINGS.live.caster.spread.length);
  enemy.stun=1e6; // Observe this cast's projectiles without starting another cast.
  for(let tick=0;tick<120;tick++) stepStrip(run,{moveY:1});
  assert.equal(player.hp,player.maxHp);
  assert.equal(run.game.grossDamage,0);
});

test('a mudskipper contact avoided by invulnerability gets exactly one second hop',()=>{
  const {run,enemy}=arena('mudskipper');
  Object.assign(enemy,{phase:'active',timer:DT,x:580,y:224,angle:0,scratch:0,
    rush:{n:0,casts:1,scored:-1,connected:false}});
  run.game.player.invulnerable=1e6;
  stepStrip(run,{});
  assert.equal(run.game.grossDamage,0);
  assert.equal(enemy.phase,'telegraph');
  assert.equal(enemy.scratch,1);
  assert.equal(enemy.timer,STRIP_SETTINGS.live.mudskipper.hopTelegraph);
  assert.deepEqual([enemy.aimX,enemy.aimY],[run.game.player.x,run.game.player.y]);
  for(let tick=0;tick<40;tick++) stepStrip(run,{});
  assert.equal(enemy.phase,'recover');
  assert.equal(enemy.rush?.casts,1);
  assert.equal(enemy.scratch,1);
});

test('snapjaw reacts to an inward dodge only when it starts within 160 pixels',()=>{
  for(const range of [160,161]) {
    const {run,enemy}=arena('snapjaw');
    Object.assign(enemy,{x:run.game.player.x-range,phase:'recover',timer:10});
    stepStrip(run,{moveX:-1,dodge:true});
    assert.equal(enemy.phase,range<=STRIP_SETTINGS.live.snapjaw.trigger?'telegraph':'recover',String(range));
  }
});

test('live attack state stays absent in gated experiments, including old replay envelopes',()=>{
  const {run,initial}=arena('caster',{experiment:true});
  // Build an untouched recording, since arena() intentionally edits actor positions and hp.
  const recorded=createStrip(171,initial,{...options,experiment:true});
  for(const prefix of ['strip-12+','strip-13+','strip-14+','strip-17+',STRIP_CONTENT.slice(0,STRIP_CONTENT.indexOf('+')+1)]) {
    const played=replayStrip({version:1,mode:'strip',contentVersion:prefix+SETTINGS.contentVersion,seed:171,
      initial,options:{...options,experiment:true},inputs:[],commits:[],hash:stripHash(recorded)});
    assert.equal(stripHash(played),stripHash(recorded));
  }
  for(let tick=0;tick<180;tick++) stepStrip(run,{dodge:tick===100,moveY:1});
  for(const enemy of run.game.enemies) for(const key of ['lock','charge','castAt','volley','landings']) assert.equal(key in enemy,false,key);
  assert.equal('dodgeAt' in run.game.player,false);
  assert.ok(run.game.projectiles.every(shot=>!('homing' in shot)));
});

const bossActions={quake:'keeper',ringIn:'keeper',spit:'matron',riptide:'matron',canon:'choir',chord:'choir'} as const;
test('strip-14 live playback retains its boss decisions and fixed aim without disabling the live kit',()=>{
  const initial=arena('caster').initial.map((commit,index)=>({...commit,plan:{...commit.plan,waves:[]},...(index===0?{landmark:'bell' as const}:{})}));
  const run=createStrip(171,initial,options,true),before=stripHash(run);
  markLegacyStripBosses(run.game);
  assert.equal(stripHash(run),before,'compatibility metadata does not enter the recorded hash');
  let decisions=0,lockedFrames=0;
  run.game.onBossDecision=snapshot=>{
    decisions++;
    assert.equal(snapshot.preferred,undefined);
    assert.ok(snapshot.legal.every(action=>!(action in bossActions)));
  };
  const inputs=Array.from({length:240},(_,tick)=>({moveX:tick<120?1:-1,moveY:0}));
  for(const input of inputs) {
    const boss=run.game.boss!,telegraph=boss.phase==='telegraph',aim=[boss.aimX,boss.aimY,boss.angle];
    stepStrip(run,input);
    if(telegraph && boss.phase==='telegraph') { assert.deepEqual([boss.aimX,boss.aimY,boss.angle],aim); lockedFrames++; }
  }
  assert.ok(decisions>0 && lockedFrames>0);
  const record={version:1 as const,mode:'strip' as const,contentVersion:'strip-14+'+SETTINGS.contentVersion,seed:171,
    initial,options,inputs,commits:[],hash:stripHash(run)};
  const played=replayStrip(record);
  assert.equal(stripHash(played),record.hash);
  assert.equal(played.game.liveKit,true);
  assert.equal(played.game.rushOn,true);
  assert.throws(()=>replayStrip({...record,contentVersion:STRIP_CONTENT}),/hash/);
});

function bossArena(action:keyof typeof bossActions,live=true) {
  const game=createGame(171),boss=spawnBoss(bossActions[action],1);
  game.room='boss'; game.walls=[]; game.boss=boss; game.bossPolicy='script';
  if(live) { game.rushOn=true; game.liveKit=true; }
  game.player.build={weapon:'reed',perks:{},item:null,maxHp:100};
  Object.assign(boss,{x:400,y:224,timer:0});
  if(boss.bodies.length) boss.bodies.forEach((body,index)=>Object.assign(body,{x:320+index*80,y:index===1?194:224}));
  for(const key of Object.keys(ACTIONS) as BossAction[]) boss.cooldowns[key]=key===action?0:1e6;
  Object.assign(game.player,{x:action==='chord'?470:action==='riptide'?450:520,y:224,invulnerable:0});
  return {game,boss};
}

for(const action of Object.keys(bossActions) as (keyof typeof bossActions)[]) {
  test(`live boss ${action} reaches an orbiting or kiting player`,()=>{
    let damage=0;
    for(const bot of ['orbit','kite'] as const) {
      const {game,boss}=bossArena(action);
      for(let tick=0;tick<1200;tick++) {
        game.player.hp=game.player.maxHp;
        if(boss.phase==='recover') boss.cooldowns[action]=0;
        const center=action==='chord'?{x:400,y:224}:boss,away=unit(game.player.x-center.x,game.player.y-center.y);
        step(game,{moveX:bot==='orbit'?-away.y:away.x,moveY:bot==='orbit'?away.x:away.y});
      }
      damage+=game.grossDamage;
    }
    assert.ok(damage>0,action);
  });
  test(`one live boss ${action} cast can be avoided`,()=>{
    const {game,boss}=bossArena(action);
    if(action==='canon') Object.assign(game.player,{x:600,y:350});
    let canonEscape=false,spitEscape=false;
    // Leave the marked area during its warning; keep moving through the cast.
    for(let tick=0;tick<240;tick++) {
      const telegraph=boss.phase==='telegraph',away=unit(game.player.x-boss.x,game.player.y-boss.y);
      const sideways=action==='quake' || action==='spit' || action==='canon';
      const locked=telegraph && boss.timer<=STRIP_SETTINGS.live.lock;
      const moveX=sideways?-away.y:away.x,moveY=sideways?away.x:away.y;
      if(action==='spit') {
        spitEscape ||= locked;
        step(game,{moveY:spitEscape?-1:0,dodge:locked && game.player.dodgeCooldown<=0});
      }
      else if(action==='canon') {
        const escape=!canonEscape && boss.phase==='active' && STRIP_SETTINGS.live.boss.canon.active-boss.timer>2*STRIP_SETTINGS.live.boss.canon.interval;
        if(escape) canonEscape=true;
        step(game,{moveX:escape?1:0,moveY:escape?0:canonEscape?1:-1,dodge:escape});
      } else step(game,{moveX,moveY,dodge:locked && game.player.dodgeCooldown<=0});
      if(boss.phase==='recover') { boss.timer=1e6; boss.cooldowns[action]=1e6; }
    }
    assert.equal(game.grossDamage,0,action);
  });
}

test('boss actions are gated and legacy live aim and flood lanes lock together',()=>{
  for(const action of Object.keys(bossActions) as (keyof typeof bossActions)[]) {
    const boss=spawnBoss(bossActions[action],1);
    assert.ok(!bossLegalActions(boss).includes(action));
    assert.ok(bossLegalActions(boss,true).includes(action));
  }
  const old=createGame(171); old.rushOn=true; markLegacyStripBosses(old);
  assert.equal(liveBosses(old),false);
  assert.ok(!bossLegalActions(spawnBoss('keeper',1),liveBosses(old)).includes('quake'));
  for(const action of ['pulse','flood'] as const) {
    const {game,boss}=bossArena(action==='pulse'?'quake':'spit');
    boss.cooldowns[action]=0;
    boss.cooldowns[action==='pulse'?'quake':'spit']=1e6;
    step(game,{});
    assert.equal(boss.action,action);
    let tracked=false;
    while(boss.phase==='telegraph' && boss.timer>STRIP_SETTINGS.live.lock+DT) {
      const before=boss.aimY;
      step(game,{moveY:1});
      tracked ||= boss.aimY!==before;
    }
    assert.ok(tracked);
    const aim=[boss.aimX,boss.aimY,boss.angle];
    while(boss.phase==='telegraph') {
      step(game,{moveY:-1});
      assert.deepEqual([boss.aimX,boss.aimY,boss.angle],aim);
    }
    if(action==='pulse') assert.equal(boss.angle,Math.atan2(boss.aimY-boss.y,boss.aimX-boss.x)+Math.PI);
    else assert.deepEqual(game.zones.filter(zone=>zone.kind==='flood').map(({x,y,w,h})=>({x,y,w,h})),
      floodGeometry(boss,{x:boss.aimX,y:boss.aimY},game.walls).filter(lane=>!lane.safe).map(({x,y,w,h})=>({x:x+w/2,y:y+h/2,w,h})));
  }
});

test('an established close-range inward dodger receives live barbel and snapjaw counters',()=>{
  const request:PlanRequest={seed:171,runId:1,revision:3,depth:1,build:{weapon:'fan',perks:{},item:null,maxHp:100},
    profile:{...EMPTY_PROFILE,rooms:4,range:{close:1,mid:0,far:0},dodgesPerMin:30,dodgeDir:{toward:1,lateral:0,away:0}},
    frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,liveStrip:true};
  const live=planStretch(request),spawns=live.rooms.flatMap(room=>room.waves.flatMap(wave=>wave.spawns));
  for(const kind of ['barbel','snapjaw'] as const) assert.ok(spawns.some(spawn=>spawn.kind===kind),kind);
  for(const rooms of [0,1,2,3]) {
    const earlyRequest={...request,profile:{...request.profile,rooms}},problem=stretchProblem(earlyRequest);
    const baseline=hillClimb(problem.initial,problem.evaluate,problem.propose,parseInt(problem.key,16),SETTINGS.proposals).best;
    const early=planStretch(earlyRequest);
    const counts=early.rooms.map((room,index)=>{
      const before=baseline.rooms[index].waves.flatMap(wave=>wave.spawns);
      return room.waves.flatMap(wave=>wave.spawns).filter((spawn,i)=>spawn.kind!==before[i].kind).length;
    });
    assert.ok(counts.every(count=>count<=(rooms<2 ? 0 : 1)),`rooms=${rooms}: ${counts}`);
    if(rooms>=2) assert.ok(counts.some(count=>count===1) || baseline.rooms.some(room=>room.waves.some(wave=>wave.spawns.some(spawn=>spawn.kind==='barbel' || spawn.kind==='snapjaw'))),'a learned counter is already present or enters the early ramp');
    assert.ok(early.rooms.every(room=>legalRoom(room,request.build)));
  }
  for(const room of live.rooms) {
    assert.ok(legalRoom(room,request.build));
    for(const tactic of room.counters) assert.ok(room.waves.some(wave=>wave.spawns.some(spawn=>ENEMIES[spawn.kind].counters.includes(tactic) || spawn.approach)));
  }
  assert.equal(live.energy,stretchEnergy(live,request,relevantTactics(request)));
  for(const toward of [0,0.4]) {
    const outward=planStretch({...request,profile:{...request.profile,dodgeDir:{toward,lateral:0,away:1-toward}}});
    assert.ok(outward.rooms.every(room=>room.waves.every(wave=>wave.spawns.every(spawn=>spawn.kind!=='snapjaw'))));
  }
  const {liveStrip,...roomRequest}=request;
  assert.equal(liveStrip,true);
  for(const base of [roomRequest,{...request,experiment:true}]) {
    const plain=planStretch(base),problem=stretchProblem(base);
    const unchanged=hillClimb(problem.initial,problem.evaluate,problem.propose,parseInt(problem.key,16),SETTINGS.proposals);
    assert.deepEqual(plain.rooms,unchanged.best.rooms);
    assert.deepEqual(plain.offers,unchanged.best.offers);
    assert.equal(plain.energy,unchanged.energy);
    assert.ok(plain.rooms.every(room=>room.waves.every(wave=>wave.spawns.every(spawn=>!['barbel','harrier','snapjaw','bellows','shellDrake'].includes(spawn.kind)))));
  }
});
