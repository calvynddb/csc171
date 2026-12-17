import fs from 'node:fs';import assert from 'node:assert/strict';
const base='research/proposal-cap-study/',jobs=JSON.parse(fs.readFileSync(base+'measurements.json'));
assert.equal(jobs.length,48);
const n=jobs.length,mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function quant(a,p){const b=[...a].sort((x,y)=>x-y);return p===.5&&!(b.length%2)?(b[b.length/2-1]+b[b.length/2])/2:b[Math.ceil(p*b.length)-1]}
let prev;const table=[];
for(const cap of [600,750,900,1050,1200]){
 const r=jobs.map(j=>j.rows.filter(x=>x.cap===cap));
 for(let a of r){assert.equal(a.length,3);assert(a.every(x=>x.best===a[0].best&&x.score===a[0].score&&x.legal===a[0].legal))}
 const scores=r.map(x=>x[0].score),times=r.map(a=>quant(a.map(x=>x.ms),.5)),legal=r.map(a=>a[0].legal);
 const row={cap,mean:mean(scores),median:quant(scores,.5),ms:quant(times,.5),p95:quant(times,.95),legal:mean(legal)};
 if(prev){
 const gains=prev.scores.map((x,i)=>x-scores[i]);assert(gains.every(g=>g>=0));
 const d=prev.times.map((x,i)=>times[i]-x);
 const layout=gains.filter((x,i)=>i%2===0).map((x,i)=>(x+gains[2*i+1])/2);
 let seed=9446167;const b=Array.from({length:2000},()=>mean(layout.map(()=>layout[Math.floor(layout.length*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))]))).sort((a,b)=>a-b);
 Object.assign(row,{net:mean(gains),improved:gains.filter(x=>x>0).length,meaningful:gains.filter(x=>x>1e-9).length,layouts:layout.filter(x=>x>0).length,ci:[b[50],b[1949]],pairedMs:quant(d,.5)});
 }
 table.push(row);prev={scores,times};
}
console.log(table);fs.writeFileSync(base+'summary.json',JSON.stringify(table,null,2));
