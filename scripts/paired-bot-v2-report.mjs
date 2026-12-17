import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {report} from './paired-bot-report.mjs';

const dir='production/qa/evidence/bot-dev-v2/evaluation';
const out=report(dir);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
assert.deepEqual(out.lock.seeds,[1020,1021,1022,1023]);
assert.equal(out.lock.source,hash(['controller','v2','v2-run'].map(n=>readFileSync('scripts/paired-bot-'+n+'.mjs','utf8'))));
const rows=[];
for(const pair of out.pairs){
  const raw=JSON.parse(gunzipSync(readFileSync(dir+'/'+pair.id+'.json.gz')));
  pair.checks=raw.checks;
  for(const [i,r] of raw.rows.entries()){
    const digest=hash(r);
    assert.deepEqual(raw.checks[i],{arm:r.arm,original:digest,rerun:digest});
    const row=pair.rows[i];
    row.shotEvents=r.efficiency.reduce((n,[shots])=>n+shots,0);
    row.hitIds=r.efficiency.reduce((n,[,hits])=>n+hits,0);
    row.twoBody=0;row.spacing64=0;row.screenSpecies=0;
    for(const room of r.trace.rooms)for(const w of room.waves){
      if(!w.wave||!w.decision)continue;
      const native=w.births.filter(b=>b.parentId===undefined&&b.tick>=w.decision.tick);
      if(native.length!==2||native[0].tick!==native[1].tick)continue;
      const [a,b]=native;
      row.twoBody++;
      if(Math.hypot(a.x-b.x,a.y-b.y)===64)row.spacing64++;
      if(native.some(e=>e.kind==='warden')&&native.some(e=>['harrier','caster','diver'].includes(e.kind)))row.screenSpecies++;
    }
    rows.push({...row,weapon:pair.weapon,persona:pair.persona});
  }
}
const count=a=>Object.fromEntries(Object.entries(Object.groupBy(a,x=>x)).map(([k,v])=>[k,v.length]));
const stats=a=>{
  const total=k=>a.reduce((n,r)=>n+r[k],0);
  return {runs:a.length,six:a.filter(r=>r.clears>=6).length,eight:a.filter(r=>r.clears===8).length,
    shotEvents:total('shotEvents'),hitIds:total('hitIds'),twoBody:total('twoBody'),spacing64:total('spacing64'),
    screenSpeciesInTwo:total('screenSpecies'),ends:count(a.map(r=>r.end)),
    deathContext:count(a.filter(r=>r.end==='defeat').map(r=>r.lastDamage?.[3]??'outsideBoss'))};
};
const groups=f=>Object.fromEntries(Object.entries(Object.groupBy(rows,f)).map(([k,v])=>[k,stats(v)]));
out.byCase=groups(r=>r.weapon+'-'+r.persona);
out.byMode=groups(r=>r.arm);
out.overlap=rows.filter(r=>r.persona==='burst'&&r.qualifications.sustain).length;
out.long=rows.filter(r=>r.tick>36000).length;
console.log(JSON.stringify(out,null,2));
