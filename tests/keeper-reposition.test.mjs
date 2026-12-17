import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnBoss,bossLegalActions} from '../src/crawler/bosses.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stepActors,DT} from '../src/crawler/simulation.ts';
import {distance} from '../src/crawler/geometry.ts';
import {exportTrial,loadTrial,saveTrial,trialOptions,KEEPER_POLICY_TRIAL_CONTENT,REPOSITION_TRIAL_CONTENT,PACE_TRIAL_CONTENT} from '../src/crawler/descentTrial.ts';
import {startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {recordStrip,replayStrip} from '../src/crawler/stripReplay.ts';
import {auditTrial} from '../scripts/descent-trial.mjs';

const seed=1001, left={x:330,y:92,w:35,h:90}, right={x:435,y:92,w:35,h:90};
const point=({x,y})=>({x,y});
function fixture(arm,version,walls,fn){
  const controller=createStripController(seed,undefined,undefined,{
    ...trialOptions(arm,{ordinaryLimit:8},seed,version),weapon:'reed'
  });
  try{
    const game=controller.run.game;
    Object.assign(game,{arena:undefined,enemies:[],projectiles:[],zones:[],
      walls,room:'boss',depth:1,bossPolicy:'script'});
    Object.assign(game.player,{x:400,y:332,invulnerable:999});
    const boss=game.boss=spawnBoss('keeper',1);
    return fn(game,boss);
  }finally{controller.dispose();}
}

function pick(boss,action){
  for(const candidate of bossLegalActions(boss,true))
    boss.cooldowns[candidate]=candidate===action?0:3;
}

function wait(game,condition,input={}){
  for(let i=0;i<260&&!condition();i++)stepActors(game,input);
  assert.ok(condition(),'Boss did not reach expected phase');
}

function finishCast(game,boss,action){
  pick(boss,action);
  wait(game,()=>boss.phase==='telegraph');
  assert.equal(boss.action,action);
  wait(game,()=>boss.phase==='active');
  wait(game,()=>boss.phase==='recover');
}

function twoCasts(game,boss){
  finishCast(game,boss,'pulse');
  const origin=point(boss);
  finishCast(game,boss,'ringIn');
  assert.deepEqual(point(boss),origin,'one completed cast must not trigger a step');
}

test('both arms take the same bounded step after two live casts, with the legacy recovery duration',t=>{
  function measure(arm,version){
    return fixture(arm,version,[],(game,boss)=>{
      twoCasts(game,boss);
      const from=point(boss),tick=game.tick;
      const aimBefore=Math.atan2(game.player.y-from.y,game.player.x-from.x);
      pick(boss,'charge');
      wait(game,()=>boss.phase==='telegraph');
      assert.equal(boss.action,'charge');
      return {from,to:point(boss),distance:distance(from,boss),frames:game.tick-tick,
        angle:Math.abs(boss.angle-aimBefore)};
    });
  }
  const full=measure('adaptive',7);
  assert.deepEqual(measure('depth',7),full);
  assert.deepEqual(measure('adaptive',7),full,'deterministic repeat');
  assert.ok(full.distance>35&&full.distance<=36.01,JSON.stringify(full));
  assert.ok(full.angle>.15);
  const old=measure('adaptive',6);
  assert.equal(full.frames,old.frames);
  assert.equal(old.distance,0);
  t.diagnostic(JSON.stringify(full));
});

test('a step from long range closes distance as well as changing angle',()=>{
  fixture('depth',7,[],(game,boss)=>{
    game.player.y=400;
    twoCasts(game,boss);
    const before=distance(boss,game.player);
    pick(boss,'charge');
    wait(game,()=>boss.phase==='telegraph');
    assert.ok(before-distance(boss,game.player)>15);
    assert.ok(Math.abs(boss.x-400)>30);
  });
});

test('recovery picks the open side and skips the step when neither side is legal',()=>{
  for(const walls of [[left],[left,right]])fixture('depth',7,walls,(game,boss)=>{
    twoCasts(game,boss);
    const from=point(boss);
    pick(boss,'charge');
    wait(game,()=>boss.phase==='telegraph');
    if(walls.length===1)assert.ok(boss.x-from.x>35,'should step right');
    else assert.deepEqual(point(boss),from);
  });
});

test('an approaching player aborts recovery movement without delaying the next decision',()=>{
  fixture('adaptive',7,[],(game,boss)=>{
    twoCasts(game,boss);
    stepActors(game,{});
    const at=point(boss),tick=game.tick;
    Object.assign(game.player,{x:at.x,y:at.y+108});
    pick(boss,'charge');
    wait(game,()=>boss.phase==='telegraph');
    assert.deepEqual(point(boss),at);
    assert.ok(game.tick-tick<=40);
  });
});

test('charge warning keeps its original position and aim when the player moves, then releases',()=>{
  fixture('depth',7,[],(game,boss)=>{
    twoCasts(game,boss);
    pick(boss,'charge');
    wait(game,()=>boss.phase==='telegraph');
    const warning=[boss.x,boss.y,boss.aimX,boss.aimY,boss.angle];
    const x=game.player.x;
    while(boss.phase==='telegraph'){
      stepActors(game,{moveX:1});
      assert.deepEqual([boss.x,boss.y,boss.aimX,boss.aimY,boss.angle],warning);
    }
    assert.equal(boss.phase,'active');
    assert.ok(game.player.x-x>30);
    const angle=boss.angle;
    for(let i=0;i<5;i++)stepActors(game,{});
    assert.ok(boss.y-warning[1]>30);
    assert.equal(boss.angle,angle);
  });
});

test('Hold and Shield retain their ordinary active movement when no tactical step is due',()=>{
  for(const action of ['hold','shield']){
    const displacement=version=>fixture('depth',version,[],(game,boss)=>{
      pick(boss,action);
      wait(game,()=>boss.phase==='active');
      assert.equal(boss.action,action);
      const from=point(boss);
      for(let i=0;i<8;i++)stepActors(game,{});
      return distance(from,boss);
    });
    assert.ok(displacement(7)>20);
    assert.equal(displacement(7),displacement(6));
  }
});

test('Trial 8 changes family after a live dodge and miss at the same position, in both arms',t=>{
  function measure(arm,dodge){
    return fixture(arm,8,[],(game,boss)=>{
      const selected=[];
      game.onBossDecision=(_,decision)=>selected.push(decision);
      game.player.invulnerable=0;
      pick(boss,'charge');
      wait(game,()=>boss.phase==='telegraph');
      const warning=[boss.x,boss.y,boss.aimX,boss.aimY,boss.angle],hp=game.player.hp;
      if(dodge)stepActors(game,{moveX:1,dodge:true});
      while(boss.phase==='telegraph'){
        stepActors(game,dodge?{moveX:1}:{});
        assert.deepEqual([boss.x,boss.y,boss.aimX,boss.aimY,boss.angle],warning);
      }
      wait(game,()=>boss.phase==='recover');
      const damage=hp-game.player.hp;
      Object.assign(game.player,{x:400,y:332,vx:0,vy:0});
      Object.assign(boss,{x:400,y:132,lastActions:[]});
      pick(boss,'charge');
      boss.cooldowns.pulse=0;
      wait(game,()=>boss.phase==='telegraph');
      const next=selected.at(-1);
      return {damage,first:selected[0].action,next:next.action,charge:next.table.charge,pulse:next.table.pulse};
    });
  }
  const hit=measure('depth',false),miss=measure('depth',true);
  assert.deepEqual(measure('adaptive',false),hit);
  assert.deepEqual(measure('adaptive',true),miss);
  assert.equal(hit.first,'charge');
  assert.equal(miss.first,'charge');
  assert.ok(hit.damage>0);
  assert.equal(miss.damage,0);
  assert.equal(hit.next,'charge');
  assert.equal(miss.next,'pulse');
  assert.equal(miss.charge.consecutiveMisses,1);
  assert.equal(miss.charge.dodgeSeen,1);
  t.diagnostic(JSON.stringify({hit,miss}));
});

test('Trial 8 respects range and cover, and does not announce a ring with no safe action',()=>{
  function choose(walls,playerY,trapped=false){
    return fixture('adaptive',8,walls,(game,boss)=>{
      let choice;
      game.onBossDecision=(_,decision)=>{choice=decision;};
      game.player.y=playerY;
      boss.phase2=true;
      boss.timer=DT;
      pick(boss,'pulse');
      if(trapped){
        game.zones.push({x:400,y:playerY,r:150,life:10,owner:'enemy',dps:1,slow:0,armIn:0});
      }else{
        boss.cooldowns.charge=0;
        boss.cooldowns.sweep=0;
      }
      wait(game,()=>!!choice);
      return choice;
    });
  }
  assert.equal(choose([],217).action,'sweep');
  assert.equal(choose([],332).action,'charge');
  assert.equal(choose([{x:380,y:212,w:40,h:20}],332).action,'pulse');
  const trapped=choose([],332,true);
  assert.equal(trapped.action,'hold');
  assert.equal(trapped.table.pulse.walkable,0);
});

test('Trial 8 still cancels a committed area attack if its walking route becomes blocked',()=>{
  for(const arm of ['depth','adaptive'])fixture(arm,8,[],(game,boss)=>{
    game.player.y=211;
    pick(boss,'quake');
    wait(game,()=>boss.phase==='telegraph');
    assert.equal(boss.action,'quake');
    const destination=boss.escapeRoute.stops.at(-1);
    assert.ok(destination);
    game.zones.push({...destination,r:22,owner:'enemy',life:3,armIn:.2,dps:10,slow:0});
    stepActors(game,{});
    assert.equal(boss.escapeRoute,undefined);
    assert.equal(boss.phase,'recover');
    assert.ok(game.events.some(event=>event.tag==='keeper-deferred:quake'));
  });
});

test('Trial 6, 7 and 8 replay and checkpoint envelopes stay separate',()=>{
  const results=[];
  for(const version of [6,7,8]){
    const c=createStripController(seed,undefined,undefined,{
      ...trialOptions('depth',{ordinaryLimit:8},seed,version),weapon:'reed'
    });
    try{
      c.step({});
      const replay=recordStrip(c);
      assert.equal(replay.contentVersion,version===8?KEEPER_POLICY_TRIAL_CONTENT:version===7?REPOSITION_TRIAL_CONTENT:PACE_TRIAL_CONTENT);
      replayStrip(JSON.parse(JSON.stringify(replay)));
      results.push(replay);
    }finally{c.dispose();}
  }
  assert.throws(()=>replayStrip({...results[1],contentVersion:PACE_TRIAL_CONTENT}),/reposition/);
  assert.throws(()=>replayStrip({...results[0],contentVersion:REPOSITION_TRIAL_CONTENT}),/reposition/);
  assert.throws(()=>replayStrip({...results[2],contentVersion:REPOSITION_TRIAL_CONTENT}),/policy/);
  assert.throws(()=>replayStrip({...results[1],contentVersion:KEEPER_POLICY_TRIAL_CONTENT}),/policy/);
  const pair=startPairedStudy('DEV-01','reed',0),map=new Map();
  const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
  assert.ok(saveTrial(storage,pair,6).ok);
  assert.equal(loadTrial(storage,7).value,null);
  assert.ok(saveTrial(storage,pair,7).ok);
  assert.equal(loadTrial(storage,8).value,null);
  assert.ok(saveTrial(storage,pair,8).ok);
  assert.equal(loadTrial(storage,8).value.pairId,pair.pairId);
  assert.equal(auditTrial(exportTrial(pair,8)).contentVersion,KEEPER_POLICY_TRIAL_CONTENT);
  assert.equal(loadTrial(storage,6).value.pairId,pair.pairId);
  assert.equal(loadTrial(storage,7).value.pairId,pair.pairId);
  assert.equal(auditTrial(exportTrial(pair,7)).contentVersion,REPOSITION_TRIAL_CONTENT);
});
