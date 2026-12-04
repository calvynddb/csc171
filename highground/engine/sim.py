"""Local-inertial 2D flood kernel (PLAN.md 3.1). Units: m, s, m3, rain in mm/h."""
import json
import math
from collections import namedtuple
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from numba import njit

RAW = json.loads((Path(__file__).parent / "params.json").read_text())
P = {k: v["value"] for k, v in RAW.items() if isinstance(v, dict) and "value" in v}

# outward normal offsets for sides N, S, E, W
DI = np.array([-1, 1, 0, 0])
DJ = np.array([0, 0, 1, -1])


@dataclass
class Grid:
    dx: float
    zb: np.ndarray  # bed elevation incl. barriers (+H) and ponds (-d), (ny, nx)
    n: np.ndarray  # Manning n
    il: np.ndarray  # initial loss, mm
    cl: np.ndarray  # continuing loss, mm/h
    drain: np.ndarray  # drain capacity, m3/s
    outflow: np.ndarray  # (ny, nx, 4) bool: free outflow face N, S, E, W
    inflow_w: np.ndarray  # (ny, nx) river inflow weights, sum 1 (zeros if none)
    inflow_t: np.ndarray  # s, strictly increasing
    inflow_q: np.ndarray  # m3/s


Result = namedtuple("Result", "h maxma frames balance steps max_dt")


@njit(cache=True)
def _interp(ts, qs, t):
    if t <= ts[0]:
        return qs[0]
    for k in range(1, ts.shape[0]):
        if t <= ts[k]:
            return qs[k - 1] + (qs[k] - qs[k - 1]) * (t - ts[k - 1]) / (ts[k] - ts[k - 1])
    return qs[-1]


@njit(cache=True)
def _friction(q, za, zb_, ha, hb, nf, dx, dt, g, hthr):
    ea = za + ha
    eb = zb_ + hb
    hf = max(ea, eb) - max(za, zb_)
    if hf <= hthr:
        return 0.0
    return (q - g * hf * dt * (eb - ea) / dx) / (1.0 + g * dt * nf * nf * abs(q) / (hf * hf * math.pow(hf, 1.0 / 3.0)))


@njit(cache=True)
def _kernel(h, zb, n, il, cl, drain, outflow, inflow_w, inflow_t, inflow_q, rain, dx, t_end,
            block_s, alpha, dt_cap, rain_dt_m, g, hthr, slope_min, frame_s, frames, record,
            track, ma_s, ma_n):
    max_dt = 0.0
    ny, nx = h.shape
    A = dx * dx
    nb = rain.shape[0]
    ilr = il.copy()
    qx = np.zeros((ny, nx + 1))
    qy = np.zeros((ny + 1, nx))
    out = np.zeros((ny, nx))
    phi = np.ones((ny, nx))
    ring = np.zeros((ma_n + 1, ny, nx))  # ma_n samples of ma_s s span the moving-average window
    cum = np.zeros((ny, nx))
    maxma = np.zeros((ny, nx))
    tot = np.zeros(5)  # rain, inflow, infiltrated, drained, out
    s0 = 0.0
    for i in range(ny):
        for j in range(nx):
            s0 += h[i, j] * A
    t = 0.0
    ks = 0
    nsteps = 0
    while True:
        while ks * ma_s <= t:
            for i in range(ny):
                for j in range(nx):
                    if not track[i, j]:
                        continue
                    cum[i, j] += h[i, j]
                    ring[ks % (ma_n + 1), i, j] = cum[i, j]
                    ma = (cum[i, j] - ring[(ks + 1) % (ma_n + 1), i, j]) / ma_n
                    if ma > maxma[i, j]:
                        maxma[i, j] = ma
            if record and (ks * ma_s) % frame_s == 0:
                frames[ks * ma_s // frame_s] = h
            ks += 1
        if t >= t_end:
            break
        blk = int(t / block_s)
        has_rain = blk < nb
        smax = 0.0
        rmax = 0.0
        for i in range(ny):
            for j in range(nx):
                if has_rain and rain[blk, i, j] > rmax:
                    rmax = rain[blk, i, j]
                hh = h[i, j]
                if hh > hthr:
                    u = 0.5 * (abs(qx[i, j]) + abs(qx[i, j + 1])) / hh
                    v = 0.5 * (abs(qy[i, j]) + abs(qy[i + 1, j])) / hh
                    s = math.sqrt(g * hh) + math.sqrt(u * u + v * v)
                    if s > smax:
                        smax = s
        dt = dt_cap
        if smax > 0.0:
            dt = min(dt, alpha * dx / smax)
        if rmax > 0.0:
            dt = min(dt, rain_dt_m * 3.6e6 / rmax)
        # never step across a rain transition, a sampling instant or the end
        nxt = min(ks * ma_s, (blk + 1) * block_s, t_end)
        hit = t + dt >= nxt - 1e-9
        if hit:
            dt = nxt - t
        nsteps += 1
        max_dt = max(max_dt, dt)

        # rain and river inflow
        qx[:, 0] = 0.0
        qx[:, nx] = 0.0
        qy[0, :] = 0.0
        qy[ny, :] = 0.0
        qin = _interp(inflow_t, inflow_q, t + 0.5 * dt)
        tot[1] += qin * dt
        # rain, river inflow, then initial-and-continuing loss (fused per cell)
        for i in range(ny):
            for j in range(nx):
                if has_rain:
                    add = rain[blk, i, j] / 3.6e6 * dt
                    h[i, j] += add
                    tot[0] += add * A
                if qin > 0.0 and inflow_w[i, j] > 0.0:
                    h[i, j] += qin * dt * inflow_w[i, j] / A
                # initial loss is filled by any water on the cell (rain or runon), then continuing loss
                first = min(h[i, j], ilr[i, j] * 1e-3)
                ilr[i, j] -= first * 1e3
                h[i, j] -= first
                tot[2] += first * A
                if ilr[i, j] <= 1e-9:
                    inf = min(h[i, j], cl[i, j] * 1e-3 / 3600.0 * dt)
                    h[i, j] -= inf
                    tot[2] += inf * A

        # face fluxes: interior friction, then free outflow faces
        for i in range(ny):
            for k in range(1, nx):
                qx[i, k] = _friction(qx[i, k], zb[i, k - 1], zb[i, k], h[i, k - 1], h[i, k],
                                     0.5 * (n[i, k - 1] + n[i, k]), dx, dt, g, hthr)
        for k in range(1, ny):
            for j in range(nx):
                qy[k, j] = _friction(qy[k, j], zb[k - 1, j], zb[k, j], h[k - 1, j], h[k, j],
                                     0.5 * (n[k - 1, j] + n[k, j]), dx, dt, g, hthr)
        for i in range(ny):
            for j in range(nx):
                for s in range(4):
                    if not outflow[i, j, s] or h[i, j] <= hthr:
                        continue
                    pi = i - DI[s]
                    pj = j - DJ[s]
                    drop = 0.0
                    if 0 <= pi < ny and 0 <= pj < nx:
                        drop = zb[pi, pj] - zb[i, j]  # positive when the ground falls towards the outlet
                    sl = max(drop / dx, slope_min)
                    qo = h[i, j] ** (5.0 / 3.0) * math.sqrt(sl) / n[i, j]
                    if s == 0:
                        qy[i, j] = -qo
                    elif s == 1:
                        qy[i + 1, j] = qo
                    elif s == 2:
                        qx[i, j + 1] = qo
                    else:
                        qx[i, j] = -qo

        # flux limiter: scale each donor's total outflow to its water, no clipping
        out[:, :] = 0.0
        for i in range(ny):
            for k in range(nx + 1):
                q = qx[i, k]
                if q > 0.0 and k >= 1:
                    out[i, k - 1] += q
                elif q < 0.0 and k < nx:
                    out[i, k] -= q
        for k in range(ny + 1):
            for j in range(nx):
                q = qy[k, j]
                if q > 0.0 and k >= 1:
                    out[k - 1, j] += q
                elif q < 0.0 and k < ny:
                    out[k, j] -= q
        for i in range(ny):
            for j in range(nx):
                lim = h[i, j] * dx
                o = out[i, j] * dt
                phi[i, j] = 1.0 if o <= lim else lim / o
        for i in range(ny):
            for k in range(nx + 1):
                q = qx[i, k]
                if q > 0.0 and k >= 1:
                    qx[i, k] = q * phi[i, k - 1]
                elif q < 0.0 and k < nx:
                    qx[i, k] = q * phi[i, k]
        for k in range(ny + 1):
            for j in range(nx):
                q = qy[k, j]
                if q > 0.0 and k >= 1:
                    qy[k, j] = q * phi[k - 1, j]
                elif q < 0.0 and k < ny:
                    qy[k, j] = q * phi[k, j]

        for i in range(ny):
            tot[4] += dt * dx * (qx[i, nx] - qx[i, 0])
        for j in range(nx):
            tot[4] += dt * dx * (qy[ny, j] - qy[0, j])

        # depth update, then drains (fused per cell)
        for i in range(ny):
            for j in range(nx):
                h[i, j] -= dt / dx * ((qx[i, j + 1] - qx[i, j]) + (qy[i + 1, j] - qy[i, j]))
                if drain[i, j] > 0.0:
                    cap = drain[i, j] * dt
                    if cap >= h[i, j] * A:
                        tot[3] += h[i, j] * A
                        h[i, j] = 0.0
                    else:
                        h[i, j] -= cap / A
                        tot[3] += cap
        t = nxt if hit else t + dt
    return h, maxma, tot, s0, nsteps, max_dt


def simulate(grid, rain, *, h0=None, t_end=None, alpha=None, dt_cap=None, record=False, check=True, track=None):
    """rain: (n_blocks, ny, nx) mm/h, block j covers [j*block_s, (j+1)*block_s). Zero after last block.
    track: (ny, nx) bool, cells whose moving-average max depth is computed (default all)."""
    ny, nx = grid.zb.shape
    rain = np.ascontiguousarray(rain, dtype=np.float64)
    if rain.ndim != 3 or rain.shape[1:] != (ny, nx):
        raise ValueError(f"rain shape {rain.shape} does not match grid {(ny, nx)}")
    track = np.ones((ny, nx), dtype=bool) if track is None else np.ascontiguousarray(track, dtype=bool)
    if track.shape != (ny, nx):
        raise ValueError(f"track shape {track.shape} does not match grid {(ny, nx)}")
    ma_s, window = int(P["ma_sample_s"]), int(P["moving_average_window_s"])
    if window % ma_s or window // ma_s < 1:
        raise ValueError("moving_average_window_s must be a positive multiple of ma_sample_s")
    t_end = float(P["sim_duration_s"] if t_end is None else t_end)
    alpha = float(P["alpha"] if alpha is None else alpha)
    dt_cap = float(P["dt_cap_s"] if dt_cap is None else dt_cap)
    h = np.zeros((ny, nx)) if h0 is None else np.array(h0, dtype=np.float64)
    frame_s = int(P["frame_interval_s"])
    frames = np.zeros((int(t_end) // frame_s + 1 if record else 1, ny, nx))
    h, maxma, tot, s0, steps, max_dt = _kernel(
        h, grid.zb, grid.n, grid.il, grid.cl, grid.drain, grid.outflow, grid.inflow_w,
        grid.inflow_t, grid.inflow_q, rain, float(grid.dx), t_end, float(P["rain_block_s"]),
        alpha, dt_cap, float(P["rain_dt_depth_m"]), float(P["g"]),
        float(P["h_f_threshold_m"]), float(P["outflow_slope_min"]), frame_s, frames, record,
        track, ma_s, window // ma_s)
    A = grid.dx ** 2
    v_in = tot[0] + tot[1]
    ds = float(h.sum() * A) - s0
    err = v_in - (ds + tot[2] + tot[3] + tot[4])
    scale = v_in if v_in > 0 else s0  # no input: normalise by initial storage
    balance = dict(rain=tot[0], inflow=tot[1], stored=ds, infiltrated=tot[2], drained=tot[3],
                   out=tot[4], error=err, rel_error=abs(err) / scale if scale > 0 else abs(err))
    if check and abs(err) > 1e-9 * scale:
        raise RuntimeError(f"water balance error {err} m3 over input {v_in} m3")
    return Result(h, maxma, frames, balance, int(steps), float(max_dt))
