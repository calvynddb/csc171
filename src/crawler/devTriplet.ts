import type { PairedStudyTelemetry } from './pairedStudy.ts';
import type { StripReplay } from './stripReplay.ts';
import type { StripRun } from './strip.ts';
import { trialContent } from './descentTrial.ts';

export const tripletSeed=1002;
export const tripletOrder=['hill','walk','depth'] as const;
export type TripletAlgorithm=typeof tripletOrder[number];
export const tripletLabels={hill:'Hill climbing',walk:'Matched-budget random search',depth:'Depth-only'};
export interface TripletArm {
  index:number;
  algorithm:TripletAlgorithm;
  seed:number;
  endedAt:number;
  telemetry:PairedStudyTelemetry;
  replay:StripReplay|null;
  pacing:StripRun['pacing'];
}

function openTriplet():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('btb-dev-reed-triplet-v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('arms',{keyPath:'index'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

export async function loadTriplet():Promise<TripletArm[]> {
  const db=await openTriplet();
  try {
    return await new Promise((resolve,reject)=>{
      const request=db.transaction('arms').objectStore('arms').getAll();
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  } finally { db.close(); }
}

export async function saveTripletArm(arm:TripletArm):Promise<void> {
  const db=await openTriplet();
  try {
    await new Promise<void>((resolve,reject)=>{
      const transaction=db.transaction('arms','readwrite');
      transaction.oncomplete=()=>resolve();
      transaction.onabort=()=>reject(transaction.error);
      transaction.objectStore('arms').add(arm);
    });
  } finally { db.close(); }
}

export function downloadTriplet(arms:TripletArm[]) {
  const status=arms.length===tripletOrder.length?'complete':'partial';
  const data={mode:'below-the-bell-dev-bot-triplet',purpose:'bot-calibration',version:1,
    contentVersion:trialContent(10),status,weapon:'reed',seed:tripletSeed,plannedOrder:tripletOrder,arms};
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.href=url;
  link.download='below-the-bell-DEV-bot-triplet-reed-'+tripletSeed+'-'+status+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
