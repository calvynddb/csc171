import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir='production/qa/evidence/three-weapon-tactic-rules-v1/';
const read=f=>JSON.parse(readFileSync(dir+f,'utf8').replace(/^\uFEFF/,''));
const lock=read('lock.json'), rows=[], layouts=[];
const sha=x=>createHash('sha256').update(x).digest('hex');
const key=r=>[r.seed,r.weapon,r.style,r.algorithm].join('/');
for(const seed of lock.design.layouts){
 if(!existsSync(dir+seed+'.json.gz'))continue;
 const raw=readFileSync(dir+seed+'.json.gz'), a=JSON.parse(gunzipSync(raw));
 assert.equal(a.fingerprint,lock.fingerprint);assert.equal(a.rows.length,18);
 const b=existsSync(dir+'dodge-'+seed+'.json')?read('dodge-'+seed+'.json'):null;
 if(b){assert.equal(b.source,sha(raw));assert.equal(b.fingerprint,lock.fingerprint);assert.equal(b.rows.length,18);}
 const follow=new Map(b?.rows.map(r=>[key(r),r])??[]);
 for(const r of a.rows){
   assert.ok(r.exactReplay);
   const dodge=follow.get(key(r))??null;
   rows.push({...r,dodge});
 }
 layouts.push(seed);
}
assert.equal(rows.length,new Set(rows.map(key)).size);
const hist=z=>Object.fromEntries(Object.entries(Object.groupBy(z,x=>x.dodge?.status??'not-audited')).map(([k,v])=>[k,v.length]));
const groups=Object.groupBy(rows,r=>r.algorithm);
const end=z=>({n:z.length,tactics:z.filter(r=>r.tacticQualified).length,clears:z.filter(r=>r.room.cleared!==undefined).length,
  spent:z.reduce((n,r)=>n+r.room.waves.reduce((k,w)=>k+w.spent,0),0), warningRollOverlap:z.reduce((n,r)=>n+r.room.proxyOverlaps,0),
  audit:hist(z)});
const stats=Object.fromEntries(Object.entries(groups).map(([k,z])=>[k,end(z)]));
const unknown=r=>!r.dodge||['incomplete-factual','another-factual-dodge','incomplete-fork','extra-fork-dodge','ambiguous-fork','unlinked-fork'].includes(r.dodge.status);
const hit=r=>+(r.dodge?.status==='confirmed'), q=r=>r.tacticQualified;
function compare(left,right){
 const sets=Object.values(Object.groupBy(rows,r=>[r.seed,r.weapon,r.style].join('/')));
 const pairs=sets.map(z=>[z.find(r=>r.algorithm===left),z.find(r=>r.algorithm===right)]);
 assert.ok(pairs.every(z=>z.every(Boolean)));
 const changes=pairs.filter(([a,b])=>JSON.stringify(a.admissions.filter(x=>x.wave===0).map(x=>x.spawn.kind).sort())!==JSON.stringify(b.admissions.filter(x=>x.wave===0).map(x=>x.spawn.kind).sort())).length;
 const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
 const by=Object.values(Object.groupBy(pairs,r=>r[0].seed));let u=144271;
 const r=()=>((u=(Math.imul(1664525,u)+1013904223)>>>0)/4294967296);
 const diff=([a,b])=>hit(a)-hit(b);
 const intervals=by.length>=4?Array.from({length:10000},()=>mean(Array.from({length:by.length},()=>by[Math.floor(r()*by.length)]).flatMap(z=>z.map(diff)))).sort((a,b)=>a-b):null;
 return {comparison:left+' minus '+right,pairs:pairs.length,layoutBlocks:by.length,changedOpeningSpecies:changes,
  confirmedYieldDifference:mean(pairs.map(diff)),illustrative95:intervals&&[intervals[250],intervals[9749]],
  unknownBounds:[mean(pairs.map(([a,b])=>hit(a)-Math.max(hit(b),+unknown(b)))),mean(pairs.map(([a,b])=>Math.max(hit(a),+unknown(a))-hit(b)))],
  bothQualified:pairs.filter(z=>z.every(q)).length, qualifiedYieldDifference:mean(pairs.filter(z=>z.every(q)).map(diff)),
  warningRollOverlapDifference:mean(pairs.map(([a,b])=>a.room.proxyOverlaps-b.room.proxyOverlaps)),
  damagePercentagePointDifference:mean(pairs.map(([a,b])=>100*(a.room.damage/a.room.entryHp-b.room.damage/b.room.entryHp))),
 };
}
const result={layouts,fights:rows.length,primary:'Confirmed avoided-hit yield per assigned fight at earliest prior-warning dodge; not all useful responses and not all dodges. Unknown status retained; known no-opportunity is not a hit.',stats,comparisons:rows.length?[compare('hill','rule'),compare('rule','depth'),compare('hill','depth')]:[]};
if(process.argv.includes('--save'))writeFileSync(dir+'report.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(result,null,2));
