
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
const prev=path.resolve('production/qa/evidence/checkpoints-batch-5000-dev-v2/status.json');
const target=path.resolve('production/qa/evidence/full-descents-5000-dev-v1');
const sha=x=>createHash('sha256').update(x).digest('hex');
const arms=['updated','rule','depth'];
const save=(n,x)=>fs.writeFileSync(path.join(target,n),JSON.stringify(x,null,2)+'\n');
if(!isMainThread){
 const {qa,i}=workerData; const {runDescent}=await import('./full-descents-5000-worker-dev.mjs');
 const out=path.join(target,qa?'qa.ndjson':'worker-'+i+'.ndjson');
 const prior=new Set(!qa&&fs.existsSync(out)?fs.readFileSync(out,'utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l).id):[]);
 let n=prior.size,technical=0;
 for(let id=i;id<(qa?1:5000);id+=10){
  if(prior.has(id))continue;
  const ordered=[...arms.slice(id%3),...arms.slice(0,id%3)], runs=ordered.map(a=>runDescent(id,a));
  if(runs.some(r=>r.end==='technical')||new Set(runs.map(r=>r.start)).size!==1){technical++;if(qa)throw Error(JSON.stringify(runs));}
  fs.appendFileSync(out,JSON.stringify({id,seed:1001+id%24,runs})+'\n');n++;
  if(n%8===0||qa)parentPort.postMessage({i,n,technical});
 }
 parentPort.postMessage({i,n,technical,done:true});
}else{
 const mode=process.argv[2],qa=mode==='qa',overlap=process.argv.includes('--overlap'); const concurrency=overlap?5:10;
 if(mode!=='run'&&!qa)throw Error('use qa or run');
 const before=JSON.parse(fs.readFileSync(prev,'utf8'));
 const finished=before.state==='complete'&&before.totals?.performance===5000&&before.totals?.tactics===5000;
 if(!finished&&!(overlap&&before.state==='running'))throw Error('Checkpoints not complete; overlap requires a live checkpoint batch');
 if(overlap&&!finished){const os=await import('node:os'); if(os.freemem()<3.25*1024**3)throw Error('Overlap requires at least 3.25 GiB free at startup');}
 fs.mkdirSync(target,{recursive:true});
 const list=['scripts/full-descents-5000-dev.mjs','scripts/full-descents-5000-worker-dev.mjs','scripts/three-weapon-upgraded-policy.mjs',...fs.readdirSync('src/crawler',{recursive:true}).filter(x=>x.endsWith('.ts')).map(x=>path.join('src/crawler',x)).sort()];
 const lock={triplets:5000,runs:15000,threads:10,cap:8,seedRange:[1001,1024],formalStudy:false,
  controls:'Same base layout, weapon, initial build, reactive policy and upgrade policy per triplet; natural spending and downstream state can diverge. Repeat base layouts; inference clustered by base layout, not by all repeated triplets.',
  endpoints:'Full eight-room completion, defeat, timeout, actual room spending, and native opening birth-kind multiset at common reached depths. Later lineup differences across directors are descriptive, not isolated tactic effects.',
  methods:'Updated hill climbing retains formation scoring and applies relief after a real completed non-boosted source room at >=135% of damage target, keeping native safety and budget checks. Rules and depth as prior full comparison; mid-fight logic unchanged.',
  source:Object.fromEntries(list.map(f=>[f,sha(fs.readFileSync(f))]))};
 const lockPath=path.join(target,'lock.json');
 if(fs.existsSync(lockPath)){if(sha(fs.readFileSync(lockPath))!==sha(JSON.stringify(lock,null,2)+'\n'))throw Error('Full descent lock drift');}else save('lock.json',lock);
 if(!qa&&JSON.parse(fs.readFileSync(path.join(target,'qa-status.json'),'utf8')).state!=='complete')throw Error('Full descent QA missing or failed');
 if(qa)fs.writeFileSync(path.join(target,'qa.ndjson'),'');
 const state={state:'running',qa,workerLimit:qa?1:concurrency,overlap,startedAt:new Date().toISOString(),workers:{},errors:[]};
 const report=()=>save(qa?'qa-status.json':'status.json',state);report();
 const shardCount=qa?1:10;
 const launch=i=>new Promise(resolve=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{qa,i},resourceLimits:{maxOldGenerationSizeMb:600}});
  w.on('message',m=>{state.workers[m.i]=m;report();});
  w.on('error',e=>{state.errors.push(String(e.stack??e));});
  w.on('exit',c=>{if(c&&!state.errors.length)state.errors.push('worker '+i+' exit '+c);resolve();});
 });
 let cursor=0;await Promise.all(Array.from({length:qa?1:concurrency},async()=>{while(cursor<shardCount){const i=cursor++;await launch(i);}}));
 state.total=Object.values(state.workers).reduce((s,m)=>s+m.n,0);
 state.state=state.errors.length||state.total!==(qa?1:5000)?'failed':'complete';
 state.completedAt=new Date().toISOString();report();
 if(state.state!=='complete')process.exitCode=1;
}

