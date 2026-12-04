import { evaluate } from '../engine/damage';
import { P } from '../engine/params';
import { N_GENES } from '../engine/rain';
import type { World } from '../engine/world';

const PARTICLES = Math.trunc(P.pso_particles);
const W = P.pso_inertia;
const C1 = P.pso_c1;
const C2 = P.pso_c2;
const VMAX = P.pso_vmax;

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SwarmParticleTelemetry {
  colNorm: number;
  rowNorm: number;
  damage: number;
}

export interface SearchProgress {
  evals: number;
  best: number;
  history: number[];
  particles?: SwarmParticleTelemetry[];
  gbestColNorm?: number;
  gbestRowNorm?: number;
}

export interface SearchResult {
  bestGenes: number[];
  bestDamage: number;
  damages: number[];
  runtimeMs: number;
}

function geneCenterToNorm(g: number): number {
  return g * 2 - 0.5;
}

export async function runPsoAsync(
  budget: number,
  seed: number,
  evalBatchFn: (batch: number[][]) => Promise<number[]>,
  onProgress?: (p: SearchProgress) => void,
  shouldStop?: () => boolean
): Promise<SearchResult | null> {
  if (budget < PARTICLES) {
    throw new Error(`budget must be at least the swarm size ${PARTICLES}`);
  }
  const t0 = performance.now();
  const rng = mulberry32(seed + 1337);

  const x: number[][] = Array.from({ length: PARTICLES }, () =>
    Array.from({ length: N_GENES }, () => rng())
  );
  const v: number[][] = Array.from({ length: PARTICLES }, () =>
    new Array<number>(N_GENES).fill(0)
  );

  const damages: number[] = [];
  const bestSoFar: number[] = [];
  let best = -Infinity;
  let bestBatchGenes: number[] | null = null;

  const evalBatch = async (batch: number[][]): Promise<number[]> => {
    const out = await evalBatchFn(batch);
    if (shouldStop?.()) return out;
    const particles: SwarmParticleTelemetry[] = [];
    for (let i = 0; i < out.length; i++) {
      const d = out[i];
      if (d > best) {
        best = d;
        bestBatchGenes = batch[i].slice();
      }
      bestSoFar.push(best);
      damages.push(d);
      particles.push({
        colNorm: geneCenterToNorm(batch[i][12]),
        rowNorm: geneCenterToNorm(batch[i][13]),
        damage: d,
      });
    }
    onProgress?.({
      evals: damages.length,
      best,
      history: bestSoFar.slice(),
      particles,
      gbestColNorm: bestBatchGenes ? geneCenterToNorm(bestBatchGenes[12]) : undefined,
      gbestRowNorm: bestBatchGenes ? geneCenterToNorm(bestBatchGenes[13]) : undefined,
    });
    return out;
  };

  const f = await evalBatch(x);
  if (shouldStop?.()) return null;

  const pbest = x.map((row) => row.slice());
  const pf = f.slice();

  let g = 0;
  for (let i = 1; i < PARTICLES; i++) {
    if (pf[i] > pf[g]) g = i;
  }
  let gbest = pbest[g].slice();
  let gf = pf[g];

  while (budget - damages.length > 0 && !(shouldStop?.() ?? false)) {
    const k = Math.min(PARTICLES, budget - damages.length);
    for (let i = 0; i < PARTICLES; i++) {
      for (let d = 0; d < N_GENES; d++) {
        const r1 = rng();
        const r2 = rng();
        let vi = W * v[i][d] + C1 * r1 * (pbest[i][d] - x[i][d]) + C2 * r2 * (gbest[d] - x[i][d]);
        if (vi > VMAX) vi = VMAX;
        else if (vi < -VMAX) vi = -VMAX;
        const raw = x[i][d] + vi;
        if (raw < 0.0 || raw > 1.0) {
          v[i][d] = 0.0;
          x[i][d] = raw < 0.0 ? 0.0 : 1.0;
        } else {
          v[i][d] = vi;
          x[i][d] = raw;
        }
      }
    }

    const fn = await evalBatch(x.slice(0, k));
    if (shouldStop?.()) return null;

    for (let i = 0; i < k; i++) {
      if (fn[i] > pf[i]) {
        pbest[i] = x[i].slice();
        pf[i] = fn[i];
      }
    }
    let bestIdx = 0;
    for (let i = 1; i < PARTICLES; i++) {
      if (pf[i] > pf[bestIdx]) bestIdx = i;
    }
    if (pf[bestIdx] > gf) {
      gbest = pbest[bestIdx].slice();
      gf = pf[bestIdx];
    }
  }

  if (shouldStop?.()) {
    return null;
  }

  return {
    bestGenes: gbest,
    bestDamage: gf,
    damages,
    runtimeMs: performance.now() - t0,
  };
}

export function runPso(
  world: World,
  budget: number,
  seed: number,
  onProgress?: (p: SearchProgress) => void,
  shouldStop?: () => boolean
): SearchResult | null {
  if (budget < PARTICLES) {
    throw new Error(`budget must be at least the swarm size ${PARTICLES}`);
  }
  const t0 = performance.now();
  const rng = mulberry32(seed + 1337);

  const x: number[][] = Array.from({ length: PARTICLES }, () =>
    Array.from({ length: N_GENES }, () => rng())
  );
  const v: number[][] = Array.from({ length: PARTICLES }, () =>
    new Array<number>(N_GENES).fill(0)
  );

  const damages: number[] = [];
  const bestSoFar: number[] = [];
  let best = -Infinity;
  let bestBatchGenes: number[] | null = null;

  const evalBatch = (batch: number[][]): number[] => {
    const out = new Array<number>(batch.length);
    const particles: SwarmParticleTelemetry[] = [];
    for (let i = 0; i < batch.length; i++) {
      const d = evaluate(world, batch[i]).damage;
      out[i] = d;
      if (d > best) {
        best = d;
        bestBatchGenes = batch[i].slice();
      }
      bestSoFar.push(best);
      damages.push(d);
      particles.push({
        colNorm: geneCenterToNorm(batch[i][12]),
        rowNorm: geneCenterToNorm(batch[i][13]),
        damage: d,
      });
    }
    onProgress?.({
      evals: damages.length,
      best,
      history: bestSoFar.slice(),
      particles,
      gbestColNorm: bestBatchGenes ? geneCenterToNorm(bestBatchGenes[12]) : undefined,
      gbestRowNorm: bestBatchGenes ? geneCenterToNorm(bestBatchGenes[13]) : undefined,
    });
    return out;
  };

  const f = evalBatch(x);
  const pbest = x.map((row) => row.slice());
  const pf = f.slice();

  let g = 0;
  for (let i = 1; i < PARTICLES; i++) {
    if (pf[i] > pf[g]) g = i;
  }
  let gbest = pbest[g].slice();
  let gf = pf[g];

  while (budget - damages.length > 0 && !(shouldStop?.() ?? false)) {
    const k = Math.min(PARTICLES, budget - damages.length);
    for (let i = 0; i < PARTICLES; i++) {
      for (let d = 0; d < N_GENES; d++) {
        const r1 = rng();
        const r2 = rng();
        let vi = W * v[i][d] + C1 * r1 * (pbest[i][d] - x[i][d]) + C2 * r2 * (gbest[d] - x[i][d]);
        if (vi > VMAX) vi = VMAX;
        else if (vi < -VMAX) vi = -VMAX;
        const raw = x[i][d] + vi;
        if (raw < 0.0 || raw > 1.0) {
          v[i][d] = 0.0;
          x[i][d] = raw < 0.0 ? 0.0 : 1.0;
        } else {
          v[i][d] = vi;
          x[i][d] = raw;
        }
      }
    }

    const fn = evalBatch(x.slice(0, k));
    for (let i = 0; i < k; i++) {
      if (fn[i] > pf[i]) {
        pbest[i] = x[i].slice();
        pf[i] = fn[i];
      }
    }
    let bestIdx = 0;
    for (let i = 1; i < PARTICLES; i++) {
      if (pf[i] > pf[bestIdx]) bestIdx = i;
    }
    if (pf[bestIdx] > gf) {
      gbest = pbest[bestIdx].slice();
      gf = pf[bestIdx];
    }
  }

  if (shouldStop?.()) {
    return null;
  }

  return {
    bestGenes: gbest,
    bestDamage: gf,
    damages,
    runtimeMs: performance.now() - t0,
  };
}
