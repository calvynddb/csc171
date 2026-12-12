import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mobile } from '../src/crawler/bots.ts';
import { SIX_CLEAR_CONTENT as PAIRED_TRACE_CONTENT, matchedDecisionOptions, readDecisionTrace } from '../src/crawler/decisionTrace.ts';
import { SETTINGS, STRIP_SETTINGS, stripFightDepth } from '../src/crawler/difficulty.ts';
import { distance, lineOfSight, waypoint } from '../src/crawler/geometry.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { PAIRED_STARTERS, pairedRewardChoices } from '../src/crawler/pairedRewards.ts';
import type { PairedRewardChoice } from '../src/crawler/pairedRewards.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { squadBudget, stageSingleReinforcement } from '../src/crawler/singleReinforcement.ts';
import { PLAYER_RADIUS } from '../src/crawler/simulation.ts';
import type { Input } from '../src/crawler/simulation.ts';
import { chunkAt, chunkIndexAt, roomTop } from '../src/crawler/strip.ts';
import { createStripController, planInWorker, prepareStripOpening } from '../src/crawler/stripPlanning.ts';

import {createHash} from 'node:crypto';
import {audit} from './optimizer-audit.ts';
import type {PlanWorker} from '../src/crawler/stripPlanning.ts';
const benchmark=process.argv.includes('--optimizer');
const comparisons=[];
const extended=process.argv.includes('--extended');
const seeds=extended?[1002,1004,1008,1014,1019,1024]:[1001,1005];
assert.ok(seeds.every(seed=>seed>=1001&&seed<=1024&&STRIP_SETTINGS.seeds.dev.includes(seed)));
const arms=['depth','adaptive'] as const;
type Starter=typeof PAIRED_STARTERS[number];
type Arm=typeof arms[number];
const out='production/qa/evidence/paired-decision-qualification';

function envelopes(seed:number,weapon:Starter){
  const profile={...structuredClone(EMPTY_PROFILE),rooms:6,fireShare:.73,dodgesPerMin:28};
  const build={...upgradedBuild(weapon),renewed:true as const};
  const open=arms.map(arm=>prepareStripOpening(seed,{weapon,...matchedDecisionOptions(arm)}).initial);
  assert.deepEqual(open[0],open[1]);
  return [0,1,2,3,4,5,6,7,8,9,10,11,12,13].flatMap(index=>{
    const depth=stripFightDepth(index);
    const req:PlanRequest={seed,runId:1,revision:index,depth,build,profile,
      frozen:[null,null,null],adaptiveBudget:true,budgetBias:4,difficulty:2,liveStrip:true,elites:true};
    const plans=index<3?open.map(commits=>commits[index]):arms.map(pairedResearch=>
      planInWorker({req,strip:{index,side:null},pairedResearch,decisionTrace:true}).commit!);
    if(plans[0].landmark)return [];
    const bodyCap=STRIP_SETTINGS.tactical.bodies[Math.min(2,depth-1)];
    const values=plans.map(({plan})=>[plan.budget,...stageSingleReinforcement(plan,build,0,bodyCap,
      index>=STRIP_SETTINGS.rooms.bossEvery?2:0).waves.map(w=>[w.trigger,w.at,squadBudget(w.spawns)])]);
    assert.deepEqual(values[0],values[1],JSON.stringify({seed,weapon,index,values}));
    return [{index,depth,bodyCap,budget:values[0][0],waves:values[0].slice(1)}];
  });
}

function play(seed:number,weapon:Starter,arm:Arm,mate?:readonly PairedRewardChoice[]){
  const requests:PlanRequest[]=[];
  const worker:PlanWorker={onmessage:null,onerror:null,terminate(){},postMessage(message){
    requests.push(structuredClone(message.req));
    this.onmessage!({data:planInWorker(message)});
  }};
  const controller=createStripController(seed,benchmark&&arm==='adaptive'?()=>worker:undefined,undefined,{...matchedDecisionOptions(arm),tide:false,memory:null,
    weapon,matchedRewards:mate?{mate}:{}});
  const {run}=controller,{game}=run;
  const input=():Input=>{
    if(run.pairedRewards?.current){
      return run.pairedRewards.entries.at(-1)?.appliedTick===undefined?{pairedRewardPicks:[]}:{pairedRewardContinue:true};
    }
    const p=game.player,room=chunkAt(run,chunkIndexAt(p.y,true,run.chunks))??run.chunks[0];
    const walls=game.walls.filter(w=>Math.abs(w.y+w.h/2-p.y)<750);
    const arena=game.arena?{...game.arena,solids:walls}:undefined;
    const enemies=game.enemies.filter(e=>e.homeChunk===room.index&&e.hp>0);
    if(!run.descentOpen&&!room.gateOpen&&(enemies.length||game.boss&&game.boss.hp>0)){
      const move=mobile({...game,enemies,walls,arena},{...SETTINGS.bots.default,...(weapon==='fan'?{reach:145}:{})});
      const incoming=enemies.find(e=>e.phase==='telegraph'&&e.lock!==undefined&&e.lock<=0&&e.timer<.15&&
        Math.hypot(e.aimX-p.x,e.aimY-p.y)<44&&lineOfSight(e,p,walls));
      if(incoming&&p.dodgeCooldown<=0)return {...move,dodge:true,moveX:p.y-incoming.y,moveY:incoming.x-p.x};
      return move;
    }
    const end={x:400,y:run.descentOpen?300:roomTop(room)-50};
    const next=waypoint(p,end,PLAYER_RADIUS,walls,arena);
    return {moveX:next.x-p.x,moveY:next.y-p.y,interact:!!room.landmark&&distance(p,end)<170};
  };
  try {
    for(let steps=0;steps<9000&&!run.finished&&game.status!=='dead';steps++)controller.step(input());
    const trace=readDecisionTrace(game)!;
    for(const req of requests){
      const room=trace.rooms.find(r=>r.room===req.revision);
      if(room&&[3,4,6,7].includes(req.revision)){
        const actual=controller.commits.find(c=>c.index===req.revision);
        const auditRow=audit(req);
        assert.ok(actual);
        const actualHash=createHash('sha256').update(JSON.stringify(actual.plan)).digest('hex');
        comparisons.push({seed,weapon,...auditRow,actualHash,workerMatches:actualHash===auditRow.workerPlanHash,
        committedWaves:actual.plan.waves.map(w=>w.spawns),staged:room.waves.map(w=>({
          wave:w.wave,defaultRoster:w.defaultRoster,decision:w.decision?.consequence,
          selected:w.decision?.selected,admitted:w.decision?.admitted,
          native:w.births.filter(b=>b.parentId===undefined),descendants:w.births.filter(b=>b.parentId!==undefined)})),
        births:room.waves.flatMap(w=>w.births.map(b=>b.kind))});
      }
    }
    const waves=trace.rooms.flatMap(r=>r.waves), attacks=waves.flatMap(w=>w.attacks);
    const births=waves.flatMap(w=>w.births), answers=attacks.flatMap(a=>a.answers);
    assert.equal(run.dominanceStreak,undefined);
    assert.equal(new Set(births.map(b=>b.enemyId)).size,births.length);
    assert.equal(new Set(attacks.map(a=>a.attackId)).size,attacks.length);
    for(const room of trace.rooms)assert.equal(room.plannedBudget,room.stagedBudget);
    for(const wave of waves){
      assert.ok(wave.actualCost<=wave.reserve);
      if(wave.decision){
        assert.equal(wave.decision.geometry.defaultFits,true);
        assert.equal(wave.decision.selectedCost,wave.reserve);
        if(wave.decision.admittedCost!==undefined)assert.equal(wave.decision.admittedCost,wave.reserve);
        if(arm==='depth'){
          assert.equal(wave.decision.consequence,'depth-control');
          assert.equal(wave.decision.legal+wave.decision.flexLegal,0);
        }
      }
      for(const a of wave.attacks){
        assert.ok(wave.births.some(b=>b.enemyId===a.enemyId&&b.tick<=a.warningTick));
        if(a.releaseTick!==undefined)assert.ok(a.releaseTick>=a.warningTick);
        if(a.recoveryTick!==undefined)assert.ok(a.recoveryTick>=(a.releaseTick??a.warningTick));
        for(const answer of a.answers)assert.ok(answer.tick>=a.warningTick);
      }
    }
    const tally=(entries:readonly string[])=>Object.fromEntries([...new Set(entries)].map(k=>[k,entries.filter(s=>s===k).length]));
    const stats={seed,weapon,arm,tick:game.tick,hp:game.player.hp,
      end:game.status==='dead'?'defeat':run.finished?'limit':'step-limit',
      roomBudgets:trace.rooms.map(({room,plannedBudget,bodyCap,waves})=>({room,depth:stripFightDepth(room),plannedBudget,bodyCap,
        reserve:waves.slice(1).reduce((sum,w)=>sum+w.reserve,0),spent:waves.slice(1).reduce((sum,w)=>sum+w.actualCost,0)})),
      rooms:trace.rooms.length,clears:run.pairedRewards?.ordinaryClears,births:births.length,
      reserved:waves.filter(w=>w.wave>0).reduce((sum,w)=>sum+w.reserve,0),
      spent:waves.filter(w=>w.wave>0).reduce((sum,w)=>sum+w.actualCost,0),
      evaluations:tally(waves.map(w=>w.decision?.consequence??w.evaluation)),
      qualified:tally(waves.flatMap(w=>Object.keys(w.qualifications))),
      materialBirths:waves.filter(w=>w.decision?.consequence==='material-revision'&&w.births.length>0).length,
      onTimeBirths:waves.filter(w=>w.decision&&w.births[0]?.tick===w.decision.admitAfterTick).length,
      splitFollowup:{landings:waves.filter(w=>w.splitFollowup).length,opportunities:waves.filter(w=>w.splitFollowup?.opportunity).length,
        roleAttacks:waves.filter(w=>w.splitFollowup?.firstRoleHit).length},
      families:tally(waves.flatMap(w=>w.decision?.family?[w.decision.family]:[])),
      vetoes:waves.flatMap(w=>w.vetoes).reduce<Record<string,number>>((tot,v)=>({...tot,[v.reason]:(tot[v.reason]??0)+v.count}),{}),
      warnings:attacks.length,releases:attacks.filter(a=>a.releaseTick!==undefined).length,
      recovery:attacks.filter(a=>a.recoveryTick!==undefined).length,omitted:waves.reduce((n,w)=>n+w.omittedAttacks,0),
      attackPhases:tally(attacks.map(a=>a.phase)),attribution:tally(attacks.map(a=>a.attribution)),answers:tally(answers.map(a=>a.kind)),
      rewards:(run.pairedRewards?.entries??[]).map(({milestone,status,picks})=>({milestone,status,picks}))};
    const examples=trace.rooms.flatMap(({room,waves})=>waves.flatMap(wave=>{
      const answered=wave.attacks.filter(a=>a.answers.length>0);
      const attacks=[answered.find(a=>a.releaseTick!==undefined)??answered[0]].filter(a=>a!==undefined);
      return wave.decision||wave.vetoes.length||attacks.length?[{room,...wave,attacks}]:[];
    }));
    return {stats,examples,choices:pairedRewardChoices(run.pairedRewards?.entries??[])};
  } finally {controller.dispose();}
}

const rows=[];
for(const seed of seeds)for(const weapon of PAIRED_STARTERS){
  const budgets=envelopes(seed,weapon);
  const {stats:depth,examples:d,choices}=play(seed,weapon,'depth');
  const {stats:adaptive,examples:a}=play(seed,weapon,'adaptive',choices);
  for(const left of depth.roomBudgets){
    const right=adaptive.roomBudgets.find(r=>r.room===left.room);
    if(right)assert.deepEqual([left.plannedBudget,left.bodyCap,left.reserve],[right.plannedBudget,right.bodyCap,right.reserve],
      JSON.stringify({seed,weapon,left,right}));
  }
  rows.push({seed,weapon,budgets,depth,adaptive,cases:{depth:d,adaptive:a}});
  console.log(JSON.stringify({seed,weapon,depth:depth.end,adaptive:adaptive.end,clears:[depth.clears,adaptive.clears]}));
}
mkdirSync(out,{recursive:true});
const filename=benchmark?'optimizer-provenance-v2-dev-'+seeds.join('-')+'.json':extended?'final-qa-dev-1002-1004-1008-1014-1019-1024.json':'phase4-dev-1001-1005.json';
if(benchmark){
  assert.ok(comparisons.length);
  console.log(JSON.stringify({reached:comparisons.length,starters:[...new Set(comparisons.map(c=>c.weapon))]}));
}
writeFileSync(out+'/'+filename,JSON.stringify({scope:'development-only-scripted-input',
  contentVersion:PAIRED_TRACE_CONTENT,traceVersion:1,seeds,rows,...(benchmark?{comparisons}:{})},null,0)+'\n',{flag:'wx'});
