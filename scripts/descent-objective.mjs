// Development only. No paired study controller, hidden assists, or game writes.
import assert from 'node:assert/strict';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {driverV2} from './paired-bot-v2.mjs';
import {chunkAt,stripHash} from '../src/crawler/strip.ts';
import {recordStrip,replayStrip,EXECUTION_CONTENT} from '../src/crawler/stripReplay.ts';
import {finish,formationRead,formationCost,planStretch,stretchProblem,makeRng,planningSeed,requestKey} from '../src/crawler/planner.ts';
import {SETTINGS} from '../src/crawler/difficulty.ts';

const roster=room=>room.waves.map(w=>w.spawns.map(s=>s.kind));
function search(req,method){
  const start=performance.now(),slot=req.revision%3;
  const {key,initial,fallback,evaluate,propose,counters}=stretchProblem(structuredClone(req),method==='one'?slot:undefined);
  const random=makeRng(planningSeed(req,key),'proposals');
  let state=initial,current=evaluate(state),best=current,selected=state;
  assert.ok(Number.isFinite(current));
  const history=[];
  function save(attempt){
    history.push({attempt,best,current,selected:selected.rooms[slot]});
  }
  save(0);
  for(let i=0;i<SETTINGS.proposals;i++){
    const trial=propose(state,random,i),score=evaluate(trial);
    if(!Number.isFinite(score))continue;
    if(method==='walk'||score<=current){state=trial;current=score;}
    if(score<=best){selected=trial;best=score;}
    save(i+1);
  }
  return {finished:finish(req,key,selected,counters,fallback),history,counters,initial:requestKey(initial),ms:Math.round(performance.now()-start)};
}
function compare(req,plan){
  const runs=['three','one','walk'].map(method=>search(req,method));
  const prior=planStretch({...req,executionPlan:undefined});
  const [live]=runs,valid=Math.min(...runs.map(r=>r.history.length))-1;
  assert.ok(runs.every(r=>r.initial===live.initial));
  assert.deepEqual(live.finished.rooms,plan.rooms);
  assert.equal(live.history.length-1,plan.legalProposals);
  const snap=({attempt,best,current,selected})=>({attempt,best,current,lossError:Math.abs(selected.predictedLoss-selected.target),formationCost:formationCost([selected],live.counters),ready:formationRead(selected,live.counters).ready});
  return {chunk:req.revision,key:plan.key,initialHash:live.initial,counters:live.counters,initial:snap(live.history[0]),valid,
    matched:runs.map(r=>({...snap(r.history[valid]),totalValid:r.history.length-1,fullMs:r.ms})),
    live:snap(live.history.at(-1)),changedFromPrior:JSON.stringify(roster(plan.rooms[req.revision%3]))!==JSON.stringify(roster(prior.rooms[req.revision%3])),postSearchEnergy:plan.energy,postSearch:roster(plan.rooms[req.revision%3]),plannerFallback:plan.fallback};
}
const report={version:EXECUTION_CONTENT,methods:['three','one','walk'],attempts:SETTINGS.proposals,tickLimit:9000,runs:[]};
for(const seed of [1001,1002]){
  const requests=new Map();
  const c=createStripController(seed,undefined,req=>{
    const plan=planStretch(req);
    if(req.executionPlan)requests.set(req.revision,{req,plan});
    return plan;
  },{weapon:'reed',tide:false,living:true,gated:true,mods:true,memory:null,liveReinforcement:true,closeControlEvidence:true,tacticControlEvidence:true,reinforcementMoves:true,reinforcementFormations:true,reinforcementFallbacks:true,dominanceBudget:true,singleReinforcement:true,tacticalSquads:true,specialistSquads:true,teammateCover:true,executionPlan:true,rosterSafety:true,nativeRoles:true,plantedScreen:true,counterLearning:true,roomier:true,hookDisk:true,combatPacing:true,keeperNavigation:true,warningCleanup:true,relics:true,simpleKit:true,dryRun:true,evolvedForge:true});
  const {run:r}=c,g=r.game,drive=driverV2('reed','sustain'),staged=new Map();
  for(let n=0;n<report.tickLimit&&g.status!=='dead';n++){
    c.step(r.forgeChoice?{forgeLeave:true}:r.modChoice?{pick:0}:drive(r));
    for(const index of requests.keys()){
      const chunk=chunkAt(r,index);
      if(chunk?.dominanceBefore!==undefined&&!staged.has(index))staged.set(index,{waves:roster(chunk.plan),budget:chunk.plan.budget,unspent:chunk.squadUnspent??0});
    }
  }
  const replay=recordStrip(c);
  assert.equal(stripHash(replayStrip(JSON.parse(JSON.stringify(replay)))),replay.hash);
  report.runs.push({seed,tick:g.tick,status:g.status,replayHash:replay.hash,requests:[...requests].map(([index,{req,plan}])=>{
    const commit=c.commits.find(x=>x.index===index);
    return {...compare(req,plan),committed:roster(commit.plan),budget:commit.plan.budget,staged:staged.get(index)??null};
  }),decisions:r.researchReinforcement.records.map(x=>({chunk:x.chunk,reason:x.reason,family:x.squad?.family??null,
    fallback:!!x.formationFallback,births:x.spawned.map(s=>s.kind),actions:x.squad?.actions?.map(a=>a.execution)??[],shield:x.screen?.execution??null}))});
}
console.log(JSON.stringify(report,null,2));
