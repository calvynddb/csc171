"""Regressions for the 2026-12-04 audit findings (rain integration, outlet slope, ponded infiltration)."""
import numpy as np
import pytest

from highground.engine import sim
from highground.engine.sim import Grid, P


def grid(zb, outflow=None, il=0.0, cl=0.0, dx=25.0):
    ny, nx = zb.shape
    return Grid(dx=dx, zb=zb, n=np.full((ny, nx), 0.03), il=np.full((ny, nx), il), cl=np.full((ny, nx), cl),
                drain=np.zeros((ny, nx)), outflow=np.zeros((ny, nx, 4), bool) if outflow is None else outflow,
                inflow_w=np.zeros((ny, nx)), inflow_t=np.zeros(1), inflow_q=np.zeros(1))


def test_delivered_rain_equals_prescribed_when_steps_straddle_blocks():
    rain = np.zeros((2, 1, 1))
    rain[0] = 54.0  # then nothing from t = 300 s
    res = sim.simulate(grid(np.zeros((1, 1))), rain, t_end=600.0, dt_cap=1.9)
    assert res.balance["rain"] == pytest.approx(54.0 / 1000 * 300 / 3600 * 625.0, rel=1e-12)


def test_outlet_downhill_discharges_more_than_uphill():
    out = np.zeros((1, 2, 4), bool)
    out[0, 1, 2] = True  # east face of the east cell
    q = {}
    for name, zb in [("down", [[0.25, 0.0]]), ("up", [[0.0, 0.25]])]:
        h0 = np.array([[0.0, 0.1]])
        res = sim.simulate(grid(np.array(zb), out), np.zeros((1, 1, 2)), h0=h0, t_end=1.0)
        q[name] = res.balance["out"]
    assert q["down"] > q["up"]


def test_standing_water_infiltrates_without_rain():
    res = sim.simulate(grid(np.zeros((1, 1)), il=5.0, cl=10.0), np.zeros((1, 1, 1)),
                       h0=np.array([[0.1]]), t_end=3600.0)
    # 5 mm initial loss, then 10 mm/h for the rest of the hour
    assert res.h[0, 0] == pytest.approx(0.1 - 0.005 - 0.010, abs=1e-4)


def test_alpha_refinement_where_the_stability_condition_controls_the_step():
    h0 = np.full((3, 20), 3.0)
    h0[:, :10] = 4.0
    g = grid(np.zeros((3, 20)), dx=5.0)
    a, b = (sim.simulate(g, np.zeros((1, 3, 20)), h0=h0, t_end=600.0, dt_cap=1e9, alpha=al) for al in (P["alpha"], P["alpha"] / 2))
    assert a.max_dt < 1.0  # the CFL condition, not the cap or the sampling interval, sets the step
    assert b.steps >= 1.9 * a.steps
    assert np.abs(b.maxma - a.maxma).max() / a.maxma.max() < 0.02
