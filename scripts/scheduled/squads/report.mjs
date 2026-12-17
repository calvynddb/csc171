import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const d='production/qa/evidence/reed-opening-squads-v1/';
const {id,design}=JSON.parse(readFileSync(d+'lock.json'));
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(sha(JSON.stringify(design)),id);
const hashes={},rows=[],details=[];
for(const j of design.jobs){
 const file=j.id+'.json.gz',raw=readFileSync(d+file);
 hashes[file]=sha(raw);
 const x=JSON.parse(gunzipSync(raw));
 assert.equal(x.id,id);assert.deepEqual(x.b.job,j);
 assert.deepEqual(x.b.arms.map(a=>a.arm),j.order);
 assert.ok(x.b.rewards.every(r=>!r.divergent.length));
 for(const a of x.b.arms){
   assert.equal(a.assigned.length,8);
   const rooms=a.scheduled.rooms;
   const decisions=a.squads.filter(r=>a.assigned.some(o=>o.index===r.index));
   const squad=decisions.filter(r=>r.selected).map(r=>{
     const c=a.commits.find(c=>c.index===r.index);
     const births=a.scheduled.admissions.filter(t=>t.room===r.index&&t.wave===0);
     const committed=r.selected.actors.every(s=>c?.waves[0].some(([k,x,y])=>s.kind===k&&s.x===x&&s.y===y));
     const hits=r.selected.actors.map(s=>births.find(t=>t.spawn.kind===s.kind&&t.spawn.x===s.x&&t.spawn.y===s.y));
     const entered=rooms.some(o=>o.index===r.index);
     return {seed:j.seed,arm:a.arm,index:r.index,family:r.selected.family,committed,entered,spawned:hits.every(Boolean),ids:hits.map(h=>h?.enemyId),exact:hits.every(t=>t&&t.position.x===t.authored.x&&t.position.y===t.authored.y)};
   });
   details.push(...squad);
   rows.push({seed:j.seed,arm:a.arm,clears:a.clears,end:a.end,error:a.assigned.reduce((n,r)=>n+r.error,0)/8,reach:rooms.length,
    decisions:decisions.length,proposals:decisions.reduce((n,r)=>n+r.proposed,0),legal:decisions.reduce((n,r)=>n+r.legal,0),
    scheduled:a.scheduled.admissions.filter(t=>t.wave>0).length,spent:rooms.flatMap(r=>r.waves).reduce((n,w)=>n+w.spent,0)});
 }
}
assert.equal(new Set(rows.map(r=>r.seed+r.arm)).size,32);
const summary=design.jobs[0].order.map(arm=>{
 const list=rows.filter(r=>r.arm===arm),s=details.filter(r=>r.arm===arm);
 const sum=k=>list.reduce((n,r)=>n+r[k],0);
 return {arm,reach:Array.from({length:8},(_,i)=>list.filter(r=>r.reach>i).length),cap:list.filter(r=>r.clears===8).length,deaths:list.filter(r=>r.end==='defeat').length,clears:sum('clears'),error:sum('error')/8,spent:sum('spent'),scheduled:sum('scheduled'),decisions:sum('decisions'),proposals:sum('proposals'),legal:sum('legal'),selected:s.length,committed:s.filter(r=>r.committed).length,entered:s.filter(r=>r.entered).length,spawned:s.filter(r=>r.spawned).length,exact:s.filter(r=>r.exact).length,bait:s.filter(r=>r.spawned&&r.family==='bait').length};
});
console.log(JSON.stringify(summary));
const result=JSON.stringify({id,hashes,summary,rows,details},null,2);
if(process.argv.includes('--save'))writeFileSync(d+'report.json',result,{flag:'wx'});
else assert.equal(readFileSync(d+'report.json','utf8'),result);
