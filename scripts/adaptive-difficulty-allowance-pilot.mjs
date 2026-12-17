import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {freemem} from 'node:os';
import {join} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {runArm} from './adaptive-difficulty-study.mjs';

const {compareRewards}=await import('./three-weapon-upgraded-policy.mjs');
const scheduled=process.argv[1].endsWith('adaptive-difficulty-scheduled-pilot.mjs');
const preset=scheduled&&process.argv.includes('--percent');
const percent=preset?Number(process.argv.at(-1)):80;
if(preset)assert.ok(process.argv.at(-2)==='--percent'&&Number.isInteger(percent)&&percent>=50&&percent<=100,'Use integer percent 50..100');
const root=preset?'production/qa/evidence/reed-scheduled-v2-'+percent:'production/qa/evidence/adaptive-difficulty-reed-'+(scheduled?'scheduled':'allowance')+'-pilot-v1';
const prior='production/qa/evidence/adaptive-difficulty-reed-budget-pilot-v1';
const arms=['hill-fixed','hill-flex','walk-fixed','walk-flex'];
const rotations=[[0,1,3,2],[1,2,0,3],[2,3,1,0],[3,0,2,1]];
const makeJob=(seed,rotation)=>({id:`reed-${seed}`,seed,weapon:'reed',style:'sustain-stay',order:rotation.map(i=>arms[i])});
const jobs=[1001,1004,1007,1010,1014,1017,1020,1024].map((seed,i)=>makeJob(seed,rotations[i%4]));
const read=file=>JSON.parse(readFileSync(join(root,file)));
const readRaw=file=>JSON.parse(gunzipSync(readFileSync(file)));
const write=(file,data)=>writeFileSync(join(root,file),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const output=job=>join(root,job.id+'.json.gz');
const sha=value=>createHash('sha256').update(value).digest('hex');
const hash=value=>sha(JSON.stringify(value));
const sum=values=>values.reduce((a,b)=>a+b,0);
const mean=values=>values.length?sum(values)/values.length:null;
const sources=()=>Object.fromEntries([
  ...readdirSync('src/crawler',{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>join('src/crawler',f)),
  ...readdirSync('scripts').filter(f=>f.endsWith('.mjs')).map(f=>join('scripts',f)),
].sort().map(f=>[f,sha(readFileSync(f))]));

function block(job,checkReplay=false) {
  const completed=[], rewards=new Map();
  for(const arm of job.order){
    const anchors=new Map();
    const [algorithm,mode]=arm.split('-');
    const budget=(_req,_slot,native,depth,live)=>{
      if(!live)return native;
      const anchor=Math.min(native,Math.max(depth===3?6:5,Math.round(native*(percent/100))));
      if(preset)anchors.set([depth,native].join('/'),anchor);
      return anchor;
    };
    const summary={arm,...runArm(job,algorithm,completed.length?[...rewards.values()]:undefined,{budget,adjustable:mode==='flex',scheduled,checkReplay:checkReplay&&!completed.length})};
    assert.equal(summary.assigned.length,8);
    assert.ok(['defeat','limit','timeLimit'].includes(summary.end));
    for(const commit of summary.commits){
      const {search}=commit;
      if(!search)continue;
      assert.equal(search.calls,search.attempts+1);
      if(!search.allowance)continue;
      const a=search.allowance;
      assert.equal(mode,'flex');
      assert.ok(a.choice>=a.lower&&a.choice<=a.upper&&Math.abs(a.choice-a.anchor)<=1);
      assert.ok(a.legal.every((count,index)=>count<=a.attempted[index]));
      assert.ok(sum(a.attempted)<=search.attempts);
      if(a.choice!==a.anchor&&!commit.landmark)
        assert.equal(commit.budget,a.planned,'Selected allowance repair must preserve cost in committed room');
    }
    for(const entry of summary.rewardLedger.entries)if(entry.appliedTick!==undefined&&!rewards.has(entry.milestone)){
      const {milestone,offered,picks}=entry;
      rewards.set(milestone,{milestone,offered,picks});
    }
    if(preset)summary.anchorAudit=Object.fromEntries(anchors);
    completed.push(summary);
  }
  for(const other of completed.slice(1)){
    for(const key of ['layout','initial','build'])assert.deepEqual(other[key],completed[0][key]);
    const a=completed[0].commits.find(c=>c.search),b=other.commits.find(c=>c.index===a?.index&&c.search);
    if(a&&b)for(const key of ['request','initial','seed','calls','attempts'])assert.equal(a.search[key],b.search[key],key);
  }
  return {job,arms:completed,rewards:completed.flatMap((a,i)=>completed.slice(i+1).map(b=>({
    arms:[a.arm,b.arm],...compareRewards([{summary:a},{summary:b}]),
  })))};
}

const entered=arm=>arm.rooms.filter(r=>r.entered!==undefined&&arm.assigned.some(row=>row.index===r.index));
function counts(runs){
  const rooms=runs.flatMap(entered), waves=rooms.flatMap(r=>r.opportunities);
  const choices=runs.flatMap(arm=>arm.commits.filter(c=>!c.landmark&&c.search).map(c=>{
    const allowance=c.search.allowance;
    return {choice:allowance?Math.sign(allowance.choice-allowance.anchor):0,allowance,
      entered:rooms.includes(arm.rooms.find(room=>room.index===c.index&&room.entered!==undefined))};
  }));
  const explored=choices.flatMap(choice=>choice.allowance?[choice.allowance]:[]);
  const directions=rows=>Object.fromEntries(['down','same','up'].map((key,i)=>[key,rows.filter(c=>c.choice===i-1).length]));
  return {
    runs:runs.length,clearedAtLeast:Array.from({length:8},(_,i)=>runs.filter(r=>r.clears>i).length),
    enteredAtLeast:Array.from({length:8},(_,i)=>runs.filter(r=>entered(r).some(room=>room.index===r.assigned[i].index)).length),
    defeats:runs.filter(r=>r.end==='defeat').length,timeLimits:runs.filter(r=>r.end==='timeLimit').length,
    assignedRooms:runs.length*8,error:mean(runs.flatMap(r=>r.assigned.map(row=>row.error))),
    unreached:sum(runs.map(r=>r.assigned.filter(row=>row.status==='unreached').length)),
    enteredRooms:rooms.length,plannedMean:mean(rooms.map(r=>r.planned)),stagedMean:mean(rooms.map(r=>r.staged)),
    spawnedMean:mean(rooms.map(r=>r.spent)),spawnedTotal:sum(rooms.map(r=>r.spent)),
    fallbacks:runs.flatMap(arm=>arm.commits).filter(c=>!c.landmark&&c.fallback).length,
    reserves:waves.filter(w=>w.reserve>0).length,qualified:waves.filter(w=>w.qualified.length).length,
    legalFamily:waves.filter(w=>w.decision?.legal>0).length,
    selectedFamily:waves.filter(w=>w.decision?.family).length,
    admittedFamily:waves.filter(w=>w.decision?.family&&w.decision.admittedTick!==undefined).length,
    choices:directions(choices),enteredChoices:directions(choices.filter(c=>c.entered)),
    adjustmentAttempts:[0,1].map(i=>sum(explored.map(a=>a.attempted[i]))),
    legalAdjustmentAttempts:[0,1].map(i=>sum(explored.map(a=>a.legal[i]))),
  };
}

function smoke(){
  const smokeJobs=[1002,1013].map(seed=>makeJob(seed,seed%2?[2,0,1,3]:[0,2,3,1]));
  const raw=smokeJobs.map(job=>{
    if(scheduled)return block(job,job.seed===1002);
    const old=readRaw(join(prior,`reed-${job.seed}-sustain-stay-1.json.gz`));
    const current=block(job);
    for(const fixed of current.arms.filter(arm=>arm.arm.endsWith('-fixed'))){
      const {arm,budgetAudit,...before}=old.arms.find(x=>x.algorithm===fixed.algorithm);
      const {arm:label,...after}=fixed;
      assert.deepEqual(JSON.parse(JSON.stringify(after)),before,`Fixed history drift for ${label}/${job.seed}`);
    }
    return current;
  });
  const flex=raw.flatMap(b=>b.arms).filter(a=>a.arm.endsWith('-flex'));
  const proof=counts(flex);
  assert.ok(proof.legalAdjustmentAttempts.every(n=>n>0),'No legal adjustment in at least one direction');
  if(scheduled){
    const replay=raw[0].arms[0].replayProof;
    assert.ok(replay,'No native replay for representative run');
    assert.equal(replay.replayHash,raw[0].arms[0].final);
    assert.ok(raw.some(b=>b.arms.some(a=>a.scheduled.admissions.some(row=>row.trigger!=='entry'))),'No scheduled reserve spawned');
    assert.ok(raw.every(b=>terrainAudit(b).mismatches===0),`Terrain differs in smoke: ${JSON.stringify(raw.map(terrainAudit))}`);
  }
  write('smoke.json',{sources:sources(),fixedExact:scheduled?undefined:4,proof,raw});
  console.log(JSON.stringify(proof));
}

function lock(){
  const smoke=read('smoke.json'),source=sources();
  assert.deepEqual(source,smoke.sources,'Smoke must use locked sources');
  const design={schema:1,jobs,source,node:process.version,smokeHash:sha(readFileSync(join(root,'smoke.json'))),
    selection:'Eight evenly spaced existing development IDs. One Reed sustain-stay bot, balanced four-arm order.',
    allowance:'Fixed: repeat 50-pair pilot round(80% of native live allowance), floors 6 at fight depth 3 and 5 otherwise, clipped to native. Flex: same anchor ±1, within those bounds. Active ordinary slot only, after shared opening; integrate a one-point reserve edit per adjustment unit. No carry between decisions. Same native objective, legality, safety and proposal cap.',
    ...(scheduled?{scheduled:{policy:'Native scheduled roster only. Reserve trigger, warning timing, safety and placement remain. No live behavior roster/refinement. Between-room profiles remain.',terrain:'Common Reed shell, cover tier 1, fixed height and no random traps or quirks. Shell/cover proposals are counted no-ops. Native route and roster admission legality.',telemetry:'Native trace warnings, releases, collision contacts and attacks with a trace-linked dodge overlap; additional noncausal 30-tick dodge overlap among warnings with full follow-up. Active combat profile ticks at 60 Hz. Rising dodge inputs and actual starts. Native fire triggers and firing duty with a target.'}}:{}),
    engine:scheduled?'Trial 10 with scheduled-only research hook and common base terrain':'Trial 10 with native terrain generation. Same seeded opening and terrain rules. Searched shells and committed terrain may differ after trajectories diverge.',
    rewards:'Native reward policy matches the first actual applied offer at each compatible milestone. Preserve divergence and missing milestones.',
    outcome:'Mean fractional entry-HP damage target error across all eight assigned ordinary slots, per Study 05. Same 1200-tick horizon, terminal penalties and 43200 active-tick cap. Flexible minus fixed per optimizer, then difference of those paired changes. Lower error is better.'};
  if(preset){
    design.percent=percent;
    design.allowance=design.allowance.replace('repeat 50-pair pilot round(80%', 'round('+percent+'%');
    design.baseline=baseline().id;
    design.analysis='Paired by seed against archived 80%. Signed scored loss minus target where defined. Common cleared rooms for time.';
  }
  write('lock.json',{id:hash(design),design});
  console.log(hash(design));
}

function verify(){
  const {id,design}=read('lock.json');
  assert.equal(id,hash(design));
  if(preset){
    assert.equal(design.percent,percent);
    assert.equal(design.baseline,baseline().id);
  }
  assert.deepEqual(design.jobs,jobs);
  assert.deepEqual(design.source,sources());
  assert.equal(design.node,process.version);
  assert.equal(design.smokeHash,sha(readFileSync(join(root,'smoke.json'))));
  return id;
}

function worker(index,count){
  const lock=verify();
  assert.ok(Number.isInteger(index)&&index>=0&&index<count);
  for(const [i,job] of jobs.entries()){
    if(i%count!==index)continue;
    const path=output(job);
    if(existsSync(path)){
      const prior=readRaw(path);
      assert.equal(prior.lock,lock);
      assert.deepEqual(prior.job,job);
      if(preset){
        assert.deepEqual(prior.arms.map(a=>a.arm),job.order);
        assert.equal(readFileSync(path+'.sha256','utf8'),sha(readFileSync(path)));
      }
      continue;
    }
    const lease=path+'.active';
    writeFileSync(lease,String(process.pid),{flag:'wx'});
    try {
      const blockData=block(job),temp=path+'.'+process.pid+'.tmp';
      writeFileSync(temp,gzipSync(JSON.stringify({...blockData,lock})),{flag:'wx'});
      if(preset)writeFileSync(path+'.sha256',sha(readFileSync(temp)),{flag:'wx'});
      renameSync(temp,path);
      console.log(job.seed,blockData.arms.map(a=>a.arm+'='+a.clears+'/'+a.end).join(' '));
    } finally { unlinkSync(lease); }
  }
}

async function run(){
  verify();
  const lease=join(root,'run.active');
  writeFileSync(lease,String(process.pid),{flag:'wx'});
  try {
    const count=Math.min(6,Math.floor((freemem()-2*1024**3)/(384*1024**2)));
    assert.ok(count>0,'Insufficient free memory above the 2 GiB reserve');
    console.log('Workers',count);
    const statuses=await Promise.allSettled(Array.from({length:count},(_,i)=>new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,['--max-old-space-size=384',process.argv[1],'worker',i,count,...(preset?['--percent',percent]:[])],{stdio:'inherit'});
      child.on('error',reject);
      child.on('exit',code=>code===0?resolve():reject(new Error(`Worker ${i} exited ${code}`)));
    })));
    for(const status of statuses)if(status.status==='rejected')throw status.reason;
    report();
  } finally { unlinkSync(lease); }
}

function terrainAudit({job,arms:runs}){
  const comparisons=['commits','entered','evaluated'].map(field=>{
    const chunks=new Map();
    for(const run of runs){
      const observed=run.scheduled[field];
      const values=field==='commits'?Object.entries(observed):field==='entered'
        ?observed.map(row=>[row.index,[row.top,row.terrain]])
        :observed.map(row=>[row.revision,row.winner]);
      for(const [index,geometry] of values){
        if(!chunks.has(index))chunks.set(index,[]);
        chunks.get(index).push(hash(geometry));
      }
    }
    const common=[...chunks.values()].filter(values=>values.length>=2);
    return {field,compared:common.length,allFour:common.filter(values=>values.length===4).length,
      mismatches:common.filter(values=>new Set(values).size>1).length};
  });
  return {seed:job.seed,comparisons,mismatches:sum(comparisons.map(row=>row.mismatches))};
}

function actionTotals(runs){
  const rooms=runs.flatMap(run=>run.scheduled.rooms);
  const ticks=sum(rooms.map(room=>room.ticks)),minutes=ticks/3600;
  const keys=['triggers','warnings','releases','contacts','linkedDodgeContacts','proxyWarnings','proxyOverlaps'];
  const totals=Object.fromEntries(keys.map(key=>[key,sum(rooms.map(room=>room[key]))]));
  for(const key of ['dodgeAttempts','dodges'])totals[key]=sum(rooms.map(room=>room[key].length));
  const admissions=runs.flatMap(run=>run.scheduled.admissions.filter(row=>run.assigned.some(room=>room.index===row.room)));
  const mix=key=>Object.fromEntries([...new Set(admissions.map(key))].sort().map(value=>[value,admissions.filter(row=>key(row)===value).length]));
  const waves=rooms.flatMap(room=>room.waves);
  return {minutes,totals,perMinute:Object.fromEntries(Object.entries(totals).map(([key,count])=>[key,minutes?count/minutes:null])),
    firingDuty:ticks?sum(rooms.map(room=>room.firingTicks))/ticks:null,
    inputFireDuty:ticks?sum(rooms.map(room=>room.fireInputTicks))/ticks:null,
    clearSecondsMean:mean(rooms.filter(room=>room.cleared!==undefined).map(room=>room.ticks/60)),
    grossFractionMean:mean(rooms.filter(room=>room.entryHp>0).map(room=>room.damage/room.entryHp)),
    openingSpend:sum(waves.filter(w=>w.trigger==='entry').map(w=>w.spent)),
    reserveSpend:sum(waves.filter(w=>w.trigger!=='entry').map(w=>w.spent)),
    scheduledReserveBirths:admissions.filter(row=>row.trigger!=='entry').length,
    omittedAttacks:sum(waves.map(w=>w.omittedAttacks)),liveRosterSubstitutions:0,
    movedFromAuthoredPad:admissions.filter(({position,authored})=>position.x!==authored.x||position.y!==authored.y).length,
    species:mix(row=>row.spawn.kind),roles:mix(row=>row.spawn.approach??row.spawn.intent??'unmarked'),
    matchedRewardApplications:runs.map(run=>run.rewardLedger.entries.filter(row=>row.appliedTick!==undefined&&row.picks.length).length)};
}

function report(){
  const lock=verify();
  assert.equal(readdirSync(root).filter(file=>file.endsWith('.json.gz')).length,8);
  const blocks=jobs.map(job=>{
    const record=readRaw(output(job));
    if(preset)assert.equal(readFileSync(output(job)+'.sha256','utf8'),sha(readFileSync(output(job))));
    assert.equal(record.lock,lock);
    assert.deepEqual(record.job,job);
    assert.deepEqual(record.arms.map(arm=>arm.arm),job.order);
    return record;
  });
  assert.equal(new Set(blocks.map(b=>scheduled?b.job.seed:b.arms[0].layout)).size,8);
  const outcomes=Object.fromEntries(arms.map(arm=>[arm,counts(blocks.flatMap(b=>b.arms.filter(a=>a.arm===arm)))]));
  const differences=blocks.map(({job,arms:runs})=>{
    const error=arm=>mean(runs.find(a=>a.arm===arm).assigned.map(row=>row.error));
    const hill=error('hill-flex')-error('hill-fixed'),walk=error('walk-flex')-error('walk-fixed');
    return {seed:job.seed,hill,walk,interaction:hill-walk,...(scheduled?{hillMinusWalkFixed:error('hill-fixed')-error('walk-fixed'),hillMinusWalkFlex:error('hill-flex')-error('walk-flex')}:{})};
  });
  const terrain=blocks.map(({job,arms:runs})=>{
    const indices=runs[0].commits.filter(c=>!c.landmark&&runs.every(a=>a.commits.some(d=>d.index===c.index))).map(c=>c.index);
    const common=indices.filter(index=>new Set(runs.map(a=>a.commits.find(c=>c.index===index).walls)).size===1);
    return {seed:job.seed,compared:indices.length,same:common.length};
  });
  const result={lock,blocks:blocks.length,runs:sum(Object.values(outcomes).map(a=>a.runs)),outcomes,
    effect:Object.fromEntries(Object.keys(differences[0]).filter(key=>key!=='seed').map(key=>[key,mean(differences.map(d=>d[key]))])),differences,
    terrain:scheduled?blocks.map(terrainAudit):terrain,
    ...(scheduled?{actions:Object.fromEntries(arms.map(arm=>[arm,actionTotals(blocks.flatMap(b=>b.arms.filter(a=>a.arm===arm)))]))}:{}),
    rewardDivergentComparisons:blocks.flatMap(b=>b.rewards).filter(r=>r.status==='divergent').length,
    rawSha256:Object.fromEntries(jobs.map(job=>[job.id,sha(readFileSync(output(job)))]))};
  assert.equal(result.runs,32);
  if(scheduled)assert.ok(result.terrain.every(row=>row.mismatches===0),'Terrain mismatch in measured blocks');
  if(preset)result.comparison=compare(blocks,baseline().blocks);
  if(existsSync(join(root,'results.json')))assert.deepEqual(read('results.json'),result);
  else write('results.json',result);
  console.log(JSON.stringify(scheduled?{lock,blocks:result.blocks,runs:result.runs,effect:result.effect}:result));
}

// node scripts/adaptive-difficulty-scheduled-pilot.mjs batch --percent 90
// Repeat to resume. Substitute report for batch to audit the saved blocks.
if(preset)assert.ok(process.argv.length===(process.argv[2]==='worker'?7:5));
mkdirSync(root,{recursive:true});
switch(process.argv[2]){
  case 'batch':
    assert.ok(preset);
    baseline();
    if(!existsSync(join(root,'smoke.json')))smoke();
    if(!existsSync(join(root,'lock.json')))lock();
    if(existsSync(join(root,'results.json')))report();
    else await run();
    break;
  case 'smoke': smoke(); break;
  case 'lock': lock(); break;
  case 'run': await run(); break;
  case 'worker': worker(Number(process.argv[3]),Number(process.argv[4])); break;
  case 'report': report(); break;
  default: throw new Error('Use smoke, lock, run, or report');
}
function baseline(){
  const dir='production/qa/evidence/adaptive-difficulty-reed-scheduled-pilot-v1';
  const saved=file=>JSON.parse(readFileSync(join(dir,file)));
  const {id,design}=saved('lock.json'),results=saved('results.json');
  assert.equal(id,'59233bade77e49533397115923ce3cf202ee432a891fc19a004498c3e124d6a4');
  assert.equal(hash(design),id);
  assert.equal(results.lock,id);
  assert.deepEqual(design.jobs,jobs);
  assert.equal(design.node,process.version);
  const current=sources();
  current[join('scripts','adaptive-difficulty-allowance-pilot.mjs')]=sha(readFileSync('scripts/scheduled/original.txt'));
  assert.deepEqual(current,design.source);
  const blocks=jobs.map(job=>{
    const path=join(dir,job.id+'.json.gz');
    assert.equal(sha(readFileSync(path)),results.rawSha256[job.id]);
    const row=readRaw(path);
    assert.equal(row.lock,id);
    assert.deepEqual(row.job,job);
    assert.deepEqual(row.arms.map(a=>a.arm),job.order);
    return row;
  });
  return {id:hash(results.rawSha256),blocks};
}

function compare(blocks,previous){
  const paired=values=>({mean:mean(values),lower:values.filter(x=>x<0).length,higher:values.filter(x=>x>0).length,values});
  return Object.fromEntries(arms.map(arm=>{
    const select=b=>b.arms.find(a=>a.arm===arm);
    const runs=blocks.map(select),old=previous.map(select);
    const errors=r=>mean(r.assigned.map(a=>a.error));
    const signed=r=>mean(r.assigned.filter(a=>a.loss!==null).map(a=>a.loss-a.target));
    const metrics=group=>({
      signed:mean(group.map(signed)),actions:actionTotals(group),
      rooms:group[0].assigned.map((_,i)=>{
        const rows=group.map(r=>r.assigned[i]),valid=rows.filter(a=>a.loss!==null);
        return {ordinal:i+1,entered:rows.filter(a=>a.status!=='unreached').length,cleared:group.filter(r=>r.clears>i).length,
          error:mean(rows.map(a=>a.error)),signed:mean(valid.map(a=>a.loss-a.target)),observed:valid.length};
      })
    });
    const common=[],changed=new Set();
    runs.forEach((r,i)=>{
      for(const [key,value] of Object.entries(r.anchorAudit)){
        const [depth,native]=key.split('/').map(Number);
        const calc=p=>Math.min(native,Math.max(depth===3?6:5,Math.round(native*(p/100))));
        assert.equal(value,calc(percent));
        if(value!==calc(80))changed.add(key+' '+calc(80)+' to '+value);
      }
      for(const room of r.scheduled.rooms){
        const other=old[i].scheduled.rooms.find(x=>x.index===room.index);
        if(room.cleared!==undefined&&other?.cleared!==undefined)common.push([room.ticks/60,other.ticks/60]);
      }
      for(const [index,geometry] of Object.entries(r.scheduled.commits)){
        const before=old[i].scheduled.commits[index];
        if(before)assert.deepEqual(geometry,before);
      }
    });
    return [arm,{current:metrics(runs),baseline:metrics(old),changedAnchors:[...changed],
      errorChange:paired(runs.map((r,i)=>errors(r)-errors(old[i]))),
      commonClear:{n:common.length,seconds:mean(common.map(x=>x[0])),previous:mean(common.map(x=>x[1]))}}];
  }));
}
