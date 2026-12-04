import { COST, P } from '../engine/params';
import { blockMeans, NB } from '../engine/rain';
import { fromDict, type DefenceKind, type RawMap, type World } from '../engine/world';
import type { SerializedEvaluation } from '../worker/client';
import type { MapName } from '../game/state';
import {
  buildBedOffset,
  computeCumMaxFrames,
  computeHouseDiffs,
  type ReplayBuilding,
  type ReplayBundle,
  type ReplayDefence,
  type ReplayLayout,
  type SurfaceKind,
} from './schema';

function extractLayoutDefences(world: World): ReplayDefence[] {
  const out: ReplayDefence[] = [];
  for (const [key, kind] of Object.entries(world.defences)) {
    const [rStr, cStr] = key.split(',');
    const row = Number(rStr);
    const col = Number(cStr);
    if (kind === 'barrier') {
      out.push({ kind: 'barriers', row, col, height_m: P.barrier_height_m });
    } else if (kind === 'drain') {
      out.push({ kind: 'drains', row, col, capacity_m3s: P.drain_capacity_m3s });
    } else if (kind === 'pond') {
      out.push({ kind: 'ponds', row, col, depth_m: P.pond_depth_m });
    }
  }
  return out;
}

function toReplayLayout(
  id: string,
  label: string,
  world: World,
  ev: SerializedEvaluation,
  totalValue: number
): ReplayLayout {
  const { nx, ny } = world.grid;
  const cellCount = nx * ny;
  const defences = extractLayoutDefences(world);
  const terrain = new Float32Array(world.terrainZ);
  const { bedOffsetM, defenceMap } = buildBedOffset(terrain, defences, nx, ny);
  const frameTimesS: number[] = [];
  for (let f = 0; f < ev.nFrames; f++) {
    frameTimesS.push(f * P.frame_interval_s);
  }
  const depthCopy = new Float32Array(ev.frames);
  return {
    id,
    label,
    defences,
    bedOffsetM,
    defenceMap,
    frames: ev.nFrames,
    depth: depthCopy,
    cumMax: computeCumMaxFrames(depthCopy, ev.nFrames, cellCount),
    frameTimesS,
    houseLoss: [...ev.perBuilding],
    totalLoss: ev.damage,
    totalLossPct: totalValue > 0 ? (100 * ev.damage) / totalValue : 0,
    affected: ev.affected,
  };
}

export function buildReplayBundleFromEvaluations(opts: {
  mapName: string;
  sourceLabel: string;
  worldA: World;
  evA: SerializedEvaluation;
  labelA: string;
  worldB: World;
  evB: SerializedEvaluation;
  labelB: string;
}): ReplayBundle {
  const { worldA, evA, worldB, evB } = opts;
  const { nx, ny, dx } = worldA.grid;
  const cellCount = nx * ny;

  const buildings: ReplayBuilding[] = worldA.buildings.map((b, idx) => ({
    id: idx,
    row: b.row,
    col: b.col,
    value: b.value,
  }));
  const totalValue = buildings.reduce((acc, b) => acc + b.value, 0);

  const terrainElevationM = new Float32Array(worldA.terrainZ);
  const surface = worldA.surface.map((s) => s as SurfaceKind);

  const blockMeanMmh = blockMeans(evA.rain, NB, ny, nx);
  const footprint = new Float32Array(cellCount);
  const secPerBlock = P.rain_block_s;
  for (let b = 0; b < NB; b++) {
    const off = b * cellCount;
    for (let idx = 0; idx < cellCount; idx++) {
      footprint[idx] += (evA.rain[off + idx] * secPerBlock) / 3600;
    }
  }

  const layoutA = toReplayLayout('A', opts.labelA, worldA, evA, totalValue);
  const layoutB = toReplayLayout('B', opts.labelB, worldB, evB, totalValue);

  return {
    sourceKind: 'simulation',
    sourceLabel: opts.sourceLabel,
    mapName: opts.mapName,
    nx,
    ny,
    metresPerTile: dx,
    terrainElevationM,
    surface,
    buildings,
    storm: {
      blockMeanMmh,
      footprint,
      blockS: P.rain_block_s,
    },
    layoutA,
    layoutB,
    houseDiffs: computeHouseDiffs(buildings, layoutA, layoutB),
  };
}

/**
 * Generates an engineered sample defence ring/intercept layout on a built-in map
 * strictly respecting surface constraints and budget so players can compare
 * Undefended (A) vs Sample Defences (B) immediately without leaving the 3D viewer.
 */
export function buildSampleDefendedRawMap(baseRaw: RawMap, mapName: MapName): RawMap {
  const baseWorld = fromDict(baseRaw);
  const { nx, ny } = baseWorld.grid;
  const occupied = new Set<string>(baseWorld.buildings.map((b) => `${b.row},${b.col}`));
  const barriers: RawMap['barriers'] = [];
  const drains: RawMap['drains'] = [];
  const ponds: RawMap['ponds'] = [];

  let remaining = baseWorld.budget;
  const tryPlace = (kind: DefenceKind, row: number, col: number) => {
    if (row < 1 || row >= ny - 1 || col < 1 || col >= nx - 1) return;
    const key = `${row},${col}`;
    if (occupied.has(key)) return;
    if (baseWorld.surface[row * nx + col] === 'water') return;
    if (remaining < COST[kind]) return;
    occupied.add(key);
    remaining -= COST[kind];
    if (kind === 'barrier') barriers.push({ row, col, height_m: P.barrier_height_m });
    else if (kind === 'drain') drains.push({ row, col, capacity_m3s: P.drain_capacity_m3s });
    else ponds.push({ row, col, depth_m: P.pond_depth_m });
  };

  if (mapName === 'riverside') {
    // Intercept floodwall along the northern river bend + drains in town core
    for (let c = 8; c <= 29; c++) tryPlace('barrier', 12, c);
    for (let r = 13; r <= 20; r++) tryPlace('barrier', r, 9);
    for (const [r, c] of [
      [15, 16],
      [16, 20],
      [18, 23],
      [20, 17],
    ]) {
      tryPlace('drain', r, c);
    }
    tryPlace('pond', 14, 13);
    tryPlace('pond', 14, 24);
  } else if (mapName === 'basin') {
    // Ring embankment & detention ponds around low central settlement
    for (let c = 11; c <= 28; c++) tryPlace('barrier', 11, c);
    for (let r = 12; r <= 24; r++) {
      tryPlace('barrier', r, 11);
      tryPlace('barrier', r, 28);
    }
    for (const [r, c] of [
      [15, 15],
      [17, 22],
      [21, 18],
    ]) {
      tryPlace('drain', r, c);
    }
    tryPlace('pond', 13, 14);
    tryPlace('pond', 13, 25);
  } else if (mapName === 'slope') {
    // Upslope diversion terraces & drainage channels
    for (let c = 8; c <= 31; c++) tryPlace('barrier', 10, c);
    for (let c = 10; c <= 29; c++) tryPlace('barrier', 16, c);
    for (const [r, c] of [
      [13, 15],
      [13, 24],
      [19, 19],
    ]) {
      tryPlace('drain', r, c);
    }
    tryPlace('pond', 11, 12);
    tryPlace('pond', 11, 27);
  } else {
    // Flat: perimeter curb barriers & interior drainage grid
    for (let c = 10; c <= 28; c++) {
      tryPlace('barrier', 11, c);
      tryPlace('barrier', 27, c);
    }
    for (const [r, c] of [
      [15, 16],
      [19, 22],
      [23, 17],
      [20, 14],
    ]) {
      tryPlace('drain', r, c);
    }
    tryPlace('pond', 14, 24);
    tryPlace('pond', 24, 24);
  }

  return {
    ...baseRaw,
    barriers,
    drains,
    ponds,
  };
}

/**
 * Concentrated storm genome targeting the settlement centroid (exact N_GENES = 15 layout:
 * 12 x 5-min block weights + cxGene + cyGene + sigmaGene) so A/B differences show vividly on built-in maps.
 */
export function buildTargetedStormGenes(world: World): number[] {
  const { nx, ny } = world.grid;
  let meanR = ny / 2;
  let meanC = nx / 2;
  if (world.buildings.length > 0) {
    meanR = world.buildings.reduce((s, b) => s + b.row, 0) / world.buildings.length;
    meanC = world.buildings.reduce((s, b) => s + b.col, 0) / world.buildings.length;
  }
  const normX = Math.min(0.88, Math.max(0.12, (meanC + 0.5) / nx));
  const normY = Math.min(0.88, Math.max(0.12, (meanR + 0.5) / ny));
  // Invert rain.decode(): norm = gene * 2 - 0.5  =>  gene = (norm + 0.5) / 2
  const cxGene = Math.min(1, Math.max(0, (normX + 0.5) / 2));
  const cyGene = Math.min(1, Math.max(0, (normY + 0.5) / 2));
  const sigmaGene = 0.34;

  // Temporal shape skewed into mid-storm burst (12 x 5-min blocks)
  const w = [0.38, 0.65, 0.98, 1.32, 1.62, 1.50, 1.18, 0.85, 0.52, 0.32, 0.20, 0.12];
  return [...w, cxGene, cyGene, sigmaGene];
}

