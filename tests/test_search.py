import threading
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pytest

from highground.engine import damage, world
from highground.engine.rain import N_GENES
from highground.search import core, library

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


@pytest.mark.parametrize("budget", [20, 61])
def test_exact_budget(budget):
    r = core.run(W, budget, seed=1)
    assert len(r.damages) == budget
    assert r.genes.shape == (budget, N_GENES)
    assert r.best_damage == r.damages.max()


def test_budget_below_swarm_rejected():
    with pytest.raises(ValueError, match="swarm size"):
        core.run(W, 10, seed=1)


def test_best_score_equals_reevaluation():
    r = core.run(W, 40, seed=5)
    assert damage.evaluate(W, r.best_genes).damage == pytest.approx(r.best_damage, rel=1e-12)


def test_pso_best_so_far_never_decreases():
    seen = []
    core.run(W, 60, seed=2, progress=lambda n, best, hist: seen.append(best))
    assert seen == sorted(seen)


def test_same_seed_same_damages_any_worker_count():
    a = core.run(W, 40, seed=4)
    with ProcessPoolExecutor(2) as pool:
        b = core.run(W, 40, seed=4, pool=pool)
    with ProcessPoolExecutor(4) as pool:
        c = core.run(W, 40, seed=4, pool=pool)
    assert np.array_equal(a.damages, b.damages) and np.array_equal(a.damages, c.damages)


def test_stop_event_honoured():
    ev = threading.Event()
    r = core.run(W, 60, seed=0, progress=lambda n, b, h: ev.set(), stop=ev)
    assert 0 < len(r.damages) < 60


def test_library_140_unique_valid_storms():
    lib = library.library()
    assert lib.shape == (140, N_GENES)
    assert len(np.unique(lib, axis=0)) == 140
    assert lib.min() >= 0.0 and lib.max() <= 1.0


def test_scoring_set_is_subset_of_library():
    lib, sc = library.library(), library.scoring_set()
    assert sc.shape == (8, N_GENES)
    assert all(any(np.array_equal(s, g) for g in lib) for s in sc)
