import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';

const root='production/qa/evidence/rolling-search-dev-v1';
const lock=JSON.parse(readFileSync(join(root,'lock.json')));
const checksum=raw=>createHash('sha256').update(raw).digest('hex');
for(const [file,expected] of Object.entries(lock.source))assert.equal(checksum(readFileSync(file)),expected,file);
const files=readdirSync(root).filter(x=>x.endsWith('.json.gz'));
assert.equal(files.length,lock.jobs.length);
const sums={};
const records=lock.jobs.map(job=>{
  const basename=job.id+'.json.gz', raw=readFileSync(join(root,basename));
  sums[basename]=checksum(raw);
  const record=JSON.parse(gunzipSync(raw));
  assert.equal(record.lock,lock.id);
  assert.deepEqual(record.job,job);
  assert.deepEqual(record.runs.map(a=>a.algorithm),job.order);
  return record;
});
const mean=xs=>xs.length ? xs.reduce((s,x)=>s+x,0)/xs.length : null;
const quantile=(xs,q)=>xs.length ? [...xs].sort((a,b)=>a-b)[Math.floor((xs.length-1)*q)] : null;
const count=(xs,fn)=>xs.filter(fn).length;
const get=(record,algorithm)=>record.runs.find(a=>a.algorithm===algorithm);

function interval(records,measure){
  const blocks=Map.groupBy(records,r=>r.job.seed);
  const rows=[...blocks.values()].map(block=>block.map(measure).filter(Number.isFinite));
  const values=rows.flat();
  if(!values.length)return {n:0,seedBlocks:0,estimate:null,ci95:null};
  let state=91319791;
  const next=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/2**32;
  const draws=[];
  for(let i=0;i<10000;i++){
    let n=0,total=0;
    for(let j=0;j<rows.length;j++)for(const x of rows[Math.floor(next()*rows.length)]){total+=x;n++;}
    if(n)draws.push(total/n);
  }
  return {n:values.length,seedBlocks:count(rows,x=>x.length>0),estimate:mean(values),
    ci95:[quantile(draws,0.025),quantile(draws,0.975)],definedReplicates:draws.length};
}

function fixedComparison(records,base,field){
  const delta=r=>r.comparison ? r.comparison.fixedArms.hill[field]-r.comparison.fixedArms[base][field] : null;
  const values=records.map(delta).filter(Number.isFinite);
  const epsilon=1e-9;
  return {...interval(records,delta),wins:count(values,x=>x < -epsilon),ties:count(values,x=>Math.abs(x)<=epsilon),
    losses:count(values,x=>x > epsilon),median:quantile(values,0.5)};
}

function searchTotals(records,algorithm){
  const samples=records.flatMap(r=>r.comparison?[r.comparison.fixedArms[algorithm]]:[]);
  return {initialMean:mean(samples.map(x=>x.audit.initialScore)),emittedMean:mean(samples.map(x=>x.emittedScore)),
    rawSlotMean:mean(samples.map(x=>x.rawSlotScore)),searchEnergyMean:mean(samples.map(x=>x.audit.energy)),
    minimumUnique:Math.min(...samples.map(x=>x.audit.unique)),
    totals:Object.fromEntries(['evaluations','attempts','valid','invalid','unique','uniqueLegal','duplicateEvaluations','strictBest','bestTies']
      .map(key=>[key,samples.reduce((sum,x)=>sum+x.audit[key],0)])),
    searchMs:{median:quantile(samples.map(x=>x.audit.ms),0.5),p95:quantile(samples.map(x=>x.audit.ms),0.95)},
    preSearchFallbacks:count(samples,x=>x.audit.prefallback),roomFallbacks:count(samples,x=>x.roomFallback),
    layoutInputReuse:count(samples,x=>x.layout?.reusedInput)};
}

function live(records){
  const run=r=>r.end==='technical' ? null : Number(r.clears===8);
  const delta=records.map(r=>[run(get(r,'hill')),run(get(r,'random'))]);
  return {
    assignedPairs:records.length,
    completionDelta:interval(records,r=>{
      const a=run(get(r,'hill')),b=run(get(r,'random'));
      return a===null||b===null ? null : a-b;
    }),
    assignedMissingBounds:[
      mean(delta.map(([a,b])=>(a??0)-(b??1))),
      mean(delta.map(([a,b])=>(a??1)-(b??0))),
    ],
    rewards:{compatible:count(records,r=>r.rewards.status==='compatible'),
      shared:records.reduce((n,r)=>n+r.rewards.shared.length,0),
      divergent:records.reduce((n,r)=>n+r.rewards.divergent.length,0),
      firstOnly:records.reduce((n,r)=>n+r.rewards.firstOnly.length,0),
      secondOnly:records.reduce((n,r)=>n+r.rewards.secondOnly.length,0)},
    arms:Object.fromEntries(['hill','random'].map(algorithm=>{
      const runs=records.map(r=>get(r,algorithm)), windows=runs.flatMap(r=>r.windows), rooms=runs.flatMap(r=>r.rooms);
      return [algorithm,{runs:runs.length,upgraded:count(runs,r=>r.rewardLedger.entries.some(e=>e.picks.length)),
        outcomes:Object.fromEntries(['limit','defeat','timeLimit','technical'].map(reason=>[reason,count(runs,r=>r.end===reason)])),
        averageClears:mean(runs.map(r=>r.clears)),endHpMean:mean(runs.map(r=>r.hp)),
        clearedByOrdinal:Array.from({length:8},(_,i)=>count(runs,r=>r.clears>i)),
        reachedByOrdinal:Array.from({length:8},(_,i)=>count(runs,r=>r.rooms.length>i)),
        observedErrorClosures:windows.length,deathClosures:count(windows,w=>w.died),
        closureMeanAbsoluteError:mean(windows.map(w=>w.absoluteError)),
        costPerEnteredRoom:Object.fromEntries(['planned','staged','spent','nativeBirths'].map(key=>[key,mean(rooms.map(r=>r[key]))])),
      }];
    })),
  };
}

const fixedMissing=records.filter(r=>!r.comparison).map(r=>r.job.id);
const output={lock:lock.id,assignedPairs:records.length,fixedMissing,
  fixed:{primary:fixedComparison(records,'random','emittedScore'),
    radiusThree:fixedComparison(records,'radius3','emittedScore'),
    rawEnergy:interval(records,r=>r.comparison
      ? r.comparison.fixedArms.hill.audit.energy-r.comparison.fixedArms.random.audit.energy : null),
    postSearchEnergy:fixedComparison(records,'random','postSearchEnergy'),
    searches:Object.fromEntries(['hill','random','radius3'].map(a=>[a,searchTotals(records,a)])),
  },
  live:live(records),
  weapon:Object.fromEntries(['echo','fan','reed'].map(w=>{
    const subset=records.filter(r=>r.job.weapon===w);
    return [w,{fixed:fixedComparison(subset,'random','emittedScore'),live:live(subset)}];
  })),
  style:Object.fromEntries(['close-stay','sustain-stay'].map(s=>{
    const subset=records.filter(r=>r.job.style===s);
    return [s,{fixed:fixedComparison(subset,'random','emittedScore'),live:live(subset)}];
  })),
  compositionChanges:count(records,r=>r.comparison&&JSON.stringify(r.comparison.fixedArms.hill.emitted.plan.waves)!==
    JSON.stringify(r.comparison.fixedArms.random.emitted.plan.waves)),
  sha256:sums,
};
const text=JSON.stringify(output,null,2)+'\n', path=join(root,'report.json');
if(files.includes('report.json'))assert.fail('Expected raw pair files only');
try{writeFileSync(path,text,{flag:'wx'});}catch(error){
  if(error.code!=='EEXIST')throw error;
  assert.equal(readFileSync(path,'utf8'),text);
}
console.log(JSON.stringify({fixed:output.fixed.primary,radiusThree:output.fixed.radiusThree,
  live:output.live.completionDelta,outcomes:Object.fromEntries(Object.entries(output.live.arms).map(([a,r])=>[a,r.outcomes]))},null,2));
