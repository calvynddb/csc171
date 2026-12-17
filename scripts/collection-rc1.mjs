// Offline rehearsal bridge only. No formal identity, allocation or input accepted.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { readRehearsal, rehearsalPlan, complete } from '../src/crawler/pairedRehearsal.ts';
import { trialContent } from '../src/crawler/descentTrial.ts';
import { readPairedRewardChoices, readPairedRewardLedger } from '../src/crawler/pairedRewards.ts';
import { episodes } from './paired-episodes.mjs';
import { estimate, summarize } from './paired-dry.mjs';

export const candidate={
  id:'BTB-RC1',status:'review-only',collectionAuthorized:false,assignments:[],
  content:'strip-64+btb-trial-10',adaptive:'V9',comparison:'full adaptive vs depth',
  endpoint:'formation-at-birth-v1',scoring:1,classifier:3,trace:1,episode:2,
  decisionProtocol:3,rewardProtocol:1,screenshots:false
};
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const csv=readFileSync(new URL('../design/research/play-order-template.csv',import.meta.url),'utf8');
export const dummy=rehearsalPlan(csv);
const fields=(obj,list)=>check(Object.keys(obj).every(k=>list.includes(k)),'Unapproved field');
const diff=(a,b)=>a==null||b==null?null:a-b;

function arm(stage,starter){
  const r=stage.result;
  if(!r)return {reach:'missing-stage',rate:null,waveRate:null};
  fields(r,['status','reason','rooms','windows','contentVersion','rewardLedger','metrics','decisionTrace',
    'reinforcements','behavior','committed','pacing','survey']);
  const t=r.decisionTrace,ledger=readPairedRewardLedger(r.rewardLedger);
  check(ledger.fights.length===t.rooms.length&&ledger.fights.every(f=>f.build.weapon===starter),'Wrong loadout');
  check(r.metrics.ticks===t.endTick&&t.rooms.length<=8&&new Set(t.rooms.map(x=>x.room)).size===t.rooms.length&&
    t.rooms.filter(x=>x.completeTick!==undefined).length===r.metrics.ordinaryClears,'Inconsistent reach');
  for(const room of t.rooms){
    check(Number.isInteger(room.room)&&Array.isArray(room.waves)&&room.waves.filter(w=>w.wave>0).length<=1,'Invalid reserve');
    for(const wave of room.waves){
      check(Array.isArray(wave.births)&&new Set(wave.births.map(b=>b.enemyId)).size===wave.births.length,'Invalid birth set');
      if(wave.wave>0&&wave.births.length)check(wave.decision&&wave.births.every(b=>
        Number.isInteger(b.tick)&&b.tick>=wave.decision.tick&&b.tick<=(room.completeTick??t.endTick)),'Invalid birth time');
    }
  }
  const s=summarize({disposition:t.rooms.length?'recorded':'no-rooms',reason:r.reason,
    ordinary:t.rooms.map(x=>({room:x.room,cleared:x.completeTick!==undefined})),waves:episodes(t),rewards:ledger});
  // Allow-list numeric summaries. Never copy raw samples, surveys, identifiers or images.
  const {reach,rate,waveRate,full,resolved,soloOnly,censored,unresolved,coverageGaps,missingCoverageWaves,
    noOpportunity,expiredTactics,waveFull,waveResolved,depth78}=s;
  return {reach,reason:r.reason,clears:r.metrics.ordinaryClears,ticks:t.endTick,rate,waveRate,full,resolved,
    soloOnly,censored,unresolved,coverageGaps,missingCoverageWaves,noOpportunity,expiredTactics,waveFull,waveResolved,
    depth78:depth78.map(({ordinal,reached,cleared,rate})=>({ordinal,reached,cleared,rate})),
    unmatched:ledger.unmatchedFrom!=null,notReached:ledger.notReached.length,surveyAnswered:!!r.survey};
}

export function reviewDev(files,{withdrawn=false}={}){
  check(trialContent(10)===candidate.content,'Content drift');
  check(typeof withdrawn==='boolean','Invalid withdrawal flag');
  // One-person design. On withdrawal suppress all play data, even if files remain in quarantine.
  if(withdrawn)return {developmentOnly:true,withdrawn:true,assigned:dummy.length,analyzed:0};
  const records=new Map();
  for(const raw of files){
    const envelope=JSON.parse(raw);
    fields(envelope,['mode','version','complete','trial']);
    fields(envelope.trial,['mode','version','contentVersion','pair']);
    const p=readRehearsal(raw),expected=dummy.find(d=>d.ordinal===p.ordinal);
    check(expected&&expected.weapon===p.weapon&&p.captureScreenshots===undefined,'Off plan or screenshots enabled');
    fields(p,[...Object.keys(expected),'skippedSurveys','rewardProgress']);
    if(p.rewardProgress!==undefined)readPairedRewardChoices(p.rewardProgress);
    check(!records.has(p.ordinal),'Duplicate slot: quarantine both files');
    for(const s of p.stages)fields(s,['index','director','seed','result']);
    const [a,b]=p.stages.map(s=>s.result?.rewardLedger);
    if(a?.fights.length&&b?.fights.length)check(isDeepStrictEqual(a.fights[0].build,b.fights[0].build),'Different starting builds');
    if(b)for(const e of b.entries.filter(e=>e.status==='matched')){
      const prior=a.entries.find(x=>x.milestone===e.milestone);
      check(prior&&['offered','picks','after'].every(k=>isDeepStrictEqual(prior[k],e[k])),'False reward match');
    }
    records.set(p.ordinal,p);
  }
  const pairs=dummy.map(d=>{
    const p=records.get(d.ordinal);
    const read=name=>p?arm(p.stages.find(s=>s.director===name),d.weapon):{reach:'missing-file',rate:null,waveRate:null};
    const adaptive=read('adaptive'),depth=read('depth');
    return {slot:d.ordinal+1,seed:d.seed,starter:d.weapon,first:d.stages[0].director,
      state:!p?'missing':complete(p)?'complete':'partial',adaptive,depth,
      difference:diff(adaptive.rate,depth.rate),waveDifference:diff(adaptive.waveRate,depth.waveRate)};
  });
  return {developmentOnly:true,endpoint:candidate.endpoint,pairs,primary:estimate(pairs,'difference'),
    sensitivity:estimate(pairs,'waveDifference')};
}
