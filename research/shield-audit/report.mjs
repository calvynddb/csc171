import fs from 'node:fs';
import {ids,sets,flags,all,arms,eq} from './base.mjs';
import {ENEMIES as E,AFFIXES as F} from '../../src/crawler/content.ts';
import {collides,distance,lineOfSight} from '../../src/crawler/geometry.ts';
function score(b,p,w,budget){
 const cost=b.reduce((n,x)=>n+E[x.kind].cost+(x.affix?F[x.affix].cost:0),0);
 const free=(x,r)=>!collides(x,r,w,{solids:w}),radius=x=>E[x.kind].radius;
 const legal=b.length>0&&cost<=budget&&b.every((x,i)=>Number.isFinite(x.x+x.y)&&free(x,radius(x))&&b.slice(0,i).every(y=>distance(x,y)>=radius(x)+radius(y)));
 const shields=b.filter(x=>['warden','mirrorCrab'].includes(x.kind)),shooters=b.filter(x=>E[x.kind].ranged&&!['acolyte','diver'].includes(x.kind));
 const match=+!!(legal&&shields.some(s=>shooters.some(y=>distance(y,p)>=96&&lineOfSight(y,p,w)&&[.58,.38,.72].some(f=>{
 const t={x:y.x+f*(p.x-y.x),y:y.y+f*(p.y-y.y)};return free(t,radius(s))&&lineOfSight(s,t,w);
 }))));
 return {cost,legal,match,shields:shields.length,shooters:shooters.length};
}
const audit=ids.map(id=>{
 const {actual,records}=JSON.parse(fs.readFileSync('research/shield-audit/raw-'+id+'.json'));
 const cells=records.map(r=>({coreLegal:r.legal,selected:score(r.plan.waves[0].spawns.map(x=>({...x,y:x.y+r.offset})),r.entry,r.solids,r.plan.budget),birth:score(r.born,r.entry,r.solids,r.plan.budget)}));
 const discrepancies=[];
 for(const [i,r] of actual.flatMap(a=>a.rows).entries()){
 const o=sets[id][arms[i>>1]].rows[i%2];
 for(const k of Object.keys(o))if(!eq([o[k],r[k]]))discrepancies.push([i,k]);
 if(cells[i].birth.cost!==o.openingSpend||records[i].born.some(b=>b.t!==records[i].entry.t))discrepancies.push([i,'birth']);
 }
 for(const k of ['entry','seed','coordinated'])if(!eq(records.map(r=>r[k])))discrepancies.push(k);
 return {id,layout:sets[id].variant.seed,discrepancies,equalCost:eq(cells.map(c=>c.selected.cost)),cells};
});
const count=a=>a.reduce((o,x)=>(o[x]=(o[x]||0)+1,o),{});
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
function stats(a){
 let s=9446167;const d=Array.from({length:2000},()=>mean(a.map(()=>a[Math.floor(a.length*((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296))]))).sort((x,y)=>x-y);
 const loo=a.map(v=>(sum(a)-v)/(a.length-1));
 return [mean(a),d[50],d[1949],Math.min(...loo),Math.max(...loo)].map(x=>+(100*x).toFixed(3));
}
function pair(a){const v=a.map(([h,l])=>h-l);return {ordinary:sum(a.map(x=>x[1])),high:sum(a.map(x=>x[0])),adds:v.filter(x=>x===1).length,drops:v.filter(x=>x===-1).length}}
const good=audit.filter(x=>!x.discrepancies.length),cells=good.flatMap(x=>x.cells);
function summarize(g,k){
 const data=g.map(x=>x.cells.map(c=>c[k].match)),change=(a,i)=>a[i]-a[i+1];
 return {n:g.length,arms:[0,2,4].map(i=>({...pair(data.map(a=>a.slice(i,i+2))),net:stats(data.map(a=>change(a,i)))})),contrast:stats(data.map(a=>change(a,0)-change(a,2)))};
}
const summary={reasons:count(flags.map(x=>x.join('/')||'matched')),overallMismatch:audit.filter(x=>x.discrepancies.length).map(x=>[x.id,x.discrepancies]),legal:count(cells.map(x=>[x.coreLegal,x.selected.legal,x.birth.legal].join('/'))),selected:summarize(good,'selected'),equal:summarize(good.filter(x=>x.equalCost),'selected'),birth:summarize(good,'birth'),transitions:count(cells.map(x=>[x.selected.match,x.birth.match].join('/'))),warden:arms.map(k=>pair(all.map(i=>sets[i][k].rows.map(r=>+(r.wardensBorn>0))))),roster:count(all.map(i=>arms.map(k=>+!eq(sets[i][k].rows.map(x=>x.openingRoster))).join('/')))};
console.log(JSON.stringify(summary));fs.writeFileSync('research/shield-audit/audit.json',JSON.stringify({summary,audit,flags},null,2));
