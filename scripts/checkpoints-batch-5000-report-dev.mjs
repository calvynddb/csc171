
import fs from 'node:fs';
import path from 'node:path';
const d=process.argv[2]||'production/qa/evidence/checkpoints-batch-5000-dev-v2';
const qa=process.argv.includes('--qa');
const files=qa?['qa-performance.ndjson','qa-tactics.ndjson']:fs.readdirSync(d).filter(n=>/^(performance|tactics)-\d\.ndjson$/.test(n));
const sets={performance:new Map(),tactics:new Map()};let malformed=0,duplicate=0;
for(const f of files){const p=path.join(d,f);if(!fs.existsSync(p))continue;for(const l of fs.readFileSync(p,'utf8').trim().split(/\r?\n/).filter(Boolean)){let x;try{x=JSON.parse(l);}catch{malformed++;continue;}const m=sets[x.suite];const a=m.get(x.id)??{};if(a[x.arm])duplicate++;a[x.arm]=x;m.set(x.id,a);}}
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const common=(rows,keys)=>keys.every(k=>rows.every(r=>r[k]!=null)&&new Set(rows.map(r=>r[k])).size===1);
const models={performance:['relief','rule','depth'],tactics:['variant','rule','depth']};
const has=(a,b)=>a?.includes(b);
const passPerf=x=>x.rows.length===3&&common(x.rows,['rawHash'])&&x.rows.every(r=>!r.error&&Number.isFinite(r.spent)&&r.entry?.key)&&new Set(x.rows.map(r=>r.entry.key)).size===1;
const passT=x=>x.rows.length===2&&common(x.rows,['before','entry','openingGeometry','coreBudget','openingSpend'])&&x.rows.every(r=>!r.error&&r.openingRoster?.length>0)&&(x.arm==='depth'||has(x.rows[0].tactics,'sustain')&&!has(x.rows[1].tactics,'sustain'));
const vals=x=>x.rows.map(r=>r.spent);
const up=x=>Number(vals(x)[0]>vals(x)[1]), down=x=>Number(vals(x)[2]<vals(x)[1]);
const change=x=>Number(JSON.stringify(x.rows[0].openingRoster)!==JSON.stringify(x.rows[1].openingRoster));
const birth=(x,i)=>Number(x.rows[i].wardensBorn>0);
const delta=x=>birth(x,0)-birth(x,1);
const summarizePerf=x=>({scorable:x.length,skipped:x.filter(v=>v.rows[1].foldHeld).length,harder:x.reduce((s,v)=>s+up(v),0),easier:x.reduce((s,v)=>s+down(v),0),both:x.filter(v=>up(v)&&down(v)).length,spend:[0,1,2].map(i=>mean(x.map(y=>vals(y)[i]))),loss:[0,1,2].map(i=>mean(x.filter(y=>y.rows[i].result).map(y=>y.rows[i].result.dead?1:y.rows[i].result.loss))),reliefTriggered:x.filter(y=>y.rows[2].limit!==undefined).length});
const summarizeT=x=>({scorable:x.length,lineupChanged:x.reduce((s,y)=>s+change(y),0),wardenSustained:x.reduce((s,y)=>s+birth(y,0),0),wardenOrdinary:x.reduce((s,y)=>s+birth(y,1),0),deploymentIncrease:mean(x.map(delta)),detectedSustain:x.filter(y=>has(y.rows[0].tactics,'sustain')).length});
function ci(x,stat){const seeds=[...new Set(x.map(q=>q[0].seed))];if(seeds.length<2)return null;const a=seeds.map(s=>x.filter(q=>q[0].seed===s).map(stat));let rng=9446167;const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);const draws=[];for(let k=0;k<2000;k++){let v=0,n=0;for(let i=0;i<a.length;i++){const b=a[Math.floor(random()*a.length)];for(const z of b){v+=z;n++;}}draws.push(v/n);}draws.sort((a,b)=>a-b);return [draws[50],draws[1949]];}
const out={malformed,duplicate};
for(const suite of Object.keys(sets)){
 const perf=suite==='performance',valid=perf?passPerf:passT, stat=perf?summarizePerf:summarizeT;
 const all=[...sets[suite].values()];
 const match=all.map(a=>models[suite].map(k=>a[k])).filter(a=>a.every(x=>x&&valid(x))).filter(a=>perf?
   common(a.flatMap(x=>x.rows),['rawHash'])&&new Set(a.flatMap(x=>x.rows.map(r=>r.entry.key))).size===1:
   common(a.flatMap(x=>x.rows),['before','openingGeometry','entry','openingSpend','coreBudget']));
 const report={setups:all.length,matchedAcrossDirectors:match.length,distinctMatchedBaseLayouts:new Set(match.map(a=>a[0].seed)).size,arms:{}};
 for(const [i,k] of models[suite].entries()){const assigned=all.map(x=>x[k]).filter(Boolean);report.arms[k]={attempted:assigned.length,technical:assigned.filter(x=>x.rows.some(r=>r.error)).length,unqualified:assigned.filter(x=>!valid(x)).length,withinDirector:stat(assigned.filter(valid)),strictCommon:stat(match.map(x=>x[i]))};}
 const effects=perf?{harder:q=>up(q[0])-up(q[1]),easier:q=>down(q[0])-down(q[1]),both:q=>up(q[0])*down(q[0])-up(q[1])*down(q[1])}:{actualLineupChange:q=>change(q[0])-change(q[1]),wardenDeploymentIncrease:q=>delta(q[0])-delta(q[1])};
 report.updatedHillMinusRules=Object.fromEntries(Object.entries(effects).map(([k,f])=>[k,{estimate:mean(match.map(f)),layoutBootstrap95:ci(match,f)}]));
 out[suite]=report;
}
console.log(JSON.stringify(out,null,2));

