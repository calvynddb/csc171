import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const dir='production/qa/evidence/reed-decision-v1/';
const lock=JSON.parse(readFileSync(dir+'lock.json'));
const sha=x=>createHash('sha256').update(x).digest('hex');
const cases=[],hashes={};
const roster=p=>p.waves.map(w=>w.spawns.map(x=>x.kind).sort());
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function read(r,kind){
  const {room,plan,selected,score,admissions,commit}=r;
  const born=plan.waves.map((_,i)=>admissions.filter(a=>a.wave===i).map(a=>a.spawn.kind).sort());
  assert.ok(admissions.every(a=>!a.formation&&equal(a.spawn,a.planned)));
  const result={selected:roster(selected),commit:roster(plan),born};
  return {...result,counts:Object.fromEntries(Object.entries(result).map(([k,v])=>[k,v.flat().filter(x=>x===kind).length])),
    tactics:r.tactics,allowance:commit.search.allowance,score:r.audit.bestScore,predicted:plan.predictedLoss,
    predictionError:Math.abs(plan.predictedLoss-score.target),target:score.target,gross:score.gross,error:score.error,
    status:score.status,spent:room?.waves.map(w=>w.spent),ticks:room?.ticks,clear:room?.cleared!==undefined,
    dodges:room?.dodges.length,warnings:room?.warnings,fullGross:room&&room.damage/room.entryHp};
}
for(const seed of lock.seeds){
  const data=readFileSync(dir+seed+'.json.gz');
  hashes[seed]=sha(data);
  const block=JSON.parse(gunzipSync(data));
  assert.equal(block.lock,sha(JSON.stringify(lock)));
  const rows=block.rows;
  assert.equal(rows.length,8);
  for(const r of rows){
    assert.equal(r.seed,seed);
    for(const key of ['snapshot','entry','ledger'])assert.deepEqual(r[key],rows[0][key],key);
    for(const key of ['seed','calls'])assert.equal(r.audit[key],rows[0].audit[key]);
    assert.equal(r.commit.walls,rows[0].commit.walls);
    assert.equal(r.room?.terrain,rows[0].room?.terrain);
    assert.equal(r.initial,rows.find(x=>x.signal===r.signal).initial);
  }
  for(const algorithm of ['hill','walk'])for(const style of ['close','sustain']){
    const subset=rows.filter(x=>x.algorithm===algorithm&&x.style===style);
    const fresh=subset.find(x=>x.signal===style),old=subset.find(x=>x.signal!==style);
    const sham=rows.find(x=>x.algorithm===algorithm&&x.style!==style&&x.signal===style);
    for(const key of ['selected','audit','commit','plan'])assert.deepEqual(fresh[key],sham[key],key);
    const kind=style==='close'?'barbel':'bellows';
    const a=read(old,kind),b=read(fresh,kind);
    const delta=b.error-a.error;
    const changes={},fit={};
    for(const key of ['selected','commit','born']){
      changes[key]=!equal(a[key],b[key]);fit[key]=b.counts[key]>a.counts[key];
    }
    cases.push({seed,algorithm,style,kind,changes,fit,delta,old:a,fresh:b});
    console.log(seed,algorithm,style,...[changes,fit].map(o=>Object.values(o).map(Number).join('')),delta.toFixed(4),a.gross,b.gross);
  }
}
const summary={};
for(const algorithm of ['hill','walk']){
  const rows=cases.filter(x=>x.algorithm===algorithm);
  const sum=f=>rows.reduce((s,x)=>s+Number(f(x)),0);
  summary[algorithm]={n:rows.length,changed:sum(x=>x.changes.selected),commit:sum(x=>x.changes.commit),born:sum(x=>x.changes.born),
    fitSelected:sum(x=>x.fit.selected),fitCommit:sum(x=>x.fit.commit),fitBorn:sum(x=>x.fit.born),
    improved:sum(x=>x.delta<0),worse:sum(x=>x.delta>0),delta:sum(x=>x.delta)/rows.length,
    stale:sum(x=>x.old.error)/rows.length,updated:sum(x=>x.fresh.error)/rows.length,
    reached:sum(x=>!!x.old.ticks+!!x.fresh.ticks),clears:sum(x=>x.old.clear+x.fresh.clear)};
}
console.log(summary);
const output=JSON.stringify({hashes,summary,cases},null,2);
if(process.argv.includes('--save'))writeFileSync(dir+'audit.json',output,{flag:'wx'});
