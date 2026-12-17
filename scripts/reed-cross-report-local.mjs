import fs from 'node:fs';
import assert from 'node:assert/strict';
const cases=Array.from({length:16},(_,i)=>JSON.parse(fs.readFileSync('research/results/reed-cross/reed-cross-'+(2402+i)+'.json')));
// The live counter resets on a clear. Use room log observed gross loss for all finished fights.
for(const {rows} of cases)for(const x of rows)if(x.start)x.damage=x.loss*x.start[3];
const good=cases.filter(x=>!x.why.length), A=good.map(x=>x.rows),n=A.length;
console.log('excluded',cases.filter(x=>x.why.length).map(x=>[x.id,x.why]),'n',n,'layouts',new Set(A.map(x=>x[0].terrain)).size);
assert(n>0);
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>sum(a)/a.length;
const f=x=>100*x.success/x.attempts;
const delta=(a,j,y)=>y(a[j])-y(a[j+1])-y(a[j+2])+y(a[j+3]);
let seed=78312;
const draws=Array.from({length:10000},()=>A.map(()=>Math.floor(n*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))));
function ci(x){const b=draws.map(d=>mean(d.map(i=>x[i]))).sort((a,b)=>a-b);return [mean(x),b[249],b[9749]].map(z=>+z.toFixed(3))}
for(let j=0;j<12;j++){
 const c=A.map(a=>a[j]),m=k=>mean(c.map(x=>x[k]));
 console.log(j,[mean(c.map(f)),sum(c.map(x=>x.success)),sum(c.map(x=>x.attempts)),m('damage'),m('loss'),c.filter(x=>x.ended==='clear').length,c.filter(x=>x.dead).length,m('fireTicks')/m('t'),m('pauseTravel'),m('pauseFire')].map(x=>+x.toFixed(3)).join(' '));
}
for(const j of [0,4,8])console.log('same roster',j,A.filter(a=>JSON.stringify(a[j].openingRoster)===JSON.stringify(a[j+1].openingRoster)).length);
for(const y of [f,x=>x.damage,x=>Number(x.ended==='clear'),x=>x.success,x=>x.attempts]){
 const v=A.map(a=>delta(a,0,y)),r=A.map(a=>delta(a,4,y));
 console.log(y.toString(),ci(v),ci(r),ci(A.map(a=>delta(a,8,y))),ci(v.map((x,i)=>x-r[i])));
}
console.log('depth mismatches',A.filter(a=>[8,10].some(j=>['bodies','success','attempts','damage','t','travel','ended'].some(k=>a[j][k]!==a[j+1][k]))).length);
console.log('layout interactions',good.map(({id,rows:a})=>[id,...[0,4].map(j=>+delta(a,j,f).toFixed(2))]));
console.log('policy validation',A.filter(a=>sum(a.filter(x=>x.burst).map(x=>x.attempts))<sum(a.filter(x=>!x.burst).map(x=>x.attempts))).length);

for(const b of [false,true]){
 const c=A.flat().filter(x=>x.burst===b),s=k=>sum(c.map(x=>x[k]));
 console.log('burst?',b,'launch/hit',s('attempts'),s('success'),'input',s('fireTicks')/s('t'),'pauseFire',s('pauseFire'),'pauseTravel',s('pauseTravel')/c.length,'range',Math.min(...c.map(x=>x.attempts)),Math.max(...c.map(x=>x.attempts)));
}
console.log('depth exact',A.every(a=>[8,10].every(j=>['plan','bodies','success','attempts','travel','t','ended','loss','fireTicks'].every(k=>a[j][k]===a[j+1][k]))));
console.log('spend',A.map(a=>a[0].openingSpend),'entryHp',A.map(a=>a[0].start[3]));

