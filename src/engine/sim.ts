import { P } from './params';
import { NB } from './rain';
import type { Grid } from './world';

const DI = [-1, 1, 0, 0];
const DJ = [0, 0, 1, -1];

export interface WaterBalance {
  rain: number;
  inflow: number;
  stored: number;
  infiltrated: number;
  drained: number;
  out: number;
  error: number;
  rel_error: number;
}

export interface SimResult {
  h: Float64Array;
  maxma: Float64Array;
  frames: Float32Array;
  nFrames: number;
  balance: WaterBalance;
  steps: number;
  max_dt: number;
}

function interp(ts: Float64Array, qs: Float64Array, t: number): number {
  if (t <= ts[0]) {
    return qs[0];
  }
  for (let k = 1; k < ts.length; k++) {
    if (t <= ts[k]) {
      return qs[k - 1] + ((qs[k] - qs[k - 1]) * (t - ts[k - 1])) / (ts[k] - ts[k - 1]);
    }
  }
  return qs[qs.length - 1];
}

export interface SimulateOptions {
  h0?: Float64Array;
  t_end?: number;
  alpha?: number;
  dt_cap?: number;
  record?: boolean;
  check?: boolean;
  track?: Uint8Array;
}

export function simulate(grid: Grid, rain: Float64Array, opts: SimulateOptions = {}): SimResult {
  const { nx, ny, dx, zb, n, il, cl, drain, outflow, inflowW, inflowT, inflowQ } = grid;
  const cellCount = ny * nx;
  const nb = NB;

  const ma_s = Math.trunc(P.ma_sample_s);
  const window_s = Math.trunc(P.moving_average_window_s);
  const ma_n = Math.trunc(window_s / ma_s);
  const t_end = opts.t_end ?? P.sim_duration_s;
  const alpha = opts.alpha ?? P.alpha;
  const dt_cap = opts.dt_cap ?? P.dt_cap_s;
  const block_s = P.rain_block_s;
  const rain_dt_m = P.rain_dt_depth_m;
  const g = P.g;
  const hthr = P.h_f_threshold_m;
  const slope_min = P.outflow_slope_min;
  const frame_s = Math.trunc(P.frame_interval_s);
  const record = Boolean(opts.record);
  const check = opts.check ?? true;

  const track = opts.track ?? new Uint8Array(cellCount).fill(1);
  const h = opts.h0 ? new Float64Array(opts.h0) : new Float64Array(cellCount);
  const nFrames = record ? Math.trunc(t_end) / frame_s + 1 : 1;
  const frames = new Float32Array(nFrames * cellCount);

  const A = dx * dx;
  const ilr = new Float64Array(il);
  const qxStride = nx + 1;
  const qx = new Float64Array(ny * qxStride);
  const qy = new Float64Array((ny + 1) * nx);
  const out = new Float64Array(cellCount);
  const phi = new Float64Array(cellCount).fill(1.0);
  const ringStride = ma_n + 1;
  const ring = new Float64Array(ringStride * cellCount);
  const cum = new Float64Array(cellCount);
  const maxma = new Float64Array(cellCount);

  // Precompute static face properties and sparse lists for inner-loop speed
  const trackIdxList: number[] = [];
  const inflowCells: Array<{ idx: number; wOverA: number }> = [];
  const drainCells: Array<{ idx: number; cap: number }> = [];
  const outflowFaces: Array<{ idx: number; s: number; qIdx: number; sign: number; sqrtSlOverN: number }> = [];

  for (let i = 0; i < ny; i++) {
    for (let j = 0; j < nx; j++) {
      const idx = i * nx + j;
      if (track[idx]) trackIdxList.push(idx);
      if (inflowW[idx] > 0.0) inflowCells.push({ idx, wOverA: inflowW[idx] / A });
      if (drain[idx] > 0.0) drainCells.push({ idx, cap: drain[idx] });
      const outBase = idx * 4;
      for (let s = 0; s < 4; s++) {
        if (!outflow[outBase + s]) continue;
        const pi = i - DI[s];
        const pj = j - DJ[s];
        let drop = 0.0;
        if (pi >= 0 && pi < ny && pj >= 0 && pj < nx) {
          drop = zb[pi * nx + pj] - zb[idx];
        }
        const sl = Math.max(drop / dx, slope_min);
        const sqrtSlOverN = Math.sqrt(sl) / n[idx];
        let qIdx = 0;
        let sign = 1;
        if (s === 0) {
          qIdx = idx;
          sign = -1;
        } else if (s === 1) {
          qIdx = (i + 1) * nx + j;
          sign = 1;
        } else if (s === 2) {
          qIdx = i * qxStride + j + 1;
          sign = 1;
        } else {
          qIdx = i * qxStride + j;
          sign = -1;
        }
        outflowFaces.push({ idx, s, qIdx, sign, sqrtSlOverN });
      }
    }
  }
  const trackIdxArr = new Int32Array(trackIdxList);

  const qxCount = ny * (nx - 1);
  const qxNf2 = new Float64Array(qxCount);
  const qxMaxZ = new Float64Array(qxCount);
  for (let i = 0; i < ny; i++) {
    const rowOff = i * nx;
    const fOff = i * (nx - 1);
    for (let k = 1; k < nx; k++) {
      const l = rowOff + k - 1;
      const r = rowOff + k;
      const nf = 0.5 * (n[l] + n[r]);
      qxNf2[fOff + k - 1] = nf * nf;
      qxMaxZ[fOff + k - 1] = zb[l] > zb[r] ? zb[l] : zb[r];
    }
  }

  const qyCount = (ny - 1) * nx;
  const qyNf2 = new Float64Array(qyCount);
  const qyMaxZ = new Float64Array(qyCount);
  for (let k = 1; k < ny; k++) {
    const topOff = (k - 1) * nx;
    const botOff = k * nx;
    for (let j = 0; j < nx; j++) {
      const tIdx = topOff + j;
      const bIdx = botOff + j;
      const nf = 0.5 * (n[tIdx] + n[bIdx]);
      qyNf2[topOff + j] = nf * nf;
      qyMaxZ[topOff + j] = zb[tIdx] > zb[bIdx] ? zb[tIdx] : zb[bIdx];
    }
  }

  let totRain = 0.0;
  let totInflow = 0.0;
  let totInfiltrated = 0.0;
  let totDrained = 0.0;
  let totOut = 0.0;

  let s0 = 0.0;
  for (let idx = 0; idx < cellCount; idx++) {
    s0 += h[idx] * A;
  }

  let t = 0.0;
  let ks = 0;
  let nsteps = 0;
  let max_dt = 0.0;

  const inv36e5 = 1.0 / 3.6e6;
  const inv3600e3 = 1e-3 / 3600.0;
  const gOverDx = g / dx;

  while (true) {
    while (ks * ma_s <= t) {
      const ringCurOff = (ks % ringStride) * cellCount;
      const ringOldOff = ((ks + 1) % ringStride) * cellCount;
      for (let ti = 0; ti < trackIdxArr.length; ti++) {
        const idx = trackIdxArr[ti];
        const cVal = cum[idx] + h[idx];
        cum[idx] = cVal;
        ring[ringCurOff + idx] = cVal;
        const ma = (cVal - ring[ringOldOff + idx]) / ma_n;
        if (ma > maxma[idx]) {
          maxma[idx] = ma;
        }
      }
      if (record && (ks * ma_s) % frame_s === 0) {
        const fIdx = Math.trunc((ks * ma_s) / frame_s);
        const fOff = fIdx * cellCount;
        for (let idx = 0; idx < cellCount; idx++) {
          frames[fOff + idx] = h[idx];
        }
      }
      ks += 1;
    }

    if (t >= t_end) {
      break;
    }

    const blk = Math.trunc(t / block_s);
    const has_rain = blk < nb;
    const rainOff = blk * cellCount;

    let smax = 0.0;
    let rmax = 0.0;
    for (let i = 0; i < ny; i++) {
      const rowOff = i * nx;
      const qxRowOff = i * qxStride;
      const qyNextOff = (i + 1) * nx;
      for (let j = 0; j < nx; j++) {
        const idx = rowOff + j;
        if (has_rain) {
          const rVal = rain[rainOff + idx];
          if (rVal > rmax) rmax = rVal;
        }
        const hh = h[idx];
        if (hh > hthr) {
          const u = (0.5 * (Math.abs(qx[qxRowOff + j]) + Math.abs(qx[qxRowOff + j + 1]))) / hh;
          const v = (0.5 * (Math.abs(qy[rowOff + j]) + Math.abs(qy[qyNextOff + j]))) / hh;
          const s = Math.sqrt(g * hh) + Math.sqrt(u * u + v * v);
          if (s > smax) smax = s;
        }
      }
    }

    let dt = dt_cap;
    if (smax > 0.0) {
      const cfl = (alpha * dx) / smax;
      if (cfl < dt) dt = cfl;
    }
    if (rmax > 0.0) {
      const rdt = (rain_dt_m * 3.6e6) / rmax;
      if (rdt < dt) dt = rdt;
    }

    const nxt = Math.min(ks * ma_s, (blk + 1) * block_s, t_end);
    const hit = t + dt >= nxt - 1e-9;
    if (hit) {
      dt = nxt - t;
    }
    nsteps += 1;
    if (dt > max_dt) max_dt = dt;

    // Zero closed domain edges
    for (let i = 0; i < ny; i++) {
      qx[i * qxStride] = 0.0;
      qx[i * qxStride + nx] = 0.0;
    }
    for (let j = 0; j < nx; j++) {
      qy[j] = 0.0;
      qy[ny * nx + j] = 0.0;
    }

    const qin = interp(inflowT, inflowQ, t + 0.5 * dt);
    totInflow += qin * dt;

    // Rain and initial-and-continuing loss
    const rainFactor = has_rain ? inv36e5 * dt : 0.0;
    const clDt = inv3600e3 * dt;
    if (qin > 0.0) {
      const qinDt = qin * dt;
      for (let ic = 0; ic < inflowCells.length; ic++) {
        const { idx, wOverA } = inflowCells[ic];
        h[idx] += qinDt * wOverA;
      }
    }
    for (let idx = 0; idx < cellCount; idx++) {
      let hij = h[idx];
      if (has_rain) {
        const add = rain[rainOff + idx] * rainFactor;
        hij += add;
        totRain += add * A;
      }
      const ilVal = ilr[idx];
      if (ilVal > 0.0) {
        const ilM = ilVal * 1e-3;
        const first = hij < ilM ? hij : ilM;
        const newIl = ilVal - first * 1e3;
        ilr[idx] = newIl;
        hij -= first;
        totInfiltrated += first * A;
        if (newIl <= 1e-9) {
          const clCap = cl[idx] * clDt;
          const inf = hij < clCap ? hij : clCap;
          hij -= inf;
          totInfiltrated += inf * A;
        }
      } else {
        const clCap = cl[idx] * clDt;
        const inf = hij < clCap ? hij : clCap;
        hij -= inf;
        totInfiltrated += inf * A;
      }
      h[idx] = hij;
    }

    const gDt = g * dt;
    const gDtOverDx = gOverDx * dt;

    // Interior x-face fluxes
    for (let i = 0; i < ny; i++) {
      const rowOff = i * nx;
      const qxRowOff = i * qxStride;
      const fOff = i * (nx - 1);
      for (let k = 1; k < nx; k++) {
        const l = rowOff + k - 1;
        const r = rowOff + k;
        const ha = h[l];
        const hb = h[r];
        if (ha <= 0.0 && hb <= 0.0) {
          qx[qxRowOff + k] = 0.0;
          continue;
        }
        const ea = zb[l] + ha;
        const eb = zb[r] + hb;
        const hf = (ea > eb ? ea : eb) - qxMaxZ[fOff + k - 1];
        if (hf <= hthr) {
          qx[qxRowOff + k] = 0.0;
          continue;
        }
        const q = qx[qxRowOff + k];
        const num = q - gDtOverDx * hf * (eb - ea);
        if (q === 0.0) {
          qx[qxRowOff + k] = num;
        } else {
          const den = 1.0 + (gDt * qxNf2[fOff + k - 1] * Math.abs(q)) / (hf * hf * Math.cbrt(hf));
          qx[qxRowOff + k] = num / den;
        }
      }
    }

    // Interior y-face fluxes
    for (let k = 1; k < ny; k++) {
      const topOff = (k - 1) * nx;
      const botOff = k * nx;
      for (let j = 0; j < nx; j++) {
        const tIdx = topOff + j;
        const bIdx = botOff + j;
        const ha = h[tIdx];
        const hb = h[bIdx];
        if (ha <= 0.0 && hb <= 0.0) {
          qy[botOff + j] = 0.0;
          continue;
        }
        const ea = zb[tIdx] + ha;
        const eb = zb[bIdx] + hb;
        const hf = (ea > eb ? ea : eb) - qyMaxZ[tIdx];
        if (hf <= hthr) {
          qy[botOff + j] = 0.0;
          continue;
        }
        const q = qy[botOff + j];
        const num = q - gDtOverDx * hf * (eb - ea);
        if (q === 0.0) {
          qy[botOff + j] = num;
        } else {
          const den = 1.0 + (gDt * qyNf2[tIdx] * Math.abs(q)) / (hf * hf * Math.cbrt(hf));
          qy[botOff + j] = num / den;
        }
      }
    }

    // Free outflow faces
    for (let of = 0; of < outflowFaces.length; of++) {
      const face = outflowFaces[of];
      const hij = h[face.idx];
      if (hij <= hthr) continue;
      const qo = Math.pow(hij, 5.0 / 3.0) * face.sqrtSlOverN;
      if (face.s <= 1) {
        qy[face.qIdx] = face.sign * qo;
      } else {
        qx[face.qIdx] = face.sign * qo;
      }
    }

    // Flux limiter
    out.fill(0.0);
    for (let i = 0; i < ny; i++) {
      const rowOff = i * nx;
      const qxRowOff = i * qxStride;
      for (let k = 0; k <= nx; k++) {
        const q = qx[qxRowOff + k];
        if (q > 0.0 && k >= 1) {
          out[rowOff + k - 1] += q;
        } else if (q < 0.0 && k < nx) {
          out[rowOff + k] -= q;
        }
      }
    }
    for (let k = 0; k <= ny; k++) {
      const qyRowOff = k * nx;
      const prevRowOff = (k - 1) * nx;
      for (let j = 0; j < nx; j++) {
        const q = qy[qyRowOff + j];
        if (q > 0.0 && k >= 1) {
          out[prevRowOff + j] += q;
        } else if (q < 0.0 && k < ny) {
          out[qyRowOff + j] -= q;
        }
      }
    }

    for (let idx = 0; idx < cellCount; idx++) {
      const lim = h[idx] * dx;
      const o = out[idx] * dt;
      phi[idx] = o <= lim ? 1.0 : lim / o;
    }

    for (let i = 0; i < ny; i++) {
      const rowOff = i * nx;
      const qxRowOff = i * qxStride;
      for (let k = 0; k <= nx; k++) {
        const q = qx[qxRowOff + k];
        if (q > 0.0 && k >= 1) {
          qx[qxRowOff + k] = q * phi[rowOff + k - 1];
        } else if (q < 0.0 && k < nx) {
          qx[qxRowOff + k] = q * phi[rowOff + k];
        }
      }
    }
    for (let k = 0; k <= ny; k++) {
      const qyRowOff = k * nx;
      const prevRowOff = (k - 1) * nx;
      for (let j = 0; j < nx; j++) {
        const q = qy[qyRowOff + j];
        if (q > 0.0 && k >= 1) {
          qy[qyRowOff + j] = q * phi[prevRowOff + j];
        } else if (q < 0.0 && k < ny) {
          qy[qyRowOff + j] = q * phi[qyRowOff + j];
        }
      }
    }

    for (let i = 0; i < ny; i++) {
      const qxRowOff = i * qxStride;
      totOut += dt * dx * (qx[qxRowOff + nx] - qx[qxRowOff]);
    }
    for (let j = 0; j < nx; j++) {
      totOut += dt * dx * (qy[ny * nx + j] - qy[j]);
    }

    // Depth update and drains
    const dtOverDx = dt / dx;
    for (let i = 0; i < ny; i++) {
      const rowOff = i * nx;
      const qxRowOff = i * qxStride;
      const qyNextOff = (i + 1) * nx;
      for (let j = 0; j < nx; j++) {
        const idx = rowOff + j;
        h[idx] -=
          dtOverDx * (qx[qxRowOff + j + 1] - qx[qxRowOff + j] + (qy[qyNextOff + j] - qy[idx]));
      }
    }
    for (let dc = 0; dc < drainCells.length; dc++) {
      const { idx, cap } = drainCells[dc];
      const dVol = cap * dt;
      const hij = h[idx];
      if (dVol >= hij * A) {
        totDrained += hij * A;
        h[idx] = 0.0;
      } else {
        h[idx] = hij - dVol / A;
        totDrained += dVol;
      }
    }

    t = hit ? nxt : t + dt;
  }

  let endVolume = 0.0;
  for (let idx = 0; idx < cellCount; idx++) {
    endVolume += h[idx] * A;
  }
  const v_in = totRain + totInflow;
  const ds = endVolume - s0;
  const err = v_in - (ds + totInfiltrated + totDrained + totOut);
  const scale = v_in > 0 ? v_in : s0;
  const rel_error = scale > 0 ? Math.abs(err) / scale : Math.abs(err);

  if (check && Math.abs(err) > 1e-9 * scale) {
    throw new Error(`water balance error ${err} m3 over input ${v_in} m3`);
  }

  return {
    h,
    maxma,
    frames,
    nFrames,
    balance: {
      rain: totRain,
      inflow: totInflow,
      stored: ds,
      infiltrated: totInfiltrated,
      drained: totDrained,
      out: totOut,
      error: err,
      rel_error,
    },
    steps: nsteps,
    max_dt,
  };
}
