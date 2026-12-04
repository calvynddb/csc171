import { COST, P } from '../../engine/params';
import type { DefenceKind, RawMap, World } from '../../engine/world';
import type { MapName } from '../state';
import type { SerializedEvaluation } from '../../worker/client';

export interface SiegeWaveDef {
  wave: number;
  title: string;
  subtitle: string;
  psoBudget: number;
  baseSalvage: number;
  integrityScale: number;
}

export const SIEGE_WAVES: SiegeWaveDef[] = [
  {
    wave: 1,
    title: 'Drizzle Probe',
    subtitle: 'Warm-up storm (40 probes). Cover red flood paths & protect golden landmarks.',
    psoBudget: 40,
    baseSalvage: 140_000,
    integrityScale: 0.9,
  },
  {
    wave: 2,
    title: 'Gap Hunter',
    subtitle: '80 swarm probes hunt open gaps around your perimeter.',
    psoBudget: 80,
    baseSalvage: 150_000,
    integrityScale: 1.15,
  },
  {
    wave: 3,
    title: 'Cloudburst Cell',
    subtitle: '120 probes target low pockets & drainage bottlenecks.',
    psoBudget: 120,
    baseSalvage: 165_000,
    integrityScale: 1.35,
  },
  {
    wave: 4,
    title: 'Convergence Front',
    subtitle: '180 probes lock onto your weakest roof & road corridor.',
    psoBudget: 180,
    baseSalvage: 180_000,
    integrityScale: 1.55,
  },
  {
    wave: 5,
    title: 'Apex Typhoon',
    subtitle: 'Final 240-probe storm hunt. Hold Town Integrity above zero to win.',
    psoBudget: 240,
    baseSalvage: 0,
    integrityScale: 1.75,
  },
];

export interface SiegeModifiers {
  barrierBonusM: number;
  drainMult: number;
  pondBonusM: number;
  barrierCostMult: number;
  drainCostMult: number;
  pondCostMult: number;
}

export function defaultSiegeModifiers(): SiegeModifiers {
  return {
    barrierBonusM: 0,
    drainMult: 1,
    pondBonusM: 0,
    barrierCostMult: 1,
    drainCostMult: 1,
    pondCostMult: 1,
  };
}

export type DraftCardIcon = 'barrier' | 'drain' | 'pond' | 'house';

export interface EngineeringCard {
  id: string;
  title: string;
  tag: string;
  statDelta: string;
  description: string;
  icon: DraftCardIcon;
  apply: (state: {
    modifiers: SiegeModifiers;
    funds: number;
    integrity: number;
    maxIntegrity: number;
  }) => {
    modifiers: SiegeModifiers;
    funds: number;
    integrity: number;
  };
}

export const ENGINEERING_CARDS: EngineeringCard[] = [
  {
    id: 'masonry_parapet',
    title: 'Masonry Parapet',
    tag: 'WALL SPEC',
    statDelta: '+0.35 m Barrier Height',
    description: 'Raises every built & future floodwall crown to hold deeper surge crests.',
    icon: 'barrier',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers: { ...modifiers, barrierBonusM: modifiers.barrierBonusM + 0.35 },
      funds,
      integrity,
    }),
  },
  {
    id: 'turbine_impeller',
    title: 'Turbine Impeller',
    tag: 'PUMP SPEC',
    statDelta: '+45% Drain Capacity',
    description: 'Upgrades storm-drain pumps across the grid to draw down pooling water faster.',
    icon: 'drain',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers: { ...modifiers, drainMult: Number((modifiers.drainMult * 1.45).toFixed(2)) },
      funds,
      integrity,
    }),
  },
  {
    id: 'deep_detention',
    title: 'Deep Detention Cut',
    tag: 'BASIN SPEC',
    statDelta: '+0.75 m Pond Depth',
    description: 'Excavates all detention ponds deeper so basins absorb major cloudburst runoff.',
    icon: 'pond',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers: { ...modifiers, pondBonusM: modifiers.pondBonusM + 0.75 },
      funds,
      integrity,
    }),
  },
  {
    id: 'sandbag_rebate',
    title: 'Sandbag Rebate',
    tag: 'LOGISTICS',
    statDelta: '-30% Barrier Cost, +40k Funds',
    description: 'Cuts floodwall placement cost for rapid perimeter sealing plus a cash grant.',
    icon: 'barrier',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers: {
        ...modifiers,
        barrierCostMult: Number(Math.max(0.4, modifiers.barrierCostMult * 0.7).toFixed(2)),
      },
      funds: funds + 40_000,
      integrity,
    }),
  },
  {
    id: 'drainage_grant',
    title: 'Pump Utility Grant',
    tag: 'LOGISTICS',
    statDelta: '-30% Drain Cost, +40k Funds',
    description: 'Subsidizes storm-drain hardware and immediately releases utility reserve funds.',
    icon: 'drain',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers: {
        ...modifiers,
        drainCostMult: Number(Math.max(0.4, modifiers.drainCostMult * 0.7).toFixed(2)),
      },
      funds: funds + 40_000,
      integrity,
    }),
  },
  {
    id: 'retention_subsidy',
    title: 'Basin Subsidy',
    tag: 'LOGISTICS',
    statDelta: '-30% Pond Cost, +40k Funds',
    description: 'Reduces excavation unit rates so you can carve low-elevation flood traps cheaply.',
    icon: 'pond',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers: {
        ...modifiers,
        pondCostMult: Number(Math.max(0.4, modifiers.pondCostMult * 0.7).toFixed(2)),
      },
      funds: funds + 40_000,
      integrity,
    }),
  },
  {
    id: 'civic_fund',
    title: 'Emergency Bond',
    tag: 'TREASURY',
    statDelta: '+150,000 Funds',
    description: 'Immediate engineering budget injection to reinforce exposed flanks next wave.',
    icon: 'house',
    apply: ({ modifiers, funds, integrity }) => ({
      modifiers,
      funds: funds + 150_000,
      integrity,
    }),
  },
  {
    id: 'hydro_repair',
    title: 'Hydro-Survey Repair',
    tag: 'RESILIENCE',
    statDelta: '+22 Integrity, +40k Funds',
    description: 'Restores flood-damaged district resilience and adds repair salvage.',
    icon: 'house',
    apply: ({ modifiers, funds, integrity, maxIntegrity }) => ({
      modifiers,
      funds: funds + 40_000,
      integrity: Math.min(maxIntegrity, integrity + 22),
    }),
  },
];

export function getSiegeToolCost(kind: DefenceKind, modifiers: SiegeModifiers): number {
  const base = COST[kind];
  if (kind === 'barrier') return Math.round((base * modifiers.barrierCostMult) / 1000) * 1000;
  if (kind === 'drain') return Math.round((base * modifiers.drainCostMult) / 1000) * 1000;
  return Math.round((base * modifiers.pondCostMult) / 1000) * 1000;
}

export function getEffectiveSpec(kind: DefenceKind, modifiers: SiegeModifiers): number {
  if (kind === 'barrier') return Number((P.barrier_height_m + modifiers.barrierBonusM).toFixed(2));
  if (kind === 'drain') return Number((P.drain_capacity_m3s * modifiers.drainMult).toFixed(2));
  return Number((P.pond_depth_m + modifiers.pondBonusM).toFixed(2));
}

export function pickThreeDraftCards(seed: number, currentIntegrity: number): EngineeringCard[] {
  // Prioritize offering hydro_repair when damaged, while keeping randomness crisp
  const pool = [...ENGINEERING_CARDS];
  let s = (seed * 1664525 + 1013904223) >>> 0;
  for (let i = pool.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, 3);
  if (currentIntegrity <= 78 && !chosen.some((c) => c.id === 'hydro_repair')) {
    const repair = ENGINEERING_CARDS.find((c) => c.id === 'hydro_repair');
    if (repair) chosen[2] = repair;
  }
  return chosen;
}

export function selectCivicLandmarkIndices(world: World): number[] {
  if (world.buildings.length === 0) return [];
  const ranked = world.buildings
    .map((b, idx) => ({ idx, value: b.value, row: b.row, col: b.col }))
    .sort((a, b) => b.value - a.value);
  const picked: number[] = [ranked[0].idx];
  for (const cand of ranked.slice(1)) {
    const first = world.buildings[picked[0]];
    const dist = Math.hypot(cand.row - first.row, cand.col - first.col);
    if (dist >= 7) {
      picked.push(cand.idx);
      break;
    }
  }
  if (picked.length < 2 && ranked.length > 1) {
    picked.push(ranked[1].idx);
  }
  return picked;
}

export function buildSiegeRawMap(
  baseWorld: World,
  defences: Record<string, DefenceKind>,
  modifiers: SiegeModifiers
): RawMap {
  const m: RawMap = {
    ...baseWorld.raw,
    buildings: baseWorld.buildings.map((b) => ({ ...b })),
    barriers: [],
    drains: [],
    ponds: [],
  };
  const hM = getEffectiveSpec('barrier', modifiers);
  const cap = getEffectiveSpec('drain', modifiers);
  const dM = getEffectiveSpec('pond', modifiers);

  for (const [key, kind] of Object.entries(defences)) {
    const [rStr, cStr] = key.split(',');
    const row = Number(rStr);
    const col = Number(cStr);
    if (kind === 'barrier') m.barriers.push({ row, col, height_m: hM });
    else if (kind === 'drain') m.drains.push({ row, col, capacity_m3s: cap });
    else if (kind === 'pond') m.ponds.push({ row, col, depth_m: dM });
  }
  return m;
}

export function findWorstBreachBuilding(
  world: World,
  ev: SerializedEvaluation
): { idx: number; row: number; col: number; loss: number; value: number } | null {
  let bestIdx = -1;
  let bestLoss = 0;
  for (let i = 0; i < world.buildings.length; i++) {
    const loss = ev.perBuilding[i] ?? 0;
    if (loss > bestLoss) {
      bestLoss = loss;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return null;
  const b = world.buildings[bestIdx];
  return { idx: bestIdx, row: b.row, col: b.col, loss: bestLoss, value: b.value };
}

export function loadBestSiegeWave(mapName: MapName): number {
  try {
    const v = localStorage.getItem(`highground_siege_best_${mapName}`);
    const parsed = v ? Number(v) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestSiegeWave(mapName: MapName, waveCleared: number): void {
  try {
    const prev = loadBestSiegeWave(mapName);
    if (waveCleared > prev) {
      localStorage.setItem(`highground_siege_best_${mapName}`, String(waveCleared));
    }
  } catch {
    // Ignore storage quota / private mode
  }
}

export interface SuggestedPlacement {
  row: number;
  col: number;
  kind: DefenceKind;
  reason: string;
}

export function computePeakDepthGrid(ev: SerializedEvaluation, cellCount: number): Float32Array {
  const peak = new Float32Array(cellCount);
  for (let f = 0; f < ev.nFrames; f++) {
    const off = f * cellCount;
    for (let i = 0; i < cellCount; i++) {
      const d = ev.frames[off + i];
      if (d > peak[i]) peak[i] = d;
    }
  }
  return peak;
}

export function countAtRiskHouses(
  world: World,
  peakGrid: Float32Array | null,
  thresholdM = 0.04
): number {
  if (!peakGrid) return 0;
  const { nx } = world.grid;
  let count = 0;
  for (const b of world.buildings) {
    if (peakGrid[b.row * nx + b.col] >= thresholdM) count += 1;
  }
  return count;
}

/**
 * Analyzes real flood simulation depths across the current map and proposes
 * high-impact Barriers (blocking upstream inflow next to flooded homes), Drains
 * (pumping deep road/town pools), and Ponds (trapping runoff in low grass basins).
 */
export function buildSmartRecommendations(
  world: World,
  peakGrid: Float32Array | null,
  existingDefences: Record<string, DefenceKind>,
  landmarkIndices: number[],
  budgetAvailable: number,
  toolCosts: Record<DefenceKind, number>,
  maxItems = 14
): SuggestedPlacement[] {
  if (!peakGrid) return [];
  const { nx, ny } = world.grid;
  const houseSet = new Set(world.buildings.map((b) => `${b.row},${b.col}`));
  const landmarkSet = new Set(landmarkIndices);
  const used = new Set<string>(Object.keys(existingDefences));
  const out: SuggestedPlacement[] = [];
  let remFunds = budgetAvailable;

  const isBuildable = (r: number, c: number) => {
    if (r < 0 || r >= ny || c < 0 || c >= nx) return false;
    const key = `${r},${c}`;
    if (used.has(key) || houseSet.has(key)) return false;
    if (world.surface[r * nx + c] === 'water') return false;
    return true;
  };

  // 1. Sort buildings by flood risk (depth at house * value * landmark boost)
  const riskyBuildings = world.buildings
    .map((b, idx) => {
      const depth = peakGrid[b.row * nx + b.col];
      const lmBoost = landmarkSet.has(idx) ? 2.2 : 1.0;
      return { b, idx, depth, score: depth * b.value * lmBoost };
    })
    .filter((item) => item.depth >= 0.04)
    .sort((a, b) => b.score - a.score);

  // Recommend Barriers on the wettest / upstream adjacent tile for top endangered homes
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const item of riskyBuildings) {
    if (out.length >= maxItems - 3 || remFunds < toolCosts.barrier) break;
    let bestNeighbor: { r: number; c: number; score: number } | null = null;
    for (const [dr, dc] of dirs) {
      const nr = item.b.row + dr;
      const nc = item.b.col + dc;
      if (!isBuildable(nr, nc)) continue;
      const nIdx = nr * nx + nc;
      const nDepth = peakGrid[nIdx];
      // Prefer tiles where water arrives deeply or ground slopes down toward the house
      const slopeTowardHouse = world.terrainZ[nIdx] - world.terrainZ[item.b.row * nx + item.b.col];
      const candidateScore = nDepth * 4 + Math.max(0, slopeTowardHouse);
      if (!bestNeighbor || candidateScore > bestNeighbor.score) {
        bestNeighbor = { r: nr, c: nc, score: candidateScore };
      }
    }
    if (bestNeighbor) {
      const key = `${bestNeighbor.r},${bestNeighbor.c}`;
      used.add(key);
      remFunds -= toolCosts.barrier;
      out.push({
        row: bestNeighbor.r,
        col: bestNeighbor.c,
        kind: 'barrier',
        reason: landmarkSet.has(item.idx)
          ? 'Shield golden Civic Landmark from inflow'
          : 'Block floodwater flowing into house',
      });
    }
  }

  // 2. Recommend Drains / Ponds in the deepest pooling spots near houses
  const poolCandidates: Array<{ r: number; c: number; depth: number; surf: string }> = [];
  for (let r = 1; r < ny - 1; r++) {
    for (let c = 1; c < nx - 1; c++) {
      if (!isBuildable(r, c)) continue;
      const depth = peakGrid[r * nx + c];
      if (depth < 0.14) continue;
      const nearHouse = world.buildings.some((b) => Math.abs(b.row - r) + Math.abs(b.col - c) <= 4);
      if (!nearHouse) continue;
      poolCandidates.push({ r, c, depth, surf: world.surface[r * nx + c] });
    }
  }
  poolCandidates.sort((a, b) => b.depth - a.depth);

  let pondsAdded = 0;
  let drainsAdded = 0;
  for (const cand of poolCandidates) {
    if (out.length >= maxItems) break;
    const key = `${cand.r},${cand.c}`;
    if (used.has(key)) continue;
    // Ensure spacing between drains/ponds so they cover different pockets
    const tooClose = out.some(
      (p) => p.kind !== 'barrier' && Math.abs(p.row - cand.r) + Math.abs(p.col - cand.c) <= 3
    );
    if (tooClose) continue;

    if (cand.surf === 'grass' && pondsAdded < 1 && remFunds >= toolCosts.pond) {
      used.add(key);
      remFunds -= toolCosts.pond;
      pondsAdded += 1;
      out.push({
        row: cand.r,
        col: cand.c,
        kind: 'pond',
        reason: 'Deep low basin — traps heavy pooling water',
      });
    } else if (drainsAdded < 2 && remFunds >= toolCosts.drain) {
      used.add(key);
      remFunds -= toolCosts.drain;
      drainsAdded += 1;
      out.push({
        row: cand.r,
        col: cand.c,
        kind: 'drain',
        reason: 'Flooded pocket — pumps pooling water out',
      });
    }
  }

  return out;
}

export const TOOL_GUIDES: Record<DefenceKind | 'erase' | 'orbit', string> = {
  barrier: 'Barrier: Blocks & diverts flowing water. Place along edges uphill or riverside of houses.',
  drain: 'Drain: Pumps out standing water. Place directly inside flooded red/amber pockets or roads.',
  pond: 'Pond: Excavates a deep basin (-1 m) to trap runoff before it reaches low clusters.',
  erase: 'Erase: Click or drag over placed defences for a full 100% refund.',
  orbit: 'Orbit Camera: Left-drag rotates view · Scroll zooms · Switch back to paint anytime.',
};

export function getTileTacticalHint(
  world: World,
  row: number,
  col: number,
  riskDepthM: number,
  placed: DefenceKind | undefined
): string {
  const { nx } = world.grid;
  const idx = row * nx + col;
  const surf = world.surface[idx];
  if (surf === 'water') return 'River channel — cannot build here; place Barriers along the banks.';
  if (world.buildings.some((b) => b.row === row && b.col === col)) {
    return riskDepthM >= 0.08
      ? `House at risk (${riskDepthM.toFixed(2)} m forecast) — shield adjacent low tiles!`
      : 'House looks relatively high & dry.';
  }
  if (placed) return `${placed.toUpperCase()} active here. Right-click for 100% refund.`;
  if (riskDepthM >= 0.25) {
    return `Heavy pooling (${riskDepthM.toFixed(2)} m) — Drain or Pond strongly advised here.`;
  }
  if (riskDepthM >= 0.08) {
    return `Flood path (${riskDepthM.toFixed(2)} m) — Barrier blocks flow, Drain lowers depth.`;
  }
  return 'High or dry ground — check red/amber tiles to protect flooded pockets.';
}

