import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {freemem} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {scheduledRecorder} from './adaptive-difficulty-scheduled-observer.mjs';
import {evalSeeds,install,measuredSearch,observe,qaSeeds} from './adaptive-difficulty-hooks.mjs';

install({budgetPilot:!import.meta.main});
const [policy,trial,rewards,trace,strip,planning,depth,difficulty,planner,simulation,pacing,replay,layouts]=await Promise.all([
  import('./three-weapon-upgraded-policy.mjs'),import('../src/crawler/descentTrial.ts'),
  import('../src/crawler/pairedRewards.ts'),import('../src/crawler/decisionTrace.ts'),import('../src/crawler/strip.ts'),
  import('../src/crawler/stripPlanning.ts'),import('../src/crawler/researchDepth.ts'),import('../src/crawler/difficulty.ts'),
  import('../src/crawler/planner.ts'),import('../src/crawler/simulation.ts'),import('../src/crawler/pressurePacing.ts'),
  import('../src/crawler/stripReplay.ts'),import('../src/crawler/stripLayouts.ts'),
]);
const root='production/qa/evidence/adaptive-difficulty-dev-v1';
const weapons=['echo','fan','reed'], styles=['close-stay','sustain-stay'];
const orders=[['hill','walk','depth'],['hill','depth','walk'],['walk','hill','depth'],
  ['walk','depth','hill'],['depth','hill','walk'],['depth','walk','hill']];
const horizon=1200,cap=43200,workerCount=6,worthwhile=.05;
const ordinaryIndices=Array.from({length:12},(_,index)=>index).filter(index=>{
  const {bossEvery,fightsPerShrine}=difficulty.STRIP_SETTINGS.rooms;
  const position=index+1;
  return position%bossEvery!==0&&(position-Math.floor(position/bossEvery))%(fightsPerShrine+1)!==0;
});
assert.equal(ordinaryIndices.length,8);
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
const canonical=value=>JSON.stringify(value,(_k,item)=>item&&typeof item==='object'&&!Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])) : item);
const hash=value=>digest(canonical(value));
const read=file=>JSON.parse(readFileSync(join(root,file),'utf8'));
const write=(file,data)=>writeFileSync(join(root,file),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const output=job=>join(root,`${job.seed}.json.gz`);
const source=()=>Object.fromEntries([
  ...readdirSync('src/crawler',{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>join('src/crawler',f)),
  ...readdirSync('scripts').filter(f=>/^(adaptive-difficulty|three-weapon-|personal-reed-proxy|paired-bot|counter-benchmark-core)/.test(f)&&f.endsWith('.mjs')).map(f=>join('scripts',f)),
].sort().map(f=>[f,digest(readFileSync(f))]));

function jobs(seeds){
  return seeds.map((seed,i)=>{
    const cell=i%6,block=Math.floor(i/6);
    return {seed,weapon:weapons[cell%3],style:styles[Math.floor(cell/3)],order:orders[(cell+block)%6],shard:(cell+block)%6};
  });
}

function opening(controller){
  return digest(JSON.stringify(controller.run.chunks.map(({index,top,plan})=>[index,top,plan.shell,
    plan.walls.map(w=>[w.x,w.y,w.w,w.h]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3])])));
}

const settings=(job,mate,algorithm)=>({...trial.trialOptions('adaptive',{ordinaryLimit:8,...(mate?{mate}:{})},job.seed,10),
  weapon:job.weapon,...(algorithm==='depth'?{dominanceBudget:false}:{})});

function mechanismPerformance(game,plan,chunk,run,direction){
  const target=difficulty.stripLossTarget(difficulty.stripFightDepth(chunk.index),1);
  const observed=direction==='dominate'?target*.5:target*1.5;
  const state={...game,player:structuredClone(game.player),roomState:structuredClone(game.roomState)};
  const baseline=plan.features.reduce((sum,x,i)=>sum+x*difficulty.STRIP_SETTINGS.predictor[i],0);
  simulation.foldOutcome(state,plan,observed,baseline,true,difficulty.stripFightDepth(chunk.index),!!chunk.dominanceBoost);
  return {observed,target,fit:state.profile.fit,skill:state.profile.skill,bias:pacing.pacedBias(game.roomState.budgetBias,
    state.roomState.budgetBias,!!run.pacing?.[chunk.index]?.clear?.high)};
}

export function runArm(job,algorithm,mate,{native=false,checkReplay=false,mechanism,probeIndex,referenceWalls,budget,adjustable=false,scheduled=false}={}){
  assert.ok(budget ? Number.isInteger(job.seed)&&job.seed>=1001&&job.seed<=1024 : [...qaSeeds,...evalSeeds].includes(job.seed));
  const opts=settings(job,mate,algorithm), searches=new Map(), requests=new Map(), seeds=new Map(), commits=[], samples=new Map();
  let manipulated,entry,measured,baseWalls,wallStatus;
  const allowances=new Map(), observer=scheduled?scheduledRecorder(hash):undefined;
  let replayProof;
  globalThis[observe]={
    adjustable,scheduled,admission:observer?.admission,
    captureAllowance(revision,audit,selected){ allowances.set(revision,{audit,selected}); },
    budget,
    beforeFold(game,plan,chunk,run){
      if(!mechanism||chunk.index!==probeIndex-3)return;
      measured={loss:game.live.damageTaken/Math.max(1,game.entryHp),entryHp:game.entryHp,tick:game.tick,boost:!!chunk.dominanceBoost};
      if(mechanism!=='sham')manipulated=mechanismPerformance(game,plan,chunk,run,mechanism);
    },
    request(raw,run){
      requests.set(raw.revision,{source:run.windows.at(-1)?.index,closed:run.windowsClosed,tick:run.game.tick,
        budgetBias:raw.budgetBias,priorLoss:run.windows.at(-1)?.observed});
      if(algorithm==='depth'){
        const {executionPlan,reservePriority,...req}=raw;
        return depth.researchDepthRequest(req);
      }
      if(mechanism&&raw.revision===probeIndex){
        seeds.set(raw.revision,planner.planningSeed(raw,planner.requestKey(raw)));
        if(manipulated){
          const {bias,fit,skill}=manipulated;
          return {...raw,budgetBias:bias,profile:{...raw.profile,fit,skill}};
        }
      }
      return raw;
    },
    seed:req=>seeds.get(req.revision),
    search(problem){
      if(native||budget&&problem.req.revision===0)return;
      assert.notEqual(algorithm,'depth');
      const {result,audit}=measuredSearch(problem,algorithm);
      observer?.search(problem,result.best);
      const allowance=allowances.get(problem.req.revision);
      searches.set(problem.req.revision,{...audit,...(allowance?{allowance:{...allowance.audit,...allowance.selected(result.best)}}:{}),request:hash(problem.req),initial:hash(problem.initial),winner:hash(result.best)});
      return result;
    },
    layout(index,room){
      if(!mechanism||index!==probeIndex)return;
      baseWalls=room.walls;
      if(!referenceWalls)return;
      const fixed={...room,walls:referenceWalls};
      const routes=layouts.stripRoutes(fixed.walls,fixed.h);
      if(!routes.west||!routes.east||!layouts.validateStripLayout(fixed)){
        wallStatus='illegal-pinned-layout';
        return;
      }
      wallStatus='pinned-before-staging';
      return fixed;
    },
    commit(commit,_run,inputCount){
      observer?.commit(commit);
      commits.push({index:commit.index,inputCount,landmark:commit.landmark,hash:hash(commit),walls:hash(commit.plan.walls),
        hazards:mechanism?hash(commit.plan.traps??[]):undefined,
        budget:commit.plan.budget,emittedScore:commit.plan.score,fallback:!!commit.plan.fallback,
        waves:commit.plan.waves.map(wave=>wave.spawns.map(spawn=>[spawn.kind,spawn.x,spawn.y])),
        request:requests.get(commit.index),search:searches.get(commit.index)});
    },
  };
  let controller;
  try{
    controller=planning.createStripController(job.seed,undefined,algorithm==='depth'?depth.planResearchDepth:undefined,opts);
    const run=controller.run, game=run.game, drive=policy.upgradedBot(job.weapon,job.style);
    const layout=opening(controller), initial=strip.stripHash(budget?{...run,
      options:{...run.options,matchedRewards:{ordinaryLimit:8}}}:run), build=structuredClone(game.player.build);
    const inputHash=createHash('sha256');
    for(const commit of controller.initial)observer?.commit(commit);
    let steps=0;
    while(!run.finished&&game.status!=='dead'&&game.tick<cap&&steps<45000){
      const {input}=drive(run,policy.visibleScene(run));
      inputHash.update(JSON.stringify(input)+'\n');
      const before=observer?.before(game,strip.chunkAt(run,run.windowsClosed));
      controller.step(input);
      observer?.step(game,input,before,strip.chunkAt(run,run.windowsClosed));
      policy.verifyAppliedReward(run,input);
      steps++;
      const chunk=strip.chunkAt(run,run.windowsClosed);
      if(chunk?.entered&&!chunk.landmark){
        if(mechanism&&chunk.index===probeIndex&&!entry)entry={tick:game.tick,x:game.player.x,y:game.player.y,
          hp:game.entryHp,build:hash(game.player.build),inputHash:inputHash.copy().digest('hex')};
        if(game.live.ticks===horizon&&!samples.has(chunk.index))samples.set(chunk.index,{
          loss:game.live.damageTaken/Math.max(1,game.entryHp),ticks:horizon,entryHp:game.entryHp});
      }
      if(mechanism&&(run.windowsClosed>probeIndex||samples.has(probeIndex)))break;
    }
    const clears=run.pairedRewards.ordinaryClears;
    const end=game.status==='dead'?'defeat':clears===8?'limit':game.tick>=cap?'timeLimit':mechanism?'probe':'technical';
    assert.notEqual(end,'technical','Engine did not reach its ordinary endpoint');
    const windows=run.windows.filter(w=>!w.landmark).map(w=>({index:w.index,loss:w.observed,ticks:w.ticks,
      entryHp:w.entryHp,hpAfter:w.hpAfter,died:w.died,endTick:w.endTick}));
    const rawTrace=trace.readDecisionTrace(game);
    const observedActions=observer?.finish(rawTrace,ordinaryIndices);
    const rooms=rawTrace.rooms.map(room=>({index:room.room,entered:room.enteredTick,complete:room.completeTick,
      ...(budget?{opportunities:room.waves.filter(w=>w.trigger!=='entry').map(w=>({reserve:w.reserve,spent:w.actualCost,
        qualified:Object.keys(w.qualifications),decision:w.decision&&{legal:w.decision.legal,family:w.decision.family,
          consequence:w.decision.consequence,admittedTick:w.decision.admittedTick},vetoes:w.vetoes.map(veto=>veto.reason)}))}:{}),
      planned:room.plannedBudget,staged:room.stagedBudget,bodyCap:room.bodyCap,
      spent:room.waves.reduce((sum,w)=>sum+w.actualCost,0),
      births:room.waves.flatMap(wave=>wave.births.filter(b=>b.parentId===undefined))}));
    for(const room of rooms)assert.ok(room.spent<=room.staged||room.staged===undefined,`Spend beyond staged budget in ${job.seed}/${algorithm}/${room.index}`);
    const assigned=ordinaryIndices.map(index=>{
      const target=difficulty.stripLossTarget(difficulty.stripFightDepth(index),1),window=windows.find(row=>row.index===index);
      const room=rooms.find(row=>row.index===index);
      const observed=samples.get(index)??window;
      const status=observed?(window?.died&&window.ticks<=horizon?'defeat':'observed'):room?.entered!==undefined?'truncated':'unreached';
      const loss=status==='defeat'?1:observed?Math.min(1,observed.loss):null;
      return {index,target,status,loss,gross:observed?.loss??null,error:loss===null?1-target:Math.abs(loss-target)};
    });
    const final=strip.stripHash(run);
    if(checkReplay&&controller.replayAvailable){
      const record=replay.recordStrip(controller);
      if(observer)globalThis[observe]={scheduled:true};
      const replayHash=strip.stripHash(replay.replayStrip(record));
      assert.equal(replayHash,final,'Recorded native playback changed final hash');
      if(observer)replayProof={replayHash,record};
    }
    return {algorithm,initial,final,layout,build,inputs:inputHash.digest('hex'),clears,end,tick:game.tick,steps,
      hp:game.player.hp,shots:game.player.shots,rewardLedger:rewards.pairedRewardLedger(run.pairedRewards,opts.matchedRewards),
      ...(scheduled?{scheduled:observedActions,replayProof}:{}),
      replayAvailable:controller.replayAvailable,commits,windows,rooms,assigned,mechanism:mechanism?{entry,measured,manipulated,baseWalls,wallStatus}:undefined};
  }finally{
    controller?.dispose();
    delete globalThis[observe];
  }
}

function triplet(job,qa=false){
  const master=new Map(),arms=[];
  for(const algorithm of job.order){
    const mate=arms.length?[...master.values()]:undefined;
    const arm=runArm(job,algorithm,mate,{checkReplay:qa});
    if(qa){
      const repeated=runArm(job,algorithm,mate,{native:algorithm==='hill'});
      const stripAudit=({commits,...rest})=>({...rest,commits:commits.map(({search,...commit})=>commit)});
      assert.deepEqual(stripAudit(arm),stripAudit(repeated),'Native deterministic playback from identical start');
    }
    arms.push(arm);
    for(const {milestone,offered,picks,appliedTick} of arm.rewardLedger.entries)
      if(appliedTick!==undefined&&!master.has(milestone))master.set(milestone,{milestone,offered,picks});
  }
  for(const arm of arms){
    assert.equal(arm.layout,arms[0].layout);
    assert.deepEqual(arm.build,arms[0].build);
  }
  const hill=arms.find(arm=>arm.algorithm==='hill'),walk=arms.find(arm=>arm.algorithm==='walk');
  const first=hill.commits.find(c=>c.search);
  if(first&&walk.commits.find(c=>c.index===first.index)?.search){
    const walkFirst=walk.commits.find(c=>c.index===first.index).search;
    for(const key of ['request','initial','seed','calls','attempts'])assert.equal(first.search[key],walkFirst[key],key);
  }
  const rewardChecks=arms.flatMap((a,i)=>arms.slice(i+1).map(b=>({arms:[a.algorithm,b.algorithm],
    ...policy.compareRewards([{summary:a},{summary:b}])})));
  if(qa)assert.ok(arms.some(arm=>arm.rewardLedger.entries.some(entry=>entry.picks.length)),'QA never upgraded');
  return {job,arms,rewardChecks};
}

const mean=values=>values.length?values.reduce((sum,x)=>sum+x,0)/values.length:null;
const auditArm=arm=>({arm:arm.algorithm,end:arm.end,clears:arm.clears,missing:arm.assigned.filter(row=>row.loss===null).length,
  error:mean(arm.assigned.map(row=>row.error)),spent:arm.rooms.reduce((sum,room)=>sum+room.spent,0),
  firstRequest:arm.commits.find(commit=>!commit.landmark)?.request});

function qa(){
  const checks=jobs(qaSeeds).map(job=>{
    const result=triplet(job,true);
    console.log(`QA ${job.seed}`,result.arms.map(auditArm));
    return result;
  });
  const probes=[];
  for(const check of checks){
    const hill=check.arms.find(a=>a.algorithm==='hill');
    const qualified=hill.commits.find(c=>!c.landmark&&c.request?.source===c.index-3&&hill.windows.some(w=>w.index===c.request.source));
    if(!qualified)continue;
    const job=check.job,index=qualified.index;
    const arms=['sham','dominate','struggle'].map(mechanism=>runArm(job,'hill',undefined,{mechanism,probeIndex:index}));
    const repeat=runArm(job,'hill',undefined,{mechanism:'sham',probeIndex:index});
    assert.deepEqual(arms[0],repeat);
    const rows=arms.map((arm,i)=>({case:['sham','dominate','struggle'][i],...arm.mechanism,observed:arm.assigned.find(r=>r.index===index),
      commit:arm.commits.find(c=>c.index===index),room:arm.rooms.find(r=>r.index===index)}));
    const sameStart=rows.every(row=>row.entry&&hash(row.entry)===hash(rows[0].entry));
    const sameWalls=rows.every(row=>row.commit?.walls===rows[0].commit?.walls);
    const sameRng=rows.every(row=>row.commit?.search?.seed===rows[0].commit?.search?.seed);
    probes.push({job,index,lag:3,sameStart,sameWalls,sameRng,rows});
    console.log(`Probe ${job.seed} room ${index}`,{sameStart,sameWalls,sameRng,rows:rows.map(r=>({case:r.case,
      bias:r.manipulated?.bias,budget:r.commit?.budget,loss:r.observed?.gross,spent:r.room?.spent}))});
  }
  write('qa.json',{node:process.version,files:source(),checks,probes});
}

function fixedProbes(){
  const previous=read('qa.json');
  const engine=files=>Object.fromEntries(Object.entries(files).filter(([file])=>!file.startsWith('scripts')));
  assert.deepEqual(engine(previous.files),engine(source()),'Native engine changed since QA');
  const probes=[];
  for(const {job,arms} of previous.checks){
    const hill=arms.find(arm=>arm.algorithm==='hill');
    const target=hill.commits.find(c=>c.index>=4&&!c.landmark&&c.request?.source===c.index-3&&
      hill.windows.some(w=>w.index===c.request.source));
    if(!target)continue;
    const probeIndex=target.index;
    const run= (mechanism,referenceWalls)=>runArm(job,'hill',undefined,{mechanism,probeIndex,referenceWalls});
    const sham=run('sham');
    assert.deepEqual(sham,run('sham'),'Repeat sham differs');
    const reference=sham.mechanism.baseWalls;
    assert.ok(reference);
    const rows=[sham,run('dominate',reference),run('struggle',reference)].map((arm,i)=>({
      case:['sham','dominate','struggle'][i],...arm.mechanism,observed:arm.assigned.find(row=>row.index===probeIndex),
      commit:arm.commits.find(c=>c.index===probeIndex),room:arm.rooms.find(row=>row.index===probeIndex),
    }));
    const sameStart=rows.every(row=>row.entry&&hash(row.entry)===hash(rows[0].entry));
    const sameShell=rows.every(row=>row.commit?.walls===rows[0].commit?.walls&&row.commit?.hazards===rows[0].commit?.hazards
      &&row.wallStatus!=='illegal-pinned-layout');
    const sameRng=rows.every(row=>row.commit?.search&&row.commit.search.seed===rows[0].commit.search?.seed);
    probes.push({job,index:probeIndex,source:probeIndex-3,ordinaryLag:ordinaryIndices.indexOf(probeIndex)-ordinaryIndices.indexOf(probeIndex-3),
      sameStart,sameShell,sameRng,rows});
    console.log('Fixed probe',job.seed,probeIndex,{sameStart,sameShell,sameRng,rows:rows.map(row=>({
      case:row.case,bias:row.manipulated?.bias,budget:row.commit?.budget,spent:row.room?.spent,loss:row.observed?.gross,
      wallStatus:row.wallStatus,
    }))});
  }
  const {job,arms}=previous.checks.at(-1);
  assert.equal(hash(triplet(job,true).arms),hash(arms),'Probe hook affected unmodified native triplet');
  write('fixed-probes.json',{files:source(),priorQa:digest(readFileSync(join(root,'qa.json'))),probes});
}

function lockStudy(){
  const verified=read('qa.json');
  const fixed=read('fixed-probes.json');
  assert.deepEqual(source(),fixed.files,'QA must match the evaluation source');
  assert.equal(fixed.priorQa,digest(readFileSync(join(root,'qa.json'))));
  assert.equal(verified.checks.length,3);
  assert.ok(verified.checks.every(check=>check.arms.length===3));
  assert.ok(fixed.probes.some(probe=>probe.sameStart&&probe.sameShell&&probe.sameRng&&probe.rows.every(row=>row.room?.births.length)),
    'No fixed-input regulation probe with matched entry, proposal stream and deployed enemies');
  const archives=['rolling-search-dev-v1','three-weapon-director-upgraded-dev-v1'];
  const previous=new Set(archives.flatMap(directory=>{
    const previousLock=JSON.parse(readFileSync(join(root,'..',directory,'lock.json'),'utf8'));
    const layouts=previousLock.layouts??previousLock.config?.layouts;
    assert.ok(layouts&&Object.keys(layouts).length);
    return Object.values(layouts).flatMap(weaponMap=>Object.values(weaponMap));
  }));
  const assignments=jobs(evalSeeds).map(job=>{
    const controller=planning.createStripController(job.seed,undefined,undefined,settings(job,undefined,'hill'));
    try{
      const layout=opening(controller);
      assert.ok(!previous.has(layout),`Duplicate prior opening geometry ${job.seed}`);
      previous.add(layout);
      return {...job,layout};
    }finally{controller.dispose();}
  });
  const design={created:new Date().toISOString(),build:trial.trialContent(10),files:source(),node:process.version,
    development:qaSeeds,assignments,priorGeometryAudit:archives,workers:workerCount,
    assignment:'One triplet per opening layout. Eight layouts per weapon × steady style; each of six arm orders appears eight times.',
    arms:{hill:'Native Trial 10 adaptive hill climbing; observed but unchanged.',
      walk:'Same evaluation, initial plan, proposal stream by matched request, operators, attempt and call caps. Every valid move becomes the next parent; return best legal candidate.',
      depth:'Behavior-blind research depth planner and no dominance boost. All arms share Trial 10 adaptive combat, mid-fight rules and layout generation rules. Realized layouts and costs can differ.'},
    measurement:{ordinaryIndices,ordinaryCap:8,activeTickCap:cap,horizon,
      priorState:'At ordinary source clear, gross loss/entry HP at or below half its target is dominance; at or above 1.5 times is struggle. Native responses can arrive only at the recorded request source plus three raw chunks or later. By-regime observations are descriptive, conditioning on realized histories.' ,
      target:'Existing stripLossTarget at fixed midpoint slot 1 and ordinary depth; identical across arms. Gross damage divided by HP at entry. Clear ends measurement early.',
      primary:'Per assigned run mean absolute deviation across all eight ordinary slots. Clamp loss to [0,1]; assign loss 1 for death by horizon or unreached/truncated slots. Compare paired HC minus walk; secondary HC minus depth.',
      sensitivity:'Report shared observed-room errors/signed and arm reach, defeat, progression, actual spend, counts and early ends separately. Technical failure invalidates that job until resolved, never counts as death.',
      worthwhile,interval:'10,000 whole-layout percentile bootstrap samples, fixed RNG. Report point, bounds and denominators.',
      precision:'48 preassigned distinct layout blocks. Plausible paired SD 0.19 gives approximate 95% half-width 0.054; exploratory precision target, no asserted statistical power.'},
    mechanism:'Disjoint QA seed probes vary prior fit and budget update at 0.5x and 1.5x target. Use earliest eligible ordinary fight after the third, pin sham walls before staging when legal, check shell and deterministic sham, preserve unpinned early-floor probe separately. Measure actual lag, budget, births and gross loss without inferring reliable regulation.',
    guardrails:'Eight-room cap; 12 active minutes or defeat. Standard reactive input, matched legal rewards at actual shared milestones, all assignment outcomes retained. Human and reserved seed paths are outside this study.'};
  write('lock.json',{id:hash(design),...design});
  console.log('Locked',assignments.length,'triplets',hash(design));
}

function verifiedLock(){
  const {id,...lock}=read('lock.json');
  assert.equal(id,hash(lock));
  assert.deepEqual(lock.files,source());
  assert.equal(lock.node,process.version);
  assert.deepEqual(lock.assignments.map(job=>job.seed),evalSeeds);
  return {id,...lock};
}

function shard(index){
  assert.ok(Number.isInteger(index)&&index>=0&&index<workerCount);
  const lock=verifiedLock();
  for(const job of lock.assignments.filter(j=>j.shard===index)){
    const file=output(job);
    if(existsSync(file)){
      const done=JSON.parse(gunzipSync(readFileSync(file)));
      assert.equal(done.lock,lock.id);
      assert.deepEqual(done.job,job);
      continue;
    }
    const result=triplet(job);
    assert.ok(result.arms.every(arm=>arm.layout===job.layout));
    const temp=`${file}.${process.pid}.tmp`;
    writeFileSync(temp,gzipSync(JSON.stringify({lock:lock.id,...result})),{flag:'wx'});
    assert.ok(!existsSync(file),'Duplicate shard writer');
    renameSync(temp,file);
    console.log('Completed',job.seed);
  }
}

async function run(){
  verifiedLock();
  const workers=Math.min(workerCount,Math.max(1,Math.floor((freemem()/2**30-2)/.4)));
  console.log('Local workers',workers);
  const start=Date.now();
  for(let first=0;first<workerCount;first+=workers){
    const group=Array.from({length:Math.min(workers,workerCount-first)},(_,i)=>first+i);
    const results=await Promise.all(group.map(index=>new Promise(resolve=>{
      const child=spawn(process.execPath,['--max-old-space-size=384','--experimental-strip-types',process.argv[1],'shard',String(index)],{stdio:'inherit'});
      child.on('error',error=>resolve(error));
      child.on('exit',(code,signal)=>resolve(code===0?null:new Error(`Shard ${index}: ${code??signal}`)));
    })));
    const error=results.find(Boolean);
    if(error)throw error;
  }
  console.log('Triplet wall time (seconds)',(Date.now()-start)/1000);
}

function report(){
  const lock=verifiedLock();
  const checksums={};
  const matrix=lock.assignments.map(job=>{
    const data=readFileSync(output(job)),row=JSON.parse(gunzipSync(data));
    checksums[job.seed]=digest(data);
    assert.equal(row.lock,lock.id);
    assert.deepEqual(row.job,job);
    assert.deepEqual(row.arms.map(a=>a.algorithm),job.order);
    return row;
  });
  const columns=Object.fromEntries(orders[0].map(algorithm=>[algorithm,matrix.map(row=>row.arms.find(a=>a.algorithm===algorithm))]));
  const armError=arm=>mean(arm.assigned.map(row=>row.error));
  const rng=planner.makeRng(62041,'adaptive-difficulty-bootstrap');
  const interval=values=>{
    const sorted=Array.from({length:10000},()=>mean(values.map(()=>values[Math.floor(rng()*values.length)]))).sort((a,b)=>a-b);
    return {n:values.length,difference:mean(values),interval95:[sorted[250],sorted[9749]]};
  };
  const contrasts=Object.fromEntries(['walk','depth'].map(other=>{
    const pair=columns.hill.map((hill,i)=>[hill,columns[other][i]]);
    const shared=pair.flatMap(([hill,base])=>hill.assigned.flatMap((row,i)=>row.loss===null||base.assigned[i].loss===null?[]:
      [row.error-base.assigned[i].error]));
    return [`hillMinus${other}`,{...interval(pair.map(([hill,base])=>armError(hill)-armError(base))),
      commonObservedRoomDifference:mean(shared),commonObservedRooms:shared.length}];
  }));
  const arms=Object.fromEntries(Object.entries(columns).map(([key,runs])=>{
    const assigned=runs.flatMap(run=>run.assigned), observed=assigned.filter(row=>row.loss!==null);
    const planned=runs.flatMap(run=>run.commits).filter(commit=>!commit.landmark), rooms=runs.flatMap(run=>run.rooms);
    return [key,{runs:runs.length,end:Object.fromEntries(['limit','defeat','timeLimit'].map(end=>[end,runs.filter(run=>run.end===end).length])),
      meanClears:mean(runs.map(run=>run.clears)),reach:ordinaryIndices.map(index=>runs.filter(run=>run.rooms.some(room=>room.index===index&&room.entered!==undefined)).length),
      objectiveCalls:planned.reduce((sum,commit)=>sum+(commit.search?.calls??0),0),fallbacks:planned.filter(commit=>commit.fallback).length,
      averagePlanned:mean(rooms.map(room=>room.planned)),averageStaged:mean(rooms.map(room=>room.staged)),averageSpent:mean(rooms.map(room=>room.spent)),
      meanAssignedError:mean(assigned.map(row=>row.error)),meanObservedError:mean(observed.map(row=>row.error)),
      meanObservedSigned:mean(observed.map(row=>row.loss-row.target)),statuses:Object.fromEntries(
        ['observed','defeat','truncated','unreached'].map(status=>[status,assigned.filter(row=>row.status===status).length]))}];
  }));
  const priorStates=Object.fromEntries(Object.entries(columns).map(([algorithm,runs])=>{
    const rows=runs.flatMap(run=>run.assigned.flatMap(outcome=>{
      const request=run.commits.find(commit=>commit.index===outcome.index)?.request;
      const prior=run.windows.find(window=>window.index===request?.source);
      if(!prior||prior.died)return [];
      const target=difficulty.stripLossTarget(difficulty.stripFightDepth(prior.index),1);
      const regime=prior.loss<=target*.5?'dominate':prior.loss>=target*1.5?'struggle':'middle';
      return [{regime,outcome,lag:outcome.index-prior.index}];
    }));
    return [algorithm,Object.fromEntries(['dominate','middle','struggle'].map(regime=>{
      const group=rows.filter(row=>row.regime===regime), observed=group.filter(({outcome})=>outcome.status==='observed');
      return [regime,{assignedWithSource:group.length,observed:observed.length,
        rawChunkLags:[...new Set(group.map(row=>row.lag))].sort((a,b)=>a-b),
        assignedError:mean(group.map(({outcome})=>outcome.error)),
        observedSigned:mean(observed.map(({outcome})=>outcome.loss-outcome.target))}];
    }))];
  }));
  const results={lock:lock.id,triplets:matrix.length,arms,contrasts,priorStates,checksums,
    rewardDivergentTriplets:matrix.filter(row=>row.rewardChecks.some(check=>check.divergent.length)).length};
  write('results.json',results);
  console.log(JSON.stringify({triplets:matrix.length,arms,contrasts},null,2));
}

const mode=process.argv[2];
if(import.meta.main){
mkdirSync(root,{recursive:true});
switch(mode){
  case 'qa': qa(); break;
  case 'probe': fixedProbes(); break;
  case 'lock': lockStudy(); break;
  case 'shard': shard(Number(process.argv[3])); break;
  case 'run': await run(); break;
  case 'report': report(); break;
  default: throw new Error('Use qa, lock, run, or report');
}
}
