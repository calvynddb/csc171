
import fs from 'node:fs';
import path from 'node:path';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {createHash} from 'node:crypto';
const target=path.resolve('production/qa/evidence/checkpoints-batch-5000-dev-v2');
const files=['scripts/checkpoints-batch-5000-perf-dev.mjs','scripts/checkpoints-batch-5000-tactic-dev.mjs','scripts/checkpoints-batch-5000-dev.mjs','scripts/three-weapon-upgraded-policy.mjs',...fs.readdirSync('src/crawler',{recursive:true}).filter(x=>x.endsWith('.ts')).map(x=>path.join('src/crawler',x)).sort()];
const sha=(x)=>createHash('sha256').update(x).digest('hex');
const suites=['performance','tactics'];
const arms={performance:['relief','rule','depth'],tactics:['variant','rule','depth']};
const limits={scenarioCount:1667,setsEach:5000,fights:25000,pairedPerDirector:[1667,1667,1666],workersBySuite:5};
function writeStatus(name,value){fs.writeFileSync(path.join(target,name),JSON.stringify(value,null,2)+'\n');}
function ids(uid,qa){return qa?[4,211]:Array.from({length:1667},(_,i)=>i).filter(i=>i%5===uid);}
if(!isMainThread){
 const {suite,uid,qa}=workerData;
 const {runCase}=await import(suite==='performance'?'./checkpoints-batch-5000-perf-dev.mjs':'./checkpoints-batch-5000-tactic-dev.mjs');
 const out=path.join(target,qa?'qa-'+suite+'.ndjson':suite+'-'+uid+'.ndjson');
 const done=new Set(!qa&&fs.existsSync(out)?fs.readFileSync(out,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l)).map(v=>v.id+':'+v.arm):[]);
 let n=done.size,invalid=0;
 for(const id of ids(uid,qa)){
   for(const arm of (id===1666?arms[suite].slice(0,2):arms[suite])){
    if(done.has(id+':'+arm))continue;
    const r=runCase(id,arm);
    if(r.id!==id||r.arm!==arm||r.seed<1001||r.seed>1024||r.rows.length!==(suite==='tactics'?2:3))throw Error('invalid assigned row');
    if(r.rows.some(x=>x.error)){invalid++;if(qa)throw Error(JSON.stringify(r));}
    fs.appendFileSync(out,JSON.stringify(r)+'\n');n++;
   }
   if(n%15===0||qa)parentPort.postMessage({suite,uid,n,invalid});
 }
 parentPort.postMessage({suite,uid,n,invalid,done:true});
}else{
 const qa=process.argv[2]==='qa';
 if(!qa&&process.argv[2]!=='run')throw Error('Use qa or run');
 fs.mkdirSync(target,{recursive:true});
 const lock=path.join(target,'lock.json');
 const spec={
  kind:'development-only; no formal held-out study seeds',
  source: Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(f))])),
  limits, seedRange:[1001,1024],
  sampling:'All 24 base layouts; fixed seed mix per scenario; prior checks are development. Scenarios reuse layouts and must not be treated as independent. Resample whole base layouts.',
  performance:'Same prefix; focus raw room 4 or 7. Three matched synthetic loss signals: 40–60%, 95–105%, and 145–170% of that room target. Use actual spent. Harder if strong > normal by at least one enemy point; easier if normal > struggling by at least one point. Publish both directions, their intersection, and raw effects; retained skipped updates count as no directional change when static. Initial state checked. Realized HP loss is secondary.',
  tactics:'Same Reed bot, common decision, geometry, budget, and RNG. Ordinary firing share 0.50–0.515 vs sustained 0.90–0.99. Endpoints: whether actual opening birth-kind multiset changes and difference in at-least-one opening Warden birth, conditional on the sustained tactic being recognized only in the sustained condition for adaptive arms. Match on actual opening spend and entry state. Preserve unmatched and unreached separately. No guard/block requirement.',
  arms
 };
 if(fs.existsSync(lock)){if(sha(fs.readFileSync(lock,'utf8'))!==sha(JSON.stringify(spec,null,2)+'\n'))throw Error('Locked sources changed');}
 else writeStatus('lock.json',spec);
 if(qa){for(const suite of suites)fs.writeFileSync(path.join(target,'qa-'+suite+'.ndjson'),'');}
 else{
  const gate=JSON.parse(fs.readFileSync(path.join(target,'qa-status.json'),'utf8'));
  if(gate.state!=='complete')throw Error('QA not complete');
 }
 const state={state:'running',qa,startedAt:new Date().toISOString(),workers:{},errors:[]};
 const report=()=>writeStatus(qa?'qa-status.json':'status.json',state);
 report();
 const all=suites.flatMap(suite=>Array.from({length:qa?1:5},(_,uid)=>({suite,uid,qa})));
 await Promise.all(all.map(job=>new Promise(resolve=>{
  const worker=new Worker(new URL(import.meta.url),{workerData:job,resourceLimits:{maxOldGenerationSizeMb:600}});
  worker.on('message',m=>{state.workers[m.suite+':'+m.uid]=m;report();});
  worker.on('error',e=>{state.errors.push(String(e.stack??e));});
  worker.on('exit',code=>{if(code&&state.errors.length===0)state.errors.push(job.suite+' worker '+job.uid+' exit '+code);resolve();});
 })));
 const totals={performance:0,tactics:0};
 for(const m of Object.values(state.workers))totals[m.suite]+=m.n;
 state.totals=totals;
 state.state=state.errors.length||suites.some(s=>totals[s] !== (qa?6:5000))?'failed':'complete';
 state.completedAt=new Date().toISOString();report();
 if(state.state!=='complete')process.exitCode=1;
}

