// Summarizes the switch diagnostic without dropping early exits from the assigned denominator.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const dir=process.argv[2]??'research/results/adaptation-switch-fixed-2026-12-09';
const qual=JSON.parse(readFileSync(dir+'/qualify.json','utf8'));
const panel=JSON.parse(readFileSync(dir+'/'+(process.argv[3]??'compare')+'.json','utf8'));
assert.ok(['compare','fixed'].includes(panel.stage));
const rows=panel.rows;
assert.equal(rows.length,24);
assert.equal(new Set(rows.map(r=>JSON.stringify([r.seed,r.weapon,r.mode,r.change]))).size, rows.length);
const average=xs=>xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : null;
const minMax=xs=>xs.length?[Math.min(...xs),Math.max(...xs)]:null;
const rowsBy=(mode,change)=>rows.filter(r=>r.mode===mode&&r.change===change);
const arms=[];
for(const [mode,change] of [['rules',true],['hill',true],['rules',false],['hill',false],['static',true],['stale',true]]) {
  const arm=rowsBy(mode,change); assert.equal(arm.length,4);
  arms.push({mode,change,n:arm.length,entered:arm.filter(r=>r.switchedAt!==null).length,
    through7:arm.filter(r=>r.survivedThroughDeadline).length,closed10:arm.filter(r=>r.complete).length,
    onTime:arm.filter(r=>r.onTime).length,confirmedOnTime:arm.filter(r=>r.complete&&r.onTime).length,
    late:arm.filter(r=>r.latency!==null&&!r.onTime).length,deaths:arm.filter(r=>r.died).length,
    noOpening:arm.flatMap(r=>r.rooms).filter(x=>!x.opening).length,
    firstDodgeDetection:arm.map(r=>r.detection.find(x=>x.afterFight>=5&&x.selected.includes('dodge'))?.afterFight??null),
    firstActualDodgePlan:arm.map(r=>r.rooms.find(x=>x.fight>=5&&x.counters.includes('dodge'))?.fight??null),
    fireBefore:average(arm.map(r=>r.telemetry.fireBefore)),fireAfter:average(arm.map(r=>r.telemetry.fireAfter)),
    dodgesPerMin:average(arm.map(r=>r.telemetry.dodgesPerMinAfter)),healthTopups:minMax(arm.map(r=>r.healed)),
    sharesByFight:[5,6,7,8,9,10].map(n=>average(arm.flatMap(r=>r.rooms.filter(x=>x.fight===n).map(x=>x.dodgeShare))))});
}
const pairs=[];
for (const [a,b,changeA,changeB] of [['hill','rules',true,true],['rules','rules',true,false],['hill','hill',true,false]]) {
  const left=rowsBy(a,changeA),right=rowsBy(b,changeB);
  const out=[];
  for(const r of left) {
    const other=right.find(x=>x.seed===r.seed&&x.weapon===r.weapon); assert.ok(other);
    const days=r.rooms.filter(x=>x.fight>=5).flatMap(x=>{
      const y=other.rooms.find(y=>y.fight===x.fight);
      return y?[{budgetMatch:x.budget===y.budget,delta:x.dodgeShare-y.dodgeShare}]:[];
    });
    out.push({seed:r.seed,prefix:Math.min(r.completed,other.completed),unmatchedBudget:days.filter(d=>!d.budgetMatch).length,
      meanDelta:average(days.filter(d=>d.budgetMatch).map(d=>d.delta))});
  }
  pairs.push({a,b,changeA,changeB,pairs:out,meanDelta:average(out.map(x=>x.meanDelta).filter(x=>x!==null))});
}
console.log(JSON.stringify({qualification:qual.rows.map(({seed,support,change,completed,telemetry})=>({seed,support,change,completed,telemetry})),arms,pairs},null,2));


