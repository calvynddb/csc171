import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const dir='production/qa/evidence/reed-dodge-v1/',src='production/qa/evidence/reed-decision-v1/';
const hashes={},read=f=>{
 const raw=readFileSync(f);
 hashes[f]=createHash('sha256').update(raw).digest('hex');
 return JSON.parse(f.endsWith('.gz')?gunzipSync(raw):raw);
};
const lock=read(dir+'lock.json'),rows=[];
for(const seed of lock.seeds)for(const r of read(src+seed+'.json.gz').rows){
 const key=[seed,r.algorithm,r.style,r.signal];
 const a=read(dir+key.join('-')+'.json');
 assert.deepEqual([a.seed,a.algorithm,a.style,a.signal],key);
 assert.equal(a.final,r.final);
 assert.equal(a.ticks,r.room.ticks);
 assert.deepEqual(a.results.map(x=>x.tick),r.room.dodges);
 for(const x of a.results.filter(x=>x.status==='confirmed')){
  assert.equal(x.factual.length,0);assert.equal(x.fork.length,1);
  const h=x.fork[0];
  assert.ok(h.warning<x.tick&&h.tick>=x.tick&&h.tick<x.tick+lock.horizon&&h.damage>0);
  assert.ok(r.room.attacks.some(t=>t.attackId===h.attackId&&t.enemyId===h.enemyId&&t.warningTick===h.warning));
 }
 rows.push(a);
}
assert.equal(new Set(rows.map(a=>[a.seed,a.algorithm,a.style,a.signal].join())).size,32);
function stats(rs){
 const events=rs.flatMap(r=>r.results),ticks=rs.reduce((s,r)=>s+r.ticks,0);
 const count=k=>events.filter(x=>x.status===k).length;
 const n=events.length,confirmed=count('confirmed'),eligible=n-count('short')-count('another-dodge')-count('no-warning');
 return {fights:rs.length,ticks,n,eligible,confirmed,noHit:count('no-hit'),noWarning:count('no-warning'),short:count('short'),second:count('another-dodge'),ambiguous:count('ambiguous'),unlinked:count('unlinked'),unclassified:eligible-confirmed-count('no-hit'),perDodge:confirmed/n,perMinute:confirmed*3600/ticks};
}
const paired=[];
for(const algorithm of ['hill','walk'])for(const style of ['close','sustain']){
 const subset=rows.filter(r=>r.algorithm===algorithm&&r.style===style);
 const pairs=lock.seeds.map(seed=>{
  const two=subset.filter(r=>r.seed===seed),u=stats(two.filter(r=>r.signal===style)),s=stats(two.filter(r=>r.signal!==style));
  return {seed,perDodge:u.perDodge-s.perDodge,perMinute:u.perMinute-s.perMinute,count:u.confirmed-s.confirmed};
 });
 const mean=k=>pairs.reduce((s,r)=>s+r[k],0)/pairs.length;
 paired.push({algorithm,style,stale:stats(subset.filter(r=>r.signal!==style)),updated:stats(subset.filter(r=>r.signal===style)),delta:[mean('perDodge'),mean('perMinute')],pairs});
}
const total=stats(rows),trace=rows.flatMap(({seed,algorithm,style,signal,results})=>results.filter(x=>x.status==='confirmed').map(x=>({seed,algorithm,style,signal,...x})))[0];
console.log(total,trace);
for(const p of paired)console.log(p.algorithm,p.style,...[p.stale,p.updated].map(x=>[x.confirmed,x.n,x.perMinute]),p.delta);
const output=JSON.stringify({total,trace,paired,hashes},null,2);
if(process.argv.includes('--save'))writeFileSync(dir+'report.json',output,{flag:'wx'});
else assert.equal(readFileSync(dir+'report.json','utf8'),output);
