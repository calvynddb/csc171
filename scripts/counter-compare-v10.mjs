import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function archive(version){
  const dir='design/research/counter-benchmark-dev-v'+version+'/';
  const manifest=readFileSync(dir+'manifest.json'),config=JSON.parse(manifest);
  const hashes=JSON.parse(readFileSync(dir+'verification.json')).rawHashes;
  for(const [name,sha] of Object.entries(config.source))assert.equal(hash(readFileSync(dir+'source/'+name)),sha,name);
  assert.equal(Object.keys(hashes).length,96);
  return {config,manifest:hash(manifest),hashes,load(name){
    const bytes=readFileSync(dir+name+'.json');
    assert.equal(hash(bytes),hashes[name],name);
    return JSON.parse(bytes);
  }};
}
const old=archive(9),next=archive(10);
for(const k of ['seeds','matrix','limits','vectors','weapon'])assert.deepEqual(old.config[k],next.config[k]);
const hit=row=>Number(row.classified.some(w=>w.window==='evaluation'&&w.fit?.[w.family]&&w.event?.family===w.family&&w.event.status==='verified'));
const changes=[],maskedChanges=[],blocks=new Map();
for(const name of Object.keys(old.hashes)){
  const a=old.load(name),b=next.load(name);
  assert.deepEqual(a.job,b.job);
  assert.deepEqual(a.rows.map(r=>r.arm),b.rows.map(r=>r.arm));
  const pick=(p,arm)=>p.rows.find(r=>r.arm===arm);
  const mask=pair=>{const {hash,inputs,classified}=pick(pair,'blind');return {hash,inputs,classified}};
  if(hash(JSON.stringify(mask(a)))!==hash(JSON.stringify(mask(b))))maskedChanges.push(name);
  const delta=hit(pick(b,'aware'))-hit(pick(a,'aware'));
  if(delta)changes.push({name,delta});
  const {seed,persona}=a.job;
  if(!blocks.has(seed))blocks.set(seed,[]);
  blocks.get(seed).push({delta,switching:!persona.endsWith('stay')});
}
assert.equal(blocks.size,24);
function compare(switches){
  const values=Array.from(blocks.values(),rows=>{
    const subset=rows.filter(r=>!switches||r.switching);
    assert.equal(subset.length,switches?2:4);
    return subset.reduce((s,r)=>s+r.delta,0)/subset.length;
  });
  let state=7364021;
  const draws=Array.from({length:10000},()=>values.reduce(s=>s+values[Math.floor(((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)*24)],0)/24).sort((a,b)=>a-b);
  return {difference:values.reduce((a,b)=>a+b,0)/24,interval:[draws[250],draws[9750]]};
}
console.log(JSON.stringify({v9:old.manifest,v10:next.manifest,pairs:96,maskedChanges,changes,all:compare(false),switches:compare(true)},null,2));
