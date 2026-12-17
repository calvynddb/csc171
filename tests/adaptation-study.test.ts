import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadRows } from '../scripts/adaptation-merge.ts';
import { DERANGE, parseArgs, parseSeeds, runShard } from '../scripts/adaptation-study.ts';

const args = (extra: string[]) => ['--arm', 'static', '--weapon', 'echo', '--bot', 'close', '--out', join(tmpdir(),'adaptation-x.json'), ...extra];

test('seed rules: dev range by default, held-out only with --final, no mixes', () => {
  assert.equal(parseArgs(args(['--seeds', '1001-1024'])).seeds.length, 24);
  assert.equal(parseArgs(args(['--seeds', '3001-3024', '--final'])).seeds[0], 3001);
  assert.throws(() => parseArgs(args(['--seeds', '3001'])), /refused/);
  assert.throws(() => parseArgs(args(['--seeds', '5'])), /refused/);
  assert.throws(() => parseArgs(args(['--seeds', '1001', '--final'])), /refused/);
  assert.throws(() => parseSeeds('1001,3001', false), /refused/);
  assert.throws(() => parseSeeds('1001,3001', true), /refused/);
});

test('cover bot is refused', () => {
  assert.throws(() => parseArgs(args(['--seeds', '1001']).map(x => x === 'close' ? 'cover' : x)), /dropped/);
});

test('smoke: switch bot, mobile then dodgy', () => {
  const [r] = runShard(parseArgs(['--arm', 'static', '--weapon', 'echo', '--bot', 'switch', '--seeds', '1001', '--out', join(tmpdir(),'adaptation-x.json'), '--windows', '5']));
  assert.equal(r.trueHabit, 'sustain');
  assert.equal(r.switchRoom, 5);
  assert.equal(r.counterShareByRoom.length, r.roomsClosed);
});

test('mismatch mapping is a derangement', () => {
  for (const [from, to] of Object.entries(DERANGE)) { assert.notEqual(from, to); assert.equal(DERANGE[to as keyof typeof DERANGE], from); }
});

test('smoke: one seed, 3 rooms, static and learn rows pass the merge validator and repeat', () => {
  const dir = mkdtempSync(join(tmpdir(), 'adaptation-study-'));
  try {
    for (const arm of ['static', 'learn']) {
      const run = () => runShard({ ...parseArgs(['--arm', arm, '--weapon', 'echo', '--bot', 'close', '--seeds', '1001', '--out', join(dir, `${arm}.json`), '--windows', '3']) });
      const [a] = run(), [b] = run();
      assert.deepEqual({ ...a, plannerP95Ms: 0 }, { ...b, plannerP95Ms: 0 });
      assert.ok(a.roomsClosed <= 3);
      assert.equal(a.counterShareByRoom.length, a.roomsClosed);
      assert.equal(a.trueHabit, 'close');
      assert.equal(a.switchRoom, null);
      assert.equal(a.reachedRoom3, a.roomsClosed >= 3);
      assert.ok(a.detectedHabits === null || a.detectedHabits.length <= 2);
      assert.ok(!('detectedHabit' in a));
      assert.equal(a.loss4to8, null);
    }
    // adaptation-merge accepts the shards: seed range, known arm and bot, no duplicates.
    const { rows } = loadRows(dir);
    assert.deepEqual(rows.map(r => r.arm).sort(), ['learn', 'static']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
