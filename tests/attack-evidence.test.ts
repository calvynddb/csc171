import test from 'node:test';
import assert from 'node:assert/strict';
import { liveAttackEvidence, planningBurst, readAttackEvidence } from '../src/crawler/attackEvidence.ts';
import { damageEnemy } from '../src/crawler/combat.ts';
import { matchedDecisionOptions, readDecisionTrace } from '../src/crawler/decisionTrace.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { exportPairedStudy, finishPairedStage, loadPairedStudy, savePairedStudy, startPairedStudy } from '../src/crawler/pairedStudy.ts';
import { planningSeed, relevantTactics, requestKey } from '../src/crawler/planner.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { researchDepthRequest } from '../src/crawler/researchDepth.ts';
import { detectReinforcement } from '../src/crawler/researchReinforcement.ts';
import type { Input } from '../src/crawler/simulation.ts';
import { createStrip, LEGACY_OPTIONS, roomPoint, stepStrip, stripHash } from '../src/crawler/strip.ts';
import type { StripRun } from '../src/crawler/strip.ts';
import { createStripController, prepareStripOpening } from '../src/crawler/stripPlanning.ts';
import type { PlanWorker } from '../src/crawler/stripPlanning.ts';
import { replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';

const seed=1005;
const arms=['depth','adaptive'] as const;
const options=(arm:typeof arms[number],weapon:Weapon='fan')=>({...LEGACY_OPTIONS,tide:false,gated:true,living:true,
  weapon,pairedResearch:arm,liveReinforcement:true as const,firstKillObservation:true as const});
const observed={attackEvidence:true} as const;
const pads=[{x:385,y:211},{x:415,y:211}];
const entryPads=[{x:220,y:180},{x:580,y:180}];
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:2,target:.12,predictedLoss:.12,
  opportunity:'clear',score:0,fallback:false,counters:[],waves:[
    {trigger:'entry',at:0,altPads:entryPads,spawns:entryPads.map(p=>({...p,kind:'caster',affix:null}))}
  ]};
const initial=Array.from({length:3},(_,index)=>({index,key:'attack-evidence',plan}));
const fight=(weapon:Weapon='fan',arm:typeof arms[number]='adaptive')=>createStrip(seed,initial,{...options(arm,weapon),...observed});

function arrange(run:StripRun,positions=pads) {
  const {game}=run;
  Object.assign(game.player,{x:400,y:310});
  assert.equal(game.enemies.length,positions.length);
  game.enemies.forEach((enemy,index)=>{
    delete enemy.entry;
    Object.assign(enemy,{...positions[index],hp:2000,maxHp:2000,phase:'idle',stun:100});
  });
}

function hold(step:(input:Input)=>void,ticks:number,input:Input={}) {
  for(let i=0;i<ticks;i++)step(input);
}

const fire={fire:true,aimX:400,aimY:211};
function bursts(step:(input:Input)=>void,input=fire,ticks=14) {
  for(let i=0;i<2;i++) {
    hold(step,ticks,input);
    hold(step,95);
  }
}
function detection(run:StripRun) {
  const {game}=run;
  return detectReinforcement(run.researchReinforcement!,game.tick,game.live,undefined,undefined,liveAttackEvidence(game,0));
}

test('both live arms record repeated real fire with ready gaps, then expire it',()=>{
  const rows=arms.map(arm=>{
    const run=fight('fan',arm), step=(input:Input)=>stepStrip(run,input);
    arrange(run);
    bursts(step);
    const row=readAttackEvidence(run.game,0)!;
    assert.equal(row.version,1);
    assert.equal(row.attacks.length,2);
    assert.deepEqual(row.episodes.map(e=>[e.triggers,e.closed]),[[1,true],[1,true]]);
    assert.ok(row.episodes[1].readyGapBefore>=10);
    assert.ok(row.eligibleTicks>row.readyTicks&&row.readyTicks>0);
    assert.equal(detection(run).attackEvidence?.shortEpisodes,2);
    assert.equal(detection(run).signals?.burst,.65);
    hold(step,301);
    assert.equal(detection(run).signals?.burst,undefined);
    assert.equal(detection(run).attackEvidence?.split,0);
    return row;
  });
  assert.deepEqual(rows[0],rows[1]);
});

test('held Fan and Mortar fire are sustained with different observed cadences',()=>{
  const cadences=['fan','mortar'].map(weapon=>{
    const run=fight(weapon as Weapon), step=(input:Input)=>stepStrip(run,input);
    arrange(run);
    hold(step,225,{...fire,aimY:180});
    hold(step,85);
    const row=readAttackEvidence(run.game,0)!;
    assert.ok(row.attacks.length>=3);
    assert.equal(row.episodes.length,1);
    assert.ok(row.episodes[0].lastActiveTick-row.episodes[0].startTick>=150);
    assert.equal(detection(run).signals?.burst,undefined);
    return row.episodes[0].cadenceTicks;
  });
  assert.ok(cadences[1]>cadences[0]);
});

test('one shot plus dodge, cooldown gaps, and targets out of reach supply no false burst',()=>{
  const run=fight(), step=(input:Input)=>stepStrip(run,input);
  arrange(run);
  hold(step,14,fire);
  step({dodge:true,moveX:1});
  hold(step,95);
  assert.equal(run.game.player.dodgeCooldown>0,false);
  assert.equal(readAttackEvidence(run.game,0)?.attacks.length,1);
  assert.equal(detection(run).attackEvidence?.shortEpisodes,1);
  assert.equal(detection(run).signals?.burst,undefined);

  const cooling=fight('mortar'), stepCooling=(input:Input)=>stepStrip(cooling,input);
  arrange(cooling);
  hold(stepCooling,14,fire);
  assert.equal(readAttackEvidence(cooling.game,0)?.attacks.length,1);
  assert.ok(cooling.game.player.shotCooldown>0);
  const ready=readAttackEvidence(cooling.game,0)?.readyTicks;
  hold(stepCooling,8);
  assert.equal(readAttackEvidence(cooling.game,0)?.readyTicks,ready);
  hold(stepCooling,145,fire);
  hold(stepCooling,90);
  assert.equal(readAttackEvidence(cooling.game,0)?.episodes.length,1);
  assert.equal(detection(cooling).signals?.burst,undefined);

  const empty=fight(), stepEmpty=(input:Input)=>stepStrip(empty,input);
  arrange(empty,[{x:50,y:50},{x:750,y:50}]);
  bursts(stepEmpty);
  const row=readAttackEvidence(empty.game,0)!;
  assert.equal(row.attacks.length,2);
  assert.equal(row.eligibleTicks,0);
  assert.equal(row.readyTicks,0);
  assert.deepEqual(row.episodes,[]);
  assert.equal(detection(empty).signals?.burst,undefined);
});

test('Fan pellets, Mortar splash and pool count distinct targets per originating attack',()=>{
  for(const weapon of ['fan','mortar'] as const) {
    const run=fight(weapon), step=(input:Input)=>stepStrip(run,input);
    arrange(run);
    bursts(step);
    const row=readAttackEvidence(run.game,0)!;
    assert.equal(new Set(row.attacks.map(a=>a.id)).size,2);
    assert.deepEqual(row.attacks.map(a=>[a.targetsAtRelease,a.targetsHit]),[[2,2],[2,2]]);
    assert.ok(run.game.enemies.every(enemy=>enemy.hp<2000));
    assert.equal(detection(run).attackEvidence?.split,.70);
  }
  const isolated=fight(), step=(input:Input)=>stepStrip(isolated,input);
  arrange(isolated,[{x:335,y:211},{x:465,y:211}]);
  for(const aimX of [335,465]){
    hold(step,14,{...fire,aimX});
    hold(step,95);
  }
  const row=readAttackEvidence(isolated.game,0)!;
  assert.deepEqual(row.attacks.map(a=>[a.targetsAtRelease,a.targetsHit]),[[2,1],[2,1]]);
  assert.equal(detection(isolated).attackEvidence?.split,0);
});


test('out-of-range time between actual shots does not split them into bursts',()=>{
  const run=fight(), step=(input:Input)=>stepStrip(run,input);
  arrange(run);
  for(let i=0;i<2;i++){
    hold(step,14,fire);
    run.game.enemies.forEach((enemy,index)=>Object.assign(enemy,{x:index===0?50:750,y:50}));
    hold(step,95);
    run.game.enemies.forEach((enemy,index)=>Object.assign(enemy,pads[index]));
  }
  const row=readAttackEvidence(run.game,0)!;
  assert.equal(row.attacks.length,2);
  assert.equal(row.episodes.length,1);
  assert.ok(row.readyTicks>0&&row.readyTicks<10);
  assert.equal(detection(run).signals?.burst,undefined);
});

test('a banked Bell and its Toll Wave share an attack ID, including repeated damage calls',()=>{
  const run=fight('echo'), {game}=run;
  arrange(run);
  game.player.build!.mods=['tollWave'];
  for(let n=0;n<2;n++){
    const previousShots=game.player.shots;
    for(let tick=0;tick<60&&previousShots===game.player.shots;tick++)stepStrip(run,fire);
    const shot=game.projectiles.at(-1)!;
    assert.equal(shot.source,'echo');
    shot.bounced=true;
    const [first,second]=game.enemies, before=second.hp;
    damageEnemy(game,first,1,shot);
    assert.ok(second.hp<before);
    damageEnemy(game,first,1,shot);
    shot.life=0;
    hold(input=>stepStrip(run,input),95);
  }
  const row=readAttackEvidence(game,0)!;
  assert.equal(new Set(row.attacks.map(a=>a.id)).size,2);
  assert.deepEqual(row.attacks.map(a=>a.targetsHit),[2,2]);
  assert.equal(detection(run).attackEvidence?.split,.70);
});


test('the live reserve records burst in both arms and keeps the depth roster',()=>{
  const reserve={x:590,y:155,kind:'warden',affix:null} as const;
  const opening=initial.map(commit=>({...commit,plan:{...plan,budget:9,waves:[
    plan.waves[0],{trigger:'time' as const,at:4,spawns:[reserve],altPads:[reserve]},
  ]}}));
  const records=arms.map(arm=>{
    const run=createStrip(seed,opening,{...options(arm),...observed}), step=(input:Input)=>stepStrip(run,input);
    arrange(run);
    bursts(step);
    assert.equal(run.researchReinforcement!.records.length,0);
    hold(step,28);
    const decision=run.researchReinforcement!.records[0];
    assert.ok(decision);
    assert.equal(decision.detection.signals?.burst,.65);
    assert.equal(decision.detection.attackEvidence?.split,.70);
    return decision;
  });
  assert.equal(records[0].announcedTick,records[1].announcedTick);
  assert.deepEqual(records[0].detection.attackEvidence,records[1].detection.attackEvidence);
  assert.equal(records[0].reason,'depth-control');
  assert.deepEqual(records[0].chosen,records[0].baseline);
});

test('fresh decision trace joins Split qualification to distinct player attacks in both arms',()=>{
  const reserve={x:590,y:155,kind:'warden',affix:null} as const;
  const opening=initial.map(commit=>({...commit,plan:{...plan,budget:4,waves:[
    plan.waves[0],{trigger:'time' as const,at:4,spawns:[reserve],altPads:[reserve]},
  ]}}));
  const rows=arms.map(arm=>{
    const run=createStrip(seed,opening,{...matchedDecisionOptions(arm),weapon:'fan',tide:false,memory:null});
    arrange(run);
    bursts(input=>stepStrip(run,input));
    for(const enemy of run.game.enemies)damageEnemy(run.game,enemy,enemy.hp+1,null);
    stepStrip(run,{});
    return readDecisionTrace(run.game)!.rooms[0].waves[1];
  });
  for(const row of rows){
    assert.ok(row.atDecision!.families.some(x=>x.family==='split'&&x.strength===.70));
    assert.equal(row.decision!.splitAttacks.length,2);
    assert.ok(row.decision!.splitAttacks.every(a=>a.targetsAtRelease===2&&a.targetsHit===2));
  }
  assert.deepEqual(rows[0].decision!.splitAttacks,rows[1].decision!.splitAttacks);
  assert.equal(rows[0].decision!.consequence,'depth-control');
  assert.equal(rows[0].decision!.alternatives.length+rows[0].decision!.flexAlternatives.length,0);
});

test('completed ordinary room drives only adaptive w+3 burst planning and resets on room entry',()=>{
  for(const arm of arms) {
    const opts={...options(arm),...observed}, requests:Parameters<PlanWorker['postMessage']>[0][]=[];
    const worker:PlanWorker={onmessage:null,onerror:null,postMessage:req=>requests.push(req),terminate(){}};
    const controller=createStripController(seed,()=>worker,undefined,opts,undefined,{...prepareStripOpening(seed,{...opts,pairedResearch:undefined}),initial});
    const {run}=controller, {game}=run;
    arrange(run);
    bursts(controller.step);
    for(const enemy of game.enemies)damageEnemy(game,enemy,enemy.hp+1,null);
    controller.step({});
    const first=run.windows[0], request=requests.find(r=>r.req.revision===3)?.req;
    assert.ok(first?.combat?.attackEvidence);
    assert.ok(request);
    assert.equal(request.attackBurst,arm==='adaptive'?.65:undefined);
    assert.equal(planningBurst(run.windows,game.tick+541),0);
    assert.equal(planningBurst([...run.windows,{...first,index:1,combat:undefined}],game.tick),0);
    if(arm==='adaptive'){
      const {attackBurst:_burst,...oldRequest}=request;
      assert.ok(relevantTactics(request).includes('burst'));
      assert.ok(!relevantTactics({...request,attackBurst:0}).includes('burst'));
      assert.equal(planningSeed(request,requestKey(request)),planningSeed(oldRequest,requestKey(oldRequest)));
      assert.notEqual(requestKey(request),requestKey(oldRequest));
      assert.equal(researchDepthRequest(request).attackBurst,undefined);
    }
    assert.equal(readAttackEvidence(game,0),undefined);
    Object.assign(game.player,roomPoint(run.chunks[1],{x:400,y:310}));
    controller.step({});
    assert.deepEqual(readAttackEvidence(game,1)?.attacks,[]);
    controller.dispose();
  }
});

test('observation leaves hashes, events and random draws equal and replays both formats',()=>{
  for(const arm of arms) {
    const legacy=options(arm), enabled={...legacy,...observed};
    const plain=createStrip(seed,initial,legacy), recorded=createStrip(seed,initial,enabled);
    const inputs:Input[]=[];
    for(let tick=0;tick<155;tick++) {
      const enemy=plain.game.enemies[0];
      const input={fire:tick%75<12,aimX:enemy?.x??400,aimY:enemy?.y??211};
      inputs.push(input);
      stepStrip(plain,input);
      stepStrip(recorded,input);
      assert.equal(stripHash(recorded),stripHash(plain));
      assert.deepEqual(recorded.game.events,plain.game.events);
    }
    const record={version:1 as const,mode:'strip' as const,contentVersion:STRIP_CONTENT,seed,initial,
      inputs,commits:[],hash:stripHash(recorded)};
    const current=replayStrip({...record,options:enabled});
    assert.deepEqual(current.windows,recorded.windows);
    assert.deepEqual(readAttackEvidence(current.game,0),readAttackEvidence(recorded.game,0));
    const previous={...record,contentVersion:STRIP_CONTENT.replace(/^strip-[0-9]+\+/,'strip-47+'),options:legacy};
    assert.deepEqual(replayStrip(previous).windows,plain.windows);
    assert.throws(()=>replayStrip({...previous,options:enabled}),/Incompatible attack evidence replay/);
    assert.equal(recorded.game.combatRng(),plain.game.combatRng());
    assert.equal(recorded.game.decorationRng(),plain.game.decorationRng());
  }
});

test('paired checkpoint and export round-trip open attack evidence in both arms',()=>{
  let pair=startPairedStudy('QA-01','fan',8);
  for(const index of [0,1] as const) {
    const run=fight('fan',arms[index]);
    arrange(run);
    bursts(input=>stepStrip(run,input));
    const openAttackEvidence=readAttackEvidence(run.game,0)!;
    pair=finishPairedStage(pair,index,{status:'finished',windows:run.windows,openAttackEvidence});
    assert.deepEqual(pair.stages[index].result?.openAttackEvidence,openAttackEvidence);
  }
  const values=new Map<string,string>();
  const storage={getItem:(key:string)=>values.get(key)??null,
    setItem:(key:string,value:string)=>{values.set(key,value);}};
  assert.equal(savePairedStudy(storage,pair).ok,true);
  assert.deepEqual(loadPairedStudy(storage),{ok:true,value:pair});
  const stages=JSON.parse(exportPairedStudy(pair)!).stages;
  assert.deepEqual(stages[0].result.openAttackEvidence,stages[1].result.openAttackEvidence);
  assert.equal(stages[0].result.openAttackEvidence.attacks.length,2);
});
