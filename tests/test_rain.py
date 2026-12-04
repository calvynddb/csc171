from pathlib import Path

import numpy as np
import pytest

from highground.engine import rain, world
from highground.engine.sim import P

ROOT = Path(__file__).resolve().parents[1]
GENOMES = list(np.random.default_rng(3).random((50, 15))) + [
    np.zeros(15), np.ones(15), np.eye(15)[3], np.eye(15)[13]]


@pytest.fixture(scope="module")
def grid():
    return world.load(ROOT / "maps" / "riverside.json").grid


@pytest.mark.parametrize("genes", GENOMES)
def test_decode_invariants(grid, genes):
    rn, g = rain.decode(genes, grid)
    assert rn.shape == (rain.NB,) + grid.zb.shape
    assert rn.mean() == pytest.approx(P["storm_depth_mm"], rel=1e-9)
    assert rn.mean(axis=(1, 2)).max() <= P["storm_peak_mmh"] + 1e-6
    assert rn.max() <= P["storm_peak_mmh"] * P["point_areal_max"] + 1e-6
    assert g is grid


def test_river_series_identical_for_every_genome(grid):
    t, q = grid.inflow_t.copy(), grid.inflow_q.copy()
    assert len({tuple(x) for x in GENOMES}) == len(GENOMES)
    assert all(rain.decode(x, grid)[1] is grid for x in GENOMES)
    assert np.array_equal(grid.inflow_t, t) and np.array_equal(grid.inflow_q, q)


def test_stats_reports_fixed_depth(grid):
    s = rain.stats(rain.decode(GENOMES[0], grid)[0])
    assert s["depth_mm"] == pytest.approx(P["storm_depth_mm"], rel=1e-9)
    assert s["areal_max_mmh"] <= P["storm_peak_mmh"] + 1e-6


def test_storm_record_round_trip_and_version_gate():
    g = GENOMES[0]
    assert np.array_equal(rain.load_storm(rain.storm_record(g)), g)
    with pytest.raises(ValueError, match="genome version"):
        rain.load_storm({"genes": list(np.zeros(16))})  # version 1 storm, no version key
    with pytest.raises(ValueError, match="genome version"):
        rain.load_storm({"genome_version": 2, "genes": list(np.zeros(16))})


def test_uniform_flat(grid):
    rn, g = rain.uniform(grid)
    assert np.all(rn == P["storm_depth_mm"])
    assert g is grid
