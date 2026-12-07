import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { lossTarget } from '../src/crawler/difficulty.ts';
import { buildReport, loadLogs } from '../scripts/human-merge.ts';
import type { Director, SessionLog } from '../scripts/human-merge.ts';

/** Log whose rooms 4-6 miss the target by `miss` (plus a small per-player jitter). */
const log = (playerId: string, director: Director, miss: number, extra: Partial<SessionLog> = {}): SessionLog => ({
  version: 1, meta: { sessionId: `${playerId}-${director}`, playerId, director },
  rooms: [1, 2, 3, 4, 5, 6].map((room) => ({ room, profileBefore: { range: { close: 0.5, far: 0.1 } }, observedLoss: lossTarget(room, 1) + (room >= 4 ? miss : 0), died: false })),
  ...extra,
});
const players = (adaptive: number, performance: number, n = 8): SessionLog[] =>
  Array.from({ length: n }, (_, i) => [log(`p${i}`, 'adaptive', adaptive + i * 0.001), log(`p${i}`, 'performance', performance + i * 0.001), log(`p${i}`, 'neutral', 0.1 + i * 0.001)]).flat();
const dir = (logs: unknown[]) => { const d = mkdtempSync(join(tmpdir(), 'hm-')); logs.forEach((l, i) => writeFileSync(join(d, `s${i}.json`), JSON.stringify(l))); return d; };
const report = (logs: SessionLog[]) => buildReport(logs, []);

test('known effect passes the bar', () => assert.match(report(players(0.02, 0.1)), /adaptive - performance: -0\.08\d* .*\*\*MET\*\*/));
test('no effect fails the bar', () => assert.match(report(players(0.05, 0.05)), /\*\*MISSED\*\*/));
test('0.019 difference misses', () => assert.match(report(players(0.05, 0.069)), /\*\*MISSED\*\*/));
test('0.02 difference meets', () => assert.match(report(players(0.05, 0.0701)), /\*\*MET\*\*/));
test('unpaired players are listed and excluded', () => {
  const md = report([...players(0.02, 0.1, 3), log('solo', 'adaptive', 0.5)]);
  assert.match(md, /Unpaired players[^\n]*solo/);
  assert.match(md, /n paired players = 3/);
});
test('duplicate (player, director) is refused', () => {
  assert.throws(() => loadLogs(dir([log('a', 'adaptive', 0.1), log('a', 'adaptive', 0.2)])), /duplicate/);
});
test('malformed log is refused with file name', () => {
  assert.throws(() => loadLogs(dir([{ version: 1, meta: {}, rooms: [] }])), /s0\.json: malformed/);
});
test('report is deterministic', () => assert.equal(report(players(0.02, 0.1)), report(players(0.02, 0.1))));
