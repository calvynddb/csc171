import { P } from './params';

export const N_GENES = 15; // 12 block weights, footprint cx, cy, width
export const GENOME_VERSION = 2;
export const NB = Math.trunc(P.storm_duration_s / P.rain_block_s); // 12 five-minute blocks

export interface StormStats {
  depth_mm: number;
  cell_max_mmh: number;
  areal_max_mmh: number;
}

export function stats(rain: Float64Array, nb: number, ny: number, nx: number): StormStats {
  const cellCount = ny * nx;
  let totalSum = 0;
  let cellMax = 0;
  let arealMax = 0;

  for (let b = 0; b < nb; b++) {
    let blockSum = 0;
    const offset = b * cellCount;
    for (let idx = 0; idx < cellCount; idx++) {
      const v = rain[offset + idx];
      blockSum += v;
      if (v > cellMax) cellMax = v;
    }
    totalSum += blockSum;
    const blockMean = blockSum / cellCount;
    if (blockMean > arealMax) arealMax = blockMean;
  }

  const overallMean = totalSum / (nb * cellCount);
  return {
    depth_mm: (overallMean * P.storm_duration_s) / 3600.0,
    cell_max_mmh: cellMax,
    areal_max_mmh: arealMax,
  };
}

export function decode(
  genes: ArrayLike<number>,
  nx: number,
  ny: number,
  dx: number
): Float64Array {
  const depth = P.storm_depth_mm;
  const peak = P.storm_peak_mmh;

  const w = new Float64Array(NB);
  let wSum = 0;
  for (let b = 0; b < NB; b++) {
    w[b] = genes[b] + 1e-9;
    wSum += w[b];
  }

  const block = new Float64Array(NB);
  for (let b = 0; b < NB; b++) {
    block[b] = (w[b] / wSum) * depth * NB;
  }

  for (let iter = 0; iter < NB; iter++) {
    let excess = 0;
    let freeSum = 0;
    for (let b = 0; b < NB; b++) {
      if (block[b] > peak) {
        excess += block[b] - peak;
        block[b] = peak;
      } else if (block[b] < peak) {
        freeSum += block[b];
      }
    }
    if (excess <= 0 || freeSum <= 0) {
      break;
    }
    for (let b = 0; b < NB; b++) {
      if (block[b] < peak) {
        block[b] += (excess * block[b]) / freeSum;
      }
    }
  }

  const width = nx * dx;
  const cx = (genes[12] * 2 - 0.5) * width;
  const cy = (genes[13] * 2 - 0.5) * width;
  const sigma = P.sigma_min_m + genes[14] * P.sigma_range_m;
  const denom = 2 * sigma * sigma;

  const cellCount = ny * nx;
  const s = new Float64Array(cellCount);
  let sSum = 0;
  for (let i = 0; i < ny; i++) {
    const yy = (i + 0.5) * dx;
    const dy = yy - cy;
    const dy2 = dy * dy;
    for (let j = 0; j < nx; j++) {
      const xx = (j + 0.5) * dx;
      const dxx = xx - cx;
      const val = Math.exp(-(dxx * dxx + dy2) / denom);
      s[i * nx + j] = val;
      sSum += val;
    }
  }

  const sMean = sSum / cellCount;
  let m = 0;
  for (let idx = 0; idx < cellCount; idx++) {
    s[idx] /= sMean;
    if (s[idx] > m) m = s[idx];
  }

  if (m > P.point_areal_max) {
    const lam = (P.point_areal_max - 1) / (m - 1);
    const oneMinusLam = 1 - lam;
    for (let idx = 0; idx < cellCount; idx++) {
      s[idx] = lam * s[idx] + oneMinusLam;
    }
  }

  const rain = new Float64Array(NB * cellCount);
  for (let b = 0; b < NB; b++) {
    const blk = block[b];
    const offset = b * cellCount;
    for (let idx = 0; idx < cellCount; idx++) {
      rain[offset + idx] = blk * s[idx];
    }
  }
  return rain;
}

export function uniform(nx: number, ny: number): Float64Array {
  const rain = new Float64Array(NB * ny * nx);
  rain.fill(P.storm_depth_mm);
  return rain;
}

export function blockMeans(rain: Float64Array, nb: number, ny: number, nx: number): number[] {
  const cellCount = ny * nx;
  const out: number[] = new Array(nb);
  for (let b = 0; b < nb; b++) {
    let sum = 0;
    const offset = b * cellCount;
    for (let idx = 0; idx < cellCount; idx++) {
      sum += rain[offset + idx];
    }
    out[b] = sum / cellCount;
  }
  return out;
}

export function footprintTotal(rain: Float64Array, nb: number, ny: number, nx: number): Float64Array {
  const cellCount = ny * nx;
  const out = new Float64Array(cellCount);
  for (let b = 0; b < nb; b++) {
    const offset = b * cellCount;
    for (let idx = 0; idx < cellCount; idx++) {
      out[idx] += rain[offset + idx];
    }
  }
  return out;
}
