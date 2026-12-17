import {createHash} from 'node:crypto';
import {closeSync,mkdirSync,openSync,readFileSync,readdirSync,renameSync,unlinkSync,writeFileSync,existsSync} from 'node:fs';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {finishPairedStage,startPairedStudy,pairedRewardOptions} from '../src/crawler/pairedStudy.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {families,launchedCost,makeSearch,measure,policy,rules,verifyWave,watch} from './counter-benchmark-core.mjs';
import {lifecycle} from './counter-lifecycle.mjs';
import {placementPreference} from './counter-benchmark-placement.mjs';

const seeds=Array.from({length:24},(_,i)=>1001+i);
const profiles=['sustain-stay','close-stay','sustain-close','close-sustain'];
const matrix=seeds.flatMap((seed,i)=>profiles.map((persona,j)=>({seed,persona,ordinal:2*i+((i+j)%2)})));
const limits={activeTicks:43200,ordinary:8,technicalSteps:45000};
const vectors={sustain:{sustain:1},close:{close:1},maskedSustain:{},maskedClose:{}};
const codeFiles=[
  'design/research/counter-benchmark-dev-v10-change.md',
  ...readdirSync('src/crawler',{recursive:true}).filter(p=>p.endsWith('.ts')).map(p=>'src/crawler/'+p.replaceAll('\\','/')).sort(),
  'scripts/counter-benchmark.mjs','scripts/counter-benchmark-core.mjs','scripts/paired-bot-controller.mjs',
  'tests/counter-benchmark.test.mjs','design/research/counter-benchmark.md',
  'scripts/counter-benchmark-placement.mjs','design/research/counter-benchmark-dev-v2-change.md',
  'design/research/counter-benchmark-dev-v3-change.md',
  'design/research/counter-benchmark-dev-v4-change.md','design/research/counter-benchmark-dev-v5-change.md',
  'design/research/counter-benchmark-dev-v6-change.md','scripts/counter-lifecycle.mjs',
  'design/research/counter-benchmark-dev-v7-change.md',
  'design/research/counter-benchmark-dev-v9-change.md','scripts/counter-counts.mjs','tests/reserve-priority.test.mjs',
  'design/research/counter-benchmark-dev-v8-change.md','tests/reserve-coordination-v6.test.ts',
];
const hash=value=>createHash('sha256').update(value).digest('hex');
const jsonify=value=>JSON.stringify(value);
const manifest={benchmark:'counter-dev',version:10,engine:process.version,seeds,matrix,limits,vectors,rules,weapon:'reed',
  source:Object.fromEntries(codeFiles.map(path=>[path,hash(readFileSync(path))]))};
const [action,out,shardArg='0/1']=process.argv.slice(2);
if(!['--lock','--run','--verify','--report','--diagnose-v6'].includes(action)||!out)throw Error('Use --lock, --run [INDEX/TOTAL], --verify or --report DIRECTORY');
const [shard,shards]=shardArg.split('/').map(Number);
if(!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards||shards<1)throw Error('Invalid shard');
const path=name=>out+'/'+name+'.json';
const read=name=>JSON.parse(readFileSync(path(name),'utf8'));
const save=(name,value)=>{
  const target=path(name),temporary=target+'.'+process.pid+'.tmp';
  writeFileSync(temporary,jsonify(value)+'\n',{flag:'wx'});
  renameSync(temporary,target);
};
const jobName=({seed,persona})=>seed+'-'+persona;

function classify(run){
  const {decisions,records,trace,frames}=run;
  return trace.rooms.flatMap(room=>room.waves.filter(w=>w.wave>0).map(wave=>{
    const d=decisions.find(x=>x.room===room.room&&x.wave===wave.wave);
    const record=records.find(x=>x.chunk===room.room&&x.wave===wave.wave);
    if(!d)return {room:room.room,wave:wave.wave,status:wave.decision?'not-in-ablation':'no-evaluation',
      window:run.anchor===null?'anchor-not-reached':(wave.decision?.tick??room.completeTick??run.tick)<run.anchor?'before-anchor':'no-opportunity',
      vetoes:wave.vetoes};
    const fit=measure(d.samples);
    const family=run.targetStyle==='close'?'bait':'crossfire';
    const window=run.anchor===null?'anchor-not-reached':d.tick<run.anchor?'before-anchor':!fit.adequate?'settling':'evaluation';
    const legal=d.live.feasible[family]>0&&!d.detection.pressure?.high;
    const event=verifyWave(record,wave,frames);
    return {room:room.room,wave:wave.wave,decisionTick:d.tick,window,fit,family,legal,eligible:window==='evaluation'&&legal&&fit[family],
      selected:d.live.selected?.family,warningTick:record?.announcedTick,spawnTick:record?.firstSpawnTick,
      cost:{reserve:squadBudget(d.start),launched:wave.actualCost,nativeCost:launchedCost(record),
        bodyCap:d.maxBodies,selectedBodies:d.live.selected?.spawns.length},
      gate:d.detection.pressure?.high?'pressure':d.live.feasible[family]===0?'no-legal-fit':'legal',
      binding:record?.binding?.status,leadStages:[...(record?.squad?.actions??[]),...(record?.incidental?.actions??[])].map(r=>r.execution),
      anchor:run.anchor,event};
  }));
}

function runArm(pair,director,persona){
  const aware=director==='adaptive',rewards=pairedRewardOptions(pair);
  const options={...trialOptions('adaptive',rewards,pair.seed,8),weapon:'reed'};
  for(const flag of ['dominanceBudget','counterLearning','tacticalSquads','specialistSquads','pressurePacing',
    'reinforcementMoves','reinforcementFormations','executionPlan'])delete options[flag];
  const controller=createStripController(pair.seed,undefined,undefined,options);
  const {run}=controller,{game}=run,decisions=[],reseats=[],drive=policy(persona),obs=watch(),inputs=createHash('sha256');
  const log=lifecycle();
  shieldPilotHooks.set(game,{reservePriority:true,roleEvent:log.record,frame(g){obs.frame(g);log.frame(g);},baitReentry:true,harrierReacquire:true,reserveCoordinationV6:true,reserveCoordinationV7:action!=='--diagnose-v6',reseat(attempt){reseats.push(structuredClone(attempt));},select(request){
    const {place,ready,...context}=request;
    const current=action!=='--diagnose-v6';
    const select=makeSearch(request,placementPreference(run,request),current,current),samples=drive.evidence(game.tick,request.room);
    const clones=Object.fromEntries(Object.entries(vectors).map(([name,v])=>[name,select(v)]));
    const live=select(aware&&!request.detection.pressure?.high?request.detection.signals:{});
    if(new Set([...Object.values(clones),live].map(x=>x.evaluations)).size!==1||
       jsonify(clones.maskedSustain)!==jsonify(clones.maskedClose)||(!aware&&live.selected))throw Error('Invalid reserve control');
    decisions.push(structuredClone({stateHash:stripHash(run),...context,samples,live,clones,
      velocity:{x:game.player.vx,y:game.player.vy},
      walls:game.arena?.solids??game.walls,actors:game.enemies.map(({id,kind,x,y,hp})=>({id,kind,x,y,hp}))}));
    return live.selected;
  }});
  const {matchedRewards,...openingOptions}=run.options;
  const initial=stripHash({...run,options:openingOptions});
  let steps=0;
  while(steps<limits.technicalSteps&&game.tick<limits.activeTicks&&!run.finished&&game.status!=='dead'){
    const input=drive.input(run);
    inputs.update(jsonify(input)+'\n');
    controller.step(input);
    steps++;
  }
  const [before,after]=persona.split('-');
  const reason=game.status==='dead'?'defeat':run.finished?'limit':game.tick>=limits.activeTicks?'timeLimit':'technical';
  const row={arm:aware?'aware':'blind',initial,reason,steps,tick:game.tick,ordinaryClears:run.pairedRewards.ordinaryClears,
    hp:game.player.hp,hash:stripHash(run),inputs:inputs.digest('hex'),anchor:drive.anchor??null,
    targetStyle:after==='stay'?before:after,behavior:drive.totals,rewards:pairedRewardLedger(run.pairedRewards,rewards),
    decisions,reseats,records:run.researchReinforcement.records,trace:readDecisionTrace(game),frames:obs.frames,lifecycle:log.events};
  row.classified=classify(row);
  return row;
}

function paired(job){
  const {seed,persona,ordinal}=job;
  if(!seeds.includes(seed))throw Error('Seed outside locked development list');
  let pair=startPairedStudy('DEV-C'+(profiles.indexOf(persona)+1), 'reed', ordinal);
  if(pair.seed!==seed)throw Error('Paired setup changed seed');
  const rows=[];
  for(const {index,director} of pair.stages){
    const row=runArm(pair,director,persona);
    if(index&&row.initial!==rows[0].initial)throw Error('Matched starts differ');
    pair=finishPairedStage(pair,index,{reason:row.reason==='technical'?'explicitEnd':row.reason,
      status:row.reason==='defeat'?'dead':'finished',rewardLedger:row.rewards,metrics:{ordinaryClears:row.ordinaryClears}});
    rows.push(row);
  }
  return {job,rows};
}

function draws(blocks){
  let state=7364021;
  const random=()=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296;
  };
  if(!blocks.length)return [null,null];
  const values=Array.from({length:10000},()=>{
    let n=0,v=0;
    for(let i=0;i<blocks.length;i++){
      const block=blocks[Math.floor(random()*blocks.length)];
      for(const d of block){n++;v+=d;}
    }
    return v/n;
  }).sort((a,b)=>a-b);
  return [values[249],values[9749]];
}

const matches=w=>w.window==='evaluation'&&w.fit?.[w.family]&&w.event?.family===w.family&&w.event.status==='verified';
const hit=row=>Number(row.classified.some(matches));
function aggregate(pairs){
  const sum=(r,func)=>r.reduce((n,x)=>n+func(x),0);
  const semantic={};
  const group=(selected)=>{
    const blocks=new Map(), counts={};
    for(const {job,rows} of selected){
      const diff=hit(rows.find(r=>r.arm==='aware'))-hit(rows.find(r=>r.arm==='blind'));
      if(!blocks.has(job.seed))blocks.set(job.seed,[]);
      blocks.get(job.seed).push(diff);
    }
    for(const name of ['aware','blind']){
      const runs=selected.flatMap(p=>p.rows.filter(r=>r.arm===name));
      const waves=runs.flatMap(r=>r.classified);
      const events=waves.filter(w=>w.window==='evaluation');
      counts[name]={assigned:runs.length,success:sum(runs,hit),deaths:runs.filter(r=>r.reason==='defeat').length,
        earlyDeath:runs.filter(r=>r.reason==='defeat'&&r.ordinaryClears<6).length,
        reachedSix:runs.filter(r=>r.ordinaryClears>=6).length,reachedEight:runs.filter(r=>r.ordinaryClears===8).length,
        technical:runs.filter(r=>r.reason==='technical').length,
        zeroEligible:runs.filter(r=>!r.classified.some(w=>w.eligible)).length,
        anchorNotReached:runs.filter(r=>r.anchor===null||r.tick<r.anchor).length,
        windows:Object.fromEntries([...new Set(waves.map(w=>w.window))].map(k=>[k,waves.filter(w=>w.window===k).length])),
        families:Object.fromEntries(Object.keys(families).map(f=>{
          const cw=events.filter(w=>w.family===f);
          const eligible=cw.filter(w=>w.eligible);
          const completed=cw.filter(matches);
          const selected=events.filter(w=>w.selected===f);
          return [f,{fitting:cw.filter(w=>w.fit[f]).length,eligible:eligible.length,selected:selected.length,
            warned:selected.filter(w=>w.warningTick!==undefined).length,spawned:selected.filter(w=>w.spawnTick!==undefined).length,
            completed:completed.length,completedFromEligible:eligible.filter(matches).length,
            perEligible:eligible.length?eligible.filter(matches).length/eligible.length:null,
            actualNatural:events.filter(w=>w.event?.family===f&&w.event.status==='verified').length,
            statuses:Object.fromEntries([...new Set(events.filter(w=>w.event?.family===f).map(w=>w.event.status))]
              .map(s=>[s,events.filter(w=>w.event?.family===f&&w.event.status===s).length])),
            decisionToReleaseTicks:completed.map(w=>Math.max(...w.event.releases)-w.decisionTick),
            anchorToReleaseTicks:completed.map(w=>Math.max(...w.event.releases)-w.anchor)}];
        }))};
    }
    return {pairs:selected.length,...counts,difference:selected.length?(counts.aware.success-counts.blind.success)/selected.length:null,
      interval:draws([...blocks.values()])};
  };
  const rows=pairs.flatMap(p=>p.rows);
  const clones=rows.flatMap(r=>r.decisions);
  semantic.clones={snapshots:clones.length,withBoth:clones.filter(d=>Object.keys(families).every(f=>d.live.feasible[f])).length,
    neither:clones.filter(d=>Object.keys(families).every(f=>!d.live.feasible[f])).length,
    pressure:clones.filter(d=>d.detection.pressure?.high).length,
    maskedInvariant:clones.filter(d=>jsonify(d.clones.maskedSustain)===jsonify(d.clones.maskedClose)).length,
    equalEvaluations:clones.filter(d=>new Set(Object.values(d.clones).map(x=>x.evaluations)).size===1).length,
    switchedChoice:clones.filter(d=>d.clones.sustain.selected?.family!==d.clones.close.selected?.family).length,
    fitByVector:Object.fromEntries([['sustain','crossfire'],['close','bait']].map(([v,f])=>[v,{
      legal:clones.filter(d=>!d.detection.pressure?.high&&d.live.feasible[f]>0).length,
      choseFit:clones.filter(d=>!d.detection.pressure?.high&&d.clones[v].selected?.family===f).length}]))};
  semantic.behavior=Object.fromEntries(['close','sustain'].map(style=>{
    const v=rows.map(r=>r.behavior[style]),ticks=sum(v,x=>x.ticks);
    return [style,{ticks,meanRange:ticks?sum(v,x=>x.range)/ticks:null,nearFraction:ticks?sum(v,x=>x.near)/ticks:null,shots:sum(v,x=>x.shots)}];
  }));
  semantic.budgetOverruns=rows.flatMap(r=>r.classified).filter(w=>w.cost&&w.cost.launched>w.cost.reserve).length;
  semantic.bodyCapViolations=rows.flatMap(r=>r.classified).filter(w=>w.cost?.selectedBodies>w.cost?.bodyCap).length;
  return {planned:matrix.length,completed:pairs.length,...semantic,all:group(pairs),
    switches:group(pairs.filter(p=>!p.job.persona.endsWith('stay'))),
    byScript:Object.fromEntries(profiles.map(p=>[p,group(pairs.filter(x=>x.job.persona===p))]))};
}

if(action==='--diagnose-v6'){
  const checks=[];
  for(const seed of [1008,1017,1024]){
    const job=matrix.find(j=>j.seed===seed&&j.persona==='close-stay');
    const previous=read(jobName(job)).rows.find(r=>r.arm==='aware');
    const current=paired(job).rows.find(r=>r.arm==='aware');
    if(previous.inputs!==current.inputs||previous.hash!==current.hash||jsonify(previous.classified)!==jsonify(current.classified))
      throw Error('V6 replay mismatch '+seed);
    const ids=current.classified.find(c=>c.eligible&&c.family==='bait').event.ids;
    checks.push({seed,ids,hash:current.hash,inputs:current.inputs,events:current.lifecycle.filter(e=>ids.includes(e.id))});
  }
  console.log(jsonify(checks));
}else if(action==='--lock'){
  mkdirSync(out);
  save('manifest',manifest);
} else {
  if(jsonify(read('manifest'))!==jsonify(manifest))throw Error('Locked source or engine drift');
  if(action==='--run'){
    for(const [index,job] of matrix.entries()){
      if(index%shards!==shard)continue;
      const name=jobName(job),lock=path(name)+'.lock';
      if(existsSync(path(name)))continue;
      let fd;
      try{fd=openSync(lock,'wx');}catch(e){if(e.code==='EEXIST')continue;throw e;}
      try{
        if(existsSync(path(name)))continue;
        const result=paired(job);
        save(name,result);
        console.log(name,result.rows.map(r=>[r.arm,r.reason,r.ordinaryClears,hit(r)]));
      }finally{closeSync(fd);unlinkSync(lock);}
    }
  } else {
    const found=[];
    for(const job of matrix){
      const name=jobName(job);
      if(!existsSync(path(name)))continue;
      const p=read(name);
      if(jsonify(p.job)!==jsonify(job)||p.rows.length!==2||p.rows[0].initial!==p.rows[1].initial||
        new Set(p.rows.map(r=>r.arm)).size!==2||
        p.rows.some(r=>jsonify(r.classified)!==jsonify(classify(r))))throw Error('Reconstruction failed: '+name);
      found.push(p);
    }
    const results=aggregate(found);
    if(action==='--verify')results.rawHashes=Object.fromEntries(found.map(({job})=>[jobName(job),hash(readFileSync(path(jobName(job))))]));
    console.log(JSON.stringify(results,null,2));
    if(found.length!==matrix.length)process.exitCode=2;
  }
}

