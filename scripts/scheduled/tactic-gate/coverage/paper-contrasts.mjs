import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root='production/qa/evidence/';
const input=['three-weapon-common-prefix-v1','three-weapon-common-coverage-v1'].map(s=>root+s+'/');
const combined=input[1]+'combined-audit.json';
const raw=fs.readFileSync(combined), data=JSON.parse(raw);
const rows=input.flatMap(d=>fs.readdirSync(d).filter(f=>/^10\d\d\.json\.gz$/.test(f)).flatMap(f=>{
  const b=fs.readFileSync(d+f); assert.equal(createHash('sha256').update(b).digest('hex'),data.hashes[f.slice(0,4)]);
  return JSON.parse(gunzipSync(b)).rows;
}));
const key=x=>[x.seed,x.weapon,x.style].join('/');
const by=new Map(rows.map(r=>[key(r)+'/'+r.algorithm+'/'+r.condition,r]));
assert.equal(by.size,300);
const metrics={warningRollOverlap:r=>r.room.proxyOverlaps,warningRollOverlapPerMinute:r=>3600*r.room.proxyOverlaps/r.room.ticks,
  damagePct:r=>100*r.room.damage/r.room.entryHp,clearPct:r=>100*Number(r.room.cleared!==undefined),
  fightSeconds:r=>r.room.ticks/60};
const grouped=Object.values(Object.groupBy(data.paired,key)).filter(p=>p.length===2&&p.every(x=>x.qualified));
assert.equal(grouped.length,57);
const mean=xs=>xs.reduce((x,y)=>x+y,0)/xs.length;
function statistic(records) {
 const layouts=Object.values(Object.groupBy(records,x=>x.seed));
 let u=932171;const rng=()=>((u=(Math.imul(1664525,u)+1013904223)>>>0)/4294967296);
 const q=Array.from({length:10000},()=>mean(Array.from({length:layouts.length},()=>layouts[Math.floor(rng()*layouts.length)]).flatMap(g=>g.map(x=>x.value)))).sort((a,b)=>a-b);
 return {pairs:records.length,layouts:layouts.length,mean:mean(records.map(x=>x.value)),interval95:[q[250],q[9749]],
       greater:records.filter(x=>x.value>1e-12).length,equal:records.filter(x=>Math.abs(x.value)<=1e-12).length,lower:records.filter(x=>x.value< -1e-12).length};
}
const contrast=(p,fn)=>fn(by.get(key(p)+'/'+p.algorithm+'/matching'))-fn(by.get(key(p)+'/'+p.algorithm+'/stale'));
const effects={};
for(const [label,fn] of Object.entries(metrics)){
  effects[label]={};
  for(const alg of ['hill','walk']) effects[label][alg]=statistic(data.paired.filter(p=>p.qualified&&p.algorithm===alg).map(p=>({seed:p.seed,value:contrast(p,fn)})));
  effects[label].hillMinusWalk=statistic(grouped.map(p=>({seed:p[0].seed,value:contrast(p.find(x=>x.algorithm==='hill'),fn)-contrast(p.find(x=>x.algorithm==='walk'),fn)})));
}
const firstKinds=r=>JSON.stringify(r.admissions.filter(x=>x.wave===0).map(x=>[x.spawn.kind,x.spawn.affix??null]).sort());
const lineup=Object.fromEntries(['hill','walk'].map(alg=>{
 const p=data.paired.filter(p=>p.qualified&&p.algorithm===alg);
 return [alg,{pairs:p.length,changed:p.filter(z=>firstKinds(by.get(key(z)+'/'+alg+'/matching'))!==firstKinds(by.get(key(z)+'/'+alg+'/stale'))).length}];
}));
const result={scope:'Exploratory 10-layout development pilot. Same actual tactic within each pair. Roll overlap is descriptive, not a confirmed avoided hit. No additional simulation.',method:'All comparisons are matching minus stale, then hill minus walk on the common qualified setting. Means weight settings equally; intervals resample whole layout blocks.',combinedSha256:createHash('sha256').update(raw).digest('hex'),lineup,effects};
if(process.argv.includes('--save'))fs.writeFileSync(input[1]+'paper-contrasts.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({lineup,overlap:effects.warningRollOverlap.hillMinusWalk},null,2));
