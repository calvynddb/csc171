import test from 'node:test';
import assert from 'node:assert/strict';
import { damageEnemy } from '../src/crawler/combat.ts';
import { ENEMY_AI } from '../src/crawler/enemies.ts';
import { observeEnemyWarning, readFirstKillObservation } from '../src/crawler/firstKillObservation.ts';
import { exportPairedStudy, finishPairedStage, loadPairedStudy, savePairedStudy, startPairedStudy } from '../src/crawler/pairedStudy.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { parseLog, serializeLog } from '../src/crawler/sessionLog.ts';
import type { SessionLog } from '../src/crawler/sessionLog.ts';
import { spawnEnemy } from '../src/crawler/simulation.ts';
import type { Enemy, Game, Input } from '../src/crawler/simulation.ts';
import { createStrip, LEGACY_OPTIONS, roomPoint, stepStrip, stripHash } from '../src/crawler/strip.ts';
import { replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';

const seed=1005;
const arms=['depth','adaptive'] as const;
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:1,target:.12,predictedLoss:.12,
  opportunity:'clear',score:0,fallback:false,counters:[],waves:[
    {trigger:'entry',at:0,altPads:[{x:400,y:225}],spawns:[{x:400,y:225,kind:'caster',affix:null}]}
  ]};
const initial=Array.from({length:3},(_,index)=>({index,key:'observation',plan}));
const options=(arm:typeof arms[number])=>({...LEGACY_OPTIONS,tide:false,gated:true,living:true,
  weapon:'fan' as const,pairedResearch:arm,...(arm==='adaptive'?{teammateCover:true as const}:{})});
const observed={firstKillObservation:true} as const;

function fight(arm:typeof arms[number]) {
  const run=createStrip(seed,initial,{...options(arm),...observed});
  const game=run.game, front=game.enemies[0];
  assert.equal(front.homeChunk,0);
  assert.equal(readFirstKillObservation(game,0)?.eligibility,'no-kill');
  delete front.entry;
  game.tick=100;
  return {run,game,front};
}

function ally(game:Game,room=0) {
  const spawn={kind:'caster',affix:null,x:525,y:270} as const;
  const enemy=spawnEnemy(game,spawn,spawn,room);
  Object.assign(enemy,{phase:'idle',timer:0});
  return enemy;
}

function warn(game:Game,enemy:Enemy) {
  ENEMY_AI.caster.update(game,enemy);
  assert.equal(enemy.phase,'telegraph');
}

const kill=(game:Game,enemy:Enemy)=>damageEnemy(game,enemy,enemy.hp+10,null);

test('both arms classify the same ordinary warning before, on, or after first kill, or absent',()=>{
  for(const timing of ['before','same-tick','after','absent'] as const) {
    const rows=arms.map(arm=>{
      const {run,game,front}=fight(arm), side=ally(game);
      if(timing==='before') { warn(game,side); game.tick++; }
      if(timing==='same-tick'&&arm==='depth') warn(game,side);
      kill(game,front);
      if(timing==='same-tick'&&arm==='adaptive') warn(game,side);
      if(timing==='after') { game.tick++; warn(game,side); }
      const partial=readFirstKillObservation(game,0);
      assert.equal(partial?.warningTiming,timing);
      game.tick++;
      kill(game,side);
      stepStrip(run,{});
      const closed=run.windows[0].combat?.firstKill;
      assert.deepEqual(closed,{
        version:1,room:0,endTick:game.tick,killTick:timing==='before'?101:100,
        deathEnemyIds:[front.id],survivingAllyIds:[side.id],eligibility:'eligible',warningTiming:timing,
        warnings:timing==='absent'?[]:[{enemyId:side.id,kind:'caster',source:'attack',tick:timing==='after'?101:100}],
      });
      assert.equal(readFirstKillObservation(game,0),undefined);
      return closed;
    });
    assert.deepEqual(rows[0],rows[1]);
  }
});

test('both arms retain simultaneous kills and ties, excluding dying allies and late or foreign arrivals',()=>{
  for(const arm of arms) {
    for(const simultaneous of [false,true]) {
      const {game,front}=fight(arm), side=simultaneous?ally(game):undefined;
      if(side)warn(game,side);
      kill(game,front);
      if(side)kill(game,side);
      const late=ally(game), foreign=ally(game,1);
      observeEnemyWarning(game,late,'attack');
      observeEnemyWarning(game,foreign,'attack');
      kill(game,foreign);
      assert.deepEqual(readFirstKillObservation(game,0),{version:1,room:0,endTick:100,killTick:100,
        deathEnemyIds:side?[front.id,side.id]:[front.id],survivingAllyIds:[],eligibility:'no-surviving-ally',warnings:[]});
    }
    const {game,front}=fight(arm), coKilled=ally(game), left=ally(game), right=ally(game);
    observeEnemyWarning(game,coKilled,'attack');
    game.tick++;
    kill(game,coKilled);
    observeEnemyWarning(game,right,'cover');
    observeEnemyWarning(game,left,'attack');
    kill(game,front);
    const row=readFirstKillObservation(game,0);
    assert.deepEqual(row?.deathEnemyIds,[front.id,coKilled.id]);
    assert.deepEqual(row?.survivingAllyIds,[left.id,right.id]);
    assert.equal(row?.warningTiming,'same-tick');
    assert.deepEqual(row?.warnings.map(({enemyId,source})=>[enemyId,source]),[[left.id,'attack'],[right.id,'cover']]);
  }
});

test('the next room and a restarted run begin with fresh observations',()=>{
  const {run,game,front}=fight('depth');
  kill(game,front);
  stepStrip(run,{});
  assert.equal(run.windows[0].combat?.firstKill?.eligibility,'no-surviving-ally');
  Object.assign(game.player,roomPoint(run.chunks[1],{x:400,y:310}));
  stepStrip(run,{});
  const empty={version:1,endTick:game.tick,room:1,deathEnemyIds:[],survivingAllyIds:[],eligibility:'no-kill',warnings:[]};
  assert.deepEqual(readFirstKillObservation(game,1),empty);
  const restart=createStrip(seed,initial,{...options('depth'),...observed});
  assert.deepEqual(readFirstKillObservation(restart.game,0),{...empty,room:0,endTick:0});
  assert.equal(readFirstKillObservation(restart.game,1),undefined);
});

test('defeat closes the observation at the terminal tick in both arms',()=>{
  for(const arm of arms) {
    for(const timer of [0,10]) {
      const {run,game,front}=fight(arm);
      ally(game).timer=timer;
      kill(game,front);
      game.player.hp=0;
      stepStrip(run,{});
      const window=run.windows[0], row=window.combat?.firstKill;
      assert.equal(window.died,true);
      assert.equal(row?.warningTiming,timer===0?'after':'absent');
      assert.equal(row?.endTick,window.endTick);
      assert.equal(row?.warnings[0]?.tick,timer===0?window.endTick:undefined);
      assert.equal(readFirstKillObservation(game,0),undefined);
    }
  }
});

test('observation preserves each arm’s tick hashes, event stream and random draws and replays deterministically',()=>{
  const firstWave=plan.waves[0], second={kind:'caster',affix:null,x:405,y:171} as const;
  const opening=initial.map(commit=>({...commit,plan:{...plan,budget:2,waves:[
    {...firstWave,altPads:[...firstWave.altPads,second],spawns:[...firstWave.spawns,second]},
  ]}}));
  for(const arm of arms) {
    const legacy=options(arm), enabled={...legacy,...observed};
    const without=createStrip(seed,opening,legacy), withObservation=createStrip(seed,opening,enabled);
    const inputs:Input[]=[];
    for(let tick=0;tick<360&&!withObservation.windows.length;tick++) {
      const enemy=without.game.enemies[0];
      const input={moveY:without.game.player.y>(enemy?.y??225)+85?-1:0,fire:true,aimX:enemy?.x??400,aimY:enemy?.y??225};
      inputs.push(input);
      stepStrip(without,input);
      stepStrip(withObservation,input);
      assert.equal(stripHash(withObservation),stripHash(without));
      assert.deepEqual(withObservation.game.events,without.game.events);
    }
    const row=withObservation.windows[0].combat?.firstKill;
    assert.equal(row?.eligibility,'eligible');
    assert.equal(row?.warningTiming,'after');
    const record={version:1 as const,mode:'strip' as const,contentVersion:STRIP_CONTENT,seed,initial:opening,
      inputs,commits:[],hash:stripHash(without)};
    assert.deepEqual(replayStrip({...record,options:enabled}).windows,withObservation.windows);
    assert.deepEqual(replayStrip({...record,options:legacy}).windows,without.windows);
    assert.equal(without.windows[0].combat?.firstKill,undefined);
    assert.equal(withObservation.game.combatRng(),without.game.combatRng());
    assert.equal(withObservation.game.decorationRng(),without.game.decorationRng());
  }
});

test('completed and open observations survive paired checkpoint and export in both arms',()=>{
  const contentVersion='strip-47+btb-pair-director-15';
  let pair=startPairedStudy('QA-01','fan',8);
  for(const index of [0,1] as const) {
    const arm=arms[index];
    assert.equal(pair.stages[index].director,arm);
    const {run,game,front}=fight(arm), side=ally(game);
    kill(game,front);
    game.tick++;
    warn(game,side);
    game.tick++;
    kill(game,side);
    stepStrip(run,{});
    Object.assign(game.player,roomPoint(run.chunks[1],{x:400,y:310}));
    stepStrip(run,{});
    const openFirstKill=readFirstKillObservation(game,1);
    assert.equal(openFirstKill?.eligibility,'no-kill');
    const window=run.windows[0];
    const session:SessionLog={version:1,meta:{sessionId:'local',playerId:'QA-01',director:'neutral',weapon:'fan',seed,contentVersion,startedAt:0},rooms:[{
      room:1,profileBefore:EMPTY_PROFILE,planFeatures:window.features,predictedLoss:window.predicted,observedLoss:window.observed,
      clearTimeSec:window.ticks/60,counters:[],counterShare:0,hpBefore:window.entryHp,hpAfter:window.hpAfter!,died:false,combat:window.combat,
    }]};
    const restoredSession=parseLog(serializeLog(session));
    assert.deepEqual(restoredSession.rooms[0].combat?.firstKill,window.combat?.firstKill);
    pair=finishPairedStage(pair,index,{status:'finished',session:restoredSession,windows:run.windows,openFirstKill});
    assert.deepEqual(pair.stages[index].result?.openFirstKill,openFirstKill);
    assert.equal(pair.stages[index].result?.contentVersion,contentVersion);
  }
  const values=new Map<string,string>();
  const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
  assert.equal(savePairedStudy(storage,pair).ok,true);
  assert.deepEqual(loadPairedStudy(storage),{ok:true,value:pair});
  const exported=exportPairedStudy(pair);
  assert.equal(exported,exportPairedStudy(pair));
  const stages=JSON.parse(exported!).stages;
  for(const {result} of stages) {
    const observation=result.windows[0].combat.firstKill;
    assert.equal(observation.warningTiming,'after');
    assert.deepEqual(result.rooms[0].combat.firstKill,observation);
  }
  assert.deepEqual(stages[0].result.windows[0].combat.firstKill,stages[1].result.windows[0].combat.firstKill);
});
