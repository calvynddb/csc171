import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {measure,verifyWave} from './counter-benchmark-core.mjs';
import {inspectExecution} from './counter-observer-check.mjs';
import {reviewPanel} from './counter-review.mjs';

const [command,folder]=process.argv.slice(2);
assert.ok(!command||command==='--review'&&folder);
const panel=folder?reviewPanel():null;
const root='production/qa/evidence/three-weapon-director-upgraded-dev-v1/';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const {config,fingerprint}=JSON.parse(readFileSync(root+'lock.json'));
const report=JSON.parse(readFileSync(root+'report.json'));
assert.equal(hash(JSON.stringify(config)),fingerprint);
assert.equal(report.fingerprint,fingerprint);
assert.equal(hash(readFileSync('scripts/counter-benchmark-core.mjs')),config.files['scripts/counter-benchmark-core.mjs']);
assert.equal(config.jobs.length,576);
assert.equal(Object.keys(report.records).length,576);
const variations={original:{},movement10:{movement:10},movement14:{movement:14},
  earlier:{baitTime:81,crossTime:135},later:{baitTime:99,crossTime:165},
  wider:{crossAngle:.57,baitAngle:.71},narrower:{crossAngle:.67,baitAngle:.81},
  aim77:{aim:.77},aim87:{aim:.87}};
const counts={},issues=[];
// Screen timing from the attack ledger alone, even if no formal roles were assigned.
// Ordinary attacks can meet this weak test. These are review leads, never extra positives.
function possibleSequence(w){
  const births=w.births.filter(b=>b.parentId==null);
  const attacks=b=>w.attacks.filter(x=>x.enemyId===b.enemyId&&x.warningTick>=b.tick&&x.releaseTick>x.warningTick);
  return births.some(a=>births.some(b=>{
    const bait=a.kind==='barbel'&&['caster','harrier'].includes(b.kind);
    if(!bait&&!(a.kind==='harrier'&&b.kind==='caster'))return false;
    if(a.tick!==b.tick||Math.hypot(a.x-b.x,a.y-b.y)<82)return false;
    return attacks(a).some(x=>attacks(b).some(y=>bait?
      y.warningTick>=x.recoveryTick&&(x.closedTick==null||y.warningTick<x.closedTick)&&y.releaseTick-x.recoveryTick<=90:
      Math.abs(x.releaseTick-y.releaseTick)<=150));
  }));
}
for(const job of config.jobs){
  const bytes=readFileSync(root+job.id+'.json.gz');
  assert.equal(hash(bytes),report.records[job.id]);
  const pair=JSON.parse(gunzipSync(bytes));
  assert.equal(pair.fingerprint,fingerprint);
  assert.deepEqual(pair.job,job);
  assert.deepEqual(pair.arms.map(a=>a.summary.arm),job.order);
  for(const {summary,trace,records,frames} of pair.arms){
    const {arm}=summary;
    const tally=counts[arm]??={decisions:0,verified:{bait:0,crossfire:0},matchingSelections:0,
      disagreements:0,unknown:0,events:{},runs:{},scorableSelections:0,bothReleases:0,
      unbound:0,unboundTimingCandidates:0};
    const success=new Set();
    for(const row of summary.rooms){
      if(row.status!=='decision')continue;
      tally.decisions++;
      const w=trace.rooms.find(x=>x.room===row.room).waves.find(x=>x.wave===1);
      const rec=records.find(x=>x.chunk===row.room&&x.wave===1);
      const event=verifyWave(rec,w,frames);
      assert.deepEqual(JSON.parse(JSON.stringify(event)),row.event);
      const fit=measure(row.evidence);
      assert.deepEqual(fit,row.fit);
      const target=job.style==='close-stay'?'bait':'crossfire';
      assert.equal(row.family,target);
      const original=event.status==='verified'?event.family:'none';
      panel?.add(job,arm,row.room,event,w,rec,frames);
      if(original!=='none')tally.verified[original]++;
      if(rec.binding?.status!=='bound'){
        tally.unbound++;
        if(possibleSequence(w))tally.unboundTimingCandidates++;
      }
      if(fit[target]&&row.selected===target){
        tally.matchingSelections++;
        assert.ok(row.births.length&&row.admitted>=row.warning&&!w.omittedAttacks);
        if(event.ids){
          assert.equal(event.family,target);
          assert.deepEqual(event.ids,rec.squad.actions.map(x=>x.actorId));
          tally.scorableSelections++;
          if(rec.squad.actions.every(x=>x.execution.releaseTick!=null&&w.attacks.some(at=>
            at.enemyId===x.actorId&&at.warningTick===x.execution.windupTick&&at.releaseTick===x.execution.releaseTick)))
            tally.bothReleases++;
        }
      }
      assert.equal(row.fitExecution,fit[target]&&original===target);
      for(const [name,limits] of Object.entries(variations)){
        const result=inspectExecution(rec,w,frames,limits);
        if(name==='original'&&result!==original){
          if(result==='unknown')tally.unknown++;else tally.disagreements++;
          issues.push({id:job.id,arm,room:row.room,original,result,status:event.status});
        }
        const positive=result===target&&fit[target];
        tally.events[name]=(tally.events[name]??0)+Number(positive);
        if(positive)success.add(name);
      }
    }
    for(const key in variations)tally.runs[key]=(tally.runs[key]??0)+Number(success.has(key));
  }
}
const a=counts.adaptive;
assert.deepEqual([a.matchingSelections,a.scorableSelections,a.bothReleases,a.events.original,a.runs.original],[620,472,119,78,72]);
const review=!issues.length&&panel?panel.save(folder,fingerprint):undefined;
console.log(JSON.stringify({fingerprint,counts,issues:issues.slice(0,12),review},null,2));
if(issues.length)process.exitCode=1;
