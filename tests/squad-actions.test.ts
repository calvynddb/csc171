import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_AI, attackPressure } from '../src/crawler/enemies.ts';
import { createGame, spawnEnemy, DT } from '../src/crawler/simulation.ts';
import type { Enemy, ReinforcementMove } from '../src/crawler/simulation.ts';
import type { Kind } from '../src/crawler/content.ts';
import { createSluiceTender } from '../src/crawler/sluiceTender.ts';

function fixture(){
  const game=createGame(1001);
  game.room='combat';game.walls=[];game.tick=480;game.time=8;game.rushOn=true;
  game.liveKit=game.tacticalKit=game.renewedKit=game.combatPacingKit=game.warningCleanup=true;
  Object.assign(game.player,{x:400,y:224,angle:0,build:{weapon:'fan',perks:{},item:null,maxHp:100}});
  const add=(kind:Kind,x:number,y:number,fields:Partial<ReinforcementMove>)=>{
    const actor=spawnEnemy(game,{x,y,kind,affix:null});
    actor.phase='idle';actor.timer=0;actor.homeChunk=12;
    actor.reinforcementMove={kind:'shiftAngle',stage:'pending',since:game.tick,...fields};
    return {actor,turn:actor.reinforcementMove};
  };
  const tick=(...actors:Enemy[])=>{
    game.tick++;game.time+=DT;game.events=[];
    for(const actor of actors)ENEMY_AI[actor.kind].update(game,actor);
  };
  const until=(done:()=>boolean,...actors:Enemy[])=>{
    for(let i=0;i<300&&!done();i++)tick(...actors);
    assert(done(),JSON.stringify(actors.map(a=>a.reinforcementMove)));
  };
  return {game,add,tick,until};
}

test('Harrier reaches a valid re-angle then uses the native aimed warning and shot',()=>{
  const f=fixture(),{actor,turn}=f.add('harrier',550,224,{squad:'reangle',targetX:535,targetY:270});
  f.until(()=>turn.stage==='windup',actor);
  assert(actor.y>=264);
  assert(turn.startedTick!<turn.reachedTick!);
  assert(turn.reachedTick!<=turn.windupTick!);
  assert(f.game.events.some(e=>e.type==='telegraph'&&e.tag==='harrier'));
  assert.equal(f.game.projectiles.length,0);
  f.until(()=>turn.stage==='released',actor);
  assert(f.game.projectiles.some(shot=>shot.ownerId===actor.id));
  assert(turn.releaseTick!>turn.windupTick!);
});

test('Harrier cannot gain a free slot or line of sight at its blocked destination',()=>{
  const f=fixture(),{actor,turn}=f.add('harrier',550,224,{squad:'reangle',targetX:575,targetY:275});
  f.game.walls=[{x:460,y:65,w:20,h:330}];
  for(let i=0;i<115;i++)f.tick(actor);
  assert.equal(turn.windupTick,undefined);
  assert.equal(turn.releaseTick,undefined);
});

test('Barbel feint has a short retreat and sweeps after a genuine chase',()=>{
  const f=fixture(),{actor,turn}=f.add('barbel',462,224,{squad:'feint',kind:'baitClose'});
  f.until(()=>turn.reachedTick!==undefined,actor);
  assert(actor.x>=476);
  assert.equal(turn.windupTick,undefined);
  f.game.player.x=430;
  f.until(()=>turn.stage==='windup',actor);
  assert(f.game.events.some(e=>e.type==='telegraph'&&e.tag==='barbel'));
  f.until(()=>turn.stage==='recovered',actor);
  assert(turn.windupTick!<turn.releaseTick!&&turn.releaseTick!<turn.recoverTick!);
});

test('ignoring a feint does not deliver an extended-range attack',()=>{
  const f=fixture(),{actor,turn}=f.add('barbel',467,224,{squad:'feint',kind:'baitClose'});
  f.until(()=>turn.stage==='aborted',actor);
  assert.equal(turn.reason,'expired');
  assert.equal(turn.releaseTick,undefined);
  assert(turn.reachedTick!==undefined);
});

test('deep follow-up stays quiet while the lead threat is live, then releases through normal AI',()=>{
  const f=fixture(),lead=f.add('caster',540,224,{squad:'native'});
  const next=f.add('lamprey',335,224,{squad:'native',kind:'flankFar',waitForId:lead.actor.id});
  f.until(()=>lead.turn.releaseTick!==undefined,lead.actor,next.actor);
  assert.equal(next.turn.windupTick,undefined);
  f.until(()=>lead.actor.phase==='recover',lead.actor,next.actor);
  assert(attackPressure(f.game).has(lead.actor.id),'released projectile still occupies the lead slot');
  assert.equal(next.turn.windupTick,undefined);
  for(const shot of f.game.projectiles)if(shot.ownerId===lead.actor.id)shot.life=0;
  f.until(()=>next.turn.releaseTick!==undefined,lead.actor,next.actor);
  assert(next.turn.windupTick!>lead.turn.releaseTick!);
  assert(next.turn.releaseTick!>next.turn.windupTick!);
});

test('an interrupted lead cancels the queued maneuver but not native combat',()=>{
  const f=fixture(),lead=f.add('caster',540,224,{squad:'native'});
  const next=f.add('lamprey',340,224,{squad:'native',waitForId:lead.actor.id});
  lead.actor.hp=0;
  f.tick(next.actor);
  assert.equal(next.turn.stage,'aborted');
  assert.equal(next.turn.reason,'interrupted');
  assert.equal(next.turn.windupTick,undefined);
  assert.equal(next.actor.phase,'telegraph');
});

test('Tender reserves a shared slot and a follower waits for its current to clear',()=>{
  const f=fixture(),lead=f.add('siltMortar',558,224,{});
  delete lead.actor.reinforcementMove;
  lead.actor.sluiceTender=createSluiceTender();
  const next=f.add('lamprey',335,224,{squad:'native',waitForId:lead.actor.id});
  f.until(()=>lead.actor.sluiceTender!.stage==='windup',lead.actor,next.actor);
  assert(attackPressure(f.game).has(lead.actor.id));
  assert.equal(next.turn.windupTick,undefined);
  f.until(()=>lead.actor.sluiceTender!.stage==='current',lead.actor,next.actor);
  assert(f.game.zones.some(z=>z.ownerId===lead.actor.id&&z.dps===0));
  f.until(()=>lead.actor.sluiceTender!.stage==='recover',lead.actor,next.actor);
  assert.equal(next.turn.windupTick,undefined);
  for(const zone of f.game.zones)if(zone.ownerId===lead.actor.id)zone.life=0;
  f.until(()=>next.turn.releaseTick!==undefined,lead.actor,next.actor);
  assert(next.turn.windupTick!>lead.actor.sluiceTender!.recoverTick!);
});

test('a blocked Harrier path retries once without resetting its movement deadline',()=>{
  const f=fixture(),{actor,turn}=f.add('harrier',550,224,{squad:'reangle',targetX:535,targetY:270});
  f.until(()=>turn.stage==='move',actor);
  const started=turn.startedTick;
  f.game.walls=[{x:524,y:263,w:22,h:16}];
  f.tick(actor);
  assert.equal(turn.fallback,'alternate-lane');
  assert.equal(turn.startedTick,started);
  assert.equal(turn.retryUsed,true);
  f.until(()=>turn.releaseTick!==undefined,actor);
  assert(turn.windupTick!<turn.releaseTick!);
});
