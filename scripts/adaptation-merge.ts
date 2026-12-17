// Merge adaptation-study shards into a markdown report (spec: design/research/adaptation-study.md).
// Usage: node scripts/adaptation-merge.ts --in research/results/adaptation --out research/results/adaptation-study.md [--final]
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Row {
  arm: string; weapon: string; bot: string; seed: number; trueHabit: string; detectedHabits: string[] | null; reachedRoom3: boolean;
  loss4to8: number | null; roomsClosed: number; died: boolean; allOpenings: boolean;
  counterShareByRoom: number[]; switchRoom: number | null; adaptRooms: number | null; plannerP95Ms: number;
}
export const ARMS = ['static', 'learn', 'full', 'fullNoMoves', 'mismatch'];
export const LIVE_ARMS = ['learn', 'full', 'fullNoMoves', 'mismatch'];
export const JUDGED = ['learn', 'full', 'fullNoMoves'];
export const BOTS = ['close', 'mobile', 'dodgy', 'switch'];
export const HABIT_BOTS = ['close', 'mobile', 'dodgy'];
export const WEAPONS = ['echo', 'reed', 'fan'];
export const BARS = { m0: 0.8, effect: 0.03, adaptRooms: 2, deathDiff: 0.1 };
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
const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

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

const key = (r: Row) => `${r.weapon}|${r.bot}|${r.seed}`;

/** Read and validate shards. Seeds 1001-1024, or 3001-3024 with final. Throws on bad or duplicate rows. */
export function loadRows(dir: string, final = false): { rows: Row[]; files: string[] } {
  const [lo, hi] = final ? [3001, 3024] : [1001, 1024];
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const f of files) {
    const data = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    if (!Array.isArray(data)) throw new Error(`${f}: shard is not an array`);
    data.forEach((r: Row, i: number) => {
      const who = `arm=${r.arm} weapon=${r.weapon} bot=${r.bot}`;
      if (!Number.isInteger(r.seed) || r.seed < lo || r.seed > hi)
        throw new Error(`${f} row ${i}: seed ${r.seed} outside ${lo}-${hi} (${who})`);
      if (!ARMS.includes(r.arm)) throw new Error(`${f} row ${i}: unknown arm ${r.arm}`);
      if (!BOTS.includes(r.bot)) throw new Error(`${f} row ${i}: unknown bot ${r.bot}`);
      if ('detectedHabit' in r) throw new Error(`${f} row ${i}: old field detectedHabit (use detectedHabits and reachedRoom3)`);
      if (typeof r.reachedRoom3 !== 'boolean') throw new Error(`${f} row ${i}: reachedRoom3 must be a boolean`);
      if (r.detectedHabits !== null && !Array.isArray(r.detectedHabits)) throw new Error(`${f} row ${i}: detectedHabits must be an array or null`);
      const k = `${r.arm}|${key(r)}`;
      if (seen.has(k)) throw new Error(`${f} row ${i}: duplicate ${k}`);
      seen.add(k);
      rows.push(r);
    });
  }
  return { rows, files };
}

interface Cmp { n: number; meanDiff: number; lo: number; hi: number; unpaired: number }

/** arm a minus arm b, paired by weapon|bot|seed; rows with null loss4to8 are excluded. */
function compare(rows: Row[], a: string, b: string, bot?: string): Cmp {
  const ok = (r: Row) => r.loss4to8 !== null && (!bot || r.bot === bot);
  const other = new Map(rows.filter((r) => r.arm === b && ok(r)).map((r) => [key(r), r.loss4to8 as number]));
  const mine = rows.filter((r) => r.arm === a && ok(r));
  const diffs = mine.filter((r) => other.has(key(r))).map((r) => (r.loss4to8 as number) - other.get(key(r))!);
  const [lo, hi] = bootstrapCI(diffs);
  return { n: diffs.length, meanDiff: mean(diffs), lo, hi, unpaired: mine.length - diffs.length };
}

const f = (x: number) => (Number.isNaN(x) ? 'n/a' : x.toFixed(4));
const cmpCells = (c: Cmp) => `${c.n} | ${f(c.meanDiff)} | [${f(c.lo)}, ${f(c.hi)}] | ${c.unpaired}`;
const CMP_HEAD = 'n pairs | mean diff | 95% CI | unpaired rows |';

const hit = (r: Row) => !!r.detectedHabits?.includes(r.trueHabit);
/** M0 over rows that reached room 3; reach is the share of all rows that did. */
function detection(rows: Row[], arm: string, bot?: string): { hits: number; n: number; reach: number } {
  const all = rows.filter((r) => r.arm === arm && (bot ? r.bot === bot : HABIT_BOTS.includes(r.bot)));
  const rs = all.filter((r) => r.reachedRoom3);
  return { hits: rs.filter(hit).length, n: rs.length, reach: all.length ? rs.length / all.length : NaN };
}

// A never-adapted run counts as Infinity for the median, so a miss is never rounded into a pass.
const adaptStats = (rows: Row[], arm: string) => {
  const rs = rows.filter((r) => r.arm === arm && r.bot === 'switch');
  const adapted = rs.filter((r) => r.adaptRooms !== null).map((r) => r.adaptRooms as number);
  return {
    n: rs.length, median: median(rs.map((r) => r.adaptRooms ?? Infinity)), mean: mean(adapted),
    never: rs.length ? (rs.length - adapted.length) / rs.length : NaN,
  };
};
const deathRate = (rows: Row[], arm: string) => mean(rows.filter((r) => r.arm === arm).map((r) => (r.died ? 1 : 0)));
const openings = (rows: Row[], arm: string) => mean(rows.filter((r) => r.arm === arm).map((r) => (r.allOpenings ? 1 : 0)));

const effectMet = (c: Cmp) => c.n > 0 && c.meanDiff >= BARS.effect && c.lo > 0;

/** Build the deterministic markdown report from validated rows. */
export function buildReport(rows: Row[], files: string[], final = false): string {
  const out: string[] = ['# Adaptation study: learn the habit, punish the habit', ''];
  out.push(`Seeds: ${final ? '3001-3024 (held-out confirmation)' : '1001-1024 (development)'}.`);
  out.push(`Shards read (${files.length}): ${files.map((x) => basename(x)).join(', ') || 'none'}`, '');

  out.push('## M0 detection', '',
    `Rate that detectedHabits (top two tactics after room 3) includes trueHabit, among runs that reached room 3 (reachedRoom3), habit bots (${HABIT_BOTS.join(', ')}); switch excluded. Runs that did not reach room 3 are excluded from the rate; their share is shown as reach. No reached rows is a miss. Bar: >= ${BARS.m0}. Static has no live profile and is not scored.`, '',
    `| arm | ${HABIT_BOTS.join(' | ')} | overall | n reached |`, `|---|${HABIT_BOTS.map(() => '---|').join('')}---|---|`);
  for (const a of LIVE_ARMS) {
    const ds = HABIT_BOTS.map((b) => detection(rows, a, b));
    const d = detection(rows, a);
    out.push(`| ${a} | ${ds.map((x) => f(x.n ? x.hits / x.n : NaN)).join(' | ')} | ${f(d.n ? d.hits / d.n : NaN)} | ${d.n} |`);
  }
  out.push('', 'Share of runs that reached room 3 (reach):', '',
    `| arm | ${HABIT_BOTS.join(' | ')} | overall |`, `|---|${HABIT_BOTS.map(() => '---|').join('')}---|`);
  for (const a of LIVE_ARMS) out.push(`| ${a} | ${[...HABIT_BOTS.map((b) => detection(rows, a, b)), detection(rows, a)].map((x) => f(x.reach)).join(' | ')} |`);
  out.push('');

  out.push('## M1 punishment: arm minus static', '',
    'Mean loss fraction over fight rooms 4-8, paired by weapon|bot|seed. Positive means the habit costs more. Bar: mean >= +0.03 and whole 95% CI above 0.', '',
    `| arm | ${CMP_HEAD}`, '|---|---|---|---|---|');
  for (const a of JUDGED) out.push(`| ${a} | ${cmpCells(compare(rows, a, 'static'))} |`);
  out.push('', '## M2 specificity: arm minus mismatch', '', 'Same rooms. Bar: mean >= +0.03 and whole 95% CI above 0.', '',
    `| arm | ${CMP_HEAD}`, '|---|---|---|---|---|');
  for (const a of JUDGED) out.push(`| ${a} | ${cmpCells(compare(rows, a, 'mismatch'))} |`);

  out.push('', '## Extra comparisons (informational, no bar)', '', `| comparison | ${CMP_HEAD}`, '|---|---|---|---|---|');
  out.push(`| what search adds: full - learn | ${cmpCells(compare(rows, 'full', 'learn'))} |`);
  out.push(`| what movement adds: full - fullNoMoves | ${cmpCells(compare(rows, 'full', 'fullNoMoves'))} |`, '');

  out.push('## Per-bot breakdown', '');
  for (const [title, base] of [['M1 (arm - static)', 'static'], ['M2 (arm - mismatch)', 'mismatch']]) {
    out.push(`### ${title}`, '', `| arm | bot | ${CMP_HEAD}`, '|---|---|---|---|---|---|');
    for (const a of JUDGED) for (const b of BOTS) out.push(`| ${a} | ${b} | ${cmpCells(compare(rows, a, base, b))} |`);
    out.push('');
  }

  out.push('## M3 adaptation speed (switch bot: mobile/sustain for fight rooms 1-4, then dodgy/dodge)', '',
    `adaptRooms = rooms after the switch until counter share >= 0.5 and stays. Median counts never-adapted runs as infinite; mean is over adapted runs only. Bar: median <= ${BARS.adaptRooms}.`, '',
    '| arm | n runs | median adaptRooms | mean adaptRooms (adapted only) | share never adapted |', '|---|---|---|---|---|');
  for (const a of ARMS) {
    const s = adaptStats(rows, a);
    out.push(`| ${a} | ${s.n} | ${s.median === Infinity ? 'never' : f(s.median)} | ${f(s.mean)} | ${f(s.never)} |`);
  }
  out.push('');

  out.push('## M4 fairness guard', '',
    `Death-rate difference is arm minus static over all rows of each arm (null-loss rows included). Bars: <= +${BARS.deathDiff} and allOpenings in 100% of runs.`, '',
    '| arm | n runs | death rate | death diff vs static | allOpenings share |', '|---|---|---|---|---|');
  for (const a of ARMS) {
    const n = rows.filter((r) => r.arm === a).length;
    out.push(`| ${a} | ${n} | ${f(deathRate(rows, a))} | ${f(deathRate(rows, a) - deathRate(rows, 'static'))} | ${f(openings(rows, a))} |`);
  }
  out.push('');

  out.push('## Secondary', '', '| arm | planner p95 mean ms | planner p95 max ms | mean roomsClosed |', '|---|---|---|---|');
  for (const a of ARMS) {
    const rs = rows.filter((r) => r.arm === a);
    out.push(`| ${a} | ${f(mean(rs.map((r) => r.plannerP95Ms)))} | ${f(rs.length ? Math.max(...rs.map((r) => r.plannerP95Ms)) : NaN)} | ${f(mean(rs.map((r) => r.roomsClosed)))} |`);
  }
  const sw = rows.filter((r) => r.bot === 'switch');
  const len = Math.max(0, ...sw.map((r) => r.counterShareByRoom.length));
  const idx = Array.from({ length: len }, (_, i) => i);
  out.push('', 'Mean counterShare per fight-room index (1-based), switch bot (sustain then dodge), runs that reached the room.', '',
    `| arm | ${idx.map((i) => `room ${i + 1}`).join(' | ')} |`, `|---|${idx.map(() => '---|').join('')}`);
  for (const a of ARMS) {
    const rs = sw.filter((r) => r.arm === a);
    out.push(`| ${a} | ${idx.map((i) => f(mean(rs.filter((r) => i < r.counterShareByRoom.length).map((r) => r.counterShareByRoom[i])))).join(' | ')} |`);
  }
  out.push('');

  out.push('## Verdict', '',
    `Bars: M0 >= ${BARS.m0}; M1 >= +${BARS.effect} with whole CI above 0; M2 >= +${BARS.effect} with whole CI above 0; M3 median <= ${BARS.adaptRooms}; M4 death diff <= +${BARS.deathDiff} and allOpenings 100%. Missing data is a miss. Each arm is judged separately.`, '');
  const verdicts: Record<string, string[]> = {};
  for (const a of JUDGED) {
    const d = detection(rows, a);
    const m1 = compare(rows, a, 'static');
    const m2 = compare(rows, a, 'mismatch');
    const m3 = adaptStats(rows, a);
    const dd = deathRate(rows, a) - deathRate(rows, 'static');
    const op = openings(rows, a);
    const checks: [string, string, boolean][] = [
      ['M0', f(d.n ? d.hits / d.n : NaN), d.n > 0 && d.hits / d.n >= BARS.m0],
      ['M1', `${f(m1.meanDiff)} [${f(m1.lo)}, ${f(m1.hi)}]`, effectMet(m1)],
      ['M2', `${f(m2.meanDiff)} [${f(m2.lo)}, ${f(m2.hi)}]`, effectMet(m2)],
      ['M3', m3.median === Infinity ? 'never' : f(m3.median), m3.n > 0 && m3.median <= BARS.adaptRooms],
      ['M4', `death diff ${f(dd)}, allOpenings ${f(op)}`, dd <= BARS.deathDiff && op === 1],
    ];
    verdicts[a] = checks.filter((c) => c[2]).map((c) => c[0]);
    const missed = checks.filter((c) => !c[2]).map((c) => c[0]);
    out.push(`### ${a}`, '', '| bar | value | result |', '|---|---|---|',
      ...checks.map((c) => `| ${c[0]} | ${c[1]} | ${c[2] ? 'met' : 'MISSED'} |`), '',
      `- ${a}: met ${verdicts[a].join(', ') || 'none'}; missed ${missed.join(', ') || 'none'}.`, '');
  }
  out.push(verdicts.full.length === 5
    ? 'Claim supported for the full arm: every bar met.'
    : 'Claim NOT supported for the full arm: at least one bar missed or unmeasured.', '');

  out.push('## Missing shards', '');
  const miss: string[] = [];
  const weapons = [...new Set([...WEAPONS, ...rows.map((r) => r.weapon)])].sort();
  for (const a of ARMS) for (const w of weapons) for (const b of BOTS)
    if (!rows.some((r) => r.arm === a && r.weapon === w && r.bot === b)) miss.push(`${a} / ${w} / ${b}`);
  out.push(miss.length ? miss.map((m) => `- ${m}`).join('\n') : 'None (every arm has rows for every weapon and bot).', '');

  out.push('## Limitations', '',
    '- Bots, not people. A small blind human test is the follow-up.',
    '- Bots have fixed habits, so a bot that is easy to detect may flatter the learner.',
    '- Development seeds for tuning; held-out seeds once for confirmation.',
    '- Loss fraction is a health-loss measure, not a measure of fun.',
    '- Runs with no closed fight in rooms 4-8 (loss4to8 null) drop out of the loss pairs but count in death rate. The "unpaired rows" columns show how many rows each comparison lost.',
    '- Missing pairs shrink n; with few pairs the bootstrap interval is unreliable.', '');
  return out.join('\n');
}

export function run(inDir: string, outPath: string, final = false): string {
  const { rows, files } = loadRows(inDir, final);
  const md = buildReport(rows, files, final);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, md);
  return md;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2);
  const arg = (k: string, d: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  run(arg('--in', 'research/results/adaptation'), arg('--out', 'research/results/adaptation-study.md'), a.includes('--final'));
}
