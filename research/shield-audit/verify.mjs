import '../../src/crawler/stripPlanning.ts';
import {screenAssignments} from '../../src/crawler/enemies.ts';
import {lineOfSight,distance} from '../../src/crawler/geometry.ts';
import {ENEMIES as E} from '../../src/crawler/content.ts';
import {sets,arms,all} from './base.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const group=b=>[b.filter(x=>['warden','mirrorCrab'].includes(x.kind)),b.filter(x=>E[x.kind].ranged&&!['acolyte','diver'].includes(x.kind))];
const test=(b,player,walls)=>screenAssignments({player,walls,zones:[],arena:{solids:walls},enemies:b.map((x,id)=>({...x,id,hp:1,phase:'idle',stun:0,homeChunk:1}))}).size;
const b=[{x:300,y:100,kind:'caster'},{x:300,y:200,kind:'warden'}],p={x:300,y:350};
assert.equal(test(b,p,[]),1);assert.equal(test(b,p,[{x:200,y:275,w:200,h:10}]),0);
const {audit}=JSON.parse(fs.readFileSync('research/shield-audit/audit.json'));
for(const {id,cells} of audit){
 const {records}=JSON.parse(fs.readFileSync('research/shield-audit/raw-'+id+'.json'));
 for(const [i,r] of records.entries())for(const k of ['selected','birth']){
 const b=k==='selected'?r.plan.waves[0].spawns.map(x=>({...x,y:x.y+r.offset})):r.born;
 assert.equal(+!!test(b,r.entry,r.solids),cells[i][k].match);
 const [s,t]=group(b);
 if(s.length&&t.length)console.log(id,i,k,b.map(x=>x.kind),t.map(y=>[distance(y,r.entry),lineOfSight(y,r.entry,r.solids)]));
 }}
for(const k of arms){
 const v=all.map(i=>sets[i][k].rows.map(r=>+group(r.openingRoster.map(kind=>({kind}))).every(x=>x.length)));
 console.log(k,'co-presence ordinary high adds drops',v.filter(x=>x[1]).length,v.filter(x=>x[0]).length,v.filter(x=>x[0]>x[1]).length,v.filter(x=>x[0]<x[1]).length);
}
console.log('native checks passed');
