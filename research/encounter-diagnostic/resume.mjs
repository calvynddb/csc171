import {spawn} from 'node:child_process';
import fs from 'node:fs';
const root='research/encounter-diagnostic/';
const N=12,active=new Map();
function start(i){
 const log=fs.openSync(root+'fast-'+i+'.log','a');
 const p=spawn(process.execPath,['--max-old-space-size=420',root+'fast.mjs','batch',String(i),String(N)],{stdio:['ignore',log,log],windowsHide:true});
 active.set(i,p.pid);
 p.on('exit',code=>{active.delete(i);console.log(new Date(),i,code);if(!active.size){tick();clearInterval(timer)}});
}
function tick(){fs.writeFileSync(root+'progress-fast.json',JSON.stringify({time:new Date(),active:[...active],counts:['bait','crossfire'].map(k=>fs.readdirSync(root+k).filter(f=>f.endsWith('.json')).length)}))}
for(let i=0;i<N;i++)start(i);const timer=setInterval(tick,20000);tick();
