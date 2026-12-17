// Merge strip-directors shards into a paired-vs-rules markdown report.
// Usage: node scripts/strip-merge.ts [--in research/results/shards] [--out research/results/strip-directors.md]
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Row {
  algorithm: string; weapon: string; bot: string; seed: number; absError: number;
  windows: number; plannerP95Ms: number; timeouts: number; died: boolean; encounterVariety: number;
}
export const ALGORITHMS = ['rules', 'perf', 'hill', 'sa', 'genetic', 'elites'];
export const PRIMARY = ['echo', 'reed', 'fan'];
export const BEAT_THRESHOLD = -0.05;
const BOOT = 10000;
const BOOT_SEED = 20240601;

function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

/** Paired percentile bootstrap of the mean; resamples pairs. Deterministic. */
export function bootstrapCI(diffs: number[]): [number, number] {
  if (!diffs.length) return [NaN, NaN];
  const rnd = mulberry32(BOOT_SEED);
  const n = diffs.length;
  const means = new Float64Array(BOOT);
  for (let b = 0; b < BOOT; b++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += diffs[Math.floor(rnd() * n)];
    means[b] = s / n;
  }
  means.sort();
  return [means[Math.floor(0.025 * BOOT)], means[Math.ceil(0.975 * BOOT) - 1]];
}

/** Read and validate shards. Throws on seed outside 1001-1024 or malformed rows. */
export function loadRows(dir: string): { rows: Row[]; files: string[] } {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const rows: Row[] = [];
  for (const f of files) {
    const data = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!Array.isArray(data)) throw new Error(`${f}: shard is not an array`);
    data.forEach((r: Row, i: number) => {
      if (!Number.isInteger(r.seed) || r.seed < 1001 || r.seed > 1024)
        throw new Error(`${f} row ${i}: seed ${r.seed} outside 1001-1024 (algorithm=${r.algorithm} weapon=${r.weapon} bot=${r.bot})`);
      if (!ALGORITHMS.includes(r.algorithm)) throw new Error(`${f} row ${i}: unknown algorithm ${r.algorithm}`);
      if (!Number.isFinite(r.absError)) throw new Error(`${f} row ${i}: absError not finite`);
      if (rows.some((o) => o.algorithm === r.algorithm && key(o) === key(r))) throw new Error(`${f} row ${i}: duplicate ${r.algorithm} ${key(r)}`);
      rows.push(r);
    });
  }
  return { rows, files };
}

const key = (r: Row) => `${r.weapon}|${r.bot}|${r.seed}`;

interface Stat {
  alg: string; n: number; meanErr: number; meanDiff: number; lo: number; hi: number;
  p95Max: number; p95Mean: number; timeouts: number; deathRate: number; variety: number; unpaired: number;
}

function stat(alg: string, rows: Row[], rules: Map<string, Row>): Stat {
  const mine = rows.filter((r) => r.algorithm === alg);
  const paired = mine.filter((r) => r.windows > 0 && rules.has(key(r)));
  const diffs = paired.map((r) => r.absError - rules.get(key(r))!.absError);
  const [lo, hi] = bootstrapCI(diffs);
  return {
    alg, n: paired.length, meanErr: mean(paired.map((r) => r.absError)), meanDiff: mean(diffs), lo, hi,
    p95Max: mine.length ? Math.max(...mine.map((r) => r.plannerP95Ms)) : NaN,
    p95Mean: mean(mine.map((r) => r.plannerP95Ms)),
    timeouts: mine.reduce((a, r) => a + r.timeouts, 0),
    deathRate: mean(mine.map((r) => (r.died ? 1 : 0))),
    variety: mean(mine.map((r) => r.encounterVariety)),
    unpaired: mine.length - paired.length,
  };
}

const f = (x: number) => (Number.isNaN(x) ? 'n/a' : x.toFixed(4));
const HEAD = '| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |\n|---|---|---|---|---|---|---|---|---|---|---|';
const line = (s: Stat) =>
  `| ${s.alg} | ${s.n} | ${f(s.meanErr)} | ${f(s.meanDiff)} | [${f(s.lo)}, ${f(s.hi)}] | ${f(s.p95Max)} | ${f(s.p95Mean)} | ${s.timeouts} | ${f(s.deathRate)} | ${f(s.variety)} | ${s.unpaired} |`;

function table(rows: Row[]): { md: string; stats: Stat[] } {
  // windows 0 means the run closed no fight, so its absError is a placeholder 0, not a measurement.
  // Only the paired error comparison skips them; deaths, timeouts and planner time still count them.
  const rules = new Map(rows.filter((r) => r.algorithm === 'rules' && r.windows > 0).map((r) => [key(r), r]));
  const stats = ALGORITHMS.filter((a) => a !== 'rules').map((a) => stat(a, rows, rules));
  return { md: [HEAD, ...stats.map(line)].join('\n'), stats };
}

/** Build the deterministic markdown report from validated rows. */
export function buildReport(rows: Row[], files: string[]): string {
  const prim = rows.filter((r) => PRIMARY.includes(r.weapon));
  const sec = rows.filter((r) => !PRIMARY.includes(r.weapon));
  const pt = table(prim);
  const out: string[] = ['# Strip directors: algorithms vs rules', ''];
  out.push(`Shards read (${files.length}): ${files.map((x) => basename(x)).join(', ') || 'none'}`, '');

  out.push('## Verdict', '');
  const beat = pt.stats.filter((s) => s.n > 0 && s.meanDiff <= BEAT_THRESHOLD && s.hi < 0);
  const best = pt.stats.filter((s) => s.n > 0).sort((a, b) => a.meanDiff - b.meanDiff)[0];
  out.push(`Rule: beats rules only if mean paired diff <= ${BEAT_THRESHOLD} AND whole 95% interval < 0, primary weapons (${PRIMARY.join(', ')}) pooled.`, '');
  if (beat.length) out.push(`Beats rules: ${beat.map((s) => s.alg).join(', ')}.`);
  else out.push('None clearly beats rules.');
  if (best) out.push(`Best by mean diff: ${best.alg} (n=${best.n}, mean diff ${f(best.meanDiff)}, 95% CI [${f(best.lo)}, ${f(best.hi)}], mean absError ${f(best.meanErr)}).`);
  out.push('', '## Primary weapons pooled', '', 'absError = mean |observed - target| per run, lower is better. Diff = algorithm - rules, negative is better.', '', pt.md, '');

  out.push('## Primary weapons per weapon', '');
  for (const w of PRIMARY) out.push(`### ${w}`, '', table(rows.filter((r) => r.weapon === w)).md, '');

  out.push('## Secondary weapons pooled (not in verdict)', '');
  const sw = [...new Set(sec.map((r) => r.weapon))].sort();
  out.push(`Weapons: ${sw.join(', ') || 'none'}`, '', table(sec).md, '');

  out.push('## Missing shards', '');
  const weapons = [...new Set(rows.map((r) => r.weapon))].sort();
  const miss: string[] = [];
  for (const w of [...new Set([...PRIMARY, ...weapons])].sort())
    for (const a of ALGORITHMS)
      if (!rows.some((r) => r.weapon === w && r.algorithm === a)) miss.push(`${a} / ${w}`);
  out.push(miss.length ? miss.map((m) => `- ${m}`).join('\n') : 'None (every algorithm has rows for every weapon seen).', '');

  out.push('## Limitations', '',
    '- Bots, not humans: errors reflect scripted players.',
    '- Dev seeds only (1001-1024): no held-out seeds; do not read as generalisation.',
    '- Windows per run differ; each run is weighted equally, not each window.',
    '- Small n where a row shows few pairs: bootstrap intervals are then unreliable. Rows missing a pair are dropped from the paired stats.',
    '- Planner, timeout, death and variety columns use all of an algorithm\'s rows, paired or not.',
    '- Runs that closed no fight (the bot died or stalled in the first room) have no error to measure and are left out of the paired error. This is most of the "missing pair" counts and is heavy for lance, mortar and chakram (death rate about 75%), so the secondary table rests on the few runs that survived a first room and must not be read as a ranking.', '');
  return out.join('\n');
}

export function run(inDir: string, outPath: string): string {
  const { rows, files } = loadRows(inDir);
  const md = buildReport(rows, files);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, md);
  return md;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2);
  const arg = (k: string, d: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  run(arg('--in', 'research/results/shards'), arg('--out', 'research/results/strip-directors.md'));
}
