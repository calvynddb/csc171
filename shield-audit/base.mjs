import fs from 'node:fs';
import assert from 'node:assert/strict';
const arms=['variant','rule','depth'],sets=[],keys=['before','entry','openingGeometry','coreBudget','openingSpend'],eq=a=>new Set(a.map(v=>JSON.stringify(v))).size===1;
for(let i=0;i<5;i++)for(let line of fs.readFileSync('production/qa/evidence/checkpoints-batch-5000-dev-v2/tactics-'+i+'.ndjson','utf8').trim().split(/\r?\n/)){
 const x=JSON.parse(line);sets[x.id]??={};assert(!sets[x.id][x.arm]);sets[x.id][x.arm]=x;
}
const flags=sets.map(s=>{
 let f=[];for(const k of arms){
 const r=s[k]?.rows;if(r?.length!==2){f.push(k+'.missing');continue}
 assert(r[0].signal==='present'&&r[1].signal==='ordinary');
 if(r.some(x=>x.error))f.push(k+'.error');
 if(r.some(x=>!x.openingRoster?.length))f.push(k+'.empty');
 if(k!=='depth'){if(r.some(x=>!x.tactics))f.push(k+'.unknown');else{if(!r[0].tactics.includes('sustain'))f.push(k+'.highAbsent');if(r[1].tactics.includes('sustain'))f.push(k+'.lowPresent')}}
 for(let j of keys)if(r.some(x=>x[j]==null)||!eq(r.map(x=>x[j])))f.push(k+'.'+j);
 }
 if(!f.length)for(let j of keys)if(!eq(arms.map(k=>s[k].rows[0][j])))f.push('between.'+j);
 return f;
});
const all=sets.map((s,i)=>i).filter(i=>!flags[i].length),ids=all.filter(i=>i===all.find(j=>sets[j].variant.seed===sets[i].variant.seed));
assert.equal(all.length,1332);
export {all,ids,sets,flags,arms,eq};
