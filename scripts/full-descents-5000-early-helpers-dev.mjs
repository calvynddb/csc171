
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
const root=path.resolve('production/qa/evidence/full-descents-5000-dev-v1');
const sha=x=>createHash('sha256').update(x).digest('hex');
const file=i=>path.join(root,'worker-'+i+'.ndjson');
const lines=f=>fs.existsSync(f)?fs.readFileSync(f,'utf8').trim().split(/\r?\n/).filter(Boolean):[];
const state=()=>JSON.parse(fs.readFileSync(path.join(root,'status.json'),'utf8'));
function safe(owner){
 if(os.freemem()<2.65*1024**3)return 'memory headroom fell below 2.65 GiB';
 try{process.kill(owner,0);}catch{return 'original supervisor is not live';}
 if(Number(fs.readFileSync(path.join(root,'pid.txt'),'utf8'))!==owner)return 'supervisor PID changed';
 const st=state();if(st.state!=='running')return 'original supervisor is not running';
 if(Object.keys(st.workers).some(n=>Number(n)>=5))return 'original supervisor advanced to the second wave';
 if([5,6,7].some(i=>fs.existsSync(file(i))))return 'a second-wave shard began';
 if([0,1,2,3,4].some(i=>lines(file(i)).length>=400))return 'first wave is within 100 triplets of its handoff';
 return '';
}
if(!isMainThread){
 const {shard,owner}=workerData;
 const {runDescent}=await import('./full-descents-5000-worker-dev.mjs');
 if(![8,9].includes(shard))throw Error('helper may only use untouched shards 8 and 9');
 if(fs.existsSync(file(shard)))throw Error('helper target already exists');
 let count=0,technical=0,why='';
 for(let id=shard;id<5000;id+=10){
   if((why=safe(owner)))break;
   const arms=['updated','rule','depth'], ordered=[...arms.slice(id%3),...arms.slice(0,id%3)],runs=ordered.map(a=>runDescent(id,a));
   if((why=safe(owner)))break; // never publish a triplet after the work lease has ended
   if(runs.some(r=>r.end==='technical')||new Set(runs.map(r=>r.start)).size!==1)technical++;
   fs.appendFileSync(file(shard),JSON.stringify({id,seed:1001+id%24,runs})+'\n');
   count++;if(count%4===0||count===1)parentPort.postMessage({shard,count,technical});
 }
 parentPort.postMessage({shard,count,technical,done:true,why:why||'shard complete'});
}else{
 const owner=Number(fs.readFileSync(path.join(root,'pid.txt'),'utf8'));
 const guard=safe(owner);if(guard)throw Error(guard);
 if(os.freemem()<3.25*1024**3)throw Error('startup needs 3.25 GiB free');
 const lock=JSON.parse(fs.readFileSync(path.join(root,'lock.json'),'utf8'));
 for(const [f,v] of Object.entries(lock.source))if(sha(fs.readFileSync(f))!==v)throw Error('frozen source changed: '+f);
 const snapshot={state:'running',owner,pid:process.pid,started:new Date().toISOString(),workers:{},errors:[]};
 const log=()=>fs.writeFileSync(path.join(root,'helpers-status.json'),JSON.stringify(snapshot,null,2)+'\n');
 log();
 await Promise.all([8,9].map(shard=>new Promise(resolve=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{shard,owner},resourceLimits:{maxOldGenerationSizeMb:600}});
  w.on('message',m=>{snapshot.workers[m.shard]=m;log();});
  w.on('error',e=>{snapshot.errors.push(String(e.stack??e));});
  w.on('exit',code=>{if(code&&!snapshot.errors.length)snapshot.errors.push('shard '+shard+' exit '+code);resolve();});
 })));
 snapshot.state=snapshot.errors.length?'failed':'stopped-safely';snapshot.ended=new Date().toISOString();log();
 if(snapshot.errors.length)process.exitCode=1;
}

