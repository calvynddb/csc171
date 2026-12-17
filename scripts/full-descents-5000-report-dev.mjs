
import fs from 'node:fs';
import path from 'node:path';
const d=process.argv[2]||'production/qa/evidence/full-descents-5000-dev-v1', data=new Map();let malformed=0,duplicates=0;
for(const file of fs.readdirSync(d).filter(x=>/^worker-\d\.ndjson$/.test(x)))for(const l of fs.readFileSync(path.join(d,file),'utf8').trim().split(/\r?\n/).filter(Boolean)){
 let x;try{x=JSON.parse(l);}catch{malformed++;continue;}if(data.has(x.id))duplicates++;data.set(x.id,x);
}
const xs=[...data.values()],arms=['updated','rule','depth'], mean=x=>x.length?x.reduce((s,v)=>s+v,0)/x.length:null;
const arm=(x,k)=>x.runs.find(r=>r.arm===k), technical=r=>!r||r.end==='technical'||r.error;
const comparable=xs.filter(x=>arms.every(k=>!technical(arm(x,k)))&&new Set(x.runs.map(r=>r.start)).size===1);
const report={triplets:xs.length,comparable:comparable.length,baseLayouts:new Set(comparable.map(x=>x.seed)).size,malformed,duplicates,arms:{},matched:{}};
for(const k of arms){
 const rs=xs.map(x=>arm(x,k));
 const valid=rs.filter(r=>!technical(r));const reached={};
 for(const j of [0,1,3,4,6,7,10,11]){const a=valid.flatMap(x=>x.rooms.filter(r=>r.idx===j));reached[j]={n:a.length,actualSpend:mean(a.map(x=>x.spent)),cleared:a.filter(x=>x.cleared).length};}
 report.arms[k]={assigned:rs.length,technical:rs.length-valid.length,complete:valid.filter(x=>x.end==='cap').length,defeat:valid.filter(x=>x.end==='defeat').length,time:valid.filter(x=>x.end==='time').length,meanClears:mean(valid.map(x=>x.clears)),meanUpgrades:mean(valid.map(x=>x.picks)),reached};
}
function interval(fn){const seeds=[...new Set(comparable.map(x=>x.seed))];if(seeds.length<2)return null;const blocks=seeds.map(s=>comparable.filter(x=>x.seed===s).map(fn));let r=19284765;const d=[];for(let i=0;i<2000;i++){let t=0,n=0;for(let j=0;j<blocks.length;j++){r=(Math.imul(r,1664525)+1013904223)>>>0;const a=blocks[Math.floor((r/4294967296)*blocks.length)];for(const x of a){t+=x;n++;}}d.push(t/n);}d.sort((a,b)=>a-b);return[d[50],d[1949]];}
for(const k of ['rule','depth']){
 const fn=x=>Number(arm(x,'updated').end==='cap')-Number(arm(x,k).end==='cap');
 const openings={};
 for(const j of [0,1,3,4,6,7,10,11]){
  const both=comparable.map(x=>['updated',k].map(a=>arm(x,a).rooms.find(r=>r.idx===j))).filter(p=>p.every(r=>r?.roster.length));
  openings[j]={bothReached:both.length,different:both.filter(([a,b])=>JSON.stringify(a.roster)!==JSON.stringify(b.roster)).length};
 }
 report.matched[k]={clearRateDifference:mean(comparable.map(fn)),layoutBootstrap95:interval(fn),openingLineupDifferencesAtCommonDepth:openings};
}
console.log(JSON.stringify(report,null,2));


