import assert from 'node:assert/strict';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const dirs=['three-weapon-common-prefix-v1','three-weapon-common-coverage-v1'].map(s=>'production/qa/evidence/'+s+'/');
const read=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const sha=b=>createHash('sha256').update(b).digest('hex');
const identities=new Set(), rows=[], hashes={}, layouts=[];
const [strict,coverage]=dirs.map(d=>read(d+'lock.json'));
const selected=(plan)=>plan?.waves.map((w,ix)=>w.spawns.map(s=>[ix,s.kind,s.affix??null,s.x,s.y,s.approach??null]));
const births=row=>row.admissions.map(s=>[s.wave,s.slot,s.spawn.kind,s.spawn.affix??null,s.position.x,s.position.y]);
const sig=x=>JSON.stringify(x);
const same=(a,b)=>sig(a)===sig(b);
for(const [i,dir] of dirs.entries()){
  for(const file of readdirSync(dir).filter(f=>/^10\d\d\.json\.gz$/.test(f))){
    const raw=readFileSync(dir+file), block=JSON.parse(gunzipSync(raw));
    assert.equal(block.fingerprint,[strict,coverage][i].fingerprint);
    assert.equal(block.rows.length,30);
    const layout=Number(file.slice(0,4)); assert.ok(!layouts.includes(layout)); layouts.push(layout);
    hashes[layout]=sha(raw);
    for(const row of block.rows){
      const key=[row.seed,row.weapon,row.style,row.algorithm,row.condition].join('/');
      assert.equal(row.seed,layout);assert.ok(!identities.has(key)); identities.add(key);
      assert.equal(row.exactReplay,true);
      assert.ok(row.admissions.every(a=>!a.formation&&same(a.spawn,a.planned)));
      rows.push({...row,qualified:row.exposure.after.fit?.home===4});
    }
  }
}
function avg(x){return x.length?x.reduce((a,b)=>a+b,0)/x.length:null;}
function summarizeByLayout(xs){
  if(!xs.length)return {n:0,layouts:0,mean:null,interval95:null,more:0,same:0,fewer:0};
  const n=xs.length, buckets=[...new Set(xs.map(x=>x.seed))].map(s=>xs.filter(x=>x.seed===s));
  let rand=123465;
  const v=()=>{rand=(Math.imul(1664525,rand)+1013904223)>>>0;return rand/4294967296;};
  const bs=buckets.length>=4?Array.from({length:5000},()=>avg(Array.from({length:buckets.length},()=>buckets[Math.floor(v()*buckets.length)]).flat().map(x=>x.value))).sort((a,b)=>a-b):null;
  return {n,layouts:buckets.length,mean:avg(xs.map(x=>x.value)),interval95:bs?[bs[125],bs[4874]]:null,more:xs.filter(x=>x.value>0).length,same:xs.filter(x=>x.value===0).length,fewer:xs.filter(x=>x.value<0).length};
}
const paired=[];
for(const seed of layouts)for(const weapon of ['reed','fan','echo']){
  const set=rows.filter(x=>x.seed===seed&&x.weapon===weapon);
  assert.equal(set.length,10);
  for(const x of set){
    for(const key of ['entry','request','prefix','entryStep'])assert.ok(same(x[key],set[0][key]),key);
    assert.equal(x.room.terrain,set[0].room.terrain);
  }
  for(const style of ['close','sustain'])for(const algorithm of ['hill','walk']){
    const a=set.find(x=>x.style===style&&x.algorithm===algorithm&&x.condition==='matching');
    const b=set.find(x=>x.style===style&&x.algorithm===algorithm&&x.condition==='stale');
    assert.ok(a&&b);
    paired.push({seed,weapon,style,algorithm,qualified:a.qualified&&b.qualified,
      differentSelected:!same(selected(a.search.selected),selected(b.search.selected)),
      differentCommitted:!same(selected(a.plan),selected(b.plan)),
      differentStaged:!same(selected({waves:a.staged}),selected({waves:b.staged})),
      differentBirths:!same(births(a),births(b)),
      differentFirstBirths:!same(births(a).filter(x=>x[0]===0),births(b).filter(x=>x[0]===0)),
      damage:a.room.damage-b.room.damage,
      clears:Number(a.room.cleared!==undefined)-Number(b.room.cleared!==undefined),
      executedDodges:a.room.dodges.length-b.room.dodges.length,
      warningRollOverlap:a.room.proxyOverlaps-b.room.proxyOverlaps,
      warningOverlapPresent:Number(a.room.proxyOverlaps>0)-Number(b.room.proxyOverlaps>0),
      linkedDodgeContacts:a.room.linkedDodgeContacts-b.room.linkedDodgeContacts});
  }
}
const grouped=[];
const metrics=['damage','clears','executedDodges','warningRollOverlap','warningOverlapPresent','linkedDodgeContacts'];
const flags=['differentSelected','differentCommitted','differentStaged','differentBirths','differentFirstBirths'];
for(const algorithm of ['hill','walk'])for(const weapon of ['all','reed','fan','echo']){
  const subset=paired.filter(x=>x.algorithm===algorithm&&(weapon==='all'||x.weapon===weapon));
  const qualified=subset.filter(x=>x.qualified);
  grouped.push({algorithm,weapon,assignedPairs:subset.length,qualifiedPairs:qualified.length,
    changes:Object.fromEntries(flags.map(k=>[k,qualified.filter(x=>x[k]).length])),
    effects:Object.fromEntries(metrics.map(k=>[k,summarizeByLayout(qualified.map(x=>({seed:x.seed,value:x[k]})))]))});
}
const totals=Object.fromEntries(['hill','walk','depth'].map(arm=>{
  const xs=rows.filter(r=>r.algorithm===arm);
  return [arm,{fights:xs.length,qualified:xs.filter(r=>r.qualified).length,clears:xs.filter(r=>r.room.cleared!==undefined).length,
    attempts:xs.reduce((n,r)=>n+r.room.dodgeAttempts.length,0),executedRolls:xs.reduce((n,r)=>n+r.room.dodges.length,0),
    warningRollOverlap:xs.reduce((n,r)=>n+r.room.proxyOverlaps,0)}];
}));
const report={layouts:layouts.sort((a,b)=>a-b),fights:rows.length,hashes,
  note:'Development-only controlled profile insertion, not live tactic inference. Matched data and qualification are separate checks. Guardrails and warning/roll overlap are descriptive; no no-dodge intervention is performed. Outcome intervals resample layouts across qualified pairs and are exploratory.',
  notQualified:rows.filter(x=>!x.qualified).map(({seed,weapon,style,algorithm,condition,exposure})=>({seed,weapon,style,algorithm,condition,exposure})),
  totals,grouped,paired};
console.log(JSON.stringify({layouts:report.layouts,fights:report.fights,notQualified:report.notQualified.length,totals,
  groups:grouped.map(({algorithm,weapon,assignedPairs,qualifiedPairs,changes,effects})=>({algorithm,weapon,assignedPairs,qualifiedPairs,changes,warningRollOverlap:effects.warningRollOverlap}))},null,2));
if(process.argv.includes('--save'))writeFileSync(dirs[1]+'combined-audit.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});
