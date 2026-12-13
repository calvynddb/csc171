// Post hoc, read-only audit. Keep the original execution outcome and raw archive intact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const version=process.argv.includes('--v10')?10:9;
const archive=new URL(`../design/research/counter-benchmark-dev-v${version}/`,import.meta.url);
const read=name=>readFileSync(new URL(name+'.json',archive));
const hashes=JSON.parse(read('verification')).rawHashes;
const events=[];
for(const [job,digest] of Object.entries(hashes)){
  const raw=read(job);
  assert.equal(createHash('sha256').update(raw).digest('hex'),digest);
  for(const run of JSON.parse(raw).rows)for(const w of run.classified){
    if(!w.eligible||w.event?.family!==w.family||w.event.status!=='interrupted')continue;
    const wave=run.trace.rooms.find(r=>r.room===w.room).waves.find(t=>t.wave===w.wave);
    assert.equal(wave.omittedAttacks,0);
    const pair=w.event.ids.map(id=>run.lifecycle.findLast(e=>e.id===id&&e.room===w.room));
    assert.equal(new Set(pair.map(e=>e.id)).size,2);
    assert(pair.every(e=>['aborted','recovered'].includes(e.stage)&&e.tick>=w.event.birthTick));
    const event={job,arm:run.arm,room:w.room,wave:w.wave,family:w.family};
    // Only count a fresh warning by this actor. Never credit a shot already winding up.
    function follow(actor,tick){
      const attacks=wave.attacks.filter(a=>a.enemyId===actor.id&&a.warningTick>tick);
      const shot=attacks.find(a=>a.releaseTick>a.warningTick);
      return {id:actor.id,from:tick,warning:attacks[0]?.warningTick,release:shot?.releaseTick,
        interruptedBeforeRelease:!shot&&attacks.some(a=>a.interruptionTick>=a.warningTick)};
    }
    const lost=pair.filter(e=>e.reason==='death').sort((a,b)=>a.tick-b.tick);
    if(lost.length){
      const first=lost[0],other=pair.find(e=>e!==first);
      assert(first.hp<=0&&first.tick!==lost[1]?.tick);
      event.casualty={lost:first.id,...follow(other,first.tick)};
    }
    if(w.family==='bait'){
      const mate=pair.find(e=>e.lead!==undefined),lead=pair.find(e=>e.id===mate.lead);
      assert(lead.role==='feint');
      // Establish the opportunity independently of the partner's cancellation code.
      if(lead.stage==='aborted'&&mate.tick>=lead.tick&&mate.hp>0){
        event.detachment={cause:lead.reason,reason:mate.reason,delay:mate.tick-lead.tick,
          ...follow(mate,lead.tick)};
      }
    }
    events.push(event);
  }
}

function summarize(rows,key){
  const seen=rows.filter(e=>e[key]);
  const delays=seen.map(e=>e[key].delay).filter(Number.isFinite);
  return {events:seen.length,runs:new Set(seen.map(e=>e.job+e.arm)).size,
    seeds:new Set(seen.map(e=>e.job.split('-')[0])).size,
    warnings:seen.filter(e=>e[key].warning!==undefined).length,
    releases:seen.filter(e=>e[key].release!==undefined).length,
    interruptedBeforeRelease:seen.filter(e=>e[key].interruptedBeforeRelease).length,
    ...(delays.length?{delayTicks:delays,leadDeaths:seen.filter(e=>e[key].cause==='death').length,
      detached:seen.filter(e=>e[key].reason==='lead-lost').length}:{})};
}
const summary={pairs:Object.keys(hashes).length};
for(const arm of ['aware','blind'])for(const family of ['bait','crossfire']){
  const rows=events.filter(e=>e.arm===arm&&e.family===family);
  summary[arm+' '+family]={interruptions:rows.length,casualty:summarize(rows,'casualty'),
    detachment:summarize(rows,'detachment')};
}
console.log(JSON.stringify(process.argv.includes('--events')?events:summary,null,2));
