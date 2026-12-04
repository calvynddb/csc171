export type SurfaceKind = 'grass' | 'bare' | 'road' | 'roof' | 'water';

export interface ReplayBuilding {
  id: number;
  row: number;
  col: number;
  value: number;
}

export interface ReplayDefence {
  kind: 'barriers' | 'drains' | 'ponds';
  row: number;
  col: number;
  height_m?: number;
  capacity_m3s?: number;
  depth_m?: number;
}

export interface ReplayLayout {
  id: string;
  label: string;
  defences: ReplayDefence[];
  bedOffsetM: Float32Array; // terrain_elevation_m + barrier_height - pond_depth
  defenceMap: Map<number, ReplayDefence>; // key = row * nx + col
  frames: number;
  depth: Float32Array; // [frames * ny * nx], row-major (f * ny + r) * nx + c
  cumMax: Float32Array; // running max depth per frame for M toggle
  frameTimesS: number[];
  houseLoss: number[]; // verbatim from replay.json or internal 10s engine evaluation
  totalLoss: number;
  totalLossPct: number;
  affected: number;
  steps?: number;
  maxDtS?: number;
  balanceRelError?: number;
}

export interface ReplayBundle {
  sourceKind: 'uploaded' | 'simulation';
  sourceLabel: string;
  mapName: string;
  nx: number;
  ny: number;
  metresPerTile: number;
  terrainElevationM: Float32Array;
  surface: SurfaceKind[];
  buildings: ReplayBuilding[];
  storm: {
    blockMeanMmh: number[]; // 12 blocks (60 min)
    footprint: Float32Array; // [ny * nx] total mm
    blockS: number;
    stats?: Record<string, number>;
  };
  layoutA: ReplayLayout;
  layoutB: ReplayLayout;
  houseDiffs: Array<{
    buildingId: number;
    row: number;
    col: number;
    value: number;
    lossA: number;
    lossB: number;
    deltaBMinusA: number;
    differs: boolean;
  }>;
}

export class ReplaySchemaError extends Error {
  readonly missingOrInvalid: string[];

  constructor(issues: string[]) {
    super(issues.join('\n'));
    this.name = 'ReplaySchemaError';
    this.missingOrInvalid = issues;
  }
}

export function buildBedOffset(
  terrain: Float32Array,
  defences: ReplayDefence[],
  nx: number,
  ny: number
): { bedOffsetM: Float32Array; defenceMap: Map<number, ReplayDefence> } {
  const bed = new Float32Array(terrain);
  const defenceMap = new Map<number, ReplayDefence>();
  for (const d of defences) {
    if (d.row < 0 || d.row >= ny || d.col < 0 || d.col >= nx) continue;
    const idx = d.row * nx + d.col;
    defenceMap.set(idx, d);
    if (d.kind === 'barriers' && typeof d.height_m === 'number') {
      bed[idx] += d.height_m;
    } else if (d.kind === 'ponds' && typeof d.depth_m === 'number') {
      bed[idx] -= d.depth_m;
    }
  }
  return { bedOffsetM: bed, defenceMap };
}

export function computeCumMaxFrames(
  depth: Float32Array,
  frames: number,
  cellCount: number
): Float32Array {
  const out = new Float32Array(frames * cellCount);
  if (frames === 0) return out;
  out.set(depth.subarray(0, cellCount), 0);
  for (let f = 1; f < frames; f++) {
    const prev = (f - 1) * cellCount;
    const cur = f * cellCount;
    for (let idx = 0; idx < cellCount; idx++) {
      const a = out[prev + idx];
      const b = depth[cur + idx];
      out[cur + idx] = a > b ? a : b;
    }
  }
  return out;
}

export function computeHouseDiffs(
  buildings: ReplayBuilding[],
  layoutA: ReplayLayout,
  layoutB: ReplayLayout
): ReplayBundle['houseDiffs'] {
  return buildings.map((b) => {
    const lossA = layoutA.houseLoss[b.id] ?? 0;
    const lossB = layoutB.houseLoss[b.id] ?? 0;
    const delta = lossB - lossA;
    return {
      buildingId: b.id,
      row: b.row,
      col: b.col,
      value: b.value,
      lossA,
      lossB,
      deltaBMinusA: delta,
      differs: Math.abs(delta) > 1e-3,
    };
  });
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function baseName(pathStr: string): string {
  const parts = pathStr.split(/[/\\]/);
  return parts[parts.length - 1] ?? pathStr;
}

function findBinBuffer(
  depthFile: string,
  filesByName: Map<string, ArrayBuffer>
): ArrayBuffer | undefined {
  if (filesByName.has(depthFile)) return filesByName.get(depthFile);
  const short = baseName(depthFile);
  for (const [k, buf] of filesByName.entries()) {
    if (k === short || baseName(k) === short) return buf;
  }
  return undefined;
}

export function parseSchemaV1Replay(
  jsonText: string,
  binFiles: Map<string, ArrayBuffer>,
  sourceLabel = 'Uploaded replay'
): ReplayBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new ReplaySchemaError([
      `Invalid JSON in replay manifest: ${err instanceof Error ? err.message : String(err)}`,
    ]);
  }

  const root = asRecord(parsed);
  if (!root) {
    throw new ReplaySchemaError(['Replay manifest root must be a JSON object.']);
  }

  const issues: string[] = [];

  if (root.schema_version !== 1) {
    issues.push(
      root.schema_version === undefined
        ? 'Missing required field: schema_version (expected 1)'
        : `Unsupported schema_version: ${String(root.schema_version)} (expected 1)`
    );
  }

  const grid = asRecord(root.grid);
  const nx = typeof grid?.nx === 'number' ? grid.nx : NaN;
  const ny = typeof grid?.ny === 'number' ? grid.ny : NaN;
  const metresPerTile =
    typeof grid?.metres_per_tile === 'number' ? grid.metres_per_tile : NaN;

  if (!grid) issues.push('Missing required field: grid');
  if (!Number.isInteger(nx) || nx <= 0) issues.push('Missing or invalid field: grid.nx');
  if (!Number.isInteger(ny) || ny <= 0) issues.push('Missing or invalid field: grid.ny');
  if (!Number.isFinite(metresPerTile) || metresPerTile <= 0) {
    issues.push('Missing or invalid field: grid.metres_per_tile');
  }

  const elevRaw = root.terrain_elevation_m;
  if (!Array.isArray(elevRaw)) {
    issues.push('Missing required field: terrain_elevation_m');
  }

  const surfRaw = root.surface;
  if (!Array.isArray(surfRaw)) {
    issues.push('Missing required field: surface');
  }

  const bldRaw = root.buildings;
  if (!Array.isArray(bldRaw)) {
    issues.push('Missing required field: buildings');
  }

  const stormRaw = asRecord(root.storm);
  if (!stormRaw) {
    issues.push('Missing required field: storm');
  } else {
    if (!Array.isArray(stormRaw.block_mean_mmh) || stormRaw.block_mean_mmh.length === 0) {
      issues.push('Missing required field: storm.block_mean_mmh');
    }
    if (!Array.isArray(stormRaw.footprint)) {
      issues.push('Missing required field: storm.footprint');
    }
  }

  const layoutsRaw = root.layouts;
  if (!Array.isArray(layoutsRaw) || layoutsRaw.length === 0) {
    issues.push('Missing required field: layouts (must contain at least 1 layout, 2 for A/B compare)');
  }

  if (issues.length > 0) {
    throw new ReplaySchemaError(issues);
  }

  const cellCount = nx * ny;
  const terrainElevationM = new Float32Array(cellCount);
  const elevMatrix = elevRaw as unknown[];
  if (elevMatrix.length !== ny) {
    issues.push(`terrain_elevation_m row count (${elevMatrix.length}) does not match grid.ny (${ny})`);
  } else {
    for (let r = 0; r < ny; r++) {
      const row = elevMatrix[r];
      if (!Array.isArray(row) || row.length !== nx) {
        issues.push(`terrain_elevation_m[${r}] length does not match grid.nx (${nx})`);
        break;
      }
      for (let c = 0; c < nx; c++) {
        const v = Number(row[c]);
        if (!Number.isFinite(v)) {
          issues.push(`terrain_elevation_m[${r}][${c}] is not a finite number`);
          break;
        }
        terrainElevationM[r * nx + c] = v;
      }
    }
  }

  const surface: SurfaceKind[] = new Array(cellCount);
  const surfMatrix = surfRaw as unknown[];
  if (surfMatrix.length !== ny) {
    issues.push(`surface row count (${surfMatrix.length}) does not match grid.ny (${ny})`);
  } else {
    for (let r = 0; r < ny; r++) {
      const row = surfMatrix[r];
      if (!Array.isArray(row) || row.length !== nx) {
        issues.push(`surface[${r}] length does not match grid.nx (${nx})`);
        break;
      }
      for (let c = 0; c < nx; c++) {
        const s = String(row[c]) as SurfaceKind;
        surface[r * nx + c] =
          s === 'grass' || s === 'bare' || s === 'road' || s === 'roof' || s === 'water'
            ? s
            : 'grass';
      }
    }
  }

  const buildings: ReplayBuilding[] = [];
  (bldRaw as unknown[]).forEach((item, idx) => {
    const rec = asRecord(item);
    if (!rec) {
      issues.push(`buildings[${idx}] must be an object`);
      return;
    }
    const id = typeof rec.id === 'number' ? rec.id : NaN;
    const row = typeof rec.row === 'number' ? rec.row : NaN;
    const col = typeof rec.col === 'number' ? rec.col : NaN;
    const value = typeof rec.value === 'number' ? rec.value : NaN;
    if (!Number.isInteger(id) || !Number.isInteger(row) || !Number.isInteger(col) || !Number.isFinite(value)) {
      issues.push(`buildings[${idx}] missing required fields (id, row, col, value)`);
      return;
    }
    buildings.push({ id, row, col, value });
  });

  const blockMeanMmh = (stormRaw!.block_mean_mmh as unknown[]).map((v) => Number(v));
  const footprint = new Float32Array(cellCount);
  const fpMatrix = stormRaw!.footprint as unknown[];
  if (fpMatrix.length !== ny) {
    issues.push(`storm.footprint row count (${fpMatrix.length}) does not match grid.ny (${ny})`);
  } else {
    for (let r = 0; r < ny; r++) {
      const row = fpMatrix[r];
      if (!Array.isArray(row) || row.length !== nx) {
        issues.push(`storm.footprint[${r}] length does not match grid.nx (${nx})`);
        break;
      }
      for (let c = 0; c < nx; c++) {
        footprint[r * nx + c] = Number(row[c]) || 0;
      }
    }
  }

  const parsedLayouts: ReplayLayout[] = [];
  (layoutsRaw as unknown[]).forEach((rawLay, lIdx) => {
    const rec = asRecord(rawLay);
    if (!rec) {
      issues.push(`layouts[${lIdx}] must be an object`);
      return;
    }
    const id = typeof rec.id === 'string' && rec.id ? rec.id : '';
    if (!id) issues.push(`layouts[${lIdx}] missing required field: id`);

    const depthFile = typeof rec.depth_file === 'string' ? rec.depth_file : '';
    if (!depthFile) issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: depth_file`);

    const shape = Array.isArray(rec.depth_shape) ? rec.depth_shape.map(Number) : null;
    if (!shape || shape.length !== 3 || shape[1] !== ny || shape[2] !== nx || shape[0] <= 0) {
      issues.push(
        `layouts[${lIdx}] (${id || '?'}) missing or invalid depth_shape (expected [frames, ${ny}, ${nx}])`
      );
    }

    if (rec.depth_dtype !== 'float32') {
      issues.push(
        `layouts[${lIdx}] (${id || '?'}) invalid depth_dtype: ${String(rec.depth_dtype)} (expected "float32")`
      );
    }

    if (!Array.isArray(rec.frame_times_s)) {
      issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: frame_times_s`);
    } else if (shape && rec.frame_times_s.length !== shape[0]) {
      issues.push(
        `layouts[${lIdx}] (${id || '?'}) frame_times_s length (${rec.frame_times_s.length}) does not match depth_shape[0] (${shape[0]})`
      );
    }

    if (!Array.isArray(rec.house_loss)) {
      issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: house_loss`);
    } else if (rec.house_loss.length < buildings.length) {
      issues.push(
        `layouts[${lIdx}] (${id || '?'}) house_loss length (${rec.house_loss.length}) shorter than buildings (${buildings.length})`
      );
    }

    if (typeof rec.total_loss !== 'number') {
      issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: total_loss`);
    }
    if (typeof rec.total_loss_pct !== 'number') {
      issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: total_loss_pct`);
    }
    if (typeof rec.affected !== 'number') {
      issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: affected`);
    }
    if (!Array.isArray(rec.defences)) {
      issues.push(`layouts[${lIdx}] (${id || '?'}) missing required field: defences`);
    }

    let depth = new Float32Array(0);
    if (depthFile && shape && shape.length === 3 && shape[0] > 0) {
      const buf = findBinBuffer(depthFile, binFiles);
      const expectedFloats = shape[0] * ny * nx;
      const expectedBytes = expectedFloats * 4;
      if (!buf) {
        issues.push(`Missing binary depth file for layout "${id || lIdx}": ${depthFile}`);
      } else if (buf.byteLength !== expectedBytes) {
        issues.push(
          `Binary depth size mismatch for ${depthFile}: expected ${expectedBytes} bytes ([${shape.join(', ')}] float32), got ${buf.byteLength} bytes`
        );
      } else {
        // Explicit little-endian Float32 decode so host endianness never corrupts depth[(f * ny + r) * nx + c]
        const dv = new DataView(buf);
        depth = new Float32Array(expectedFloats);
        for (let k = 0; k < expectedFloats; k++) {
          depth[k] = dv.getFloat32(k * 4, true);
        }
      }
    }

    if (issues.length > 0) return;

    const defences: ReplayDefence[] = (rec.defences as unknown[]).map((dItem, dIdx) => {
      const dr = asRecord(dItem);
      if (!dr) {
        issues.push(`layouts[${lIdx}].defences[${dIdx}] must be an object`);
        return { kind: 'barriers', row: 0, col: 0 };
      }
      const kind = String(dr.kind) as ReplayDefence['kind'];
      if (kind !== 'barriers' && kind !== 'drains' && kind !== 'ponds') {
        issues.push(`layouts[${lIdx}].defences[${dIdx}] unknown kind: ${String(dr.kind)}`);
      }
      return {
        kind: kind === 'drains' || kind === 'ponds' ? kind : 'barriers',
        row: Number(dr.row),
        col: Number(dr.col),
        height_m: typeof dr.height_m === 'number' ? dr.height_m : undefined,
        capacity_m3s: typeof dr.capacity_m3s === 'number' ? dr.capacity_m3s : undefined,
        depth_m: typeof dr.depth_m === 'number' ? dr.depth_m : undefined,
      };
    });

    const frames = shape![0];
    const { bedOffsetM, defenceMap } = buildBedOffset(terrainElevationM, defences, nx, ny);
    parsedLayouts.push({
      id,
      label: `Layout ${id}`,
      defences,
      bedOffsetM,
      defenceMap,
      frames,
      depth,
      cumMax: computeCumMaxFrames(depth, frames, cellCount),
      frameTimesS: (rec.frame_times_s as unknown[]).map(Number),
      houseLoss: (rec.house_loss as unknown[]).map(Number),
      totalLoss: Number(rec.total_loss),
      totalLossPct: Number(rec.total_loss_pct),
      affected: Number(rec.affected),
      steps: typeof rec.steps === 'number' ? rec.steps : undefined,
      maxDtS: typeof rec.max_dt_s === 'number' ? rec.max_dt_s : undefined,
      balanceRelError:
        typeof rec.balance_rel_error === 'number' ? rec.balance_rel_error : undefined,
    });
  });

  if (issues.length > 0) {
    throw new ReplaySchemaError(issues);
  }

  const layoutA = parsedLayouts[0];
  const layoutB = parsedLayouts[1] ?? parsedLayouts[0];

  const statsOut: Record<string, number> = {};
  const rawStats = asRecord(stormRaw!.stats);
  if (rawStats) {
    for (const [k, v] of Object.entries(rawStats)) {
      if (typeof v === 'number') statsOut[k] = v;
    }
  }

  return {
    sourceKind: 'uploaded',
    sourceLabel,
    mapName: typeof root.map === 'string' ? root.map : 'Uploaded map',
    nx,
    ny,
    metresPerTile,
    terrainElevationM,
    surface,
    buildings,
    storm: {
      blockMeanMmh,
      footprint,
      blockS: typeof stormRaw!.block_s === 'number' ? stormRaw!.block_s : 300,
      stats: Object.keys(statsOut).length > 0 ? statsOut : undefined,
    },
    layoutA,
    layoutB,
    houseDiffs: computeHouseDiffs(buildings, layoutA, layoutB),
  };
}
