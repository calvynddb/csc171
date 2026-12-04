"""Storm genes -> rain fields. Moved from play.py decode(); constants from params.json."""
import numpy as np

from highground.engine.sim import P

N_GENES = 15  # 12 block weights, footprint cx, cy, width
GENOME_VERSION = 2  # written into every saved storm; 16-gene (version 1) storms are rejected
NB = int(P["storm_duration_s"] // P["rain_block_s"])  # 5-minute blocks


def storm_record(genes):
    return {"genome_version": GENOME_VERSION, "genes": [float(g) for g in genes]}


def load_storm(d):
    if d.get("genome_version") != GENOME_VERSION or len(d.get("genes", [])) != N_GENES:
        raise ValueError(f"storm is not genome version {GENOME_VERSION} with {N_GENES} genes")
    return np.asarray(d["genes"], dtype=float)


def stats(rain):
    """Delivered depth (mm), maximum cell intensity and maximum map-average intensity (mm/h)."""
    return dict(depth_mm=float(rain.mean() * P["storm_duration_s"] / 3600.0),
                cell_max_mmh=float(rain.max()), areal_max_mmh=float(rain.mean(axis=(1, 2)).max()))


def decode(genes, grid):
    """15 genes in [0,1] -> (rain[NB,ny,nx] mm/h, grid unchanged). Equal water for all genes."""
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
    m = s.max()
    if m > P["point_areal_max"]:  # point/areal bound: blend with uniform, mean stays 1, peak lands on the bound
        lam = (P["point_areal_max"] - 1) / (m - 1)
        s = lam * s + (1 - lam)

    rain = block[:, None, None] * s[None, :, :]
    assert abs(rain.mean() - depth) < 1e-6 * depth, "storm depth differs"
    assert rain.mean(axis=(1, 2)).max() <= peak + 1e-6, "peak cap broken"
    assert rain.max() <= peak * P["point_areal_max"] + 1e-6, "cell peak above point/areal bound"
    return rain, grid


def uniform(grid):
    """Ordinary rain: storm depth falls evenly over the map, river unchanged."""
    ny, nx = grid.zb.shape
    return np.full((NB, ny, nx), float(P["storm_depth_mm"])), grid
