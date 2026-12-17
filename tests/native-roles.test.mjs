import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,spawnEnemy,stepActors} from '../src/crawler/simulation.ts';
import {bindSquad,bindPlantedScreen,squadViable} from '../src/crawler/strip.ts';
import {planSquad} from '../src/crawler/squadPlanner.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,STRIP_CONTENT,DESCENT_CONTENT} from '../src/crawler/stripReplay.ts';

function fixture(family,kinds,xs,native=true){
  const game=createGame(1001);
  game.room='combat';game.walls=[];
  game.liveKit=game.tacticalKit=game.renewedKit=game.choreographedKit=game.coordinatedKit=game.rushOn=true;
  Object.assign(game.player,{x:365,y:224,angle:0,build:upgradedBuild('reed')});
  const spawns=kinds.map((kind,i)=>({kind,x:xs[i],y:224,affix:null}));
  const actors=spawns.map(spawn=>{
    const e=spawnEnemy(game,spawn);
    Object.assign(e,{phase:'idle',timer:0,angle:spawn.x>365?Math.PI:0});
    return e;
  });
  const squad={family,lead:0,partner:1,spawns};
  const record={spawned:actors.map(e=>({actorId:e.id})),squad};
  bindSquad({game,options:{nativeRoles:native}},record);
  if(family==='screen')bindPlantedScreen(game,actors,record);
  return {game,actors,record,turns:squad.actions.map(a=>a.execution)};
}

test('independent Crossfire retains shared attack turns and both actual releases',()=>{
  for(const partner of ['lamprey','caster']){
    const {game,turns}=fixture('crossfire',['harrier',partner],[565,165]);
    assert.equal(turns[1].waitForId,undefined);
    for(let i=0;i<200;i++)stepActors(game,{aimX:565,aimY:224});
    assert.ok(turns.every(t=>t.windupTick<t.releaseTick),JSON.stringify(turns));
    assert.ok(turns[1].startedTick<turns[0].releaseTick);
    assert.notEqual(turns[1].windupTick,turns[0].windupTick);
  }
  const legacy=fixture('crossfire',['harrier','lamprey'],[565,165],false);
  assert.equal(legacy.turns[1].waitForId,legacy.actors[0].id);
});

test('Barbel retreats, chase triggers the sweep, a fresh recovery shot connects',()=>{
  const {game,actors,turns}=fixture('bait',['barbel','caster'],[555,165]);
  const [lead,partner]=turns;
  for(let i=0;i<260;i++){
    const chase=lead.reachedTick!==undefined&&lead.windupTick===undefined;
    stepActors(game,{moveX:chase?1:0,fire:actors[0].phase==='recover',aimX:actors[0].x,aimY:actors[0].y});
  }
  assert.ok(lead.startedTick<lead.reachedTick&&lead.reachedTick<lead.windupTick&&lead.windupTick<lead.releaseTick,JSON.stringify(lead));
  assert.ok(lead.recoveryHit?.tick>lead.recoveryStart,JSON.stringify(lead));
  assert.ok(partner.releaseTick>lead.releaseTick,JSON.stringify(partner));
});

test('planted screen records the blocked projectile separately from a later off-line partner hit',()=>{
  for(const side of [0,1]){
    const {game,actors,record}=fixture('screen',['warden','caster'],[445,550]);
    for(let i=0;i<65;i++)stepActors(game,{fire:true,moveY:i>=7&&i<25?side:0,aimX:actors[1].x,aimY:actors[1].y});
    const s=record.screen.execution;
    assert.ok(s.blockShotId&&s.releaseTick>s.blockTick,JSON.stringify(s));
    assert.equal(!!s.partnerHit,!!side,JSON.stringify(s));
  }
});

test('candidate roles require compatible pairs, compare both six-cost Crossfire variants, preserve fallback',()=>{
  const draft=(kinds,habit,pool,viable)=>{
    const start=kinds.map(kind=>({kind,affix:null,x:0,y:0}));
    const seen=[];
    const best=planSquad({nativeRoles:true,start,build:upgradedBuild('reed'),maxBodies:3,depth:5,pool,
      detection:{habit,signals:{[habit]:.9},counts:{}},player:{x:365,y:224},viable,
      place:(spawns,accepts,roles)=>{
        const pads=[{x:565,y:224},{x:roles.family==='screen'?640:165,y:224},{x:365,y:420}];
        if(roles.family==='crossfire')seen.push([spawns[1].kind,squadBudget(spawns)]);
        return accepts(pads)?pads:undefined;
      }});
    return {best,seen};
  };
  const pool=['harrier','lamprey','caster','mudskipper'];
  const {seen}=draft(['harrier','caster'],'strafe',pool,()=>false);
  for(const partner of ['caster','lamprey'])assert.ok(seen.some(([p,c])=>p===partner&&c===6),JSON.stringify(seen));
  assert.notEqual(draft(['lamprey','caster'],'close',['lamprey','caster']).best?.family,'bait');
  assert.notEqual(draft(['barbel'],'close',['barbel']).best?.family,'bait');
  assert.notEqual(draft(['warden','diver'],'sustain',['warden','diver']).best?.family,'screen');
});

test('strip-52 is opt-in, playback retains strip-51 and rejects swapped envelopes',()=>{
  for(const native of [false,true]){
    const c=createStripController(1002,undefined,undefined,{gated:true,living:true,weapon:'reed',plantedScreen:true,...(native?{nativeRoles:true}:{})});
    for(let i=0;i<35;i++)c.step({moveY:-1});
    const r=JSON.parse(JSON.stringify(recordStrip(c)));
    assert.equal(r.contentVersion,native?DESCENT_CONTENT:STRIP_CONTENT);
    assert.equal(!!r.nativeRecords,native);
    replayStrip(r);
    assert.throws(()=>replayStrip({...r,contentVersion:native?STRIP_CONTENT:DESCENT_CONTENT}),/native squad/);
  }
});

test('a reachable screen requires sight, a clear shield path and a walkable off-line answer',()=>{
  const {game}=fixture('screen',['warden','caster'],[550,625]);
  const run={game,options:{nativeRoles:true}};
  const viable=()=>squadViable(run,{index:0,plan:{}},game.enemies,game.enemies,{family:'screen',lead:0,partner:1});
  assert.equal(viable(),true);
  game.walls=[{x:465,y:150,w:25,h:150}];
  assert.equal(viable(),false);
  game.walls=[{x:200,y:190,w:475,h:15},{x:200,y:243,w:475,h:15}];
  assert.equal(viable(),false);
});

test('refusing the feint gives no extended reach or invented recovery answer',()=>{
  const {game,turns}=fixture('bait',['barbel','caster'],[555,165]);
  for(let i=0;i<170;i++)stepActors(game,{aimX:555,aimY:224});
  assert.ok(turns[0].reachedTick);
  assert.equal(turns[0].reason,'expired');
  assert.equal(turns[0].releaseTick,undefined);
  assert.equal(turns[0].recoveryHit,undefined);
});

test('paced Harrier resumes pursuit out of reach without extending the original angle window',()=>{
  const {game,actors,turns}=fixture('crossfire',['harrier','lamprey'],[565,165]);
  const r=turns[0],actor=actors[0];
  Object.assign(r,{stage:'move',reacquire:true,readyTick:0,startedTick:0,reachedTick:0});
  game.player.x=40;actor.born=-10;
  const start=actor.x;
  for(let i=0;i<12;i++)stepActors(game,{});
  assert.ok(r.pursuitTick<=2);
  assert.ok(actor.x<start);
  assert.equal(r.windupTick,undefined);
  for(let i=0;i<26;i++)stepActors(game,{});
  assert.equal(r.stage,'aborted');
});
