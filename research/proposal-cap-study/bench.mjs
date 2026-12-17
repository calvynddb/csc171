import {registerHooks} from 'node:module';
import fs from 'node:fs';import {deserialize} from 'node:v8';
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {ids,sets} from '../shield-audit/base.mjs';
registerHooks({load(url,c,next){const r=next(url,c);if(!url.endsWith('checkpoints-batch-5000-tactic-dev.mjs'))return r;return {...r,source:Buffer.from(r.source).toString()+'\nexport {variant,planner,key};'}}});
const {variant,planner,key}=await import('../../scripts/checkpoints-batch-5000-tactic-dev.mjs');
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0,20);
const caps=[600,750,900,1050,1200],base='research/proposal-cap-study/',jobs=ids.flatMap(i=>deserialize(fs.readFileSync(base+i+'.bin')));
assert.equal(jobs.length,48);
function run({q,seed,id,signal},cap,check=false){
 const prefixes={};let details;
 globalThis[key]={seed:()=>seed,pick(req,plan){
 if(cap===900)assert.deepEqual(plan.rooms[q.revision%3].waves.map(w=>w.spawns.map(x=>x.kind)),sets[id].variant.rows[signal==='present'?0:1].coreAll);
 },variant(req,init,ev,prop,s,limit,climb,W,T){
 assert.equal(limit,900);assert.equal(s,seed);const slot=req.revision%3,b=init.rooms[slot].budget;
 const score=x=>x.rooms[slot].budget===b?ev(x):null;
 const timed=(start,evaluate,propose,rng,n)=>{
 const initHash=hash(start);
 const fn=check?(best,g,k)=>{if(caps.includes(k))prefixes[k]=hash(best);return propose(best,g,k)}:propose;
 const t=performance.now();const v=climb(start,evaluate,fn,rng,n);const ms=performance.now()-t;
 assert.equal(v.proposals,cap);
 details={initHash,cap,score:v.energy,best:hash(v.best),legal:v.legalProposals,ms};
 prefixes[cap]=details.best;return v;
 };
 return variant().search(req,init,score,prop,s,cap,timed,W,T)??timed(init,score,prop,s,cap);
 }};
 planner.planStretch(structuredClone(q));delete globalThis[key];assert(details);
 return {details,prefixes};
}
const records=[];
for(const [i,j] of jobs.entries()){
 const {details,prefixes}=run(j,1200,true);
 const rows=[];
 for(let rep=0;rep<3;rep++)for(let k=0;k<5;k++){
 const cap=caps[(i+rep*2+k)%5],x=run(j,cap).details;
 assert.equal(x.initHash,details.initHash);assert.equal(x.best,prefixes[cap]);rows.push({...x,rep});
 }
 const rec={id:j.id,seed:j.seed,signal:j.signal,rows};records.push(rec);
 fs.writeFileSync(base+'measurements.json',JSON.stringify(records));
 if(i%6===5)console.log(records.length,new Date());
}
