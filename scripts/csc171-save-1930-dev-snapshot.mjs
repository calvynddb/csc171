
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const cutoff=new Date('2026-12-14T11:30:00.000Z');
const root=path.resolve('production/qa/evidence');
const dest=path.join(root,'csc171-snapshot-2026-12-14-1930-manila');
const sources={checkpoints:'checkpoints-batch-5000-dev-v2',descents:'full-descents-5000-dev-v1'};
function snapshot(){
 const started=new Date();
 fs.mkdirSync(dest,{recursive:false});
 const manifest={cutoff:cutoff.toISOString(),capturedAt:started.toISOString(),files:{},analysis:{}};
 // Take all byte boundaries first. Workers may append while the copies are being written.
 const inventory=Object.entries(sources).flatMap(([group,name])=>{
   const from=path.join(root,name);
   return fs.readdirSync(from).filter(n=>/^(performance|tactics|worker)-\d\.ndjson$/.test(n)).map(n=>{
    const source=path.join(from,n);return {group,n,source,bytes:fs.statSync(source).size};});
 });
 for(const [group,name] of Object.entries(sources)){
  fs.mkdirSync(path.join(dest,group));const source=path.join(root,name,'status.json');
  if(fs.existsSync(source))fs.copyFileSync(source,path.join(dest,group,'live-status-at-capture.json'));
 }
 for(const {group,n,source,bytes} of inventory){
   const f=fs.openSync(source,'r'),data=Buffer.alloc(bytes);
   let total=0;while(total<bytes){const n=fs.readSync(f,data,total,bytes-total,total);if(!n)break;total+=n;}
   fs.closeSync(f);
   const complete=data.subarray(0,total).lastIndexOf(10)+1;
   const target=path.join(dest,group,n);fs.writeFileSync(target,data.subarray(0,complete),{flag:'wx'});
   manifest.files[group+'/'+n]={capturedBytes:complete,excludedTrailingBytes:total-complete};
 }
 const jobs=[['checkpoints','scripts/checkpoints-batch-5000-report-dev.mjs'],['descents','scripts/full-descents-5000-report-dev.mjs']];
 for(const [group,script] of jobs){
    const r=spawnSync(process.execPath,[script,path.join(dest,group)],{encoding:'utf8',maxBuffer:12*1024*1024});
    manifest.analysis[group]={exit:r.status,stderr:r.stderr};
    fs.writeFileSync(path.join(dest,group+'-summary.json'),r.stdout??'');
 }
 fs.writeFileSync(path.join(dest,'snapshot-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({ready:dest,at:started.toISOString()}));
}
setTimeout(snapshot,Math.max(0,cutoff-Date.now()));

