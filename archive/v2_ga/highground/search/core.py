"""Storm search entry point: budget bookkeeping shared by all methods."""
import time
from dataclasses import dataclass

import numpy as np

from highground.engine import damage
from highground.engine.rain import N_GENES
from highground.search import ga, hill_climb, random_search


@dataclass
class SearchResult:
    method: str
    best_genes: np.ndarray
    best_damage: float
    damages: np.ndarray  # per evaluation, in order
    genes: np.ndarray  # (n_evals, 16)
    runtime_s: float


def _damage(args):
    world, genes = args
    return damage.evaluate(world, genes).damage


class Recorder:
    """Evaluates batches (serial or pooled), keeps every evaluation, enforces the budget."""

    def __init__(self, world, budget, pool, progress, stop):
        self.world, self.budget, self.pool = world, budget, pool
        self.progress, self.stop = progress, stop
        self.genes, self.damages, self.best_so_far = [], [], []

    @property
    def left(self):
        return self.budget - len(self.damages)

    @property
    def stopped(self):
        return self.stop is not None and self.stop.is_set()

    def eval(self, batch):
        batch = np.asarray(batch, dtype=float)
        args = [(self.world, g) for g in batch]
        d = list(self.pool.map(_damage, args)) if self.pool is not None else [_damage(a) for a in args]
        best = self.best_so_far[-1] if self.best_so_far else -np.inf
        for x in d:
            best = max(best, x)
            self.best_so_far.append(best)
        self.genes.extend(batch)
        self.damages.extend(d)
        if self.progress is not None:
            self.progress(len(self.damages), best, list(self.best_so_far))
        return np.array(d)


METHODS = {"random": random_search.run, "hillclimb": hill_climb.run, "ga": ga.run}


def run(world, method, budget, seed, pool=None, progress=None, stop=None):
    if method not in METHODS:
        raise ValueError(f"unknown method {method!r}")
    if budget < 1:
        raise ValueError("budget must be at least 1")
    t0 = time.perf_counter()
    rec = Recorder(world, budget, pool, progress, stop)
    METHODS[method](rec, budget, np.random.default_rng(seed))
    genes = np.array(rec.genes).reshape(-1, N_GENES)
    damages = np.array(rec.damages)
    best = int(np.argmax(damages))
    return SearchResult(method, genes[best].copy(), float(damages[best]), damages, genes,
                        time.perf_counter() - t0)
