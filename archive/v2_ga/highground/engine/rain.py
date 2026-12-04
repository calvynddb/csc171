"""Storm genes -> rain fields. Moved from play.py decode(); constants from params.json."""
from dataclasses import replace

import numpy as np

from highground.engine.sim import P

N_GENES = 16
NB = int(P["storm_duration_s"] // P["rain_block_s"])  # 5-minute blocks


def decode(genes, grid):
    """16 genes in [0,1] -> (rain[NB,ny,nx] mm/h, grid with lagged river). Equal water for all genes."""
    ny, nx = grid.zb.shape
    depth, peak = P["storm_depth_mm"], P["storm_peak_mmh"]
    w = np.asarray(genes[:NB]) + 1e-9
    block = w / w.sum() * depth * NB  # areal mean mm/h per block
    for _ in range(NB):  # cap the peak, give the excess to the uncapped blocks
        excess = np.maximum(block - peak, 0).sum()
        block = np.minimum(block, peak)
        if excess <= 0:
            break
        free = block < peak
        block[free] += excess * block[free] / block[free].sum()

    width = nx * grid.dx
    cx, cy = (np.asarray(genes[12:14]) * 2 - 0.5) * width  # may sit half a map off the edge
    sigma = P["sigma_min_m"] + genes[14] * P["sigma_range_m"]
    yy, xx = (np.mgrid[0:ny, 0:nx] + 0.5) * grid.dx
    s = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * sigma ** 2))
    s /= s.mean()
    while s.max() > P["point_areal_max"] + 1e-3:  # point/areal ratio bound
        s = np.minimum(s, P["point_areal_max"])
        s /= s.mean()

    rain = block[:, None, None] * s[None, :, :]
    assert abs(rain.mean() - depth) < 1e-6 * depth, "storm depth differs"
    assert rain.mean(axis=(1, 2)).max() <= peak + 1e-6, "peak cap broken"

    if grid.inflow_w.any():
        lag = (genes[15] * 2 - 1) * P["river_lag_max_s"]
        shift = (np.argmax(block) + 0.5) * P["rain_block_s"] + lag - grid.inflow_t[np.argmax(grid.inflow_q)]
        t = np.arange(0.0, P["challenge_sim_s"] + 1, 60.0)
        base = np.interp(t, grid.inflow_t, grid.inflow_q)
        q = np.interp(t - shift, grid.inflow_t, grid.inflow_q)
        q *= base.sum() / q.sum()  # river volume inside the window is also fixed
        assert np.isclose(q.sum(), base.sum()), "river volume changed"
        grid = replace(grid, inflow_t=t, inflow_q=q)
    return rain, grid


def uniform(grid):
    """Ordinary rain: storm depth falls evenly over the map, river unchanged."""
    ny, nx = grid.zb.shape
    return np.full((NB, ny, nx), float(P["storm_depth_mm"])), grid
