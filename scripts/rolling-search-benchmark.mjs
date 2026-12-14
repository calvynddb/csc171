import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,rmdirSync,writeFileSync} from 'node:fs';
import {freemem,availableParallelism} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {hook,layoutHook,installHooks,qaSeeds,seeds,search} from './rolling-search.mjs';

installHooks();
const [
  {compareRewards,upgradedBot,verifyAppliedReward,visibleScene},
  {trialContent,trialOptions},{pairedRewardLedger},{readDecisionTrace},
  {stripHash},{createStripController,planInWorker},{assertTrialSeed},
]=await Promise.all([
  import('./three-weapon-upgraded-policy.mjs'),import('../src/crawler/descentTrial.ts'),
  import('../src/crawler/pairedRewards.ts'),import('../src/crawler/decisionTrace.ts'),
  import('../src/crawler/strip.ts'),import('../src/crawler/stripPlanning.ts'),import('../src/crawler/trialVersion.ts'),
]);

const root='production/qa/evidence/rolling-search-dev-v1';
const priorLayoutLock='production/qa/evidence/three-weapon-director-upgraded-dev-v1/lock.json';
const weapons=['echo','fan','reed'], styles=['close-stay','sustain-stay'];
const arms=['hill','random'], version=10, ordinaryLimit=8, tickCap=43200, stepCap=45000, workers=6;
const digest=raw=>createHash('sha256').update(raw).digest('hex');
const hash=value=>digest(JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v));
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const write=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const jobFile=job=>join(root,job.id+'.json.gz');
const loadJob=job=>JSON.parse(gunzipSync(readFileSync(jobFile(job))));
const options=(job,rewards)=>({...trialOptions('adaptive',rewards,job.seed,version),weapon:job.weapon});
const refresh=()=>Object.fromEntries([
  ...readdirSync('src/crawler',{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>join('src/crawler',f)),
  ...readdirSync('scripts').filter(f=>/^(rolling-search|three-weapon-|personal-reed-proxy|paired-bot|counter-benchmark-core)/.test(f)&&f.endsWith('.mjs')).map(f=>join('scripts',f)),
  'design/research/rolling-search-dev-v1.md',
].sort().map(f=>[f,digest(readFileSync(f))]));

function jobsFor(list){
  return list.flatMap((seed,i)=>weapons.map((weapon,w)=>({
    id:[seed,weapon].join('-'),seed,weapon,style:styles[(i+w)%2],shard:(i+2*w)%workers,
    order:(Math.floor(i/2)+w)%2?[...arms].reverse():arms,
  })));
}
const jobs=jobsFor(seeds);

function opening(controller){
  return digest(JSON.stringify(controller.run.chunks.map(({index,top,plan})=>[index,top,plan.shell,
    plan.walls.map(w=>[w.x,w.y,w.w,w.h]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3])])));
}

function runArm(job,algorithm,mate,native=false){
  const rewards={ordinaryLimit,...(mate ? {mate} : {})}, snapshots=new Map(), planning=new Map(), layoutRows=new Map();
  globalThis[layoutHook]=(req,index,reusedInput,themed)=>{
    layoutRows.set(index,{reusedInput,themed});
  };
  globalThis[hook]=native ? undefined : problem=>{
    const {req,initial,fallback,seed}=problem;
    const measured=search(problem,algorithm);
    snapshots.set(req.revision,structuredClone(req));
    planning.set(req.revision,{request:hash(req),initial:hash(initial),proposalSeed:seed,
      preSearchFallback:fallback,energy:measured.result.energy,attempts:measured.result.proposals,
      valid:measured.result.legalProposals});
    return measured.result;
  };
  const c=createStripController(job.seed,undefined,undefined,options(job,rewards));
  const {run}=c,{game:g}=run;
  const drive=upgradedBot(job.weapon,job.style);
  const startBuild=structuredClone(g.player.build), layout=opening(c), initial=stripHash(run);
  const inputHash=createHash('sha256');
  let steps=0;
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<tickCap&&steps<stepCap){
      const {input}=drive(run,visibleScene(run));
      inputHash.update(JSON.stringify(input)+'\n');
      c.step(input);
      verifyAppliedReward(run,input);
      steps++;
    }
    const clears=run.pairedRewards.ordinaryClears;
    const end=g.status==='dead'?'defeat':clears===ordinaryLimit?'limit':g.tick===tickCap?'timeLimit':'technical';
    const ledger=pairedRewardLedger(run.pairedRewards,rewards);
    const commits=c.commits.map(({afterInput,index,landmark,key,plan,...meta})=>{
      const commit={index,key,plan,...meta,...(landmark ? {landmark} : {})};
      return {afterInput,index,landmark,hash:hash(commit),search:planning.get(index),layout:layoutRows.get(index),
        budget:plan.budget,roster:plan.waves.map(w=>w.spawns.map(s=>s.kind)),score:plan.score};
    });
    const first=commits.find(x=>!x.landmark&&snapshots.has(x.index));
    const windows=run.windows.filter(w=>!w.landmark).map(w=>({
      index:w.index,observed:w.observed,target:w.target,absoluteError:Math.abs(w.observed-w.target),
      died:w.died,ticks:w.ticks,endTick:w.endTick,entryHp:w.entryHp,hpAfter:w.hpAfter,
    }));
    const rooms=readDecisionTrace(g).rooms.map(room=>({
      index:room.room, entered:room.enteredTick, completed:room.completeTick,
      planned:room.plannedBudget, staged:room.stagedBudget, bodyCap:room.bodyCap,
      spent:room.waves.reduce((sum,w)=>sum+w.actualCost,0),
      nativeBirths:room.waves.reduce((sum,w)=>sum+w.births.filter(b=>b.parentId===undefined).length,0),
    }));
    return {summary:{algorithm,initial,finished:stripHash(run),layout,startBuild,inputs:inputHash.digest('hex'),
      clears,end,endTick:g.tick,steps,hp:g.player.hp,shots:g.player.shots,rewardLedger:ledger,commits,windows,rooms},
      first:first ? {request:snapshots.get(first.index),commit:first} : null};
  }finally{
    c.dispose();
    delete globalThis[hook];
    delete globalThis[layoutHook];
  }
}

function fixed(req,algorithm){
  let audit=null, layout=null;
  if(algorithm!=='native')globalThis[hook]=problem=>{
    const {result,stats}=search(problem,algorithm,JSON.stringify);
    audit={...stats,initial:hash(problem.initial),winner:hash(result.best),energy:result.energy,
      proposalSeed:problem.seed,prefallback:problem.fallback,valid:result.legalProposals};
    return result;
  };
  globalThis[layoutHook]=(request,index,reusedInput,themed)=>{layout={index,reusedInput,themed};};
  try{
    const {plan,commit}=planInWorker({req:structuredClone(req),strip:{index:req.revision,side:null,roomier:true}});
    assert.ok(commit&&!commit.landmark&&Number.isFinite(commit.plan.score));
    return {audit,layout,postSearchEnergy:plan.energy,planHash:hash(plan),commitHash:hash(commit),
      emittedScore:commit.plan.score,rawSlotScore:plan.rooms[req.revision%3].score,
      fallback:plan.fallback,roomFallback:commit.plan.fallback,emitted:commit,plan};
  }finally{
    delete globalThis[hook];
    delete globalThis[layoutHook];
  }
}

function pair(job,lock,qa=false){
  let mate;
  const runs=job.order.map(algorithm=>{
    const result=runArm(job,algorithm,mate);
    mate??=result.summary.rewardLedger.entries.filter(e=>e.appliedTick!==undefined)
      .map(({milestone,offered,picks})=>({milestone,offered,picks}));
    return result;
  });
  const [hill,random]=arms.map(a=>runs.find(run=>run.summary.algorithm===a));
  assert.deepEqual(hill.summary.startBuild,random.summary.startBuild);
  assert.equal(hill.summary.layout,random.summary.layout);
  if(lock)assert.equal(hill.summary.layout,lock.layouts[job.seed][job.weapon]);
  const rewards=compareRewards(runs);
  let comparison=null;
  if(hill.first){
    const {request,commit}=hill.first;
    if(random.first)assert.deepEqual(random.first.request,request,'first requests differ before planner treatment');
    const fixedArms=Object.fromEntries(['hill','random','radius3'].map(a=>[a,fixed(request,a)]));
    if(qa){
      const stock=fixed(request,'native');
      assert.equal(fixedArms.hill.planHash,stock.planHash);
      assert.equal(fixedArms.hill.commitHash,stock.commitHash);
      const repeat=runArm(job,'hill',job.order[0]==='hill'?undefined:mate,true);
      for(const key of ['initial','finished','inputs','end','clears','rewardLedger','windows','rooms'])
        assert.deepEqual(repeat.summary[key],hill.summary[key],key);
      assert.ok(rewards.shared.length,'QA did not exercise a shared native reward');
      assert.ok(hill.summary.rewardLedger.entries.some(e=>e.picks.length),'QA did not apply an upgrade');
    }
    assert.equal(fixedArms.hill.commitHash,commit.hash);
    if(random.first)assert.equal(fixedArms.random.commitHash,random.first.commit.hash);
    for(const a of ['random','radius3'])
      for(const key of ['initial','initialScore','proposalSeed','evaluations','attempts'])
        assert.equal(fixedArms.hill.audit[key],fixedArms[a].audit[key],key);
    comparison={request,fixedArms};
  }
  if(qa)assert.ok(comparison,'QA generated no rolling request');
  return {job,lock:lock?.id??null,comparison,rewards,runs:runs.map(r=>r.summary)};
}

function auditLayouts(){
  const prior=read(priorLayoutLock).config.layouts;
  assert.equal(Object.keys(prior).length,96);
  const seen=new Map(weapons.map(w=>[w,new Set(Object.values(prior).map(row=>row[w]))]));
  assert.ok([...seen.values()].every(values=>[...values].every(x=>/^[a-f0-9]{64}$/.test(x))));
  const layouts={};
  for(const seed of [...Array.from({length:24},(_,i)=>1001+i),...seeds])for(const weapon of weapons){
    const c=createStripController(seed,undefined,undefined,options({seed,weapon},{ordinaryLimit}));
    const signature=opening(c);
    c.dispose();
    if(seeds.includes(seed)){
      assert.ok(!seen.get(weapon).has(signature),'Opening geometry duplicate '+seed+' '+weapon);
      (layouts[seed]??={})[weapon]=signature;
    }
    seen.get(weapon).add(signature);
  }
  return layouts;
}

function lockCheck(){
  const lock=read(join(root,'lock.json')), {id,...rest}=lock;
  assert.equal(id,hash(rest));
  assert.deepEqual(lock.source,refresh());
  assert.deepEqual(lock.jobs,jobs);
  assert.equal(lock.engine,process.version);
  return lock;
}

function auditSearch(){
  const problem={initial:0,seed:42,cap:6,
    evaluate:n=>n===2?null:n===0?4:3,
    propose:(n,_rng,i)=>i===0?1:i===1?2:n,
    makeRng:()=>()=>0,
  };
  const a=search(problem,'random',JSON.stringify), b=search(problem,'radius3',JSON.stringify);
  assert.equal(a.result.best,1);
  assert.equal(a.stats.invalid,1);
  assert.equal(a.stats.unique,3);
  assert.equal(a.stats.duplicateEvaluations,4);
  assert.equal(b.stats.evaluations,7);
  assert.throws(()=>assertTrialSeed(2999));
}

async function main(cmd,argument){
  if(cmd==='qa'){
    auditSearch();
    mkdirSync(root,{recursive:true});
    const samples=jobsFor(qaSeeds);
    const results=samples.map(job=>{
      const r=pair(job,null,true);
      console.log(job.id,r.runs.map(a=>a.end+':'+a.clears).join(' '));
      return r;
    });
    write(join(root,'qa.json'),results);
  }else if(cmd==='lock'){
    assert.equal(read(join(root,'qa.json')).length,6);
    const record={timestamp:new Date().toISOString(),engine:process.version,content:trialContent(version),
      priorLayoutLock:digest(readFileSync(priorLayoutLock)),
      ordinaryLimit,tickCap,stepCap,workers,source:refresh(),jobs,layouts:auditLayouts()};
    write(join(root,'lock.json'),{id:hash(record),...record});
    console.log('Locked',jobs.length,'pairs across',seeds.length,'new layout seeds');
  }else if(cmd==='shard'){
    const lock=lockCheck(), shard=Number(argument);
    assert.ok(Number.isInteger(shard)&&shard>=0&&shard<workers);
    const marker=join(root,'active-shard-'+shard);
    mkdirSync(marker);
    try{
      for(const job of jobs.filter(j=>j.shard===shard)){
        const file=jobFile(job);
        if(existsSync(file)){assert.equal(loadJob(job).lock,lock.id);continue;}
        const result=pair(job,lock);
        const tmp=file+'.'+process.pid+'.partial';
        writeFileSync(tmp,gzipSync(JSON.stringify(result)),{flag:'wx'});
        assert.ok(!existsSync(file));
        renameSync(tmp,file);
        console.log(job.id,result.runs.map(a=>a.end+':'+a.clears).join(' '));
      }
    }finally{rmdirSync(marker);}
  }else if(cmd==='run'){
    lockCheck();
    assert.ok(availableParallelism()>=8);
    assert.ok(freemem()>2.75*1024**3,'Start needs 2.75 GiB available RAM');
    const start=performance.now();
    const status=await Promise.all(Array.from({length:workers},(_,i)=>new Promise((resolve,reject)=>{
      const processChild=spawn(process.execPath,[process.argv[1],'shard',String(i)],{stdio:'inherit',windowsHide:true});
      processChild.on('error',reject);
      processChild.on('exit',code=>resolve(code));
    })));
    console.log('Worker exit codes',status,'elapsed seconds',Math.round((performance.now()-start)/1000));
    assert.deepEqual(status,Array(workers).fill(0));
  }else if(cmd==='audit'){
    const lock=lockCheck();
    let completed=0;
    for(const job of jobs.filter(j=>existsSync(jobFile(j)))){
      const record=loadJob(job);
      assert.equal(record.lock,lock.id);
      assert.deepEqual(record.job,job);
      completed++;
    }
    console.log(JSON.stringify({assigned:jobs.length,completed,lock:lock.id}));
  }else throw Error('Expected qa, lock, run, shard, or audit');
}

await main(...process.argv.slice(2));
