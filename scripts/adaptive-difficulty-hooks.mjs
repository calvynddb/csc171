import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {scheduledEdits} from './adaptive-difficulty-scheduled-edits.mjs';
import {allowanceEdits} from './adaptive-difficulty-allowance-edits.mjs';

export const observe = Symbol.for('btb.challenge.study');
export const qaSeeds = [74781,74782,74783];
export const evalSeeds = Array.from({length:48},(_,i)=>74801+i);

export function install({budgetPilot=false}={}){
  assert.match(process.argv[1],budgetPilot ? /[\\/]adaptive-difficulty-(budget-pilot|allowance-pilot|scheduled-pilot)\.mjs$/ : /[\\/]adaptive-difficulty-study\.mjs$/);
  const h="globalThis[Symbol.for('btb.challenge.study')]";
  const edits={
    'trialVersion.ts':[['seed<1001||seed>1024',
      '!((seed>=1001&&seed<=1024)||(seed>=74781&&seed<=74783)||(seed>=74801&&seed<=74848))']],
    'planner.ts':[
      ['parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?', `${h}?.seed?.(req) ?? parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?`],
      ['const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);',
        `const result=${h}?.search?.({req,initial,evaluate,propose,seed:planningSeed(req,key),cap:SETTINGS.proposals,hillClimb,makeRng,fallback}) ?? hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);`],
    ],
    'stripPlanning.ts':[
      ['const raw = request(index,run), req=paired ? pairedRequest(raw) : raw;',
        `const original=request(index,run), raw=${h}?.request?.(original,run) ?? original, req=paired ? pairedRequest(raw) : raw;`],
      ['  const layout = search || liveTheme ? generateStripLayout(layoutInput,planningSeed(req,result.key)^index,req.build,search) : fixed;',
        `  const nativeLayout = search || liveTheme ? generateStripLayout(layoutInput,planningSeed(req,result.key)^index,req.build,search) : fixed;
  const layout=${h}?.layout?.(index,nativeLayout,req) ?? nativeLayout;`],
      ['        commitChunk(run,commit);',`        ${h}?.commit?.(commit,run,inputCount);
        commitChunk(run,commit);`],
    ],
    'strip.ts':[['    const before=game.roomState.budgetBias;',`    const before=game.roomState.budgetBias;
    if(!landmark)${h}?.beforeFold?.(game,plan,chunk,run);`]],
  };
  if(budgetPilot) delete edits['trialVersion.ts'];
  if(budgetPilot) edits['planner.ts'].push([
    'export function budgetFor(req:PlanRequest,slot:0|1|2):number {',
    `export function budgetFor(req:PlanRequest,slot:0|1|2):number {
      const native=nativeBudgetFor(req,slot);
      return ${h}?.budget?.(req,slot,native,fightDepth(req,slot),liveStrip(req)) ?? native;
    }
    function nativeBudgetFor(req:PlanRequest,slot:0|1|2):number {`,
  ]);
  if(/adaptive-difficulty-(allowance|scheduled)-pilot\.mjs$/.test(process.argv[1])) {
    edits['planner.ts'].push(...allowanceEdits(h));
  }
  if(process.argv[1].endsWith('adaptive-difficulty-scheduled-pilot.mjs'))scheduledEdits(edits,h);
  registerHooks({load(url,context,next){
    const result=next(url,context);
    const name=Object.keys(edits).find(file=>url===new URL('../src/crawler/'+file,import.meta.url).href);
    if(!name)return result;
    let source=Buffer.from(result.source).toString('utf8');
    for(const [before,after] of edits[name]){
      const needle=source.includes('\r\n')?before.replaceAll('\n','\r\n'):before;
      assert.equal(source.split(needle).length,2,url+' '+before);
      source=source.replace(needle,after);
    }
    return {...result,source};
  }});
}

export function measuredSearch(problem, algorithm){
  const {initial,evaluate,propose,seed,cap,hillClimb,makeRng}=problem;
  const seen=new Set();
  let calls=0,invalid=0,minimum=Infinity,startScore;
  const measured=candidate=>{
    const score=evaluate(candidate);
    seen.add(JSON.stringify(candidate));
    if(++calls===1)startScore=score;
    if(score===null||!Number.isFinite(score))invalid++;
    else minimum=Math.min(minimum,score);
    return score;
  };
  let result;
  if(algorithm==='hill')result=hillClimb(initial,measured,propose,seed,cap);
  else {
    assert.equal(algorithm,'walk');
    const rng=makeRng(seed,'proposals');
    let parent=initial,best=initial,energy=measured(initial),legalProposals=0;
    assert.ok(Number.isFinite(energy));
    for(let i=0;i<cap;i++){
      const trial=propose(parent,rng,i), score=measured(trial);
      if(score===null||!Number.isFinite(score))continue;
      parent=trial;
      legalProposals++;
      if(score<=energy){best=trial;energy=score;}
    }
    result={best,energy,proposals:cap,legalProposals,meanUphill:0};
  }
  assert.equal(calls,cap+1);
  assert.equal(result.legalProposals,cap-invalid);
  assert.equal(result.energy,minimum);
  return {result,audit:{seed,calls,attempts:cap,invalid,duplicates:calls-seen.size,startScore,bestScore:minimum,
    fallback:problem.fallback}};
}
