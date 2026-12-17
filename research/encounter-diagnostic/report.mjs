import fs from 'node:fs';
import assert from 'node:assert/strict';
const base='research/encounter-diagnostic/',eq=x=>new Set(x.map(y=>JSON.stringify(y))).size===1;
const count=x=>x.reduce((a,k)=>{a[k]=(a[k]||0)+1;return a},{}),sum=a=>a.reduce((s,v)=>s+v,0);
function ci(g,f){
 const data=Object.values(Object.groupBy(g,x=>x.seed)).map(a=>[sum(a.map(f)),a.length]);
 const mean=a=>sum(a.map(x=>x[0]))/sum(a.map(x=>x[1]));
 if(!g.length)return null;
 let s=9446167; const b=Array.from({length:2000},()=>mean(data.map(()=>data[Math.floor(data.length*((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296))]))).sort((x,y)=>x-y),loo=data.map(v=>mean(data.filter(x=>x!==v)));
 return [mean(data),b[50],b[1949],Math.min(...loo),Math.max(...loo)].map(x=>+(x*100).toFixed(3));
}
for(const family of ['bait','crossfire']){
 const cue=family==='bait'?'close':'strafe',th=cue==='close'?.45:.4;
 const data=Array.from({length:1667},(_,i)=>{
 const x=JSON.parse(fs.readFileSync(base+family+'/'+i+'.json'));assert(x.id===i&&x.seed===1001+i%24&&x.focus===(Math.floor(i/144)%2?7:4)&&x.family===family);
 const r=x.rows;assert(r.length===(i===1666?4:6));assert(r.every((v,j)=>v.mode===['variant','rule','depth'][j>>1]&&v.signal===(j%2?'ordinary':'present')));
 const flags=[];
 if(i===1666)flags.push('extra');
 for(const k of ['before','entry','sharedSeed','openingGeometry','coreBudget','at','openingSpend'])if(r.some(v=>v[k]==null)||!eq(r.map(v=>v[k])))flags.push(k);
 if(r.some(v=>!v.openingRoster?.length||!v.complete||v.openingSpend!==v.birthCost))flags.push('incomplete');
 for(let j of [0,2]){
 if(!r[j].tactics?.includes(cue))flags.push('high'+j);
 if(r[j+1].tactics?.includes(cue))flags.push('base'+j);
 }
 return {...x,flags,sameCost:eq(r.map(v=>v.cost)),enough:r[0].weight>=th};
 });
 const matched=data.filter(x=>!x.flags.length),common=matched.filter(x=>x.sameCost),nested=common.filter(x=>common.find(y=>y.seed===x.seed)===x);
 function stats(g){
 const pair=(x,i,k)=>x.rows[i][k]-x.rows[i+1][k];
 const out={n:g.length,layouts:new Set(g.map(x=>x.seed)).size,depth:count(g.map(x=>x.focus)),lowWeight:g.filter(x=>!x.enough).length};
 const changed=(x,i)=>+!eq(x.rows.slice(i,i+2).map(r=>r.openingRoster));
 out.roster=[0,2,4].map(i=>sum(g.map(x=>changed(x,i))));
 out.ci=ci(g,x=>changed(x,0)-changed(x,2));
 const c=g.flatMap(x=>x.rows);out.quality={n:c.length,legal:c.filter(v=>v.legal).length,valid:c.filter(v=>v.valid).length,birthValid:c.filter(v=>v.birthValid).length,costDiff:c.filter(v=>v.cost!==v.openingSpend).length,bound:c.filter(v=>v.bound).length,depthMoves:g.filter(x=>!eq(x.rows.slice(4).map(v=>v.b))).length};
 for(const k of ['nominal','selected','spawn','kept']){
 out[k]=[0,2,4].map(i=>[sum(g.map(x=>x.rows[i+1][k])),sum(g.map(x=>x.rows[i][k])),g.filter(x=>pair(x,i,k)>0).length,g.filter(x=>pair(x,i,k)<0).length]);out[k+'CI']=ci(g,x=>pair(x,0,k)-pair(x,2,k));
 }
 return out;
 }
 const res={family,pairs:data.flatMap(x=>x.rows).length/2,reasons:count(data.map(x=>x.flags.join('/')||'matched')),costRemoved:matched.length-common.length,common:stats(common),nested:stats(nested),matched:stats(matched),ids:nested.map(x=>x.id),excluded:data.filter(x=>x.flags.length||!x.sameCost).map(x=>[x.id,x.flags,x.sameCost])};
 fs.writeFileSync(base+family+'-report.json',JSON.stringify(res,null,2));
 console.log(JSON.stringify({...res,excluded:undefined,matched:[res.matched.n,res.matched.roster,res.matched.ci],nested:[res.nested.n,res.nested.selected,res.nested.kept]}));
}
