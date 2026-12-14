import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync,existsSync,mkdirSync,openSync,readdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {freemem} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {runArm} from './adaptive-difficulty-study.mjs';
const {compareRewards}=await import('./three-weapon-upgraded-policy.mjs');

const root='production/qa/evidence/adaptive-difficulty-reed-budget-pilot-v1';
const rules={fraction:.8,fightThreeFloor:6,otherFloor:5,maxOrdinaryClears:8,activeTicks:43200,scoreHorizon:1200};
const styles=['close-stay','sustain-stay'];
const sha=data=>createHash('sha256').update(data).digest('hex');
const hash=value=>sha(JSON.stringify(value));
const read=name=>JSON.parse(readFileSync(join(root,name)));
const write=(name,data)=>writeFileSync(join(root,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const fileFor=job=>join(root,`${job.id}.json.gz`);
const mean=numbers=>numbers.length?numbers.reduce((a,b)=>a+b,0)/numbers.length:null;
const sum=numbers=>numbers.reduce((a,b)=>a+b,0);
const fingerprints=()=>Object.fromEntries([
  ...readdirSync('src/crawler',{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>join('src/crawler',f)),
  ...readdirSync('scripts').filter(f=>f.endsWith('.mjs')).map(f=>join('scripts',f)),
].sort().map(file=>[file,sha(readFileSync(file))]));

function assignment(seed,styleIndex,repeat=false){
  assert.ok(Number.isInteger(seed)&&seed>=1001&&seed<=1024);
  const hillFirst=((seed+styleIndex)%2===1)!==repeat;
  return {id:`reed-${seed}-${styles[styleIndex]}-${repeat?2:1}`,seed,weapon:'reed',style:styles[styleIndex],repeat,
    order:hillFirst?['hill','walk']:['walk','hill']};
}
const jobs=[...Array.from({length:24},(_,i)=>styles.map((_,style)=>assignment(1001+i,style))).flat(),
  assignment(1001,0,true),assignment(1002,0,true)];
assert.equal(new Set(jobs.map(job=>job.id)).size,50);
assert.equal(jobs.filter(job=>job.order[0]==='hill').length,25);

function pair(job,relief=true){
  const arms=[];
  for(const algorithm of job.order){
    const audit=new Map();
    const budget=(req,slot,native,depth,live)=>{
      const floor=depth===3?rules.fightThreeFloor:rules.otherFloor;
      const adjusted=relief&&live?Math.min(native,Math.max(floor,Math.round(native*rules.fraction))):native;
      const room=req.revision+(slot-req.revision%3+3)%3;
      audit.set(`${req.revision}/${slot}/${native}`,{revision:req.revision,room,native,adjusted});
      return adjusted;
    };
    const mate=arms[0]?.rewardLedger.entries.filter(entry=>entry.appliedTick!==undefined)
      .map(({milestone,offered,picks})=>({milestone,offered,picks}));
    arms.push({...runArm(job,algorithm,mate,{budget}),budgetAudit:[...audit.values()]});
  }
  assert.equal(arms[0].layout,arms[1].layout);
  assert.equal(arms[0].initial,arms[1].initial);
  assert.deepEqual(arms[0].build,arms[1].build);
  const first=arms[0].commits.find(c=>c.search),matched=arms[1].commits.find(c=>c.index===first?.index)?.search;
  if(first&&matched)for(const key of ['request','initial','seed','calls','attempts'])assert.equal(first.search[key],matched[key],key);
  for(const arm of arms){
    assert.equal(arm.assigned.length,8);
    for(const {search} of arm.commits)if(search)assert.equal(search.calls,search.attempts+1);
  }
  return {job,arms,rewards:compareRewards(arms.map(summary=>({summary})))};
}

function tally(arms){
  const rooms=arms.flatMap(arm=>arm.rooms.filter(room=>room.entered!==undefined&&arm.assigned.some(row=>row.index===room.index)));
  const waves=rooms.flatMap(room=>room.opportunities);
  const adjusted=arms.flatMap(arm=>arm.budgetAudit);
  return {
    runs:arms.length,capClears:arms.filter(arm=>arm.end==='limit').length,
    defeats:arms.filter(arm=>arm.end==='defeat').length,timeLimits:arms.filter(arm=>arm.end==='timeLimit').length,
    clearedAtLeast:Array.from({length:8},(_,i)=>arms.filter(arm=>arm.clears>i).length),
    enteredOrdinal:Array.from({length:8},(_,i)=>arms.filter(arm=>arm.rooms.some(room=>room.index===arm.assigned[i].index&&room.entered!==undefined)).length),
    assignedRooms:arms.length*8,assignedRoomError:mean(arms.flatMap(arm=>arm.assigned.map(row=>row.error))),
    assignedStatuses:Object.fromEntries(['observed','defeat','truncated','unreached'].map(status=>
      [status,arms.flatMap(arm=>arm.assigned).filter(row=>row.status===status).length])),
    enteredRooms:rooms.length,planned:mean(rooms.map(room=>room.planned)),staged:mean(rooms.map(room=>room.staged)),
    spawned:mean(rooms.map(room=>room.spent)),spawnedTotal:sum(rooms.map(room=>room.spent)),
    allowance:{callsDeduplicatedWithinRun:adjusted.length,native:mean(adjusted.map(row=>row.native)),
      adjusted:mean(adjusted.map(row=>row.adjusted)),reduced:adjusted.filter(row=>row.adjusted<row.native).length},
    reserves:waves.filter(wave=>wave.reserve>0).length,qualified:waves.filter(wave=>wave.qualified.length).length,
    evaluated:waves.filter(wave=>wave.decision).length,withLegalFamily:waves.filter(wave=>wave.decision?.legal>0).length,
    selectedFamily:waves.filter(wave=>wave.decision?.family).length,admittedFamily:waves.filter(wave=>
      wave.decision?.family&&wave.decision.admittedTick!==undefined).length,reserveSpent:sum(waves.map(wave=>wave.spent)),
  };
}

function smoke(){
  assert.ok(!existsSync(join(root,'smoke.json')),'Smoke already archived');
  const assigned=[assignment(1001,0),assignment(1002,1),assignment(1013,0)];
  const pairs=assigned.map(job=>({ordinary:pair(job,false),relieved:pair(job)}));
  const stats=Object.fromEntries(['hill','walk'].map(algorithm=>{
    const get=key=>pairs.map(pair=>pair[key].arms.find(arm=>arm.algorithm===algorithm));
    const before=tally(get('ordinary')),after=tally(get('relieved'));
    const matchedRooms=pairs.flatMap(({ordinary,relieved})=>{
      const base=ordinary.arms.find(arm=>arm.algorithm===algorithm);
      const reduced=relieved.arms.find(arm=>arm.algorithm===algorithm);
      return base.rooms.flatMap(a=>{
        const b=reduced.rooms.find(b=>b.index===a.index);
        return a.entered!==undefined&&b?.entered!==undefined&&a.complete!==undefined&&b.complete!==undefined&&
          base.assigned.some(row=>row.index===a.index)?[[a,b]]:[];
      });
    });
    assert.ok(after.allowance.reduced>0&&after.reserves>0&&after.admittedFamily>0,JSON.stringify({algorithm,before,after}));
    assert.ok(matchedRooms.some(([a,b])=>b.planned<a.planned&&b.spent<a.spent),JSON.stringify({algorithm,before,after}));
    return [algorithm,{before,after,matchedClears:matchedRooms.length,
      matchedReducedPlanAndSpawn:matchedRooms.filter(([a,b])=>b.planned<a.planned&&b.spent<a.spent).length}];
  }));
  write('smoke.json',{fingerprints:fingerprints(),stats,pairs});
  console.log(JSON.stringify(stats));
}

function validateLock(){
  const {id,...lock}=read('lock.json');
  assert.equal(hash(lock),id);
  assert.deepEqual(fingerprints(),lock.sources);
  assert.deepEqual(lock.jobs,jobs);
  assert.equal(lock.smokeSha256,sha(readFileSync(join(root,'smoke.json'))));
  return {id,...lock};
}

function lock(){
  const smoke=read('smoke.json');
  const sources=fingerprints();
  assert.deepEqual(sources,smoke.fingerprints,'Smoke must cover exact measured sources');
  const spec={schema:1,engine:'Study 05 Trial 10 native headless, shared hill opening',node:process.version,rules,sources,
    budget:'Round 80% of native live allowance, never increase native value, minimum 6 at fight depth 3 and 5 otherwise. Native reserves, body caps and safety unchanged.',
    pair:'Same seed, Reed upgraded bot and steady style; shared real reward ledger where applicable. No policy tuning.',
    search:'Native hill climbing versus best legal plan from unguided legal random walk; identical attempt cap and one scored initialization.',
    score:'Mean absolute deviation from common target across eight assigned ordinary rooms. Fixed 1200-tick loss horizon; defeat loss 1 within horizon; missing loss assigned 1-target error.',
    dependence:'24 layout blocks; all matched pairs retained including reversed-order repeats of 1001 and 1002 close. Report sensitivity omitting repeats.',
    smokeSha256:sha(readFileSync(join(root,'smoke.json'))),jobs};
  write('lock.json',{id:hash(spec),...spec});
  console.log(hash(spec));
}

function worker(index,count){
  const lock=validateLock();
  const lease=join(root,`worker-${index}.active`);
  closeSync(openSync(lease,'wx'));
  try{
    for(const [i,job] of lock.jobs.entries()){
      if(i%count!==index)continue;
      const output=fileFor(job);
      if(existsSync(output)){
        const prior=JSON.parse(gunzipSync(readFileSync(output)));
        assert.deepEqual(prior.job,job);
        assert.equal(prior.lock,lock.id);
        continue;
      }
      const result=pair(job);
      const temp=`${output}.${process.pid}.tmp`;
      writeFileSync(temp,gzipSync(JSON.stringify({...result,lock:lock.id})),{flag:'wx'});
      renameSync(temp,output);
      console.log(`${job.id} ${result.arms.map(arm=>`${arm.algorithm}:${arm.clears}/${arm.end}`).join(' ')}`);
    }
  }finally{unlinkSync(lease);}
}

async function run(){
  validateLock();
  const lease=join(root,'run.active');
  closeSync(openSync(lease,'wx'));
  try{
    const count=Math.min(6,Math.floor((freemem()-2*1024**3)/(384*1024**2)));
    assert.ok(count>0,'Insufficient free RAM above the 2 GiB buffer');
    const workers=Array.from({length:count},(_,index)=>new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,['--max-old-space-size=384',process.argv[1],'worker',index,count],{stdio:'inherit'});
      child.on('error',reject);
      child.on('exit',code=>code===0?resolve():reject(new Error(`Worker ${index} exited ${code}`)));
    }));
    console.log(`Workers: ${count}`);
    const results=await Promise.allSettled(workers);
    for(const result of results)if(result.status==='rejected')throw result.reason;
    report();
  }finally{unlinkSync(lease);}
}

function report(){
  const lock=validateLock();
  const raw=new Map(jobs.map(job=>[job.id,readFileSync(fileFor(job))]));
  assert.equal(readdirSync(root).filter(file=>file.endsWith('.json.gz')).length,jobs.length);
  const pairs=jobs.map(job=>{
    const record=JSON.parse(gunzipSync(raw.get(job.id)));
    assert.equal(record.lock,lock.id);
    assert.deepEqual(record.job,job);
    assert.deepEqual(record.arms.map(arm=>arm.algorithm),job.order);
    return record;
  });
  const groups=Object.fromEntries(['hill','walk'].map(algorithm=>[algorithm,tally(pairs.flatMap(pair=>pair.arms.filter(arm=>arm.algorithm===algorithm)))]));
  const differences=pairs.map(({job,arms})=>{
    const error=algorithm=>mean(arms.find(arm=>arm.algorithm===algorithm).assigned.map(row=>row.error));
    return {id:job.id,seed:job.seed,repeat:job.repeat,hillMinusWalk:error('hill')-error('walk')};
  });
  const results={lock:lock.id,pairs:pairs.length,runs:pairs.flatMap(pair=>pair.arms).length,layoutBlocks:new Set(jobs.map(job=>job.seed)).size,
    groups,hillMinusWalk:mean(differences.map(row=>row.hillMinusWalk)),
    hillMinusWalkWithoutRepeats:mean(differences.filter(row=>!row.repeat).map(row=>row.hillMinusWalk)),
    pairedRewardCompatible:pairs.filter(pair=>pair.rewards.status==='compatible').length,
    differences,rawSha256:Object.fromEntries([...raw].map(([id,data])=>[id,sha(data)]))};
  assert.equal(results.runs,100);
  if(existsSync(join(root,'results.json')))assert.deepEqual(read('results.json'),results);
  else write('results.json',results);
  console.log(JSON.stringify({...results,differences:undefined,rawSha256:undefined}));
}

mkdirSync(root,{recursive:true});
switch(process.argv[2]){
  case 'smoke': smoke(); break;
  case 'lock': lock(); break;
  case 'run': await run(); break;
  case 'worker': worker(Number(process.argv[3]),Number(process.argv[4])); break;
  case 'report': report(); break;
  default: throw new Error('Use smoke, lock, run, or report');
}
