import { RAW } from './params';

export type SurfaceClass = 'grass' | 'bare' | 'road' | 'roof' | 'water';
export type DefenceKind = 'barrier' | 'drain' | 'pond';
export type Side = 'N' | 'S' | 'E' | 'W';

export const SIDES: Record<Side, number> = { N: 0, S: 1, E: 2, W: 3 };

export interface Building {
  row: number;
  col: number;
  value: number;
}

export interface RawBarrier {
  row: number;
  col: number;
  height_m: number;
}

export interface RawDrain {
  row: number;
  col: number;
  capacity_m3s: number;
}

export interface RawPond {
  row: number;
  col: number;
  depth_m: number;
}

export interface RawOutflow {
  row: number;
  col: number;
  side: Side;
}

export interface RawRiverInflow {
  cells: [number, number][];
  hydrograph: {
    t_s: number[];
    q_m3s: number[];
  };
}

export interface RawMap {
  name: string;
  seed?: number;
  nx: number;
  ny: number;
  cell_size_m: number;
  elevation_m: number[][];
  surface: SurfaceClass[][];
  buildings: Building[];
  barriers: RawBarrier[];
  drains: RawDrain[];
  ponds: RawPond[];
  outflow: RawOutflow[];
  river_inflow: RawRiverInflow | null;
  budget: number;
}

export interface Grid {
  nx: number;
  ny: number;
  dx: number;
  zb: Float64Array;
  n: Float64Array;
  il: Float64Array;
  cl: Float64Array;
  drain: Float64Array;
  outflow: Uint8Array; // ny * nx * 4
  inflowW: Float64Array;
  inflowT: Float64Array;
  inflowQ: Float64Array;
}

export interface World {
  name: string;
  grid: Grid;
  buildings: Building[];
  budget: number;
  surface: SurfaceClass[];
  terrainZ: Float64Array;
  defences: Record<string, DefenceKind>;
  raw: RawMap;
}

export function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

function finite(x: number, name: string, lo = -Infinity, hi = Infinity): number {
  const v = Number(x);
  if (!Number.isFinite(v) || v < lo || v > hi) {
    throw new Error(`${name} must be finite in [${lo}, ${hi}], got ${x}`);
  }
  return v;
}

export function fromDict(m: RawMap): World {
  const dx = finite(m.cell_size_m, 'cell_size_m', 0);
  const nx = Math.trunc(m.nx);
  const ny = Math.trunc(m.ny);
  if (nx < 1 || ny < 1) {
    throw new Error('nx, ny must be positive');
  }

  const z = new Float64Array(ny * nx);
  if (!Array.isArray(m.elevation_m) || m.elevation_m.length !== ny) {
    throw new Error(`elevation_m must have shape (${ny}, ${nx})`);
  }
  for (let i = 0; i < ny; i++) {
    const row = m.elevation_m[i];
    if (!Array.isArray(row) || row.length !== nx) {
      throw new Error(`elevation_m must have shape (${ny}, ${nx})`);
    }
    for (let j = 0; j < nx; j++) {
      const val = Number(row[j]);
      if (!Number.isFinite(val)) {
        throw new Error(`elevation_m must be finite at ${i},${j}`);
      }
      z[i * nx + j] = val;
    }
  }

  const classes = RAW.surfaces;
  const n = new Float64Array(ny * nx);
  const il = new Float64Array(ny * nx);
  const cl = new Float64Array(ny * nx);
  const surface: SurfaceClass[] = new Array(ny * nx);

  if (!Array.isArray(m.surface) || m.surface.length !== ny) {
    throw new Error(`surface must have shape (${ny}, ${nx})`);
  }
  for (let i = 0; i < ny; i++) {
    const row = m.surface[i];
    if (!Array.isArray(row) || row.length !== nx) {
      throw new Error(`surface must have shape (${ny}, ${nx})`);
    }
    for (let j = 0; j < nx; j++) {
      const s = row[j];
      const c = classes[s];
      if (!c) {
        throw new Error(`unknown surface class ${String(s)} at ${i},${j}`);
      }
      const idx = i * nx + j;
      surface[idx] = s;
      n[idx] = c.manning_n.value;
      il[idx] = c.IL_mm.value;
      cl[idx] = c.CL_mmh.value;
    }
  }

  const taken = new Uint8Array(ny * nx);
  const place = (row: number, col: number, kind: string): [number, number] => {
    const i = Math.trunc(row);
    const j = Math.trunc(col);
    if (i < 0 || i >= ny || j < 0 || j >= nx) {
      throw new Error(`${kind} outside grid at ${i},${j}`);
    }
    const idx = i * nx + j;
    if (taken[idx]) {
      throw new Error(`overlapping occupancy at ${i},${j}`);
    }
    taken[idx] = 1;
    return [i, j];
  };

  const zb = new Float64Array(z);
  const drain = new Float64Array(ny * nx);
  const buildings: Building[] = [];
  const defences: Record<string, DefenceKind> = {};

  for (const b of m.buildings) {
    const [i, j] = place(b.row, b.col, 'building');
    buildings.push({ row: i, col: j, value: finite(b.value, 'building value', 0) });
  }
  for (const b of m.barriers) {
    const [i, j] = place(b.row, b.col, 'barrier');
    defences[cellKey(i, j)] = 'barrier';
    zb[i * nx + j] += finite(b.height_m, 'barrier height_m', 0, 10);
  }
  for (const d of m.drains) {
    const [i, j] = place(d.row, d.col, 'drain');
    defences[cellKey(i, j)] = 'drain';
    drain[i * nx + j] = finite(d.capacity_m3s, 'drain capacity_m3s', 0);
  }
  for (const p of m.ponds) {
    const [i, j] = place(p.row, p.col, 'pond');
    defences[cellKey(i, j)] = 'pond';
    zb[i * nx + j] -= finite(p.depth_m, 'pond depth_m', 0, 10);
  }

  const outflow = new Uint8Array(ny * nx * 4);
  for (const o of m.outflow) {
    const i = Math.trunc(o.row);
    const j = Math.trunc(o.col);
    const side = o.side;
    if (i < 0 || i >= ny || j < 0 || j >= nx || !(side in SIDES)) {
      throw new Error(`bad outflow entry ${JSON.stringify(o)}`);
    }
    const onEdge =
      (side === 'N' && i === 0) ||
      (side === 'S' && i === ny - 1) ||
      (side === 'E' && j === nx - 1) ||
      (side === 'W' && j === 0);
    if (!onEdge) {
      throw new Error(`outflow ${JSON.stringify(o)} is not on the ${side} edge`);
    }
    outflow[(i * nx + j) * 4 + SIDES[side]] = 1;
  }

  const inflowW = new Float64Array(ny * nx);
  let inflowT = new Float64Array(1);
  let inflowQ = new Float64Array(1);
  const r = m.river_inflow;
  if (r) {
    if (!r.cells || r.cells.length === 0) {
      throw new Error('river_inflow needs cells');
    }
    let wSum = 0;
    for (const [i, j] of r.cells) {
      if (i < 0 || i >= ny || j < 0 || j >= nx) {
        throw new Error(`river cell outside grid at ${i},${j}`);
      }
      inflowW[i * nx + j] = 1.0;
      wSum += 1.0;
    }
    for (let k = 0; k < inflowW.length; k++) {
      inflowW[k] /= wSum;
    }
    const ts = r.hydrograph.t_s;
    const qs = r.hydrograph.q_m3s;
    if (!Array.isArray(ts) || !Array.isArray(qs) || ts.length !== qs.length || ts.length < 1) {
      throw new Error('hydrograph t_s and q_m3s must be equal-length 1-D lists');
    }
    inflowT = new Float64Array(ts.length);
    inflowQ = new Float64Array(qs.length);
    for (let k = 0; k < ts.length; k++) {
      const tv = Number(ts[k]);
      const qv = Number(qs[k]);
      if (!Number.isFinite(tv) || !Number.isFinite(qv)) {
        throw new Error('hydrograph values must be finite');
      }
      if (k === 0 && tv < 0) {
        throw new Error('hydrograph t_s must start >= 0');
      }
      if (k > 0 && tv <= inflowT[k - 1]) {
        throw new Error('hydrograph t_s must be strictly increasing');
      }
      if (qv < 0) {
        throw new Error('hydrograph q_m3s must be >= 0');
      }
      inflowT[k] = tv;
      inflowQ[k] = qv;
    }
  }

  return {
    name: m.name,
    grid: {
      nx,
      ny,
      dx,
      zb,
      n,
      il,
      cl,
      drain,
      outflow,
      inflowW,
      inflowT,
      inflowQ,
    },
    buildings,
    budget: finite(m.budget, 'budget', 0),
    surface,
    terrainZ: z,
    defences,
    raw: m,
  };
}
