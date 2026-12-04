import threading
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pytest

from highground.engine import world
from highground.search import core

N = 12
BUILDINGS = [(2, 2), (5, 6), (9, 9)]


def small_world():
    m = {
        "name": "synthetic", "cell_size_m": 25, "nx": N, "ny": N,
        "elevation_m": [[0.5 * (N - 1 - i) for _ in range(N)] for i in range(N)],
        "surface": [["grass"] * N for _ in range(N)],
        "buildings": [{"row": i, "col": j, "value": 100000} for i, j in BUILDINGS],
        "barriers": [], "drains": [], "ponds": [],
        "outflow": [{"row": N - 1, "col": j, "side": "S"} for j in range(N)],
        "river_inflow": {"cells": [[0, 5], [0, 6]], "hydrograph": {"t_s": [0, 3600, 7200], "q_m3s": [0, 20, 0]}},
        "budget": 500000,
    }
    return world.from_dict(m)


W = small_world()


@pytest.mark.parametrize("method", ["random", "hillclimb", "ga"])
def test_exact_budget(method):
    r = core.run(W, method, 40, seed=1)
    assert len(r.damages) == 40
    assert r.genes.shape == (40, 16)
    assert r.best_damage == r.damages.max()


def test_ga_best_so_far_never_decreases():
    seen = []
    core.run(W, "ga", 60, seed=2, progress=lambda n, best, hist: seen.append(best))
    assert seen == sorted(seen)


def test_same_seed_same_damages_serial_and_pool():
    a = core.run(W, "ga", 40, seed=4)
    with ProcessPoolExecutor(4) as pool:
        b = core.run(W, "ga", 40, seed=4, pool=pool)
    assert np.array_equal(a.damages, b.damages)


def test_stop_event_honoured():
    ev = threading.Event()
    r = core.run(W, "random", 60, seed=0, progress=lambda n, b, h: ev.set(), stop=ev)
    assert 0 < len(r.damages) < 60
