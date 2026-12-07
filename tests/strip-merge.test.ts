import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../scripts/strip-merge.ts';

const mk = (algorithm: string, weapon: string, seed: number, absError: number) => ({
  algorithm, weapon, bot: 'b1', seed, absError, windows: 10, plannerP95Ms: 1, timeouts: 0, died: false, encounterVariety: 0.5,
});
const seeds = Array.from({ length: 24 }, (_, i) => 1001 + i);
function setup(rows: unknown[]) {
  const d = mkdtempSync(join(tmpdir(), 'sm-'));
  writeFileSync(join(d, 'a.json'), JSON.stringify(rows));
  return d;
}
const go = (rows: unknown[]) => { const d = setup(rows); return run(d, join(d, 'out', 'r.md')); };
// deterministic jitter in [-0.01, 0.01]
const jit = (s: number) => ((s * 7919) % 21 - 10) / 1000;

test('known difference: verdict beats', () => {
  const rows = seeds.flatMap((s) => [mk('rules', 'echo', s, 0.5 + jit(s)), mk('perf', 'echo', s, 0.3 + jit(s * 3))]);
  const md = go(rows);
  assert.match(md, /Beats rules: perf\./);
  assert.doesNotMatch(md, /None clearly/);
});

test('noise: verdict none', () => {
  const rows = seeds.flatMap((s, i) => [mk('rules', 'echo', s, 0.5), mk('perf', 'echo', s, 0.5 + (i % 2 ? 0.2 : -0.2))]);
  const md = go(rows);
  assert.match(md, /None clearly beats rules\./);
  assert.match(md, /Best by mean diff: perf/);
});

test('unmatched rows dropped and counted', () => {
  const rows = [
    ...seeds.slice(0, 5).map((s) => mk('rules', 'echo', s, 0.5)),
    ...seeds.slice(0, 7).map((s) => mk('perf', 'echo', s, 0.4)),
  ];
  const md = go(rows);
  const l = md.split('\n').find((x) => x.startsWith('| perf |'))!;
  assert.match(l, /^\| perf \| 5 \|/);
  assert.match(l, /\| 2 \|$/);
});

test('refuses seeds outside 1001-1024', () => {
  assert.throws(() => go([mk('rules', 'echo', 3001, 0.5)]), /seed 3001/);
  assert.throws(() => go([mk('rules', 'echo', 5, 0.5)]), /seed 5 /);
});

test('output deterministic', () => {
  const rows = seeds.flatMap((s, i) => [mk('rules', 'echo', s, 0.5), mk('sa', 'echo', s, 0.45 + (i % 3) * 0.02)]);
  const d = setup(rows);
  const o = join(d, 'o.md');
  run(d, o);
  const a = readFileSync(o, 'utf8');
  run(d, o);
  assert.equal(readFileSync(o, 'utf8'), a);
});

test('runs that closed no fight are not paired, and duplicate rows are refused', () => {
  const zero = (a: string, s: number) => ({ ...mk(a, 'echo', s, 0), windows: 0 });
  const rows = [...seeds.slice(0, 3).flatMap((s) => [mk('rules', 'echo', s, 0.5), zero('perf', s)])];
  assert.match(go(rows), /\| perf \| 0 \|/);
  assert.throws(() => go([mk('rules', 'echo', 1001, 0.5), mk('rules', 'echo', 1001, 0.4)]), /duplicate/);
});
