import assert from 'node:assert/strict';
import test from 'node:test';
import { beginAttackEvidence, sampleAttackEvidence } from '../src/crawler/attackEvidence.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { matchedDecisionOptions, PAIRED_TRACE_CONTENT, readDecisionTrace, startDecisionTrace,
  traceAttackContact, traceBirth, traceHostileProjectile, traceNativePhase, traceNativeWarning,
  traceDecision, traceLateEvidence, traceQualification, traceReadyOpportunity, traceSquadSearch, tracePlayerHit, traceRoom, traceVeto, traceAuxWarning, traceAuxPhases, traceRoomClear } from '../src/crawler/decisionTrace.ts';
import { exportPairedStudy, finishPairedStage, loadPairedStudy, savePairedStudy, startPairedStudy } from '../src/crawler/pairedStudy.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { decideReinforcement, detectReinforcement, RESEARCH_PRESSURE_DELAY, RESEARCH_REINFORCEMENT_TELL } from '../src/crawler/researchReinforcement.ts';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import { createStrip, stepStrip, stripHash } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';

const seed=1001;
const pads=[{x:150,y:120},{x:650,y:120},{x:220,y:200},{x:580,y:200}];
const spawn={kind:'warden',affix:null,x:390,y:120} as const;
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:4,target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
  waves:[{trigger:'entry',at:0,spawns:[spawn],altPads:pads},{trigger:'time',at:12,spawns:[{...spawn,...pads[0]}],altPads:pads}]};
const initial=[{index:0,key:'fixture',plan}];

test('synthetic first reserve has equal timing, fit and spending in both arms, including an unfinished trace',()=>{
  const runs=(['depth','adaptive'] as const).map(arm=>createStrip(seed,initial,{...matchedDecisionOptions(arm),plantedScreen:true,
    tide:false,memory:null,weapon:'echo',dominanceBudget:true}));
  for(const run of runs){
    const {game}=run;
    assert.equal(run.dominanceStreak,undefined);
    assert.equal(readDecisionTrace(game)?.rooms[0].waves[1].evaluation,'not-evaluated');
    game.enemies[0].hp=0;
    game.player.hp=1;
    stepStrip(run,{});
    const announced=readDecisionTrace(game)!.rooms[0].waves[1];
    assert.ok(announced.decision);
    assert.equal(announced.actualCost,0);
    assert.equal(announced.decision.geometry.defaultFits,true);
    assert.equal(announced.decision.announceTick-announced.decision.tick,RESEARCH_PRESSURE_DELAY);
    assert.equal(announced.decision.admitAfterTick-announced.decision.announceTick,RESEARCH_REINFORCEMENT_TELL);
    while(game.tick<announced.decision.admitAfterTick+2)stepStrip(run,{});
  }
  const [control,adaptive]=runs.map(({game})=>readDecisionTrace(game)!.rooms[0].waves[1]);
  assert.equal(control.decision!.announceTick,adaptive.decision!.announceTick);
  assert.equal(control.firstTimingTick,adaptive.firstTimingTick);
  assert.equal(control.decision?.consequence,'depth-control');
  assert.equal(control.decision?.legal,0);
  assert.deepEqual(control.defaultRoster,adaptive.defaultRoster);
  for(const wave of [control,adaptive]){
    assert.equal(wave.actualCost,wave.reserve);
    assert.equal(wave.decision?.admittedCost,wave.reserve);
    assert.equal(wave.births.length,1);
  }
});

test('a fresh late switch records the lock veto and keeps the selected reserve',()=>{
  const game=createGame(seed), build=upgradedBuild('echo');
  const spawns=plan.waves[1].spawns;
  startDecisionTrace(game,'adaptive');
  traceRoom(game,0,plan.budget,plan,4);
  game.tick=100;
  const detection=detectReinforcement({room:0,samples:[],records:[]},game.tick,game.live);
  const decision=decideReinforcement('adaptive',0,plan,1,build,detection,game.player.x);
  traceQualification(game,0,1,build,1,false,()=>detection,true);
  traceDecision(game,decision,spawns,{livingCost:0,openingCost:2,bodySlots:4,padCount:4,player:{x:400,y:350},
    defaultFits:true},traceSquadSearch().audit,build,1,false);
  const wave=()=>readDecisionTrace(game)!.rooms[0].waves[1];
  const selected=wave().decision!.selected;
  game.tick=105;
  traceLateEvidence(game,0,1,()=>({...detection,toTick:game.tick,habit:'dodge'}));
  game.tick=120;
  traceLateEvidence(game,0,1,()=>({...detection,toTick:game.tick,habit:'far'}));
  assert.equal(wave().lateEvidence?.tick,105);
  assert.equal(wave().lateEvidence?.detection.habit,'dodge');
  assert.deepEqual(wave().vetoes,[{reason:'late-locked',count:1,firstTick:105,lastTick:105,
    geometry:undefined,pressure:undefined}]);
  assert.deepEqual(wave().decision!.selected,selected);
});

test('attack IDs join actual dodge overlaps, recovery hits and windup interrupts to the paid birth',()=>{
  const game=createGame(seed), enemy=spawnEnemy(game,spawn);
  startDecisionTrace(game,'adaptive');
  traceRoom(game,0,plan.budget,plan,4);
  traceBirth(game,0,0,enemy,[spawn]);
  game.tick=10;
  traceNativeWarning(game,enemy,'attack');
  game.tick=20;
  traceNativePhase(game,enemy,'release');
  const shot={id:71};
  traceHostileProjectile(game,enemy,shot);
  game.player.dodgeTime=.1;
  game.player.dodgeAt=9;
  traceAttackContact(game,undefined,shot);
  assert.equal(readDecisionTrace(game)!.rooms[0].waves[0].attacks[0].attribution,'ambiguous');
  game.player.dodgeAt=20;
  assert.equal(readDecisionTrace(game)!.rooms[0].waves[0].attacks[0].answers.length,0);
  traceAttackContact(game,undefined,{id:72});
  traceAttackContact(game,undefined,shot);
  traceAttackContact(game,undefined,shot);
  game.tick=40;
  enemy.phase='recover';
  traceNativePhase(game,enemy,'recover');
  tracePlayerHit(game,enemy,{id:5,tick:39});
  tracePlayerHit(game,enemy,{id:6,tick:40});
  game.tick=55;
  traceNativePhase(game,enemy,'close');
  game.tick=61;
  enemy.phase='telegraph';
  traceNativeWarning(game,enemy,'attack');
  game.tick=64;
  enemy.hp=0;
  tracePlayerHit(game,enemy,{id:7,tick:62});
  traceNativePhase(game,enemy,'death');
  const [release,interrupt]=readDecisionTrace(game)!.rooms[0].waves[0].attacks;
  assert.equal(release.enemyId,enemy.id);
  assert.deepEqual(release.projectileIds,[71]);
  assert.deepEqual(release.answers,[{kind:'dodge-overlap',tick:20,projectileId:71},{kind:'recovery-hit',tick:40,playerAttackId:6}]);
  assert.equal(release.phase,'recovered');
  assert.equal(interrupt.attackId,release.attackId+1);
  assert.equal(interrupt.phase,'interrupted');
  assert.equal(interrupt.releaseTick,undefined);
  assert.deepEqual(interrupt.answers,[{kind:'interrupt-hit',tick:64,playerAttackId:7}]);
});

test('Split follow-up records landed spacing, a ready opportunity and distinct role hits',()=>{
  const game=createGame(seed);
  startDecisionTrace(game,'adaptive');
  const spawns=[{...spawn,x:270,y:220},{...spawn,x:480,y:220}];
  const pairPlan={...plan,waves:[plan.waves[0],{...plan.waves[1],spawns}]};
  traceRoom(game,0,pairPlan.budget,pairPlan,4);
  beginAttackEvidence(game,0);
  const build=game.player.build=upgradedBuild('echo');
  const detection=detectReinforcement({room:0,samples:[],records:[]},game.tick,game.live);
  const decision=decideReinforcement('adaptive',0,pairPlan,1,build,detection,game.player.x);
  decision.squad={family:'split',lead:0,partner:1,spawns,pads:spawns,score:1};
  traceDecision(game,decision,spawns,{livingCost:0,openingCost:2,bodySlots:4,padCount:4,player:game.player,
    defaultFits:true},traceSquadSearch().audit,build,1,false);
  const enemies=spawns.map((s,slot)=>{
    const e=spawnEnemy(game,s,s,0);
    traceBirth(game,0,1,e,spawns,slot);
    return e;
  });
  const [lead,partner]=enemies;
  game.walls=[];
  game.player.x=375;
  game.player.y=350;
  const evidence=()=>readDecisionTrace(game)!.rooms[0].waves[1].splitFollowup!;
  assert.equal(evidence().landingSeparation,210);
  assert.deepEqual(evidence().enemyIds,[lead.id,partner.id]);
  game.tick=1;
  game.player.shotCooldown=1;
  sampleAttackEvidence(game,false,false);
  traceReadyOpportunity(game,0);
  assert.equal(evidence().opportunity,undefined);
  tracePlayerHit(game,lead,{id:1,tick:0,targetsAtRelease:2});
  assert.equal(evidence().firstRoleHit,undefined);
  game.tick=2;
  for(const enemy of enemies)enemy.phase='chase';
  game.player.shotCooldown=0;
  sampleAttackEvidence(game,false,false);
  traceReadyOpportunity(game,0);
  assert.deepEqual(evidence().opportunity,{tick:2,eligibleTargets:2});
  const origin={id:10,tick:2,targetsAtRelease:2};
  tracePlayerHit(game,lead,origin);
  tracePlayerHit(game,lead,origin);
  tracePlayerHit(game,partner,{id:11,tick:2,targetsAtRelease:2});
  assert.deepEqual(evidence().firstRoleHit?.enemyIds,[lead.id]);
  tracePlayerHit(game,partner,origin);
  assert.deepEqual(evidence().firstRoleHit,{attackId:10,releaseTick:2,tick:2,eligibleTargets:2,
    enemyIds:[lead.id,partner.id]});
});

test('specialist release and recovery preserve unavailable attribution through room completion',()=>{
  const game=createGame(seed), enemy=spawnEnemy(game,spawn);
  startDecisionTrace(game,'adaptive');
  traceRoom(game,0,plan.budget,plan,4);
  traceBirth(game,0,0,enemy,[spawn]);
  enemy.chainFerry={stage:'windup',from:{x:390,y:120},to:{x:430,y:120},until:20};
  game.tick=10;
  traceAuxWarning(game,enemy,'chainFerry');
  game.tick=20;
  Object.assign(enemy.chainFerry,{stage:'crossing',releaseTick:20});
  traceAuxPhases(game,[enemy]);
  game.tick=30;
  Object.assign(enemy.chainFerry,{stage:'recover',recoverTick:30});
  traceAuxPhases(game,[enemy]);
  const attack=()=>readDecisionTrace(game)!.rooms[0].waves[0].attacks[0];
  assert.equal(attack().phase,'recovering');
  assert.equal(attack().unlinkedReleases,1);
  assert.equal(attack().attribution,'unavailable');
  game.tick=40;
  enemy.chainFerry.stage='done';
  traceAuxPhases(game,[enemy]);
  traceRoomClear(game,0);
  assert.equal(attack().phase,'recovered');
  assert.equal(attack().closedTick,40);
});

test('paired checkpoint and export preserve trace scope, veto, and unfinished arm across reload',()=>{
  const data=new Map<string,string>();
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  const pair=startPairedStudy('DEV-01','fan',0), game=createGame(seed);
  startDecisionTrace(game,'depth');
  traceRoom(game,0,plan.budget,plan,4);
  game.tick=174;
  traceVeto(game,0,1,'default-geometry');
  const result={status:'finished',reason:'explicitEnd',contentVersion:PAIRED_TRACE_CONTENT} as const;
  const trace=readDecisionTrace(game);
  assert.throws(()=>finishPairedStage(pair,0,{...result,contentVersion:'strip-49+btb-pair-rewards-17',decisionTrace:trace}),
    /Invalid decision trace/);
  const stage=finishPairedStage(pair,0,{...result,decisionTrace:trace});
  assert.equal(savePairedStudy(storage,stage).ok,true);
  const loaded=loadPairedStudy(storage);
  assert.ok(loaded.ok&&loaded.value);
  assert.deepEqual(loaded.value.stages,stage.stages);
  assert.throws(()=>finishPairedStage(loaded.value!,1,{...result,decisionTrace:trace}),/Invalid decision trace/);
  startDecisionTrace(game,'adaptive');
  traceRoom(game,0,plan.budget,plan,4);
  const build=upgradedBuild('fan'), spawns=plan.waves[1].spawns;
  const detection=detectReinforcement({room:0,samples:[],records:[]},game.tick,game.live);
  const decision=decideReinforcement('adaptive',0,plan,1,build,detection,game.player.x);
  const search=traceSquadSearch();
  search.observe({family:'open-gate',lead:0,spawns},{pads:[pads[0]],score:1});
  traceDecision(game,decision,spawns,{livingCost:0,openingCost:2,bodySlots:4,padCount:4,player:{x:400,y:354},
    defaultFits:true},search.audit,build,1,false);
  // Sample a separate reserve before locking in the checkpoint.
  traceRoom(game,1,plan.budget,plan,4);
  game.tick=180;
  const attackEvidence={burst:0,split:0,shortEpisodes:0,multiTargetAttacks:0,clusteredAttacks:0};
  traceQualification(game,1,1,build,1,false,()=>({...detection,attackEvidence,signals:{close:.4,far:.45}}));
  game.tick=195;
  traceQualification(game,1,1,build,1,false,()=>({...detection,attackEvidence,signals:{burst:.5,far:.45}}),true);
  const completed=finishPairedStage(loaded.value,1,{...result,decisionTrace:readDecisionTrace(game)});
  const exported=JSON.parse(exportPairedStudy(completed)!);
  const [depth,adaptive]=exported.stages.map((s:{result:{decisionTrace:unknown}})=>s.result.decisionTrace);
  assert.equal(depth.rooms[0].status,'unfinished');
  assert.deepEqual(depth.rooms[0].waves[1].vetoes,[{reason:'default-geometry',count:1,firstTick:174,lastTick:174}]);
  assert.equal(adaptive.arm,'adaptive');
  assert.equal(adaptive.episodeVersion,2);
  const [first,last]=adaptive.rooms[1].waves[1].samples[0];
  assert.deepEqual(first.tactics,['close','far']);
  assert.deepEqual(last.tactics,['burst','far']);
  assert.deepEqual(first.families,['bait','crossfire','screen']);
  assert.deepEqual(first.families,last.families);
  assert.deepEqual(adaptive.rooms[1].waves[1].samples,readDecisionTrace(game)!.rooms[1].waves[1].samples);
  assert.deepEqual(adaptive.rooms[0].waves[1].decision.alternatives[0].pads,[pads[0]]);
  const {decisionProtocol:_,...legacy}=pair;
  assert.equal(savePairedStudy(storage,legacy).ok,false);
  data.clear();
  assert.equal(savePairedStudy(storage,legacy).ok,true);
  const old=loadPairedStudy(storage);
  assert.ok(old.ok&&old.value);
  assert.equal(old.value.decisionProtocol,undefined);
});

test('new replay reproduces trace and resetting the recorder cannot change the gameplay hash',()=>{
  const options={...matchedDecisionOptions('adaptive'),weapon:'echo',tide:false,memory:null,matchedRewards:{}} as const;
  const controller=createStripController(seed,undefined,undefined,options);
  try {
    for(let i=0;i<440;i++)controller.step({fire:i>60,aimX:400,aimY:118});
    const record=JSON.parse(JSON.stringify(recordStrip(controller)));
    const trace=readDecisionTrace(controller.run.game);
    assert.ok(trace?.rooms.length);
    const previous={...record,contentVersion:record.contentVersion.replace('strip-51+','strip-50+')};
    assert.equal(stripHash(replayStrip(previous)),stripHash(controller.run));
    assert.throws(()=>replayStrip({...previous,options:{...previous.options,plantedScreen:true}}),/Incompatible shield/);
    const replay=replayStrip(record);
    assert.equal(stripHash(replay),stripHash(controller.run));
    assert.deepEqual(readDecisionTrace(replay.game),trace);
    assert.throws(()=>replayStrip({...record,contentVersion:record.contentVersion.replace(/^strip-51\+/,'strip-49+')}),
      /Incompatible decision trace/);
    startDecisionTrace(replay.game,'adaptive');
    for(let i=0;i<180;i++){
      stepStrip(replay,{});
      stepStrip(controller.run,{});
    }
    assert.equal(stripHash(replay),stripHash(controller.run));
    assert.deepEqual(readDecisionTrace(replay.game)?.rooms,[]);
  } finally {controller.dispose();}
});
