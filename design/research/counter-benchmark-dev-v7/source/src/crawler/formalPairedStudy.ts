import { PAIRED_TRACE_CONTENT } from './decisionTrace.ts';
import { PAIRED_STARTERS } from './pairedRewards.ts';
import { loadCompletedPairedStudy, loadPairedStudy, pendingPairedStage, savePairedStudy, startPairedStudy } from './pairedStudy.ts';
import type { PairedStorageResult, PairedStudy, PairedStudyStorage } from './pairedStudy.ts';

const SCHEDULE_KEY='schedule-v1';
type Schedule={ assign:PairedStudy[]; identity:string };
type Progress={ next?:PairedStudy; last?:PairedStudy; resume:boolean };
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);

export function readFormalSchedule(text:string):PairedStorageResult<Schedule> {
  try {
    const data:unknown=JSON.parse(text);
    if(!record(data)||data.draft!=='logged-v1'||data.protocol!==2||data.scoring!==1||
      data.contentVersion!==PAIRED_TRACE_CONTENT||data.collectionAuthorized!==true||typeof data.code!=='string'||
      !Array.isArray(data.slots)||data.slots.length!==48) throw new Error();

    const code=data.code;
    const assign=data.slots.map((row:unknown)=>{
      if(!record(row)||typeof row.slot!=='number'||!Number.isInteger(row.slot)||row.slot<1||row.slot>48) throw new Error();
      const weapon=PAIRED_STARTERS.find(starter=>starter===row.weapon);
      if(!weapon) throw new Error();
      return startPairedStudy(code,weapon,row.slot-1);
    });
    if(new Set(assign.map(pair=>pair.ordinal)).size!==48||
      PAIRED_STARTERS.some(weapon=>['depth','adaptive'].some(first=>
        assign.filter(pair=>pair.weapon===weapon&&pair.stages[0].director===first).length!==4))) throw new Error();

    const identity=JSON.stringify([assign[0].participantCode,...assign.map(pair=>[pair.ordinal,pair.weapon])]);
    return {ok:true,value:{assign,identity}};
  } catch {
    return {ok:false,error:'The authorized director-20 schedule is invalid. Check the participant code, all 48 ordered slots and starter balance.'};
  }
}

function sameAllocation(saved:PairedStudy,assigned:PairedStudy) {
  // The ordinary study reader already validates seed and arm order against this pair ID.
  return saved.pairId===assigned.pairId&&saved.weapon===assigned.weapon&&
    saved.rewardProtocol===assigned.rewardProtocol&&saved.decisionProtocol===assigned.decisionProtocol&&
    saved.captureScreenshots===assigned.captureScreenshots;
}

export function formalProgress(storage:PairedStudyStorage,schedule:Schedule):PairedStorageResult<Progress> {
  try {
    const identity=storage.getItem(SCHEDULE_KEY);
    const active=loadPairedStudy(storage);
    if(!active.ok) return active;
    const saved=active.value;
    if(identity!==schedule.identity&&(identity!==null||saved)) {
      return {ok:false,error:'The authorized schedule differs from the schedule saved in this browser.'};
    }

    let next:PairedStudy|undefined, last:PairedStudy|undefined;
    for(const assigned of schedule.assign) {
      const archive=loadCompletedPairedStudy(storage,assigned.pairId);
      if(!archive.ok) return archive;
      if(archive.value) {
        if(next||!sameAllocation(archive.value,assigned)) {
          return {ok:false,error:'A completed pair conflicts with this schedule. Its archive is unchanged.'};
        }
        last=archive.value;
      } else next??=assigned;
    }
    if(saved&&pendingPairedStage(saved)) {
      // A completed archive can survive even if updating the active checkpoint failed.
      if(last&&sameAllocation(saved,last)) return {ok:true,value:{next,last,resume:false}};
      if(!next||!sameAllocation(saved,next)) return {ok:false,error:'The saved pair does not match the next scheduled assignment.'};
      return {ok:true,value:{next:saved,last,resume:true}};
    }
    if(saved&&(!last||!sameAllocation(saved,last))) {
      return {ok:false,error:'The saved completed pair is missing its matching archive.'};
    }
    return {ok:true,value:{next,last,resume:false}};
  } catch {
    return {ok:false,error:'Study storage is unavailable in this browser.'};
  }
}

export function saveFormalCheckpoint(storage:PairedStudyStorage,pair:PairedStudy):PairedStorageResult<PairedStudy> {
  const saved=loadPairedStudy(storage);
  if(!saved.ok) return saved;
  if(!saved.value||!sameAllocation(saved.value,pair)) {
    return {ok:false,error:'The active assignment changed. Reload the schedule before continuing.'};
  }
  return savePairedStudy(storage,pair);
}

export function openFormalAssignment(storage:PairedStudyStorage,schedule:Schedule,shown:PairedStudy):PairedStorageResult<PairedStudy> {
  const progress=formalProgress(storage,schedule);
  if(!progress.ok) return progress;
  const next=progress.value.next;
  if(!next||!sameAllocation(next,shown)) return {ok:false,error:'The scheduled pair changed. Reload this page.'};
  if(progress.value.resume) return {ok:true,value:next};
  try {
    storage.setItem(SCHEDULE_KEY,schedule.identity);
  } catch {
    return {ok:false,error:'The schedule could not be saved. Check browser storage and reload.'};
  }
  return savePairedStudy(storage,next);
}
