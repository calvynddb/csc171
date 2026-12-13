import { matchedDecisionOptions } from './decisionTrace.ts';
import { finishPairedStage, startPairedStudy } from './pairedStudy.ts';
import type { PairedStudy, PairedStorageResult, PairedStudyStorage, PairedStudyTelemetry } from './pairedStudy.ts';
import type { StripOptions, StripRun } from './strip.ts';

import { assertTrialSeed, PRIORITY_TRIAL_CONTENT, COORDINATED_TRIAL_CONTENT, KEEPER_POLICY_TRIAL_CONTENT, REPOSITION_TRIAL_CONTENT, PACE_TRIAL_CONTENT, ESCAPE_TRIAL_CONTENT, AREA_TRIAL_CONTENT, BIRTH_TRIAL_CONTENT, TOLL_TRIAL_CONTENT, TRIAL_CONTENT } from './trialVersion.ts';
export { PRIORITY_TRIAL_CONTENT, COORDINATED_TRIAL_CONTENT, KEEPER_POLICY_TRIAL_CONTENT, REPOSITION_TRIAL_CONTENT, PACE_TRIAL_CONTENT, ESCAPE_TRIAL_CONTENT, AREA_TRIAL_CONTENT, BIRTH_TRIAL_CONTENT, TRIAL_CONTENT, TOLL_TRIAL_CONTENT };
type TrialVersion=boolean|3|4|5|6|7|8|9|10; // boolean retains the original v1/v2 call sites
const version=(toll:TrialVersion)=>typeof toll==='number'?toll:toll?2:1;
export const trialContent=(toll:TrialVersion)=>toll===10?PRIORITY_TRIAL_CONTENT:toll===9?COORDINATED_TRIAL_CONTENT:toll===8?KEEPER_POLICY_TRIAL_CONTENT:toll===7?REPOSITION_TRIAL_CONTENT:toll===6?PACE_TRIAL_CONTENT:toll===5?ESCAPE_TRIAL_CONTENT:toll===4?AREA_TRIAL_CONTENT:toll===3?BIRTH_TRIAL_CONTENT:toll?TOLL_TRIAL_CONTENT:TRIAL_CONTENT;
const key=(toll:TrialVersion)=>'btb-descent-trial-'+version(toll);
export function trialOptions(arm:'adaptive'|'depth',matchedRewards:NonNullable<StripOptions['matchedRewards']>,seed:number,toll:TrialVersion=false):StripOptions{
  assertTrialSeed(seed);
  const revision=version(toll);
  return {...matchedDecisionOptions(arm),...(revision===10?{priorityTrial:true,...(arm==='adaptive'?{reservePriority:true as const}:{})}:{}),...(revision>=9?{coordinatedTrial:true,...(arm==='adaptive'?{reserveCoordination:true as const}:{})}:{}),...(revision>=8?{keeperPolicy:true}:{}),...(revision>=7?{keeperReposition:true}:{}),...(revision>=6?{keeperPace:true}:{}),...(revision>=5?{keeperEscape:true}:{}),...(revision>=4?{keeperAreas:true}:{}),...(revision>=3?{birthBinding:true}:{}),...(toll?{keeperToll:true}:{}),descentTrial:true,tide:false,memory:null,mods:true,pressurePacing:true,
    executionPlan:true,rosterSafety:true,nativeRoles:true,plantedScreen:true,roomier:true,hookDisk:true,
    combatPacing:true,keeperNavigation:true,warningCleanup:true,relics:true,simpleKit:true,dryRun:true,
    evolvedForge:true,teammateCover:true,tacticalSquads:true,matchedRewards,
    ...(arm==='adaptive'?{counterLearning:true,dominanceBudget:true}:{})};
}
export function finishTrial(pair:PairedStudy,index:0|1,t:PairedStudyTelemetry,pacing?:StripRun['pacing'],toll:TrialVersion=false){
  const {decisionTrace,reinforcements,behavior,committed,...base}=t;
  const next=finishPairedStage(pair,index,{...base,contentVersion:trialContent(toll)});
  if(next!==pair)Object.assign(next.stages[index].result!,structuredClone({decisionTrace,reinforcements,behavior,committed,pacing}));
  return next;
}
export function exportTrial(pair:PairedStudy,toll:TrialVersion=false){
  return JSON.stringify({mode:'descent-trial-dev',version:version(toll),contentVersion:trialContent(toll),pair});
}
function validEndpoint(r:NonNullable<PairedStudy['stages'][number]['result']>,tick:unknown){
  const clears=r.metrics?.ordinaryClears;
  if(clears===undefined||!Number.isInteger(clears)||clears<0||clears>8||
    typeof tick!=='number'||!Number.isInteger(tick)||tick<0||tick>43200||(r.metrics?.ticks!==undefined&&r.metrics.ticks!==tick))return false;
  if(r.status==='dead')return r.reason==='defeat';
  return r.reason===(clears===8?'limit':tick===43200?'timeLimit':'explicitEnd');
}
export function readTrial(raw:string,toll:TrialVersion=false):PairedStudy{
  const content=trialContent(toll);
  const data=JSON.parse(raw),p:PairedStudy=data.pair;
  if(data.mode!=='descent-trial-dev'||data.version!==version(toll)||data.contentVersion!==content||
    p?.mode!=='paired-study'||p.version!==1||p.decisionProtocol!==3||p.rewardProtocol!==1||
    p.ordinal>47||p.stages.length!==2||(!p.stages[0].result&&p.stages[1].result))throw new Error('Invalid development checkpoint.');
  assertTrialSeed(p.seed);
  const expected=startPairedStudy('DEV-01',p.weapon,p.ordinal);
  if(p.participantCode!==expected.participantCode||p.pairId!==expected.pairId||expected.seed!==p.seed||
    p.stages.some(({seed,index,director,result:r},i)=>seed!==p.seed||index!==i||director!==expected.stages[i].director||
      r&&(r.contentVersion!==content||r.decisionTrace?.version!==1||r.decisionTrace.episodeVersion!==2||r.decisionTrace.arm!==director||
        !['limit','timeLimit','defeat','explicitEnd'].includes(r.reason)||!['finished','dead'].includes(r.status)||
        (r.reason==='defeat')!==(r.status==='dead')||
        !Array.isArray(r.decisionTrace.rooms)||!validEndpoint(r,r.decisionTrace.endTick))))throw new Error('Invalid development assignment or trace.');
  return p;
}
export function loadTrial(storage:PairedStudyStorage,toll:TrialVersion=false):PairedStorageResult<PairedStudy|null>{
  try{const raw=storage.getItem(key(toll));return {ok:true,value:raw===null?null:readTrial(raw,toll)};}
  catch{return {ok:false,error:'Cannot read development checkpoint.'};}
}
export function saveTrial(storage:PairedStudyStorage,pair:PairedStudy,toll:TrialVersion=false):PairedStorageResult<PairedStudy>{
  try{
    const KEY=key(toll),raw=exportTrial(pair,toll),value=readTrial(raw,toll);
    storage.setItem(KEY,raw);
    if(storage.getItem(KEY)!==raw)throw new Error();
    return {ok:true,value};
  }catch{return {ok:false,error:'Could not verify development save. Keep this tab open.'};}
}
