// Merge human session logs into a markdown report. Pre-registered plan: design/research/human-study.md (do not weaken the bars).
// Usage: node scripts/human-merge.ts --in <dir of session-log JSON> --out research/results/human-study.md
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lossTarget } from '../src/crawler/difficulty.ts';
import { bootstrapCI } from './adaptation-merge.ts';

export const DIRECTORS = ['neutral', 'performance', 'adaptive'] as const;
export type Director = typeof DIRECTORS[number];
/** Bars fixed in advance. Closer = smaller mean |observedLoss - targetLoss| over fight rooms >= firstRoom. */
export const BARS = { effect: 0.02, firstRoom: 4 };
export interface RoomLog { room: number; profileBefore: Record<string, any>; observedLoss: number; died: boolean; [k: string]: unknown }
export interface SessionLog {
  version: 1; meta: { sessionId: string; playerId: string; director: Director; [k: string]: unknown };
  rooms: RoomLog[]; survey?: { adapted: number; fair: number };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const sd = (xs: number[]) => { if (xs.length < 2) return NaN; const m = mean(xs); return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)); };
const f = (x: number) => (Number.isNaN(x) ? 'n/a' : x.toFixed(4));
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function validate(file: string, d: any): SessionLog {
  const bad = (why: string) => { throw new Error(`${file}: malformed log (${why})`); };
  if (!d || typeof d !== 'object') bad('not an object');
  if (d.version !== 1) bad('version must be 1');
  const m = d.meta;
  if (!m || typeof m.sessionId !== 'string' || typeof m.playerId !== 'string') bad('meta.sessionId and meta.playerId must be strings');
  if (!DIRECTORS.includes(m.director)) bad(`meta.director must be one of ${DIRECTORS.join(', ')}`);
  if (!Array.isArray(d.rooms)) bad('rooms must be an array');
  d.rooms.forEach((r: any, i: number) => {
    if (!r || !isNum(r.room) || !isNum(r.observedLoss) || typeof r.died !== 'boolean' || !r.profileBefore || typeof r.profileBefore !== 'object') bad(`rooms[${i}] needs numeric room and observedLoss, boolean died, object profileBefore`);
  });
  if (d.survey !== undefined) {
    const s = d.survey;
    if (!s || ![s.adapted, s.fair].every((v) => Number.isInteger(v) && v >= 1 && v <= 5)) bad('survey.adapted and survey.fair must be integers 1-5');
  }
  return d as SessionLog;
}

/** Reads every .json in dir (sorted). Throws on a malformed log or a repeated (playerId, director). */
export function loadLogs(dir: string): { logs: SessionLog[]; files: string[] } {
  const files = readdirSync(dir).filter((x) => x.endsWith('.json')).sort();
  const logs: SessionLog[] = [];
  const seen = new Map<string, string>();
  for (const file of files) {
    let data: unknown;
    try { data = JSON.parse(readFileSync(join(dir, file), 'utf8')); } catch (e) { throw new Error(`${file}: malformed log (invalid JSON)`); }
    const log = validate(file, data);
    const k = `${log.meta.playerId}|${log.meta.director}`;
    if (seen.has(k)) throw new Error(`${file}: duplicate session for player ${log.meta.playerId} on ${log.meta.director} (also ${seen.get(k)})`);
    seen.set(k, file);
    logs.push(log);
  }
  return { logs, files };
}

/** PRIMARY: mean over fight rooms >= firstRoom of |observedLoss - lossTarget(room, 1)|; null with no such room. */
export function closeness(log: SessionLog): number | null {
  const rs = log.rooms.filter((r) => r.room >= BARS.firstRoom);
  return rs.length ? mean(rs.map((r) => Math.abs(r.observedLoss - lossTarget(r.room, 1)))) : null;
}

const TACTICS = ['close', 'far', 'cover', 'dodge', 'fire'];
/** Tactic scores from a profile: range shares, coverShare, fireShare, dodge = min(1, dodgesPerMin / 6). Fixed in advance. */
function scores(p: Record<string, any>): Record<string, number> {
  return { close: p.range?.close ?? 0, far: p.range?.far ?? 0, cover: p.coverShare ?? 0, dodge: Math.min(1, (p.dodgesPerMin ?? 0) / 6), fire: p.fireShare ?? 0 };
}
const topTwo = (rooms: RoomLog[]): string[] => {
  const avg = (t: string) => mean(rooms.map((r) => scores(r.profileBefore)[t]));
  return [...TACTICS].sort((a, b) => avg(b) - avg(a) || TACTICS.indexOf(a) - TACTICS.indexOf(b)).slice(0, 2);
};
/** Habit shift: top-two tactic set (or top tactic) differs between rooms 1-3 and the last 3 rooms; null under 6 rooms. */
export function habitShift(log: SessionLog): { set: boolean; top: boolean } | null {
  const rs = [...log.rooms].sort((a, b) => a.room - b.room);
  if (rs.length < 6) return null;
  const a = topTwo(rs.slice(0, 3)), b = topTwo(rs.slice(-3));
  return { set: a.slice().sort().join() !== b.slice().sort().join(), top: a[0] !== b[0] };
}

interface Cmp { n: number; meanDiff: number; lo: number; hi: number }
type ByPlayer = Map<string, Partial<Record<Director, number>>>;
/** a minus b over full players (all three directors) with both values defined. */
function compare(by: ByPlayer, full: Set<string>, a: Director, b: Director): Cmp {
  const diffs: number[] = [];
  for (const p of [...full].sort()) { const v = by.get(p) ?? {}; if (v[a] !== undefined && v[b] !== undefined) diffs.push(v[a]! - v[b]!); }
  const [lo, hi] = bootstrapCI(diffs);
  return { n: diffs.length, meanDiff: mean(diffs), lo, hi };
}
const cells = (c: Cmp) => `${c.n} | ${f(c.meanDiff)} | [${f(c.lo)}, ${f(c.hi)}]`;
/** The bar, applied literally: adaptive minus performance <= -effect and the whole 95% CI below 0. */
export const barMet = (c: Cmp) => c.n > 0 && c.meanDiff <= -BARS.effect && c.hi < 0;

/** Deterministic markdown report. */
export function buildReport(logs: SessionLog[], files: string[]): string {
  const sorted = [...logs].sort((a, b) => a.meta.playerId.localeCompare(b.meta.playerId) || a.meta.director.localeCompare(b.meta.director));
  const players = [...new Set(sorted.map((l) => l.meta.playerId))];
  const full = new Set(players.filter((p) => DIRECTORS.every((d) => sorted.some((l) => l.meta.playerId === p && l.meta.director === d))));
  const unpaired = players.filter((p) => !full.has(p));
  const metric = (fn: (l: SessionLog) => number | null): ByPlayer => {
    const by: ByPlayer = new Map();
    for (const l of sorted) { const v = fn(l); if (v !== null && !Number.isNaN(v)) by.set(l.meta.playerId, { ...by.get(l.meta.playerId), [l.meta.director]: v }); }
    return by;
  };
  const out: string[] = ['# Human study: does the adaptive director make the fight closer to its target?', ''];
  out.push(`Plan: design/research/human-study.md. Logs read (${files.length}): ${files.join(', ') || 'none'}`, '');
  out.push('## Players', '', `Players with all three directors (paired): ${full.size}${full.size ? ` (${[...full].sort().join(', ')})` : ''}.`,
    `Unpaired players (excluded from every comparison): ${unpaired.length ? unpaired.sort().join(', ') : 'none'}.`, '');

  const close = metric(closeness);
  out.push(`## Primary: closeness (mean |observedLoss - targetLoss| over fight rooms ${BARS.firstRoom}+; lower is closer)`, '',
    'Target = lossTarget(room, 1). Difference = first minus second; negative means the first director is closer. Paired within player, 10000-resample percentile bootstrap.', '',
    '| comparison | n pairs | mean diff | 95% CI |', '|---|---|---|---|');
  const perf = compare(close, full, 'adaptive', 'performance');
  out.push(`| adaptive - performance (BAR) | ${cells(perf)} |`, `| adaptive - neutral | ${cells(compare(close, full, 'adaptive', 'neutral'))} |`, '');
  out.push('| director | sessions with a value | mean closeness |', '|---|---|---|');
  for (const d of DIRECTORS) { const vs = sorted.filter((l) => l.meta.director === d).map(closeness).filter((v): v is number => v !== null); out.push(`| ${d} | ${vs.length} | ${f(mean(vs))} |`); }
  out.push('');

  out.push('## Secondary (no bar)', '', '| director | sessions | death rate | mean SD of observedLoss in session | mean survey adapted | mean survey fair |', '|---|---|---|---|---|---|');
  for (const d of DIRECTORS) {
    const ls = sorted.filter((l) => l.meta.director === d);
    const sv = ls.filter((l) => l.survey);
    out.push(`| ${d} | ${ls.length} | ${f(mean(ls.map((l) => (l.rooms.some((r) => r.died) ? 1 : 0))))} | ${f(mean(ls.map((l) => sd(l.rooms.map((r) => r.observedLoss))).filter((v) => !Number.isNaN(v))))} | ${f(mean(sv.map((l) => l.survey!.adapted)))} | ${f(mean(sv.map((l) => l.survey!.fair)))} |`);
  }
  out.push('', '| paired comparison (adaptive minus other) | n pairs | mean diff | 95% CI |', '|---|---|---|---|');
  const metrics: [string, ByPlayer][] = [
    ['death (0/1)', metric((l) => (l.rooms.some((r) => r.died) ? 1 : 0))],
    ['SD of observedLoss', metric((l) => sd(l.rooms.map((r) => r.observedLoss)))],
    ['survey adapted', metric((l) => l.survey?.adapted ?? null)],
    ['survey fair', metric((l) => l.survey?.fair ?? null)],
  ];
  for (const [name, by] of metrics) for (const o of ['performance', 'neutral'] as const) out.push(`| ${name}, vs ${o} | ${cells(compare(by, full, 'adaptive', o))} |`);
  out.push('');

  out.push('## Habit shift', '', 'Top-two tactic set from profileBefore (close, far, cover, dodge, fire; dodge = min(1, dodgesPerMin/6)), averaged over rooms 1-3 versus the last 3 rooms. Sessions under 6 rooms are skipped. Share of sessions whose top-two set changed, and whose top tactic changed.', '',
    '| director | sessions | top-two set changed | top tactic changed |', '|---|---|---|---|');
  for (const d of DIRECTORS) {
    const hs = sorted.filter((l) => l.meta.director === d).map(habitShift).filter((h) => h !== null);
    out.push(`| ${d} | ${hs.length} | ${f(mean(hs.map((h) => (h!.set ? 1 : 0))))} | ${f(mean(hs.map((h) => (h!.top ? 1 : 0))))} |`);
  }
  out.push('');

  out.push('## Verdict', '', `Bar (fixed in advance): adaptive closer than performance by >= ${BARS.effect} (mean difference <= -${BARS.effect}) with the whole 95% CI below 0. n paired players = ${full.size}.`, '');
  const met = barMet(perf);
  out.push(`- adaptive - performance: ${f(perf.meanDiff)} [${f(perf.lo)}, ${f(perf.hi)}], n = ${perf.n}. **${met ? 'MET' : 'MISSED'}**.`);
  out.push(met ? 'Claim supported on this sample: the adaptive director kept fights closer to the target than the performance director.'
    : 'Claim NOT supported: the bar was missed or could not be measured (no pairs counts as a miss).', '');
  out.push('## Limitations', '',
    `- Small n (${full.size} paired players); the bootstrap interval is unreliable with few pairs.`,
    '- Learning and order effects: players improve across sessions; order is randomised but not counterbalanced to a full design.',
    '- Bots were not used; this is human play only. The bot pilot is a separate pre-check.',
    '- Loss closeness is not fun. A close fight can still feel bad; the survey is a weak, unblinded-by-skill proxy.',
    '- Sessions with no fight room 4+ drop out of the primary pairs.', '');
  return out.join('\n');
}

export function run(inDir: string, outPath: string): string {
  const { logs, files } = loadLogs(inDir);
  const md = buildReport(logs, files);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, md);
  return md;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2);
  const arg = (k: string, d: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  run(arg('--in', 'research/results/human-logs'), arg('--out', 'research/results/human-study.md'));
}
