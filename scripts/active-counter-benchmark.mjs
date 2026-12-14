// Offline development only. No automatic cohort launch or change to game options on disk.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {assertTrialSeed} from '../src/crawler/trialVersion.ts';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {projectileFrameObservers} from '../src/crawler/combat.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {distance} from '../src/crawler/geometry.ts';
import {compareRewards,upgradedBot,verifyAppliedReward,visibleScene} from './three-weapon-upgraded-policy.mjs';
import {measure,rules,verifyWave,watch} from './counter-benchmark-core.mjs';
import {placementPreference} from './counter-benchmark-placement.mjs';
import {chooseCounter} from './active-counter.mjs';
import {inspectExecution,physicalTrace} from './counter-observer-check.mjs';
import {lifecycle} from './counter-lifecycle.mjs';

const arms=['aware','random','depth'],weapons=['echo','fan','reed'],styles=['close-stay','sustain-stay'];
export function jobFor(seed,weapon,style){
  assertTrialSeed(seed);
  assert.ok(weapons.includes(weapon)&&styles.includes(style));
  const offset=(seed-1001+weapons.indexOf(weapon)+styles.indexOf(style))%3;
  const order=arms.slice(offset).concat(arms.slice(0,offset));
  if((seed-1001)%6>=3)order.reverse();
  return {seed,weapon,style,order};
}

export function optionsFor(job,arm){
  assert.ok(arms.includes(arm));
  const opts={...trialOptions(arm==='depth'?'depth':'adaptive',{ordinaryLimit:8},job.seed,10),weapon:job.weapon};
  // No second, cue-aware squad planner after an empty pilot selection.
  if(arm!=='depth')for(const key of ['dominanceBudget','counterLearning','pressurePacing','executionPlan',
    'tacticalSquads','specialistSquads','reinforcementMoves','reinforcementFormations'])delete opts[key];
  return opts;
}

export function installSelector(run,arm,job,decisions,log){
  if(arm==='depth')return;
  shieldPilotHooks.set(run.game,{reserveCoordinationV7:true,harrierReacquire:true,roleEvent:log?.record,select(req){
    const {selected,audit}=chooseCounter(req,arm,job,placementPreference(run,req));
    decisions.push(audit);
    return selected;
  }});
}

export function scoreReserve(record,wave,frames,evidence,target){
  const fit=measure(evidence),event=verifyWave(record,wave,frames);
  const check=inspectExecution(record,wave,frames);
  const verified=event.status==='verified'?event.family:'none';
  const unresolved=check==='unknown'||check!==verified||
    ['missing','missing-motion','missing-attack-trace'].includes(event.status);
  return {fit,event,check,unresolved,fitExecution:!fit[target]?false:unresolved?null:verified===target};
}

export function runOutcome(rows,reason){
  if(rows.some(r=>r.fitExecution===true))return 1;
  return reason==='technical'||rows.some(r=>r.fitExecution===null)?null:0;
}

export function totals(rooms){
  const decisions=rooms.filter(r=>r.status==='decision');
  const count=fn=>decisions.filter(fn).length;
  const two=decisions.filter(r=>r.choice?.gate==='two-options'&&r.fit[r.target]);
  return {
    rooms:rooms.length,decisions:decisions.length,
    gates:Object.fromEntries(['pressure','no-option','one-option','two-options'].map(g=>[g,count(r=>r.choice?.gate===g)])),
    eligible:count(r=>r.fit[r.target]),attempts:count(r=>r.selected!=null),
    matchingChoices:count(r=>r.fit[r.target]&&r.selected===r.target),
    matchedAdmissions:count(r=>r.fit[r.target]&&r.selected===r.target&&r.admission!=null&&!r.fallback),
    boundTargetPairs:count(r=>r.fit[r.target]&&r.binding==='bound'&&r.event.family===r.target),
    bothReleased:count(r=>r.fit[r.target]&&r.bothReleased&&r.event.family===r.target),
    executions:count(r=>r.event.status==='verified'&&!r.unresolved),
    matchingExecutions:count(r=>r.fitExecution===true),unresolved:count(r=>r.unresolved),
    spent:rooms.reduce((sum,r)=>sum+r.spent,0),
    twoOptionFit:{states:two.length,selectedMatches:two.filter(r=>r.selected===r.target).length,
      blindMatches:two.filter(r=>r.choice.blind===r.target).length,
      usedSignal:two.filter(r=>r.choice.usedSignal).length},
  };
}

function runArm(job,arm){
  const options=optionsFor(job,arm),controller=createStripController(job.seed,undefined,undefined,options);
  const {run}=controller,{game:g}=run,p=g.player,decisions=[],samples=new Map(),motion=watch();
  const drive=upgradedBot(job.weapon,job.style),inputs=createHash('sha256');
  const initial=stripHash(run),startBuild=structuredClone(p.build);
  const layout=run.chunks.map(({index,top,plan})=>[index,top,plan.shell,
    plan.walls.map(w=>[w.x,w.y,w.w,w.h]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3])]);
  const target=job.style==='close-stay'?'bait':'crossfire';
  let steps=0,anchor;
  const log=lifecycle(),physical=physicalTrace();
  installSelector(run,arm,job,decisions,log);
  projectileFrameObservers.set(g,game=>{motion.frame(game);physical.frame(game);log.frame(game);});
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<43200&&steps<45000){
      const scene=visibleScene(run),{input}=drive(run,scene),{tick}=g,shots=p.shots;
      const range=scene.target?distance(p,scene.target):null;
      inputs.update(JSON.stringify(input)+'\n');
      controller.step(input);
      verifyAppliedReward(run,input);
      steps++;
      if(range===null||g.tick!==tick+1)continue;
      anchor??=tick+rules.switchAt;
      if(!samples.has(scene.room))samples.set(scene.room,[]);
      samples.get(scene.room).push({tick,range,shot:p.shots>shots,aim:{x:Math.cos(p.angle),y:Math.sin(p.angle)}});
    }
    const clears=run.pairedRewards.ordinaryClears;
    const reason=g.status==='dead'?'defeat':clears===8?'limit':g.tick===43200?'timeLimit':'technical';
    const trace=readDecisionTrace(g),records=run.researchReinforcement.records;
    const rooms=trace.rooms.map(room=>{
      const wave=room.waves.find(w=>w.wave===1),d=wave?.decision;
      const base={room:room.room,planned:room.plannedBudget,staged:room.stagedBudget,cap:room.bodyCap,
        opener:room.waves.find(w=>w.wave===0)?.actualCost??0,spent:room.waves.reduce((n,w)=>n+w.actualCost,0)};
      if(!d)return {...base,status:'no-decision'};
      const choice=decisions.find(c=>c.room===room.room&&c.wave===1&&c.tick===d.tick);
      if(arm!=='depth'){
        assert.ok(choice,'Missing active selector audit');
        assert.equal(choice.choice,records.find(r=>r.chunk===room.room&&r.wave===1)?.squad?.family);
      }
      const rec=records.find(r=>r.chunk===room.room&&r.wave===1);
      const roles=rec?.binding?.source==='incidental'?rec.incidental:rec?.squad;
      const bothReleased=rec?.binding?.status==='bound'&&roles?.actions?.length===2&&
        roles.actions.every(a=>a.execution?.releaseTick!=null&&wave.attacks.some(at=>
          at.enemyId===a.actorId&&at.releaseTick===a.execution.releaseTick&&at.warningTick===a.execution.windupTick));
      const evidence=(samples.get(room.room)??[]).filter(s=>s.tick<d.tick&&s.tick>=Math.max(anchor??Infinity,d.tick-rules.lookback));
      return {...base,status:'decision',target,choice,evidence,selected:d.family,warning:d.announceTick,
        selectedCost:d.selectedCost,admittedCost:d.admittedCost,reserveSpend:wave.actualCost,
        admission:d.admittedTick,births:wave.births.filter(b=>b.parentId===null||b.parentId===undefined).length,
        binding:rec?.binding?.status,source:rec?.binding?.source,fallback:!!rec?.formationFallback,bothReleased,
        ...scoreReserve(rec,wave,motion.frames,evidence,target)};
    });
    return {summary:{arm,initial,startBuild,layout,reason,steps,tick:g.tick,clears,end:stripHash(run),
      inputs:inputs.digest('hex'),rewardLedger:pairedRewardLedger(run.pairedRewards,options.matchedRewards),
      rooms,counts:totals(rooms),outcome:runOutcome(rooms,reason)},decisions,records:structuredClone(records),
      trace,frames:motion.frames,physical:physical.data,transitions:log.events};
  }finally{
    projectileFrameObservers.delete(g);
    shieldPilotHooks.delete(g);
    controller.dispose();
  }
}

export function compareActive(aware,random){
  assert.deepEqual(aware.summary.startBuild,random.summary.startBuild);
  assert.equal(aware.summary.initial,random.summary.initial);
  const shared=[];
  for(const a of aware.summary.rooms){
    const b=random.summary.rooms.find(x=>x.room===a.room);
    if(!b)continue;
    for(const k of ['planned','staged','cap','opener'])assert.equal(a[k],b[k],k+' differs at room '+a.room);
    if(a.choice&&b.choice)assert.equal(a.choice.cost,b.choice.cost);
    shared.push(a.room);
  }
  const rewards=compareRewards([aware,random]);
  assert.equal(rewards.status,'compatible','Active arms have different rewards or combat builds');
  const x=aware.summary.outcome,y=random.summary.outcome;
  return {shared,rewards,pairedDifference:x==null||y==null?null:x-y};
}

export function runTriple(seed,weapon,style){
  const job=jobFor(seed,weapon,style);
  const results=Object.fromEntries(job.order.map(arm=>[arm,runArm(job,arm)]));
  const {aware,random,depth}=results;
  for(const other of [random,depth]){
    assert.deepEqual(aware.summary.layout,other.summary.layout);
    assert.deepEqual(aware.summary.startBuild,other.summary.startBuild);
  }
  const matched=compareActive(aware,random);
  const rewards=compareRewards([aware,depth]);
  return {job,results,matched,rewards};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [command,seed,weapon,style,path]=process.argv.slice(2);
  assert.ok(command==='dev-triple'&&path?.endsWith('.json.gz'),'Expected dev-triple SEED WEAPON STYLE NEW.json.gz');
  assert.ok(!existsSync(path),'Output already exists');
  const result=runTriple(Number(seed),weapon,style);
  writeFileSync(path,gzipSync(JSON.stringify(result)),{flag:'wx'});
}
