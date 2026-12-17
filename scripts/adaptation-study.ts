// One serial shard of the adaptation study (spec: design/research/adaptation-study.md; rows are read by scripts/adaptation-merge.ts).
// node scripts/adaptation-study.ts --arm learn --weapon echo --bot close --seeds 1001-1024 --out research/results/adaptation/learn-echo-close.json [--windows N] [--final]
// --windows = fight rooms to play (default 8, 10 for the switch bot); landmark chunks are added on top.
// Seeds: 1001-1024 normally, 3001-3024 only with --final. Played outcomes are deterministic; only the planner times vary.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { close, dodgy, mobile } from '../src/crawler/bots.ts';
import { ENEMIES, ITEMS } from '../src/crawler/content.ts';
import type { Tactic, Weapon } from '../src/crawler/content.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { runStrip } from '../src/crawler/experiment.ts';
import { countered, hasOpening, planRules, planStretch, relevantTactics } from '../src/crawler/planner.ts';
import type { PlanRequest, Planner, RoomPlan, StretchPlan } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { chunkIndexAt } from '../src/crawler/strip.ts';
import type { Row } from './adaptation-merge.ts';

export const ARM_NAMES = ['static', 'learn', 'full', 'fullNoMoves', 'mismatch'] as const;
export type Arm = typeof ARM_NAMES[number];
export const BOT_NAMES = ['close', 'mobile', 'dodgy', 'switch'] as const;
export type BotName = typeof BOT_NAMES[number];
export interface Options { arm: Arm; weapon: Weapon; bot: BotName; seeds: number[]; out: string; windows: number; final: boolean }

const SWITCH_AFTER = 4; // switch bot: fight rooms 1-4 use mobile, later rooms use dodgy
const TRUE_HABIT: Record<BotName, Tactic> = { close: 'close', mobile: 'sustain', dodgy: 'dodge', switch: 'sustain' };
const BOT_FN = { close, mobile, dodgy };

/** Fixed derangement (an involution with no fixed point) of the tactics for the mismatch arm: a detected habit is aimed at its partner. */
export const DERANGE: Record<Tactic, Tactic> = {
  close: 'far', far: 'close', cover: 'dodge', dodge: 'cover', bank: 'strafe', strafe: 'bank', burst: 'sustain', sustain: 'burst', static: 'item', item: 'static',
};

// Same layout formulas as stripPlanning (not exported there); run() checks them against the played windows.
const isBoss = (i: number) => (i + 1) % STRIP_SETTINGS.rooms.bossEvery === 0;
const isShrine = (i: number) => (i + 1 - Math.floor((i + 1) / STRIP_SETTINGS.rooms.bossEvery)) % (STRIP_SETTINGS.rooms.fightsPerShrine + 1) === 0;
const isFight = (i: number) => !isBoss(i) && !isShrine(i);
/** 1-based fight-room number of a fight chunk. */
const fightNo = (chunk: number) => { let n = 0; for (let i = 0; i <= chunk; i++) if (isFight(i)) n++; return n; };
/** Chunks needed to close `fights` fight rooms. */
const chunksFor = (fights: number) => { let n = 0, i = 0; while (n < fights) if (isFight(i++)) n++; return i; };

function seed(value: number, final: boolean): number {
  const [lo, hi] = final ? [3001, 3024] : [1001, 1024];
  if (!Number.isInteger(value) || value < lo || value > hi)
    throw new Error(`Seed ${value} refused: ${final ? 'with --final only 3001-3024 are allowed' : 'only 1001-1024 are allowed (3001-3024 need --final)'}.`);
  return value;
}

export function parseSeeds(text: string, final: boolean): number[] {
  const range = /^(\d+)-(\d+)$/.exec(text);
  if (range) {
    const a = seed(Number(range[1]), final), b = seed(Number(range[2]), final);
    if (a > b) throw new Error('Seed range must be ascending');
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }
  const parts = text.split(',').map(p => p.trim());
  if (parts.some(p => !/^\d+$/.test(p))) throw new Error('Seeds must be a range or comma-separated integers');
  return [...new Set(parts.map(p => seed(Number(p), final)))].sort((a, b) => a - b);
}

export function parseArgs(args: string[]): Options {
  const values = new Map<string, string>();
  let final = false;
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--final') { final = true; continue; }
    if (!['--arm', '--weapon', '--bot', '--seeds', '--out', '--windows'].includes(flag)) throw new Error(`Unknown option ${flag}`);
    const value = args[++i];
    if (values.has(flag)) throw new Error(`Repeated option ${flag}`);
    if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for ${flag}`);
    values.set(flag, value);
  }
  for (const flag of ['--arm', '--weapon', '--bot', '--seeds', '--out']) if (!values.has(flag)) throw new Error(`Missing required option ${flag}`);
  const arm = values.get('--arm')!, weapon = values.get('--weapon')!, bot = values.get('--bot')!, out = values.get('--out')!;
  if (!(ARM_NAMES as readonly string[]).includes(arm)) throw new Error(`Unknown arm ${arm}`);
  if (!['echo', 'reed', 'fan'].includes(weapon)) throw new Error(`Unknown weapon ${weapon} (echo, reed, fan)`);
  if (bot === 'cover') throw new Error('Bot cover is dropped from the study (allowed: close, mobile, dodgy, switch)');
  if (!(BOT_NAMES as readonly string[]).includes(bot)) throw new Error(`Unknown bot ${bot}`);
  if (extname(out).toLowerCase() !== '.json') throw new Error('--out must name a .json shard');
  const count = values.get('--windows') ?? (bot === 'switch' ? '10' : '8'), windows = Number(count);
  if (!/^\d+$/.test(count) || windows < 1) throw new Error('--windows must be a positive integer');
  return { arm: arm as Arm, weapon: weapon as Weapon, bot: bot as BotName, seeds: parseSeeds(values.get('--seeds')!, final), out, windows, final };
}

/** A profile whose relevantTactics are `targets`: observed 1 for them, 0 for the rest. rooms>=3 so observations outweigh the weapon prior. */
function forge(targets: Tactic[], rooms: number): Profile {
  const has = (t: Tactic) => targets.includes(t);
  return { ...EMPTY_PROFILE, rooms: Math.max(3, rooms), skill: 1,
    range: { close: has('close') ? 1 : 0, mid: 0, far: has('far') ? 1 : 0 },
    coverShare: has('cover') ? 1 : 0, bankShare: has('bank') ? 1 : 0, dodgesPerMin: has('dodge') ? 20 : 0, strafeCW: has('strafe') ? 1 : 0,
    fireShare: has('sustain') && !has('burst') ? 1 : has('burst') ? 0 : 0.5, stillFiring: has('static') ? 1 : 0,
    itemUses: has('item') ? { [Object.keys(ITEMS)[0]]: 1 } : {} };
}

const hasFreezeMoves = () => readFileSync(fileURLToPath(new URL('../src/crawler/planner.ts', import.meta.url)), 'utf8').includes('freezeMoves');

/** Arm planner. Sees the raw request first (so detection reads the live profile) and logs every plan by revision. */
function armPlanner(arm: Arm, log: { times: number[]; plans: Map<number, StretchPlan>; detected: Tactic[] | null | undefined }): Planner {
  if (arm === 'fullNoMoves' && !hasFreezeMoves()) throw new Error('fullNoMoves needs PlanRequest.freezeMoves in src/crawler/planner.ts, which does not exist yet.');
  return raw => {
    // Same budget in every arm: no adaptive budget, skill pinned to 1.
    const live: PlanRequest = { ...raw, adaptiveBudget: false, profile: { ...raw.profile, skill: 1 } };
    if (log.detected === undefined && raw.profile.rooms >= 3) log.detected = relevantTactics(live);
    const from = performance.now();
    let plan: StretchPlan;
    if (arm === 'static') plan = planRules({ ...live, profile: EMPTY_PROFILE, noCounters: true } as PlanRequest);
    else if (arm === 'learn') plan = planRules(live);
    else if (arm === 'full') plan = planStretch(live);
    else if (arm === 'fullNoMoves') plan = planStretch({ ...live, freezeMoves: true } as PlanRequest);
    else {
      const wanted = relevantTactics(live).map(t => DERANGE[t]), fake = forge(wanted, live.profile.rooms);
      const got = relevantTactics({ ...live, profile: fake });
      if (wanted.length && (got.length !== wanted.length || wanted.some(t => !got.includes(t)))) throw new Error(`mismatch forging failed: wanted ${wanted}, got ${got}`);
      plan = planRules({ ...live, profile: fake });
    }
    log.times.push(performance.now() - from);
    log.plans.set(raw.revision, plan);
    return plan;
  };
}

const cost = (spawn: { kind: keyof typeof ENEMIES; affix: unknown }) => ENEMIES[spawn.kind].cost + (spawn.affix ? 1 : 0);
/** Share of the room's budget spent on enemies that counter `habit`. */
export function habitShare(room: RoomPlan, habit: Tactic): number {
  return room.waves.flatMap(w => w.spawns).reduce((sum, s) => sum + (countered(s, [habit]) ? cost(s) : 0), 0) / room.budget;
}

/** Plays one run and returns its row. */
export function runOne(arm: Arm, weapon: Weapon, bot: BotName, seedValue: number, fights: number, final = false): Row {
  seed(seedValue, final);
  const log = { times: [] as number[], plans: new Map<number, StretchPlan>(), detected: undefined as Tactic[] | null | undefined };
  const habitAt = (fight: number): Tactic => bot === 'switch' && fight > SWITCH_AFTER ? 'dodge' : TRUE_HABIT[bot];
  const player = bot === 'switch' ? (g: Parameters<typeof mobile>[0], p?: Parameters<typeof mobile>[1]) =>
    (fightNo(chunkIndexAt(g.player.y, true)) > SWITCH_AFTER ? dodgy : mobile)(g, p) : BOT_FN[bot];
  const result = runStrip(seedValue, weapon, player, SETTINGS.bots.default, armPlanner(arm, log),
    { gated: true, tide: true, living: true, memory: null }, chunksFor(fights));
  const played = result.windows.slice(0, fights);
  const rooms = played.map(w => {
    if (!isFight(w.index)) throw new Error(`fight layout formula disagrees with window ${w.index}`);
    // Chunk i is rooms[i%3] of the plan requested at revision i; the opening plan (revision 0) covers chunks 0-2.
    return log.plans.get(w.index < 3 ? 0 : w.index)!.rooms[w.index % 3];
  });
  const late = played.filter((_, i) => i >= 3 && i < 8).map(w => w.observed);
  const shares = rooms.map((room, i) => habitShare(room, habitAt(i + 1)));
  const sw = bot === 'switch' ? SWITCH_AFTER : null; // 0-based index of the first new-habit room is SWITCH_AFTER; switchRoom is 1-based
  let adapt: number | null = null;
  if (sw !== null) {
    for (let k = sw; k < shares.length; k++) if (shares.slice(k).every(s => s >= 0.5)) { adapt = k - sw; break; }
  }
  const times = [...log.times].sort((a, b) => a - b);
  return { arm, weapon, bot, seed: seedValue, trueHabit: TRUE_HABIT[bot], detectedHabits: log.detected ?? null, reachedRoom3: played.length >= 3,
    loss4to8: late.length ? late.reduce((a, b) => a + b, 0) / late.length : null, roomsClosed: played.length, died: result.died,
    allOpenings: rooms.every(r => hasOpening(r, weapon)), counterShareByRoom: shares,
    switchRoom: sw === null ? null : sw + 1, adaptRooms: adapt, plannerP95Ms: times[Math.ceil(times.length * 0.95) - 1] ?? 0 };
}

export function runShard(o: Options): Row[] {
  const rows: Row[] = [];
  for (const s of o.seeds) {
    const from = performance.now();
    rows.push(runOne(o.arm, o.weapon, o.bot, s, o.windows, o.final));
    console.error(`${o.arm} ${o.weapon} ${o.bot} seed ${s}: ${((performance.now() - from) / 1000).toFixed(2)} s`);
  }
  mkdirSync(dirname(o.out), { recursive: true });
  writeFileSync(o.out, JSON.stringify(rows, null, 2) + '\n');
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { runShard(parseArgs(process.argv.slice(2))); }
  catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
