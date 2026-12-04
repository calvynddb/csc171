from pathlib import Path

import numpy as np
import pytest

from highground.engine import rain, world
from highground.engine.sim import P

ROOT = Path(__file__).resolve().parents[1]
GENOMES = [np.random.default_rng(3).random(16) for _ in range(50)] + [
    np.zeros(16), np.ones(16), np.eye(16)[3]]


@pytest.fixture(scope="module")
def grid():
    return world.load(ROOT / "maps" / "riverside.json").grid


@pytest.mark.parametrize("genes", GENOMES)
def test_decode_invariants(grid, genes):
    rn, g = rain.decode(genes, grid)
    assert rn.shape == (rain.NB,) + grid.zb.shape
    assert rn.mean() == pytest.approx(P["storm_depth_mm"], rel=1e-9)
    assert rn.mean(axis=(1, 2)).max() <= P["storm_peak_mmh"] + 1e-6
    t = np.arange(0.0, P["challenge_sim_s"] + 1, 60.0)
    assert g.inflow_q.sum() == pytest.approx(np.interp(t, grid.inflow_t, grid.inflow_q).sum(), rel=1e-9)


def test_uniform_flat(grid):
    rn, g = rain.uniform(grid)
    assert np.all(rn == P["storm_depth_mm"])
    assert g is grid
