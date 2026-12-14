import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {AFFIXES, ENEMIES} from '../src/crawler/content.ts';
import {requestKey, stretchProblem} from '../src/crawler/planner.ts';
import {EMPTY_PROFILE} from '../src/crawler/profile.ts';
import {planResearchDepth, researchDepthRequest} from '../src/crawler/researchDepth.ts';
import {shapeStripCommit} from '../src/crawler/stripPlanning.ts';

const root='production/qa/evidence/next-room-checkpoint-dev-v1';
const lock=JSON.parse(readFileSync(root+'/lock.json'));
const sha=data=>createHash('sha256').update(data).digest('hex');
for(const [file,digest] of Object.entries(lock.source))assert.equal(sha(readFileSync(file)),digest,file);
assert.equal(sha(readFileSync(root+'/protocol.md')),lock.protocol);

const rows=[], hashes={};
for(const weapon of lock.weapons)for(const schedule of lock.schedules)for(const seed of lock.seeds){
  const name=seed+'-'+weapon+'-'+schedule+'.json.gz';
  let raw;
  try {raw=readFileSync(root+'/'+name);} catch(error) {
    if(error.code!=='ENOENT')throw error;
    rows.push({seed,weapon,schedule,reason:'file-missing'});
    continue;
  }
  const row=JSON.parse(gunzipSync(raw));
  assert.deepEqual([row.seed,row.weapon,row.schedule],[seed,weapon,schedule]);
  hashes[name]=sha(raw);
  rows.push(row);
}
const birthKey=row=>JSON.stringify(row.births.map(birth=>JSON.stringify(birth)).sort());
const observed=row=>row&&Number.isFinite(row.fraction)&&row.births.length>0;
const mean=values=>values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
const diff=(left,right)=>observed(left)&&observed(right)&&left.staged===right.staged&&
  left.planned===right.planned&&left.bodyCap===right.bodyCap;
const checkpoint=row=>row.reason==='checkpoint';
const spend=wave=>wave.spawns.reduce((sum,s)=>sum+ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0),0);
const geometry=plan=>JSON.stringify([plan.h,plan.walls,plan.traps,plan.waves.map(w=>[
  w.trigger,w.at,w.side,w.spawns.map(s=>[s.x,s.y])])]);
const resources=plan=>JSON.stringify([plan.budget,plan.waves.map(spend)]);
const depthAudit={recovered:0,sameGeometry:0,sameSpend:0,exactShellAndSpend:0};
for(const {capture} of rows.filter(row=>row.capture)) {
  const {native,original,build}=capture;
  const req=researchDepthRequest({...native.req,build});
  const plan=planResearchDepth(req);
  const staged=shapeStripCommit(lock.target,{...plan,key:requestKey(req)},req,native.gated,null,true,native.roomier).plan;
  const sameGeometry=geometry(staged)===geometry(original),sameSpend=resources(staged)===resources(original);
  depthAudit.recovered++;
  depthAudit.sameGeometry+=Number(sameGeometry);
  depthAudit.sameSpend+=Number(sameSpend);
  depthAudit.exactShellAndSpend+=Number(sameGeometry&&sameSpend);
}
const blockedLegality=rows.filter(row=>row.capture&&!checkpoint(row)).map(({seed,weapon,schedule,capture})=>{
  const {seedAge,fresh,build,native}=capture;
  const common={...seedAge,profile:{...fresh,...Object.fromEntries(lock.profileFields.map(k=>[k,EMPTY_PROFILE[k]]))},
    build,counterEvidence:undefined};
  const unmodifiedBuild={...common,build:seedAge.build};
  const incumbent={rooms:native.result.rooms,offers:native.result.offers};
  return {seed,weapon,schedule,nativeRequestLegal:stretchProblem(native.req).evaluate(incumbent)!==null,
    cachedBuildLegal:stretchProblem(unmodifiedBuild).evaluate(incumbent)!==null,
    matchedRequestLegal:stretchProblem(common).evaluate(incumbent)!==null};
});
const compare=(rows,left,right)=>{
  const pairs=rows.filter(row=>diff(row.deployments?.[left],row.deployments?.[right]));
  const changed=pairs.filter(row=>birthKey(row.deployments[left])!==birthKey(row.deployments[right]));
  return {comparable:pairs.length, changed:changed.length,
    changedRaw:pairs.filter(row=>JSON.stringify(row.arms[left].raw)!==JSON.stringify(row.arms[right].raw)).length,
    changedStaged:pairs.filter(row=>row.arms[left].activatedPlan!==row.arms[right].activatedPlan).length,
    lossDelta:mean(pairs.map(row=>row.deployments[left].fraction-row.deployments[right].fraction)),
    changedCases:changed.map(row=>[row.seed,row.weapon,row.schedule])};
};
const explain=(rows)=>{
  const complete=rows.filter(checkpoint);
  const states=rows.reduce((counts,{reason})=>({...counts,[reason]:(counts[reason]??0)+1}),{});
  const arms=Object.fromEntries(lock.arms.map(arm=>[arm,{
    uniqueFirstGroups:new Set(complete.filter(row=>observed(row.deployments[arm])).map(row=>birthKey(row.deployments[arm]))).size,
    attempted:mean(complete.map(row=>row.arms[arm].attempts)),
    valid:mean(complete.map(row=>row.arms[arm].valid)),
    totalDefeat:complete.filter(row=>/^defeat/.test(row.deployments[arm].end)).length,
    noBirth:complete.filter(row=>row.deployments[arm].births.length===0).length,
    coreFallback:complete.filter(row=>row.arms[arm].fallback).length,
    runtimeMedianMs:complete.map(row=>row.arms[arm].ms).sort((a,b)=>a-b)[Math.floor(complete.length/2)]??null,
    meanBudget:mean(complete.map(row=>row.deployments[arm].staged).filter(Number.isFinite)),
  }]));
  for(const row of complete){
    assert.deepEqual(row.deployments.fresh,row.deployments.sham);
    assert.equal(row.arms.fresh.energy,row.arms.sham.energy);
    assert.equal(row.arms.fresh.attempts,lock.attempts);
  }
  const qualified=rows.filter(row=>row.separation===true);
  const transitions=compare(qualified,'fresh','delayed');
  const crossed=complete.flatMap(row=>{
    const {fresh,delayed}=row.deployments,{freshOld,delayedOld}=row.cross;
    if(!diff(fresh,delayed)||!diff(freshOld,delayedOld))return [];
    const newProbe=fresh.fraction-delayed.fraction,oldProbe=freshOld.fraction-delayedOld.fraction;
    return [{seed:row.seed,weapon:row.weapon,schedule:row.schedule,newProbe,oldProbe,interaction:newProbe-oldProbe}];
  });
  return {assigned:rows.length,states,sham:complete.length, qualified:qualified.length, arms, transitions,
    freshDelayed:compare(rows,'fresh','delayed'),freshProductionAge:compare(rows,'fresh','productionAge'),
    freshNeutral:compare(rows,'fresh','neutral'),priorityStandard:compare(rows,'nextRoom','fresh'), crossed};
};
const byCell=Object.fromEntries(lock.weapons.flatMap(weapon=>lock.schedules.map(schedule=>[
  weapon+'/'+schedule,explain(rows.filter(row=>row.weapon===weapon&&row.schedule===schedule))
])));
const checks=Object.fromEntries(lock.weapons.map(weapon=>[weapon,['close-sustain','sustain-close'].every(schedule=>{
  const cell=byCell[weapon+'/'+schedule];
  return cell.qualified>=lock.gate.minTacticSeparation&&cell.transitions.changed>=lock.gate.minAnyDirection;
})]));
const report={lockSha256:sha(readFileSync(root+'/lock.json')),hashes,all:explain(rows),byCell,checks,
  depthAudit,blockedLegality,
  distinctCheckpointInputHashes:new Set(rows.filter(row=>row.capture).map(row=>row.capture.checkpoint)).size,
  cachedTacticsEqualToDelayed:rows.filter(checkpoint).filter(row=>
    JSON.stringify(row.arms.productionAge.profiles)===JSON.stringify(row.arms.delayed.profiles)).length,
  priorityGate:compare(rows,'nextRoom','fresh').changed>=lock.nextGate.minChangedNativeBirths&&
    compare(rows,'nextRoom','fresh').comparable>=lock.nextGate.minCases&&
    compare(rows,'nextRoom','fresh').lossDelta<=lock.nextGate.maxObservedHarmIncrease,
  actualRequestHistory:rows.filter(checkpoint).reduce((counts,row)=>{
    const profile=row.capture;
    const key=profile.seedAge.profile.rooms+'/'+profile.old.rooms+'/'+profile.fresh.rooms;
    return {...counts,[key]:(counts[key]??0)+1};
  },{})};
if(process.argv.includes('--save')){
  assert.equal(Object.keys(hashes).length,rows.length,'Missing cases, no complete report yet');
  writeFileSync(root+'/summary.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
if(process.argv.includes('--verify'))assert.deepEqual(JSON.parse(readFileSync(root+'/summary.json')),report);
console.log(JSON.stringify({completed:Object.keys(hashes).length,states:report.all.states,checks,
  cases:Object.fromEntries(Object.entries(byCell).map(([cell,r])=>[cell,[r.assigned,r.sham,r.qualified,
    r.freshDelayed.comparable,r.freshDelayed.changed,r.transitions.changed,r.priorityStandard.changed]])),
  comparisons:Object.fromEntries(['freshDelayed','freshProductionAge','freshNeutral','priorityStandard'].map(key=>[key,report.all[key]])),
  crossed:report.all.crossed,actualRequestHistory:report.actualRequestHistory,
  cachedTacticsEqualToDelayed:report.cachedTacticsEqualToDelayed,depthAudit,priorityGate:report.priorityGate},null,2));
