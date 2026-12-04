import { CURVE, P } from './params';
import * as rain from './rain';
import * as sim from './sim';
import type { World } from './world';

export interface Evaluation {
  damage: number;
  perBuilding: Float64Array;
  depth: Float64Array;
  affected: number;
  result: sim.SimResult;
  rain: Float64Array;
}

export function interpCurve(x: number, xs: number[], ys: number[]): number {
  if (x <= xs[0]) return ys[0];
  for (let k = 1; k < xs.length; k++) {
    if (x <= xs[k]) {
      return ys[k - 1] + ((ys[k] - ys[k - 1]) * (x - xs[k - 1])) / (xs[k] - xs[k - 1]);
    }
  }
  return ys[ys.length - 1];
}

export interface EvaluateOptions {
  record?: boolean;
  alpha?: number;
  t_end?: number;
  dt_cap?: number;
}

export function evaluate(
  world: World,
  genes: number[] | Float64Array | null = null,
  opts: EvaluateOptions = {}
): Evaluation {
  const { nx, ny, dx } = world.grid;
  const rn = genes === null ? rain.uniform(nx, ny) : rain.decode(genes, nx, ny, dx);
  const track = new Uint8Array(ny * nx);
  for (const b of world.buildings) {
    track[b.row * nx + b.col] = 1;
  }

  const res = sim.simulate(world.grid, rn, {
    t_end: opts.t_end ?? P.challenge_sim_s,
    alpha: opts.alpha,
    dt_cap: opts.dt_cap,
    record: opts.record ?? false,
    track,
  });

  const m = world.buildings.length;
  const depth = new Float64Array(m);
  const perBuilding = new Float64Array(m);
  let totalDamage = 0;
  let affected = 0;

  for (let k = 0; k < m; k++) {
    const b = world.buildings[k];
    const d = res.maxma[b.row * nx + b.col];
    depth[k] = d;
    const loss = interpCurve(d, CURVE.depth_m, CURVE.fraction) * b.value;
    perBuilding[k] = loss;
    totalDamage += loss;
    if (loss > 0.05 * b.value) {
      affected += 1;
    }
  }

  return {
    damage: totalDamage,
    perBuilding,
    depth,
    affected,
    result: res,
    rain: rn,
  };
}
