import test from 'node:test';
import assert from 'node:assert/strict';
import { forgeDamage, forgeRank, forgeRecovery } from '../src/crawler/forgePath.ts';
import { readAttackEvidence } from '../src/crawler/attackEvidence.ts';
import { readFirstKillObservation } from '../src/crawler/firstKillObservation.ts';
import { pairedRewardLedger, PAIRED_REWARD_CONTENT, PAIRED_STARTERS } from '../src/crawler/pairedRewards.ts';
import type { PairedRewardOptions } from '../src/crawler/pairedRewards.ts';
import { exportPairedStudy, finishPairedStage, loadPairedStudy, pairedRewardOptions, savePairedStudy, startPairedStudy } from '../src/crawler/pairedStudy.ts';
import type { PairedStudyStorage } from '../src/crawler/pairedStudy.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import type { Input } from '../src/crawler/simulation.ts';
import { chunkAt, createStrip, LEGACY_OPTIONS, roomPoint, stepStrip, stripHash } from '../src/crawler/strip.ts';
import type { StripCommit, StripRun } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';

const seed=1005;
const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:0,target:.12,predictedLoss:0,opportunity:'clear',score:0,fallback:false,counters:[],waves:[]};
const combat:RoomPlan={...plan,waves:[{trigger:'entry',at:0,altPads:[],spawns:[{kind:'caster',x:350,y:140,affix:null}]}]};
const chambers:StripCommit[]=Array.from({length:12},(_,index)=>({index,key:'paired-rewards',plan,
  ...(index===2||index===5||index===8?{landmark:'shrine' as const}:index===9?{landmark:'bell' as const}:{})}));
const options={...LEGACY_OPTIONS,gated:true,living:true,pairedResearch:'depth' as const,attackEvidence:true as const,firstKillObservation:true as const};
const create=(matchedRewards:PairedRewardOptions,arm:'depth'|'adaptive'='depth',fightIndex=-1)=>
  createStrip(seed,chambers.map(chunk=>chunk.index===fightIndex?{...chunk,plan:combat}:chunk),
    {...options,weapon:'fan',pairedResearch:arm,matchedRewards});
function enter(run:StripRun,index:number) {
  Object.assign(run.game.player,roomPoint(chunkAt(run,index)!,{x:400,y:240}));
  stepStrip(run,{});
}
function openShrine(run:StripRun) {
  enter(run,0);
  enter(run,1);
  enter(run,2);
}
function openForge(run:StripRun) {
  enter(run,3);
  enter(run,4);
  enter(run,5);
}
const confirm=(run:StripRun)=>stepStrip(run,{pairedRewardContinue:true});
const pick=(run:StripRun,...picks:string[])=>stepStrip(run,{pairedRewardPicks:picks});
const finish=(run:StripRun)=>pairedRewardLedger(run.pairedRewards!,run.options.matchedRewards!);

test('all six starters enter real paired controllers with a clean independent loadout',()=>{
  for(const [index,weapon] of PAIRED_STARTERS.entries()){
    const pair=startPairedStudy('DEV-01',weapon,index);
    const stages=[pair,finishPairedStage(pair,0,{status:'dead'})];
    for(const [i,stagePair] of stages.entries()){
      const stage=stagePair.stages[i];
      const controller=createStripController(stage.seed,undefined,undefined,{...options,weapon,
        pairedResearch:stage.director,matchedRewards:pairedRewardOptions(stagePair)});
      assert.deepEqual(controller.run.pairedRewards?.entries,[]);
      assert.equal(controller.run.game.player.build?.weapon,weapon);
      assert.equal(forgeRank(controller.run.game.player.build),0);
      assert.equal(controller.run.game.profile.rooms,0);
      controller.dispose();
    }
  }
});

test('matching draws disregard encounter RNG and apply shrine and Forge choices once at their own stops',()=>{
  const first=create({});
  openShrine(first);
  const left=first.pairedRewards!;
  assert.equal(left.ordinaryClears,2);
  const id=left.entries[0].offered[0];
  const tick=first.game.tick;
  stepStrip(first,{moveX:1,dodge:true,fire:true});
  confirm(first);
  assert.equal(first.game.tick,tick);
  assert.equal(left.entries[0].status,'interrupted');
  pick(first,id);
  pick(first,id);
  confirm(first);
  assert.equal(first.game.tick,tick);
  assert.equal(left.entries[0].appliedTick,tick);
  assert.equal(left.entries[0].continuedTick,tick);
  openForge(first);
  assert.equal(left.ordinaryClears,4);
  assert.equal(left.entries[1].milestone,'forge-5');
  const beforeForge=first.game.tick;
  pick(first,'stock-0-0','stock-0-0');
  assert.equal(forgeRank(first.game.player.build),0);
  pick(first,'stock-0-0','stock-0-1');
  pick(first,'stock-0-0','stock-0-1');
  assert.equal(forgeRank(first.game.player.build),1);
  assert.ok(forgeDamage(first.game.player.build)>1);
  assert.ok(forgeRecovery(first.game.player.build)<1);
  confirm(first);
  assert.equal(first.game.tick,beforeForge);

  const pair=startPairedStudy('DEV-01','fan',8);
  const stage1=finishPairedStage(pair,0,{status:'finished',reason:'explicitEnd',rewardLedger:finish(first),contentVersion:PAIRED_REWARD_CONTENT});
  const second=create(pairedRewardOptions(stage1)!,'adaptive');
  assert.deepEqual(second.game.player.build?.perks,{});
  for(let i=0;i<50;i++)stepStrip(second,{});
  second.game.profile.rooms=5;
  openShrine(second);
  const right=second.pairedRewards!;
  assert.equal(forgeRank(second.game.player.build),0);
  assert.equal(right.entries[0].status,'matched');
  assert.deepEqual(right.entries[0].offered,left.entries[0].offered);
  assert.deepEqual(right.entries[0].after,left.entries[0].after);
  assert.ok(right.current?.name);
  const closed=second.windowsClosed;
  const secondTick=second.game.tick;
  stepStrip(second,{moveY:-1,item:true});
  assert.equal(second.windowsClosed,closed);
  confirm(second);
  assert.equal(second.game.tick,secondTick);
  assert.equal(second.windowsClosed,closed+1);
  openForge(second);
  assert.equal(right.entries[1].status,'matched');
  assert.deepEqual(right.entries[1].after,left.entries[1].after);
  assert.equal(forgeDamage(second.game.player.build),forgeDamage(first.game.player.build));
  assert.equal(forgeRecovery(second.game.player.build),forgeRecovery(first.game.player.build));
  confirm(second);
  assert.deepEqual(finish(second).notReached,[]);
  assert.equal(finish(second).unmatchedFrom,undefined);
});

test('reload restores a saved skip and carries only reward identities across an early first arm',()=>{
  let stored:string|null=null;
  const storage:PairedStudyStorage={getItem:()=>stored,setItem:(_key,value)=>{stored=value;}};
  const assignment=startPairedStudy('DEV-02','fan',8);
  const first=create(pairedRewardOptions(assignment)!);
  openShrine(first);
  pick(first);
  const {milestone,offered,picks}=first.pairedRewards!.entries[0];
  const checkpoint={...assignment,rewardProgress:[{milestone,offered,picks}]};
  assert.equal(savePairedStudy(storage,checkpoint).ok,true);
  assert.equal(savePairedStudy(storage,assignment).ok,false);
  const stale=finishPairedStage(assignment,0,{status:'dead',rewardLedger:finish(create({}))});
  assert.equal(savePairedStudy(storage,stale).ok,false);
  const reloaded=loadPairedStudy(storage);
  assert.ok(reloaded.ok&&reloaded.value);
  assert.equal(reloaded.value.seed,assignment.seed);
  const resumed=create(pairedRewardOptions(reloaded.value)!,'depth',3);
  assert.equal(resumed.game.tick,0);
  assert.equal(resumed.pairedRewards!.entries.length,0);
  openShrine(resumed);
  assert.equal(resumed.pairedRewards!.entries[0].status,'resumed');
  assert.equal(resumed.pairedRewards!.current?.name,'Reward skipped');
  confirm(resumed);
  enter(resumed,3);
  const early=finishPairedStage(reloaded.value,0,{status:'finished',reason:'explicitEnd',rewardLedger:finish(resumed),
    openFirstKill:readFirstKillObservation(resumed.game,3),openAttackEvidence:readAttackEvidence(resumed.game,3)});
  assert.equal(early.rewardProgress,undefined);
  assert.equal(savePairedStudy(storage,early).ok,true);
  assert.deepEqual(pairedRewardOptions(early),{ordinaryLimit:8,mate:[{milestone,offered,picks:[]}]});
  const mate=create(pairedRewardOptions(early)!,'adaptive');
  openShrine(mate);
  assert.equal(mate.pairedRewards!.entries[0].status,'matched');
  confirm(mate);
  openForge(mate);
  assert.equal(mate.pairedRewards!.entries[1].status,'unmatched');
  assert.equal(forgeRank(mate.game.player.build),0);
  const done=finishPairedStage(early,1,{status:'finished',reason:'timeLimit',rewardLedger:finish(mate)});
  const report=JSON.parse(exportPairedStudy(done)!);
  assert.equal(report.rewardProtocol,1);
  assert.equal(report.stages[1].result.rewardLedger.version,1);
  assert.equal(report.stages[1].result.rewardLedger.unmatchedFrom,'forge-5');
  assert.equal(report.stages[1].result.rewardLedger.entries[1].continuedTick,undefined);
  assert.equal(report.stages[0].result.openFirstKill?.room,3);
  assert.equal(report.stages[0].result.openAttackEvidence?.room,3);
});

test('incompatible and unvisited stops export separately and grant no reward early',()=>{
  const mate=[{milestone:'shrine-2',offered:['heart'],picks:['heart']},
    {milestone:'forge-5',offered:['stock-0-0','stock-0-1','stock-0-2','stock-0-3'],picks:['stock-0-0','stock-0-2']}];
  const run=create({mate});
  enter(run,0);
  assert.deepEqual(finish(run).notReached,['shrine-2','forge-5']);
  const hp=run.game.player.maxHp;
  openShrine(run);
  assert.equal(run.pairedRewards!.entries[0].status,'incompatible');
  assert.equal(run.game.player.maxHp,hp);
  assert.equal(forgeRank(run.game.player.build),0);
  assert.deepEqual(finish(run).notReached,['forge-5']);
  assert.equal(finish(run).unmatchedFrom,'shrine-2');
  confirm(run);
  openForge(run);
  assert.equal(run.pairedRewards!.entries[1].status,'matched');
  assert.equal(forgeRank(run.game.player.build),1);
  assert.equal(finish(run).unmatchedFrom,'shrine-2');
});

test('six ordinary clears finish after the second stop and a death during the sixth fight does not count',()=>{
  const run=create({},'depth',7);
  openShrine(run);
  pick(run);confirm(run);
  openForge(run);
  pick(run);confirm(run);
  enter(run,6);
  assert.equal(run.pairedRewards!.ordinaryClears,5);
  assert.equal(run.finished,false);
  enter(run,7);
  assert.equal(run.pairedRewards!.ordinaryClears,5);
  assert.equal(finish(run).fights.length,6);
  const fifthTick=run.game.tick;
  chunkAt(run,7)!.cursors[0]=1;
  for(const enemy of [...run.game.enemies,...run.parked])enemy.hp=0;
  stepStrip(run,{});
  assert.equal(run.pairedRewards!.ordinaryClears,6);
  assert.equal(run.finished,true);
  assert.equal(run.windows.filter(row=>row.landmark).length,2);
  assert.equal(run.windows.filter(row=>!row.landmark&&!row.died).length,6);
  enter(run,8);
  assert.equal(run.game.tick,fifthTick+1);
  assert.equal(chunkAt(run,8)?.entered,false);

  const defeat=create({},'depth',7);
  openShrine(defeat);pick(defeat);confirm(defeat);
  openForge(defeat);pick(defeat);confirm(defeat);
  enter(defeat,6);
  enter(defeat,7);
  defeat.game.player.hp=0;
  stepStrip(defeat,{});
  assert.equal(defeat.game.status,'dead');
  assert.equal(defeat.pairedRewards!.ordinaryClears,5);
  assert.equal(defeat.windows.at(-1)?.died,true);
  assert.equal(defeat.windows.at(-1)?.combat?.firstKill?.room,7);
});

test('new reward actions replay and the previous content still uses ordinary legacy rewards',()=>{
  const initial=chambers.slice(0,3);
  const matchedOptions={...options,matchedRewards:{}};
  const run=createStrip(seed,initial,matchedOptions);
  const inputs:Input[]=[];
  const step=(input:Input)=>{inputs.push(input);stepStrip(run,input);};
  for(let i=0;i<700&&!run.pairedRewards?.current;i++)step({moveY:-1});
  assert.equal(run.pairedRewards?.entries[0]?.milestone,'shrine-2');
  step({pairedRewardPicks:[run.pairedRewards!.entries[0].offered[0]]});
  step({pairedRewardContinue:true});
  const record={version:1 as const,mode:'strip' as const,seed,initial,inputs,commits:[],contentVersion:STRIP_CONTENT,
    options:matchedOptions,hash:stripHash(run),deferred:true as const};
  assert.deepEqual(replayStrip(record).pairedRewards,run.pairedRewards);
  assert.deepEqual(replayStrip({...record,contentVersion:STRIP_CONTENT.replace(/^strip-51\+/,'strip-49+')}).pairedRewards,run.pairedRewards);
  const previous=STRIP_CONTENT.replace(/^strip-51\+/,'strip-48+');
  assert.throws(()=>replayStrip({...record,contentVersion:previous}),/Incompatible matched reward/);
  const {rewardProtocol:_,...oldPair}=startPairedStudy('DEV-01','fan',8);
  assert.equal(pairedRewardOptions(oldPair),undefined);
  const legacy=createStrip(seed,initial,options);
  const legacyInputs=inputs.slice(0,-2);
  legacyInputs.forEach(input=>stepStrip(legacy,input));
  const old=replayStrip({...record,contentVersion:previous,options,hash:stripHash(legacy),inputs:legacyInputs});
  assert.equal(old.pairedRewards,undefined);
  assert.equal(old.finished,false);
  assert.equal(old.windows[1].combat?.attackEvidence?.room,1);
});

test('both fresh arms cross six, stop at eight and preserve the old checkpoint cap',()=>{
  const pair=startPairedStudy('DEV-08','fan',0);
  const data=new Map<string,string>();
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  for(const protocol of [1,2,3] as const){
    data.clear();
    assert.ok(savePairedStudy(storage,{...pair,decisionProtocol:protocol}).ok);
    const saved=loadPairedStudy(storage);
    assert.ok(saved.ok&&saved.value);
    assert.equal(pairedRewardOptions(saved.value)?.ordinaryLimit,protocol>=2?8:undefined);
  }
  let current=pair;
  for(const i of [0,1] as const){
    const run=create(pairedRewardOptions(current)!,current.stages[i].director);
    for(let index=0;index<12;index++){
      enter(run,index);
      if(run.pairedRewards!.current){
        if(!i)pick(run);
        confirm(run);
      }
      if(index===9){
        assert.ok(run.game.boss);
        run.game.boss.hp=0;
        stepStrip(run,{});
      }
      if(index>=7)assert.equal(run.pairedRewards!.ordinaryClears,Math.max(6,index-3));
      assert.equal(run.finished,index===11);
    }
    assert.deepEqual(finish(run).fights.map(f=>f.chunk),[0,1,3,4,6,7,10,11]);
    current=finishPairedStage(current,i,{status:'finished',reason:'limit',rewardLedger:finish(run)});
  }
  assert.equal(JSON.parse(exportPairedStudy(current)!).stages[1].result.rewardLedger.fights.length,8);
});
