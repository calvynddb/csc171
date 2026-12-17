import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, ARMS, BOTS, WEAPONS, type Row } from '../scripts/adaptation-merge.ts';

const HABIT: Record<string, string> = { close: 'close', mobile: 'sustain', dodgy: 'dodge', switch: 'sustain' };
const seeds = (base = 1001) => Array.from({ length: 8 }, (_, i) => base + i);
const mk = (arm: string, weapon: string, bot: string, seed: number, o: Partial<Row> = {}): Row => ({
  arm, weapon, bot, seed, trueHabit: HABIT[bot], detectedHabits: [HABIT[bot], 'sustain'], reachedRoom3: true, loss4to8: 0.3 + (seed % 5) * 0.01,
  roomsClosed: 8, died: false, allOpenings: true, counterShareByRoom: [0.2, 0.7, 0.8], switchRoom: bot === 'switch' ? 4 : null,
  adaptRooms: bot === 'switch' ? 1 : null, plannerP95Ms: 2, ...o,
});
/** All cells; `lift` is the loss added per arm on top of the shared baseline. */
function world(lift: Record<string, number>, arms = ARMS, base = 1001, over: (r: Row) => Partial<Row> = () => ({})): Row[] {
  const rows: Row[] = [];
  for (const arm of arms) for (const w of WEAPONS) for (const b of BOTS) for (const s of seeds(base)) {
    const r = mk(arm, w, b, s);
    r.loss4to8 = (r.loss4to8 as number) + (lift[arm] ?? 0);
    rows.push({ ...r, ...over(r) });
  }
  return rows;
}
function setup(rows: unknown[]) {
  const d = mkdtempSync(join(tmpdir(), 'am-'));
  writeFileSync(join(d, 'a.json'), JSON.stringify(rows));
  return d;
}
const go = (rows: unknown[], final = false) => { const d = setup(rows); return run(d, join(d, 'out', 'r.md'), final); };

test('known effect meets M1 and M2 for every judged arm', () => {
  const md = go(world({ learn: 0.08, full: 0.1, fullNoMoves: 0.05 }));
  assert.match(md, /- learn: met M0, M1, M2, M3, M4; missed none\./);
  assert.match(md, /- full: met M0, M1, M2, M3, M4; missed none\./);
  assert.match(md, /- fullNoMoves: met M0, M1, M2, M3, M4; missed none\./);
  assert.match(md, /Claim supported for the full arm/);
  assert.match(md, /what search adds: full - learn \| 96 \| 0\.0200/);
});

test('no effect misses M1 and M2 and does not support the claim', () => {
  const md = go(world({}));
  assert.match(md, /- full: met M0, M3, M4; missed M1, M2\./);
  assert.match(md, /Claim NOT supported/);
});

test('effect just under the bar is a miss, not rounded up', () => {
  const md = go(world({ learn: 0.029, full: 0.1, fullNoMoves: 0.1 }));
  assert.match(md, /- learn: met M0, M3, M4; missed M1, M2\./);
});

test('detection is computed per bot over habit bots with switch excluded', () => {
  // half of the close-bot rows in arm learn are misdetected; switch bot always wrong but must be ignored
  const rows = world({}, ARMS, 1001, (r) => {
    if (r.arm !== 'learn') return {};
    if (r.bot === 'close' && r.seed % 2 === 0) return { detectedHabits: ['cover', 'sustain'] };
    if (r.bot === 'switch') return { detectedHabits: null };
    return {};
  });
  const md = go(rows);
  // learn: close 0.5, others 1.0, overall (0.5*24 + 48)/72 = 0.8333
  assert.match(md, /\| learn \| 0\.5000 \| 1\.0000 \| 1\.0000 \| 0.8333 \| 72 \|/);
  assert.doesNotMatch(md, /\| static \| [0-9.]+ \| [0-9.]+ \| [0-9.]+ \| [0-9.]+ \| [0-9.]+ \| 96 \|/);
});

test('detection below 0.80 misses M0', () => {
  const rows = world({ learn: 0.08, full: 0.1, fullNoMoves: 0.05 }, ARMS, 1001, (r) =>
    r.arm === 'full' && HABIT[r.bot] !== undefined && r.bot !== 'switch' && r.seed % 3 !== 0 ? { detectedHabits: null } : {});
  assert.match(go(rows), /- full: met M1, M2, M3, M4; missed M0\./);
});

test('true habit second in the pair counts as detected', () => {
  const md = go(world({}, ARMS, 1001, (r) => ({ detectedHabits: ['sustain', HABIT[r.bot]] })));
  assert.match(md, /\| learn \| 1\.0000 \| 1\.0000 \| 1\.0000 \| 1\.0000 \| 72 \|/);
});

test('rows not reaching room 3 leave the rate but show in the reach share', () => {
  // close bot: seeds 1005-1008 never reach room 3 and carry no detection; the rest detect correctly
  const rows = world({}, ARMS, 1001, (r) =>
    r.arm === 'learn' && r.bot === 'close' && r.seed > 1004 ? { reachedRoom3: false, detectedHabits: null } : {});
  const md = go(rows);
  assert.match(md, /\| learn \| 1\.0000 \| 1\.0000 \| 1\.0000 \| 1\.0000 \| 60 \|/); // 12 of 72 dropped
  assert.match(md, /\| learn \| 0\.5000 \| 1\.0000 \| 1\.0000 \| 0\.8333 \|/); // reach
});

test('no run reaching room 3 is a missed M0, never a pass', () => {
  const rows = world({ learn: 0.08, full: 0.1, fullNoMoves: 0.05 }, ARMS, 1001, (r) =>
    r.arm === 'full' ? { reachedRoom3: false, detectedHabits: null } : {});
  assert.match(go(rows), /- full: met M1, M2, M3, M4; missed M0\./);
});

test('old detectedHabit field and missing reachedRoom3 are refused', () => {
  const { detectedHabits: _d, reachedRoom3: _r, ...rest } = mk('learn', 'echo', 'close', 1001);
  assert.throws(() => go([{ ...rest, detectedHabit: 'cover', reachedRoom3: true, detectedHabits: ['cover'] }]), /detectedHabit\b/);
  assert.throws(() => go([{ ...rest, detectedHabits: ['cover'] }]), /reachedRoom3/);
});

test('M3 counts never-adapted runs as infinite and reports the share', () => {
  const rows = world({ learn: 0.08, full: 0.1, fullNoMoves: 0.05 }, ARMS, 1001, (r) =>
    r.arm === 'learn' && r.bot === 'switch' && r.seed % 2 === 0 ? { adaptRooms: null } : {});
  const md = go(rows);
  // learn switch: 24 runs, half never adapted: median is infinite
  assert.match(md, /\| learn \| 24 \| never \| 1\.0000 \| 0\.5000 \|/);
  assert.match(md, /- learn: met M0, M1, M2, M4; missed M3\./);
});

test('M4 misses on death-rate gap or on a room without an opening', () => {
  const dead = world({ learn: 0.08, full: 0.1, fullNoMoves: 0.05 }, ARMS, 1001, (r) =>
    r.arm === 'learn' && r.seed <= 1002 ? { died: true } : {});
  assert.match(go(dead), /- learn: met M0, M1, M2, M3; missed M4\./);
  const closed = world({ learn: 0.08, full: 0.1, fullNoMoves: 0.05 }, ARMS, 1001, (r) =>
    r.arm === 'full' && r.seed === 1001 && r.weapon === 'echo' && r.bot === 'close' ? { allOpenings: false } : {});
  assert.match(go(closed), /- full: met M0, M1, M2, M3; missed M4\./);
});

test('null loss rows are excluded from pairs but counted in death rate', () => {
  const rows = world({ learn: 0.08 }, ARMS, 1001, (r) =>
    r.arm === 'learn' && r.seed === 1001 ? { loss4to8: null, died: true } : {});
  const md = go(rows);
  assert.match(md, /\| learn \| 84 \| 0\.0800 \| \[0\.0800, 0\.0800\] \| 0 \|/); // 12 of 96 rows null
  assert.match(md, /\| learn \| 96 \| 0\.1250 \|/); // 12 deaths of 96 still counted
});

test('duplicate rows are refused', () => {
  const r = mk('learn', 'echo', 'close', 1001);
  assert.throws(() => go([r, { ...r }]), /duplicate/);
});

test('seeds outside the dev range are refused, and final accepts only 3001-3024', () => {
  assert.throws(() => go([mk('learn', 'echo', 'close', 3001)]), /outside 1001-1024/);
  assert.throws(() => go([mk('learn', 'echo', 'close', 1025)]), /outside 1001-1024/);
  assert.throws(() => go([mk('learn', 'echo', 'close', 1001)], true), /outside 3001-3024/);
  assert.match(go(world({}, ARMS, 3001), true), /3001-3024 \(held-out confirmation\)/);
});

test('output is deterministic', () => {
  const rows = world({ learn: 0.05, full: 0.07, fullNoMoves: 0.04 });
  assert.equal(go(rows), go(rows));
});

test('missing arms are handled and listed without crashing', () => {
  const md = go(world({ full: 0.1 }, ['static', 'full']));
  assert.match(md, /- full: met M0, M1, M3, M4; missed M2\./);
  assert.match(md, /- mismatch \/ echo \/ close/);
  assert.match(md, /- learn: met [^;]*; missed [^.]*M1/);
  assert.equal(go([]).includes('Claim NOT supported'), true);
});
