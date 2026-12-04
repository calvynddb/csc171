"""PLAN.md 3.2 validation items 1-8 (rain.py and damage.py are Week 2)."""
import json
from pathlib import Path

import numpy as np
import pytest

import make_maps
from highground.engine import damage, sim, world
from highground.engine.sim import Grid, P
from highground.search import library

ROOT = Path(__file__).resolve().parents[1]
DX = 25.0
N_MAN = 0.03  # test-only Manning value


def make_grid(zb, outflow=None, drain=None, il=None, cl=None):
    ny, nx = zb.shape
    return Grid(
        dx=DX, zb=np.asarray(zb, float), n=np.full((ny, nx), N_MAN),
        il=np.zeros((ny, nx)) if il is None else il, cl=np.zeros((ny, nx)) if cl is None else cl,
        drain=np.zeros((ny, nx)) if drain is None else drain,
        outflow=np.zeros((ny, nx, 4), bool) if outflow is None else outflow,
        inflow_w=np.zeros((ny, nx)), inflow_t=np.zeros(1), inflow_q=np.zeros(1))


def side_mask(ny, nx, side, cells):
    m = np.zeros((ny, nx, 4), bool)
    for i, j in cells:
        m[i, j, side] = True
    return m


def uniform_rain(ny, nx, mmh, minutes=60):
    nb = minutes * 60 // int(P["rain_block_s"])
    return np.full((nb, ny, nx), float(mmh))


def test_1_tilted_plane_steady_outflow_equals_rain():
    ny, nx, slope = 3, 40, 0.01
    zb = slope * DX * (nx - 1 - np.arange(nx))[None, :] * np.ones((ny, 1))
    out = side_mask(ny, nx, 2, [(i, nx - 1) for i in range(ny)])  # east edge
    g = make_grid(zb, outflow=out)
    rain = uniform_rain(ny, nx, 20.0, minutes=180)
    v_2h = sim.simulate(g, rain, t_end=7200.0).balance["out"]
    r = sim.simulate(g, rain, t_end=10800.0).balance
    rate = (r["out"] - v_2h) / 3600.0
    expected = 20.0 / 3.6e6 * nx * DX * ny * DX  # rain volume per second over the plane
    assert rate == pytest.approx(expected, rel=1e-2)


def test_2_closed_depression_fills_flat():
    ny = nx = 7
    yy, xx = np.mgrid[0:ny, 0:nx]
    zb = 0.3 * ((yy - 3) ** 2 + (xx - 3) ** 2)
    g = make_grid(zb)
    res = sim.simulate(g, uniform_rain(ny, nx, 20.0, minutes=30), t_end=4 * 3600.0)
    assert res.balance["out"] == 0.0
    wet = res.h > 1e-4
    eta = (zb + res.h)[wet]
    assert eta.size > 0
    assert np.ptp(eta) < 1e-3
    assert res.h.min() >= -1e-12


def test_lake_at_rest_uneven_bed():
    rng = np.random.default_rng(3)
    ny = nx = 12
    zb = make_maps.smooth(rng.normal(size=(ny, nx))) * 2.0
    eta0 = float(np.median(zb))
    h0 = np.maximum(0.0, eta0 - zb)
    res = sim.simulate(make_grid(zb), np.zeros((1, ny, nx)), h0=h0, t_end=3600.0)
    assert np.abs(res.h - h0).max() < 1e-12
    assert res.balance["rel_error"] <= 1e-9


def test_3_barrier_zero_flux_below_crest_then_overtops():
    ny, nx = 3, 10
    zb = np.zeros((ny, nx))
    zb[:, 5] = 0.5  # crest
    out = side_mask(ny, nx, 2, [(i, nx - 1) for i in range(ny)])
    h0 = np.zeros((ny, nx))
    h0[:, :5] = 0.3  # eta 0.3 < crest 0.5
    res = sim.simulate(make_grid(zb, outflow=out), np.zeros((1, ny, nx)), h0=h0, t_end=1800.0)
    assert np.all(res.h[:, 5:] == 0.0)
    assert res.balance["out"] == 0.0
    h0[:, :5] = 0.8  # eta 0.8 > crest
    res = sim.simulate(make_grid(zb, outflow=out), np.zeros((1, ny, nx)), h0=h0, t_end=1800.0)
    assert res.h[:, 6:].sum() > 0.0
    assert res.balance["out"] > 0.0


def test_4_drain_removes_capacity_when_ponded_and_inflow_when_not():
    ny = nx = 5
    zb = np.zeros((ny, nx))
    drain = np.zeros((ny, nx))
    drain[2, 2] = 0.01
    g = make_grid(zb, drain=drain)
    res = sim.simulate(g, uniform_rain(ny, nx, 100.0, minutes=60), t_end=3600.0)
    assert res.balance["drained"] == pytest.approx(0.01 * 3600.0, rel=1e-3)
    # rain only on the drain cell: all of it must leave through the drain
    drain[2, 2] = 10.0
    rain = np.zeros((12, ny, nx))
    rain[:, 2, 2] = 5.0
    res = sim.simulate(make_grid(zb, drain=drain), rain, t_end=3600.0)
    assert res.balance["drained"] == pytest.approx(res.balance["rain"], rel=1e-9)
    assert res.h.max() < 1e-9


def test_5_pond_stores_exactly_Ad_then_spills():
    ny = nx = 5
    d = 0.5
    area = DX * DX
    zb = np.zeros((ny, nx))
    zb[2, 2] = -d
    for frac, spill in [(0.5, False), (1.5, True)]:
        vol = frac * area * d
        rain = np.zeros((12, ny, nx))  # rain only on the pond cell, over 1 h
        rain[:, 2, 2] = vol / (area * 3600.0) * 1000.0 * 3600.0
        res = sim.simulate(make_grid(zb), rain, t_end=24 * 3600.0)
        assert res.balance["rain"] == pytest.approx(vol, rel=1e-9)
        if not spill:
            assert res.h[2, 2] * area == pytest.approx(vol, rel=1e-9)
            assert res.h.sum() * area - res.h[2, 2] * area < 1e-9 * vol
        else:
            # pond full to ground (eta 0), excess spreads flat over 25 cells
            eta_flat = (frac * d - d) / (ny * nx)
            assert np.ptp(zb + res.h) < 1e-3
            assert res.h[2, 2] == pytest.approx(d + eta_flat, abs=1e-3)


def test_6_mass_balance_all_maps_uniform_storm():
    for name in ["riverside", "basin", "flat", "slope"]:
        w = world.load(ROOT / "maps" / f"{name}.json")
        ny, nx = w.grid.zb.shape
        res = sim.simulate(w.grid, uniform_rain(ny, nx, P["design_test_rain_mmh"]))
        assert res.balance["rel_error"] <= 1e-9, name


def test_7_determinism():
    w = world.load(ROOT / "maps" / "riverside.json")
    ny, nx = w.grid.zb.shape
    rain = uniform_rain(ny, nx, P["design_test_rain_mmh"])
    a = sim.simulate(w.grid, rain, record=True)
    b = sim.simulate(w.grid, rain, record=True)
    assert np.array_equal(a.h, b.h) and np.array_equal(a.maxma, b.maxma)
    assert np.array_equal(a.frames, b.frames)
    for name, m in make_maps.build_all().items():
        assert m == json.loads((ROOT / "maps" / f"{name}.json").read_text())


LATE_PEAK = library.library()[6 * 20]  # heavy window starting at block 8, first footprint and width


@pytest.mark.parametrize("storm", ["uniform", "late_peak"])
@pytest.mark.parametrize("name", ["riverside", "basin", "flat", "slope"])
def test_8_time_step_convergence_dt_cap_quarter(name, storm):
    w = world.load(ROOT / "maps" / f"{name}.json")
    genes = None if storm == "uniform" else LATE_PEAK
    base = damage.evaluate(w, genes)
    fine = damage.evaluate(w, genes, dt_cap=P["dt_cap_s"] / 4)
    assert fine.result.steps >= 2 * base.result.steps
    assert abs(fine.damage - base.damage) / max(base.damage, 1e-9) < 0.02


# alpha refinement is tested in test_regressions.py: on these maps the dt cap, not alpha, sets the step
