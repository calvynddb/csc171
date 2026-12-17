import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../../src/crawler/stripPlanning.ts';
import {squadViable} from '../../src/crawler/strip.ts';
import {squadPadGeometry} from '../../src/crawler/squadPlanner.ts';
const base='research/encounter-diagnostic/';
for(const family of ['bait','crossfire']){
 const lead=family==='bait'?'barbel':'harrier',other=family==='bait'?['harrier','caster','diver','snapjaw']:['caster','lamprey'];
 const p={x:400,y:220},fake={options:{nativeRoles:true},game:{player:p,walls:[],zones:[]}},chunk={index:0,top:0,plan:{h:432}},roles={family,lead:0,partner:1};
 let hit=false;
 for(let r of [75,115,150,180])for(let s of [120,150,180]){
 const pads=[{x:400-r,y:220,kind:lead},{x:400,y:220-s,kind:'caster'}];if(squadPadGeometry(roles,pads,p)&&squadViable(fake,chunk,pads,pads,roles))hit=true;
 }
 assert(hit);console.log(family,'geometry positive control passed');
 const exc=new Set(JSON.parse(fs.readFileSync(base+family+'-report.json')).excluded.map(r=>r[0]));
 const stats=Array.from({length:6},()=>({core:0,plan:0,angle:0,birth:0,birthAngle:0,roster:0}));let demo;
 for(let id=0;id<1666;id++)if(!exc.has(id)){
 const {rows}=JSON.parse(fs.readFileSync(base+family+'/'+id+'.json'));
 for(let [i,v] of rows.entries()){
 const q=stats[i],a=v.coreKinds; q.core+=+(a.includes(lead)&&a.some(k=>other.includes(k)));
 for(const [k,m] of [['p','plan'],['b','birth']]){
 const b=v[k],ls=b.filter(x=>x[0]===lead&&!x[3]),ps=b.filter(x=>other.includes(x[0])&&!x[3]),both=ls.length&&ps.length;
 if(k==='p')assert.equal(+!!both,v.nominal);
 q[m]+=+!!both;
 if(ls.some(l=>ps.some(t=>{
 const [x,y]=v.at,A=l[1]-x,B=l[2]-y,C=t[1]-x,D=t[2]-y;
 return Math.hypot(A-C,B-D)>=82&&(A*C+B*D)/(Math.hypot(A,B)*Math.hypot(C,D))<=(family==='bait'?.76:.62)
 })))q[k==='p'?'angle':'birthAngle']++;
 }
 if(i%2===0&&JSON.stringify(v.openingRoster)!==JSON.stringify(rows[i+1].openingRoster))q.roster++;
 if(!demo&&v.nominal&&i===1)demo=[id,v.openingRoster,rows[0].openingRoster,v.openingSpend,v.sharedSeed];
 }
 }
 console.log(stats,demo);
}
