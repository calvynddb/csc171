import { exportTrial, readTrial } from './descentTrial.ts';
import { startPairedStudy } from './pairedStudy.ts';
import type { PairedStudy, PairedStudyStorage, PairedStorageResult } from './pairedStudy.ts';
import type { Weapon } from './content.ts';

export const rehearsalKey='btb-rehearsal-v1-trial10';
type Answers={adapted:number;fair:number};
type Rehearsal=PairedStudy & {skippedSurveys?:number[]};
export const surveyIndex=(pair:Rehearsal)=>pair.stages.findIndex(s=>s.result&&!s.result.survey&&!pair.skippedSurveys?.includes(s.index));
export const complete=(pair:Rehearsal)=>!!pair.stages[1].result&&surveyIndex(pair)===-1;

export function rehearsalPlan(csv:string){
  const slots=csv.trim().split(/\r?\n/).slice(1).map((line,i)=>{
    const [play,slot,,weapon,first]=line.split(',');
    const pair=startPairedStudy('DEV-01',weapon as Weapon,Number(slot)-1);
    if(Number(play)!==i+1||pair.ordinal>=48||pair.stages[0].director!==first)throw Error('Invalid rehearsal slot.');
    return pair;
  });
  if(new Set(slots.map(p=>p.ordinal)).size!==48||slots.length!==48)throw Error('Invalid rehearsal order.');
  return slots;
}

export function exportRehearsal(pair:Rehearsal){
  return JSON.stringify({mode:'paired-rehearsal-dev',version:1,complete:complete(pair),trial:JSON.parse(exportTrial(pair,10))});
}
export function readRehearsal(raw:string):Rehearsal{
  const data=JSON.parse(raw);
  if(data.mode!=='paired-rehearsal-dev'||data.version!==1)throw Error('Wrong rehearsal version.');
  const p:Rehearsal=readTrial(JSON.stringify(data.trial),10);
  const skipped=p.skippedSurveys??[];
  if(!Array.isArray(skipped)||new Set(skipped).size!==skipped.length||
    skipped.some(i=>![0,1].includes(i)||!p.stages[i].result||p.stages[i].result?.survey)||
    p.stages.some(s=>s.result?.survey&&![s.result.survey.adapted,s.result.survey.fair].every(x=>Number.isInteger(x)&&x>=1&&x<=5))||
    (p.stages[1].result&&surveyIndex(p)===0)||data.complete!==complete(p))throw Error('Invalid survey state.');
  return p;
}
export function answerRehearsal(pair:Rehearsal,answers?:Answers){
  const i=surveyIndex(pair);
  if(i<0)throw Error('No pending survey.');
  const next=structuredClone(pair);
  if(answers)next.stages[i].result!.survey=answers;
  else next.skippedSurveys=[...(pair.skippedSurveys??[]),i];
  return next;
}

// Reject stale tabs, including repeat submissions from an earlier arm.
export function saveRehearsal(storage:PairedStudyStorage,next:Rehearsal,previous:Rehearsal|null):PairedStorageResult<PairedStudy>{
  try{
    const raw=exportRehearsal(next),value=readRehearsal(raw);
    if(storage.getItem(rehearsalKey)!==(previous?exportRehearsal(previous):null)||
      (previous&&complete(previous)&&previous.pairId===next.pairId))
      return {ok:false,error:'This pair changed in another tab. Reload before continuing.'};
    storage.setItem(rehearsalKey,raw);
    if(storage.getItem(rehearsalKey)!==raw)throw Error();
    return {ok:true,value};
  }catch{return {ok:false,error:'Cannot verify the DEV save. Keep this tab open and download a backup.'};}
}

// One immutable record per completed assignment. Never replace an existing log.
export function archiveRehearsal(pair:Rehearsal){
  return new Promise<void>((resolve,reject)=>{
    if(!complete(pair))return reject(Error('Unfinished pair.'));
    const request=indexedDB.open(rehearsalKey,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('completed');
    request.onerror=request.onblocked=()=>reject(Error('Archive unavailable.'));
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('completed','readwrite'),store=tx.objectStore('completed');
      const find=store.get(pair.pairId),raw=exportRehearsal(pair);
      find.onsuccess=()=>{
        if(find.result===undefined)store.add(raw,pair.pairId);
        else if(find.result!==raw)tx.abort();
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(Error('Could not archive this pair.'));
      db.close();
    };
  });
}
