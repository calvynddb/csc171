import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {episodes} from './paired-episodes.mjs';
import {pairedRewardChoices,pairedRewardLedger} from '../src/crawler/pairedRewards.ts';

const families={close:['bait'],burst:['bait'],strafe:['crossfire'],far:['crossfire','screen'],
  sustain:['screen'],cover:['sweep'],bank:['sweep'],dodge:['sweep'],static:['sweep'],split:['split']};
const count=values=>Object.fromEntries(Object.entries(Object.groupBy(values,x=>x)).map(([k,v])=>[k,v.length]));
const sum=a=>a.reduce((n,v)=>n+v,0);
const digest=b=>createHash('sha256').update(b).digest('hex');

export function classify(w){
  return w.tactics.filter(t=>w.decision!==null&&t.last===w.decision).map(({tactic})=>{
    const rows=w.rows.filter(r=>r.activeAtLock&&families[tactic]?.includes(r.family));
    const matches=rows.flatMap(r=>r.landings.filter(l=>l.matches.length));
    return {tactic,status:!rows.length?'unresolved':matches.some(l=>!l.soloCandidate)?'full':
      matches.length?'solo':w.nativeBirths.length||w.followUp==='complete'?'miss':'censored'};
  });
}

export function metrics(r){
  const waves=episodes(r.trace),raw=r.trace.rooms.flatMap(room=>room.waves.filter(w=>w.wave>0));
  const statuses=waves.flatMap(classify),resolved=statuses.filter(e=>['full','solo','miss'].includes(e.status));
  const full=resolved.filter(e=>e.status==='full').length;
  const screens=raw.filter(w=>w.screen),attacks=raw.flatMap(w=>w.attacks);
  const tactics=waves.flatMap(w=>w.tactics.map(t=>t.tactic));
  const events=key=>screens.filter(w=>w.screen.execution?.[key]!==undefined).length;
  return {arm:r.arm,end:r.end,clears:r.clears,entered:r.trace.rooms.length,tick:r.tick,shots:r.shots,
    lastDamage:r.damage.at(-1),damage:sum(r.damage.map(d=>d[1])),progress:r.progress,
    qualifications:count(tactics),locked:count(statuses.map(e=>e.tactic)),status:count(statuses.map(e=>e.status)),
    full,resolved:resolved.length,rate:resolved.length?full/resolved.length:null,
    fullWaves:waves.filter(w=>classify(w).some(e=>e.status==='full')).length,
    disposition:count(waves.map(w=>w.disposition)),gaps:sum(waves.map(w=>w.gaps.length)),
    noOpportunity:waves.filter(w=>w.disposition==='no-decision').flatMap(w=>w.tactics.filter(t=>t.expired===undefined)).length,
    expired:waves.flatMap(w=>w.tactics.filter(t=>t.expired!==undefined)).length,
    decisions:count(raw.map(w=>w.decision?.consequence??w.evaluation)),
    vetoWaves:raw.filter(w=>w.vetoes.length).length,vetoSamples:count(raw.flatMap(w=>w.vetoes.flatMap(v=>Array(v.count).fill(v.reason)))),
    planned:sum(r.trace.rooms.map(room=>room.plannedBudget)),reserve:sum(raw.map(w=>w.reserve)),spent:sum(raw.map(w=>w.actualCost)),
    births:sum(waves.map(w=>w.nativeBirths.length)),bornWaves:waves.filter(w=>w.nativeBirths.length).length,
    revisedBirths:waves.filter(w=>w.outcome==='material-revision'&&w.nativeBirths.length).length,
    screenMatches:waves.filter(w=>w.rows.some(r=>r.activeAtLock&&r.family==='screen'&&r.landings.some(l=>l.matches.length>1))).length,
    screens:screens.length,engaged:events('engagedTick'),blocks:events('blockTick'),releases:events('releaseTick'),interruptions:events('interruptionTick'),
    warnings:attacks.length,omitted:sum(raw.map(w=>w.omittedAttacks)),attribution:count(attacks.map(a=>a.attribution)),
    answers:count(attacks.flatMap(a=>a.answers.map(x=>x.kind)))};
}

function group(rows){
  const total=key=>sum(rows.map(r=>r[key]));
  const aggregate=key=>count(rows.flatMap(r=>Object.entries(r[key]).flatMap(([k,n])=>Array(n).fill(k))));
  return {n:rows.length,end:count(rows.map(r=>r.end)),clearAtLeast:Array.from({length:8},(_,i)=>rows.filter(r=>r.clears>i).length),
    enteredAtLeast:Array.from({length:8},(_,i)=>rows.filter(r=>r.entered>i).length),
    undefinedRate:rows.filter(r=>r.rate===null).length,
    ...Object.fromEntries('full resolved fullWaves gaps noOpportunity expired vetoWaves planned reserve spent births bornWaves revisedBirths screenMatches screens engaged blocks releases interruptions warnings omitted'.split(' ').map(k=>[k,total(k)])),
    ...Object.fromEntries('status locked disposition decisions vetoSamples answers attribution'.split(' ').map(k=>[k,aggregate(k)]))};
}

export function report(dir){
  const lock=JSON.parse(readFileSync(dir+'/lock.json')),pairs=[];
  assert.equal(readdirSync(dir).filter(f=>f.endsWith('.gz')).length,32);
  for(const seed of lock.seeds)for(const [weapon,persona] of lock.cases){
    const id=[seed,weapon,persona].join('-'),bytes=readFileSync(dir+'/'+id+'.json.gz');
    const data=JSON.parse(gunzipSync(bytes)),[a,b]=data.rows;
    assert.equal(data.id,id);assert.equal(data.source,lock.source);
    assert.deepEqual([a.arm,b.arm].sort(),['adaptive','depth']);
    assert.ok(data.verified);
    assert.deepEqual([data.weapon,data.persona,data.seed],[weapon,persona,seed]);
    for(const r of data.rows){
      assert.equal(digest(JSON.stringify(r.inputs)),r.inputHash);
      assert.equal(digest(JSON.stringify(r.trace)),r.traceHash);
      assert.equal(r.arm,r.trace.arm);
      assert.equal(r.trace.endTick,r.tick);
    }
    for(const room of a.trace.rooms){
      const other=b.trace.rooms.find(x=>x.room===room.room);
      const budget=x=>[x.plannedBudget,x.bodyCap,x.waves.slice(1).map(w=>w.reserve)];
      if(other)assert.deepEqual(budget(room),budget(other));
    }
    const rewards=pairedRewardLedger(b.reward,{mate:pairedRewardChoices(a.reward.entries)});
    assert.ok([...a.reward.entries,...b.reward.entries].every(e=>!e.picks.length));
    const rows=data.rows.map(metrics),adaptive=rows.find(r=>r.arm==='adaptive'),depth=rows.find(r=>r.arm==='depth');
    pairs.push({id,seed,weapon,persona,sha256:digest(bytes),rows,unmatched:rewards.unmatchedFrom??null,
      notReached:rewards.notReached,rewards:count(rewards.entries.map(e=>e.status)),
      difference:adaptive.rate===null||depth.rate===null?null:adaptive.rate-depth.rate});
  }
  const defined=pairs.filter(p=>p.difference!==null);
  const paired={defined:defined.length,mean:defined.length?sum(defined.map(p=>p.difference))/defined.length:null};
  const rows=pairs.flatMap(p=>p.rows),byArm=Object.groupBy(rows,r=>r.arm);
  const survival=pairs.filter(p=>p.persona==='survival').flatMap(p=>p.rows);
  const manipulation=Object.fromEntries(['sustain','burst'].map(k=>[k,
    pairs.filter(p=>p.persona===k).flatMap(p=>p.rows).filter(r=>r.qualifications[k]).length]));
  return {lock,pairs,paired,manipulation,survival:group(survival),adaptive:group(byArm.adaptive),depth:group(byArm.depth)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(report('production/qa/evidence/bot-dev-v1/evaluation'),null,2));
}