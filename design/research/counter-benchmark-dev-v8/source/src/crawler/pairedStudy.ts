import type { AttackEvidenceSummary } from './attackEvidence.ts';
import { PAIRED_TRACE_CONTENT, EIGHT_CLEAR_CONTENT, SIX_CLEAR_CONTENT } from './decisionTrace.ts';
import { firstKillCategories } from './firstKillObservation.ts';
import type { FirstKillObservation } from './firstKillObservation.ts';
import { pairedScreenshotList } from './pairedStudyScreenshots.ts';
import type { PairedScreenshot } from './pairedStudyScreenshots.ts';
import { AFFIXES, ENEMIES, ITEMS, PERKS, WEAPONS } from './content.ts';
import type { Weapon } from './content.ts';
import type { RoomEntry, SessionLog } from './sessionLog.ts';
import type { WindowLog } from './strip.ts';
import { pairedRewardChoices, readPairedRewardChoices, readPairedRewardLedger } from './pairedRewards.ts';
import type { PairedRewardChoice, PairedRewardLedger, PairedRewardOptions } from './pairedRewards.ts';

export const PAIRED_STUDY_KEY='btb-paired-study-v1';
export const pairedStudyArchiveKey=(pairId:string)=>PAIRED_STUDY_KEY+':complete:'+pairId;
export type PairedDirector='depth'|'adaptive';
export type PairedStageIndex=0|1;
type Survey={adapted:number;fair:number};
type EndReason='limit'|'timeLimit'|'defeat'|'explicitEnd';
type Json=null|boolean|number|string|Json[]|{[key:string]:Json};
type RecordValue={ [key:string]:Json };
export interface PairedStudyTelemetry {
  rooms?:readonly RoomEntry[];
  windows?:readonly WindowLog[];
  openFirstKill?:FirstKillObservation;
  openAttackEvidence?:AttackEvidenceSummary;
  decisionTrace?:unknown;
  rewardLedger?:PairedRewardLedger;
  screenshots?:readonly PairedScreenshot[];
  contentVersion?:string;
  session?:SessionLog;
  survey?:Survey;
  status:'finished'|'dead';
  reason?:EndReason;
  reinforcements?:readonly unknown[];
  behavior?:readonly unknown[];
  committed?:readonly unknown[];
  metrics?:Readonly<Record<string,number>>;
}
export interface PairedStageResult {
  status:'finished'|'dead';
  reason:EndReason;
  rooms:RecordValue[];
  windows?:RecordValue[];
  openFirstKill?:RecordValue;
  openAttackEvidence?:RecordValue;
  decisionTrace?:RecordValue;
  rewardLedger?:PairedRewardLedger;
  screenshots?:PairedScreenshot[];
  survey?:Survey;
  contentVersion?:string;
  reinforcements?:Json[];
  behavior?:Json[];
  committed?:Json[];
  metrics?:Record<string,number>;
}
export interface PairedStudyStage { readonly index:PairedStageIndex; readonly director:PairedDirector; readonly seed:number; readonly result?:PairedStageResult }
export interface PairedStudy {
  readonly version:1;
  readonly mode:'paired-study';
  readonly pairId:string;
  readonly participantCode:string;
  readonly ordinal:number;
  readonly weapon:Weapon;
  readonly seed:number;
  readonly captureScreenshots?:true;
  readonly rewardProtocol?:1;
  readonly decisionProtocol?:1|2|3;
  readonly rewardProgress?:readonly PairedRewardChoice[];
  readonly stages:readonly [PairedStudyStage,PairedStudyStage];
}
export interface PairedStudyStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
export type PairedStorageResult<T>={ok:true;value:T}|{ok:false;error:string};

const isObject=(value:unknown):value is Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const rating=(value:unknown):value is number=>finite(value)&&Number.isInteger(value)&&value>=1&&value<=5;
const versionPattern=/^strip-[0-9]+\+[a-z0-9-]{1,25}$/i;
const deniedKey=/email|name|phone|address|playerid|sessionid|time(stamp)?started|startedat|raw|input|replay|contact|cookie|token|notes/i;
const privateKey=(key:string)=>deniedKey.test(key)&&!['damageTakenBy','impactContacts','floodpotImpactContacts','contacts'].includes(key);
const validKey=(key:string)=>/^[a-z][a-z0-9_]{0,39}$/i.test(key)&&!['constructor','prototype','__proto__'].includes(key);
const categorical=new Set<string>([
  ...Object.keys(AFFIXES),'completed','unfinished','opening','evaluated','not-evaluated','default-match','material-revision',
  'geometry-fallback','no-legal-counter','admission-geometry','default-geometry','late-locked','observed','ambiguous','unavailable',
  'dodge-overlap','recovery-hit','interrupt-hit','recovering','unresolved',
  ...firstKillCategories,
  ...Object.keys(ENEMIES),...Object.keys(ITEMS),...Object.keys(PERKS),'perk','heart',...Object.keys(WEAPONS),'neutral','depth','performance','adaptive','limit','defeat','explicitEnd',
  'close','far','mid','cover','bank','dodge','strafe','burst','sustain','static','item','chase','flank','hold','ambush',
  'toward','lateral','away','left','right','north','south','east','west','market','archive','cistern','foundry','crypt','boiler',
  'selected','pressure','no-compatible-action','no-legal-choice','no-better-legal-choice','unsafe-landing',
  'bait','crossfire','screen','sweep','split','open-gate','procession','squad-response','reangle','feint','native','chainFerry','wickkeeper','siltMason','crossing','signal','building','berm','built','spent','done','cancelled','allyLost','tender','stale-placement','ready','current','recover',
  'alternate-lane','standing-tell','baitClose','flankFar','shiftAngle','pending','move','windup','released','recovered','aborted','expired','blocked','interrupted',
  'entry','time','cleared','fallback','shrine','forge','bell','initial','reinforcement','base','counter','high','low','medium','decision','accepted','rejected','admitted','scheduled','entry-counter','retained','skipped','proposed','tactic-switch','no-signal','refined','depth-control','insufficient-evidence','no-legal-improvement','already-matched','baseline-candidate','behavior-response','formation-response','formation-fallback','shield-screen','fodder-split','pressure-delay','pressure-relief',
]);
function sanitize(value:unknown,depth=0,maxDepth=9):Json|undefined {
  if(depth>maxDepth) return undefined;
  if(value===null||typeof value==='boolean'||finite(value)) return value;
  if(typeof value==='string') return categorical.has(value)?value:undefined;
  if(Array.isArray(value)) return value.slice(0,512).flatMap(entry=>{const next=sanitize(entry,depth+1,maxDepth);return next===undefined?[]:[next];});
  if(isObject(value)) {
    const pairs=Object.entries(value).slice(0,128).flatMap(([key,entry])=>{
      if(!validKey(key)||privateKey(key)) return [];
      const next=sanitize(entry,depth+1,maxDepth);
      return next===undefined?[]:[[key,next] as const];
    });
    return Object.fromEntries(pairs);
  }
  return undefined;
}

const roomKeys=['room','profileBefore','planFeatures','predictedLoss','observedLoss','predictionError','clearTimeSec','counters','counterShare',
  'hpBefore','hpAfter','died','approaches','entrySides','combat'] as const;
const room=(value:RoomEntry):RecordValue=>{
  if(!Number.isSafeInteger(value.room)||value.room<1||typeof value.died!=='boolean') throw new Error('Invalid paired-study room record.');
  return sanitize(Object.fromEntries(roomKeys.map(key=>[key,value[key]]))) as RecordValue;
};
const windowKeys=['index','weapon','landmark','target','predicted','observed','entryHp','hpAfter','ticks','endTick','died','features',
  'predictionError','healingTotal','triggerTotal','combat'] as const;
const windowSummary=(value:WindowLog):RecordValue=>{
  if(!Number.isSafeInteger(value.index)||value.index<0||typeof value.died!=='boolean') throw new Error('Invalid paired-study window record.');
  return sanitize(Object.fromEntries(windowKeys.map(key=>[key,value[key]]))) as RecordValue;
};
const codePattern=/^(?=[A-Z0-9-]*[0-9])[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/;
const validCode=(value:string)=>value.length>=3&&value.length<=24&&codePattern.test(value);
const scope='Local paired-study';
const reasonValues=['limit','timeLimit','defeat','explicitEnd'] as const;

/** Zero-based consecutive slots balance order in blocks of two. Both arms share the same dev seed and starter weapon. */
export function startPairedStudy(participantCode:string,weapon:Weapon,ordinal:number,captureScreenshots=false):PairedStudy {
  const code=participantCode.trim().toUpperCase();
  if(!validCode(code)) throw new Error('Use an assigned participant code such as P-01, not a name or email.');
  if(!Object.hasOwn(WEAPONS,weapon)) throw new Error('Choose a valid paired-study weapon.');
  if(!Number.isSafeInteger(ordinal)||ordinal<0) throw new Error('Paired-study allocation must be a nonnegative whole number.');
  const seed=1001+Math.floor(ordinal/2)%24;
  const order:readonly [PairedDirector,PairedDirector]=ordinal%2===0?['depth','adaptive']:['adaptive','depth'];
  return {version:1,mode:'paired-study',pairId:code+'-'+ordinal.toString(36).toUpperCase(),participantCode:code,ordinal,weapon,seed,...(captureScreenshots?{captureScreenshots:true as const}:{}),
    rewardProtocol:1,decisionProtocol:3,
    stages:[{index:0,director:order[0],seed},{index:1,director:order[1],seed}]};
}

export function pendingPairedStage(pair:PairedStudy):PairedStudyStage|undefined {return pair.stages.find(stage=>stage.result===undefined);}

export function pairedRewardOptions(pair:PairedStudy):PairedRewardOptions|undefined {
  const stage=pendingPairedStage(pair);
  if(!pair.rewardProtocol||!stage)return;
  const cap=(pair.decisionProtocol??0)>=2?{ordinaryLimit:8 as const}:{};
  return stage.index===0?{...cap,resume:pair.rewardProgress??[]}:
    {...cap,mate:pairedRewardChoices(pair.stages[0].result?.rewardLedger?.entries??[])};
}

/** Finishing the same arm again is a no-op; finishing a later arm first is an error. */
export function finishPairedStage(pair:PairedStudy,index:PairedStageIndex,telemetry:PairedStudyTelemetry):PairedStudy {
  if(index!==0&&index!==1) throw new Error('Invalid paired-study stage.');
  const stage=pair.stages[index];
  if(stage.result) return pair;
  if(pendingPairedStage(pair)?.index!==index) throw new Error('Finish the current paired-study stage first.');
  const {session,status}=telemetry;
  if(status!=='finished'&&status!=='dead') throw new Error('Invalid paired-study finish status.');
  if(session&&(session.meta.seed!==stage.seed||session.meta.weapon!==pair.weapon)) throw new Error('Paired-study seed or weapon does not match this stage.');
  const reason=telemetry.reason??(status==='dead'?'defeat':'limit');
  if(!reasonValues.includes(reason)||(status==='dead')!==(reason==='defeat')) throw new Error('Invalid paired-study finish reason.');
  const survey=telemetry.survey??session?.survey;
  if(survey&&(!rating(survey.adapted)||!rating(survey.fair))) throw new Error('Paired-study survey scores must be 1 to 5.');
  const cv=telemetry.contentVersion??session?.meta.contentVersion;
  const screenshots=pair.captureScreenshots?pairedScreenshotList(telemetry.screenshots):[];
  const trace=telemetry.decisionTrace;
  if(trace!==undefined&&(!pair.decisionProtocol||cv!==(pair.decisionProtocol===3?PAIRED_TRACE_CONTENT:pair.decisionProtocol===2?EIGHT_CLEAR_CONTENT:SIX_CLEAR_CONTENT)||!isObject(trace)||trace.version!==1||
    trace.arm!==stage.director||!finite(trace.endTick)||!Array.isArray(trace.rooms)))throw new Error('Invalid decision trace.');
  const result:PairedStageResult={status,reason,rooms:(telemetry.rooms??session?.rooms??[]).slice(0,128).map(room),
    ...(screenshots.length?{screenshots}:{}),...(telemetry.windows?{windows:telemetry.windows.slice(0,256).map(windowSummary)}:{}), ...(survey?{survey:{adapted:survey.adapted,fair:survey.fair}}:{}),...(cv&&versionPattern.test(cv)?{contentVersion:cv}:{}),
    ...(telemetry.openAttackEvidence?{openAttackEvidence:sanitize(telemetry.openAttackEvidence) as RecordValue}:{}),
    ...(trace?{decisionTrace:sanitize(trace,0,10) as RecordValue}:{}),
    ...(pair.rewardProtocol&&telemetry.rewardLedger?{rewardLedger:readPairedRewardLedger(telemetry.rewardLedger)}:{}),
    ...(telemetry.openFirstKill?{openFirstKill:sanitize(telemetry.openFirstKill) as RecordValue}:{}),
    ...(telemetry.reinforcements?{reinforcements:sanitize(telemetry.reinforcements) as Json[]}:{}),
    ...(telemetry.behavior?{behavior:sanitize(telemetry.behavior) as Json[]}:{}),
    ...(telemetry.committed?{committed:sanitize(telemetry.committed) as Json[]}:{}),
    ...(telemetry.metrics?{metrics:Object.fromEntries(Object.entries(telemetry.metrics).filter(([key,n])=>validKey(key)&&!privateKey(key)&&finite(n)))}:{})};
  const completed={...stage,result};
  const {rewardProgress:_,...assignment}=pair;
  return {...assignment,stages:index===0?[completed,pair.stages[1]]:[pair.stages[0],completed]};
}

/** Parse a detached checkpoint; validate assignment and reproject results to remove stray persisted fields. */
function read(value:unknown):PairedStudy {
  if(!isObject(value)||value.version!==1||value.mode!=='paired-study'||typeof value.participantCode!=='string'||
    typeof value.weapon!=='string'||!finite(value.ordinal)||!Array.isArray(value.stages)||value.stages.length!==2) throw new Error('Invalid checkpoint.');
  let pair=startPairedStudy(value.participantCode,value.weapon as Weapon,value.ordinal,value.captureScreenshots===true);
  if(value.rewardProtocol===undefined){
    const {rewardProtocol:_,...legacy}=pair;
    pair=legacy;
  } else if(value.rewardProtocol!==1)throw new Error('Invalid reward protocol.');
  if(value.decisionProtocol===undefined){
    const {decisionProtocol:_,...legacy}=pair;
    pair=legacy;
  } else if((value.decisionProtocol===1||value.decisionProtocol===2)&&pair.rewardProtocol)pair={...pair,decisionProtocol:value.decisionProtocol};
  else if(value.decisionProtocol!==3||!pair.rewardProtocol)throw new Error('Invalid decision protocol.');
  if(value.pairId!==pair.pairId||value.seed!==pair.seed) throw new Error('Invalid pair assignment.');
  for(const index of [0,1] as const) {
    const stored=value.stages[index],expected=pair.stages[index];
    if(!isObject(stored)||stored.index!==index||stored.director!==expected.director||stored.seed!==expected.seed) throw new Error('Invalid stage assignment.');
    if(stored.result===undefined) continue;
    const result=stored.result;
    if(!isObject(result)||!Array.isArray(result.rooms)||(result.status!=='finished'&&result.status!=='dead')||
      typeof result.reason!=='string'||!reasonValues.includes(result.reason as EndReason)||
      (result.survey!==undefined&&(!isObject(result.survey)||!rating(result.survey.adapted)||!rating(result.survey.fair)))||
      (result.openAttackEvidence!==undefined&&!isObject(result.openAttackEvidence))||
      (result.rewardLedger!==undefined&&!pair.rewardProtocol)||
      (result.openFirstKill!==undefined&&!isObject(result.openFirstKill))||
      (result.windows!==undefined&&!Array.isArray(result.windows))||(result.reinforcements!==undefined&&!Array.isArray(result.reinforcements))||
      (result.behavior!==undefined&&!Array.isArray(result.behavior))||
      (result.committed!==undefined&&!Array.isArray(result.committed))||(result.metrics!==undefined&&!isObject(result.metrics))) throw new Error('Invalid stage result.');
    pair=finishPairedStage(pair,index,{status:result.status,reason:result.reason as EndReason,rooms:result.rooms as RoomEntry[],
      openAttackEvidence:result.openAttackEvidence as unknown as AttackEvidenceSummary|undefined,
      rewardLedger:result.rewardLedger===undefined?undefined:readPairedRewardLedger(result.rewardLedger),
      decisionTrace:result.decisionTrace,
      openFirstKill:result.openFirstKill as unknown as FirstKillObservation|undefined,
      survey:result.survey as Survey|undefined,reinforcements:result.reinforcements,behavior:result.behavior,committed:result.committed,metrics:result.metrics as Record<string,number>|undefined,
      windows:result.windows as WindowLog[]|undefined,screenshots:pair.captureScreenshots?pairedScreenshotList(result.screenshots):undefined,contentVersion:typeof result.contentVersion==='string'?result.contentVersion:undefined});
  }
  if(value.rewardProgress!==undefined){
    if(!pair.rewardProtocol||pendingPairedStage(pair)?.index!==0)throw new Error('Invalid reward checkpoint.');
    pair={...pair,rewardProgress:readPairedRewardChoices(value.rewardProgress)};
  }
  return pair;
}

export function savePairedStudy(storage:PairedStudyStorage,pair:PairedStudy):PairedStorageResult<PairedStudy> {
  try {
    const checked=read(pair);
    const payload=JSON.stringify(checked), active=storage.getItem(PAIRED_STUDY_KEY);
    if(active!==null) {
      let saved:PairedStudy;
      try {saved=read(JSON.parse(active));}
      catch {return {ok:false,error:scope+' checkpoint is unreadable. It has not been overwritten.'};}
      if(saved.pairId===checked.pairId&&(saved.weapon!==checked.weapon||saved.captureScreenshots!==checked.captureScreenshots||
        saved.rewardProtocol!==checked.rewardProtocol||saved.decisionProtocol!==checked.decisionProtocol)) {
        return {ok:false,error:scope+' assignment already exists with different options. Reload it before continuing.'};
      }
      if(saved.pairId===checked.pairId&&saved.rewardProgress?.length) {
        const ledger=checked.stages[0].result?.rewardLedger;
        const choices=ledger?pairedRewardChoices(ledger.entries):checked.rewardProgress;
        if(saved.rewardProgress.some(choice=>
          !choices?.some(current=>JSON.stringify(current)===JSON.stringify(choice))&&
          !ledger?.notReached.includes(choice.milestone)&&
          !ledger?.entries.some(entry=>entry.milestone===choice.milestone&&entry.status==='incompatible'))) {
          return {ok:false,error:scope+' already contains a saved reward choice. Reload it before continuing.'};
        }
      }
      if(saved.pairId===checked.pairId && saved.stages.some((stage,i)=>
        stage.result!==undefined&&JSON.stringify(stage.result)!==JSON.stringify(checked.stages[i].result))) {
        return {ok:false,error:scope+' checkpoint already contains a completed stage. Reload it before continuing.'};
      }
    }
    if(!pendingPairedStage(checked)) {
      const key=pairedStudyArchiveKey(checked.pairId), previous=storage.getItem(key);
      if(previous!==null && previous!==payload) return {ok:false,error:scope+' archive already contains a different completed pair. It has not been overwritten.'};
      if(previous===null) storage.setItem(key,payload);
    }
    storage.setItem(PAIRED_STUDY_KEY,payload);
    return {ok:true,value:checked};
  } catch {
    return {ok:false,error:scope+' save failed. Keep this tab open and retry.'};
  }
}
export function loadPairedStudy(storage:PairedStudyStorage):PairedStorageResult<PairedStudy|null> {
  let text:string|null;
  try {text=storage.getItem(PAIRED_STUDY_KEY);} catch {return {ok:false,error:scope+' storage is unavailable. Retry opening the checkpoint.'};}
  if(text===null) return {ok:true,value:null};
  try {return {ok:true,value:read(JSON.parse(text))};}
  catch {return {ok:false,error:scope+' checkpoint is unreadable. It has not been overwritten.'};}
}
/** Optional lookup for a previous completed participant after the active slot moves on. */
export function loadCompletedPairedStudy(storage:PairedStudyStorage,pairId:string):PairedStorageResult<PairedStudy|null> {
  try {
    const data=storage.getItem(pairedStudyArchiveKey(pairId));
    if(data===null) return {ok:true,value:null};
    const pair=read(JSON.parse(data));
    if(pair.pairId!==pairId||pendingPairedStage(pair)) throw new Error('Invalid completed pair.');
    return {ok:true,value:pair};
  } catch {return {ok:false,error:scope+' archive is unreadable. It has not been overwritten.'};}
}
export function exportPairedStudy(pair:PairedStudy):string|null {
  const checked=read(pair);
  return pendingPairedStage(checked)?null:JSON.stringify(checked,null,2);
}
