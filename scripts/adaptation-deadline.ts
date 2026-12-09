import assert from 'node:assert/strict';
import { ARMS, BARS, loadRows } from './adaptation-merge.ts';
import type { Row } from './adaptation-merge.ts';

const threshold = 0.5, plannedRooms = 10;
const labels = ['never', 'late', 'onTime'] as const;
function score(row: Row) {
  assert.equal(row.switchRoom, 5);
  const sw = row.switchRoom - 1;
  const shares = row.counterShareByRoom;
  assert.equal(shares.length, row.roomsClosed);
  assert.ok(shares.every(n => Number.isFinite(n) && n >= 0 && n <= 1));
  const offset = shares.findIndex((_, i) => i >= sw && shares.slice(i).every(x => x >= threshold));
  const latency = offset < 0 ? null : offset - sw;
  assert.equal(latency, row.adaptRooms);
  const onTime = latency !== null && latency <= BARS.adaptRooms;
  return { score: labels[latency === null ? 0 : onTime ? 2 : 1],
    complete: shares.length >= plannedRooms, reached: shares.length > sw,
    observedThroughDeadline: shares.length > sw + BARS.adaptRooms,
    immediate: latency === 0, died: row.died };
}
const roots = process.argv.slice(2);
assert.ok(roots.length, 'Pass at least one development shard folder');
for (const folder of roots) {
  const {rows} = loadRows(folder);
  const groups = new Map(ARMS.map(arm => [arm, new Map(rows.filter(r => r.bot === 'switch' && r.arm === arm)
    .map(r => [r.seed+':'+r.weapon, score(r)]))]));
  assert.equal(groups.get('full')?.size, groups.get('learn')?.size);
  const learn = groups.get('learn')!;
  let hillOnly = 0, rulesOnly = 0, both = 0, neither = 0;
  for (const [key, hill] of groups.get('full')!) {
    const rule = learn.get(key); assert.ok(rule);
    const h = hill.score === 'onTime', r = rule.score === 'onTime';
    if (h && r) both++; else if (h) hillOnly++; else if (r) rulesOnly++; else neither++;
  }
  const summaries = [];
  for (const [arm, group] of groups.entries()) {
    const rs = [...group.values()];
    const count = (pred: (s: ReturnType<typeof score>) => boolean) => rs.filter(pred).length;
    summaries.push({arm, runs: rs.length, reached: count(s=>s.reached), deadlineObserved: count(s=>s.observedThroughDeadline),
      complete: count(s=>s.complete), onTime: count(s=>s.score==='onTime'), immediate: count(s=>s.immediate),
      onTimeConfirmedToRoom10: count(s=>s.score==='onTime' && s.complete), late: count(s=>s.score==='late'),
      never: count(s=>s.score==='never'), deaths: count(s=>s.died)});
  }
  console.log(JSON.stringify({folder, summaries, pairedHillVsRules:{hillOnly, rulesOnly, both, neither}},null,2));
}
