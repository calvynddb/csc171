import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

export const hook = Symbol.for('btb.offlineRollingSearch');
export const layoutHook = Symbol.for('btb.offlineRollingLayout');
export const seeds = Array.from({length:48}, (_,i)=>73101+i);
export const qaSeeds = [73091,73092];

export function installHooks(){
  assert.match(process.argv[1] ?? '', /[\\/]rolling-search-benchmark\.mjs$/);
  const hooks = new Map([
    ['planner.ts',[
      'const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);',
      `const dispatch=globalThis[Symbol.for('btb.offlineRollingSearch')];
      const result=dispatch ? dispatch({req,initial,evaluate,propose,seed:planningSeed(req,key),cap:SETTINGS.proposals,hillClimb,makeRng,fallback})
        : hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);`
    ]],
    ['trialVersion.ts',[
      '!Number.isInteger(seed)||seed<1001||seed>1024',
      '!Number.isInteger(seed)||!((seed>=1001&&seed<=1024)||(seed>=61001&&seed<=61096)||seed===73091||seed===73092||(seed>=73101&&seed<=73148))'
    ]],
    ['stripPlanning.ts',[
      'const staged = draftMender(stageStripWaves(layout,req.build,stripFightDepth(index)),req,stripFightDepth(index));',
      `globalThis[Symbol.for('btb.offlineRollingLayout')]?.(req,index,layout===layoutInput,liveTheme!==undefined);
      const staged = draftMender(stageStripWaves(layout,req.build,stripFightDepth(index)),req,stripFightDepth(index));`
    ]]
  ].map(([file,change])=>[new URL('../src/crawler/'+file,import.meta.url).href,change]));
  registerHooks({load(url,context,next){
    const result=next(url,context), change=hooks.get(url);
    if(!change)return result;
    const [old,replacement]=change, source=Buffer.from(result.source).toString('utf8');
    assert.equal(source.split(old).length,2,url);
    return {...result,source:source.replace(old,replacement)};
  }});
}

export function search(problem, algorithm, fingerprint){
  const {initial,evaluate,propose,seed,cap,hillClimb,makeRng}=problem;
  if (algorithm==='hill'&&!fingerprint) return {result:hillClimb(initial,evaluate,propose,seed,cap)};
  let evaluations=0, invalid=0, strictBest=0, bestTies=0, initialScore, minimum=Infinity;
  const seen=fingerprint ? new Set() : null, valid=seen ? new Set() : null;
  function measured(candidate){
    const score=evaluate(candidate), key=seen ? fingerprint(candidate) : null;
    if(seen)seen.add(key);
    if(evaluations++===0)initialScore=score;
    if(score===null||!Number.isFinite(score))invalid++;
    else{
      if(valid)valid.add(key);
      if(score<minimum){if(evaluations>1)strictBest++;minimum=score;}
      else if(score===minimum)bestTies++;
    }
    return score;
  }
  const from=performance.now();
  let result;
  if(algorithm==='hill')result=hillClimb(initial,measured,propose,seed,cap);
  else{
    assert.ok(algorithm==='random'||algorithm==='radius3',algorithm);
    const rng=makeRng(seed,'proposals');
    let best=initial, energy=measured(initial), parent=initial, legalProposals=0;
    assert.ok(Number.isFinite(energy));
    for(let i=0;i<cap;i++){
      if(algorithm==='random'||i%3===0)parent=initial;
      const trial=propose(parent,rng,i), score=measured(trial);
      if(score===null||!Number.isFinite(score))continue;
      legalProposals++;
      parent=trial;
      if(score<=energy){best=trial;energy=score;}
    }
    result={best,energy,proposals:cap,legalProposals,meanUphill:0};
  }
  const ms=performance.now()-from;
  assert.equal(evaluations,cap+1);
  assert.equal(result.legalProposals,cap-invalid);
  assert.equal(result.energy,minimum);
  return {result,stats:{evaluations,attempts:cap,invalid,unique:seen?.size,uniqueLegal:valid?.size,
    duplicateEvaluations:seen ? evaluations-seen.size : undefined,initialScore,strictBest,bestTies,ms}};
}
