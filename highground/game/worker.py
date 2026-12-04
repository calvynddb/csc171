"""Background jobs: storm search and single-storm simulations run off the UI thread."""
import threading
import traceback

import numpy as np

from highground.engine import damage
from highground.search import core


class Job:
    """fn() runs in a daemon thread. Poll .done, then read .result or .error."""

    def __init__(self, fn):
        self.done, self.result, self.error = False, None, None
        self.stop = threading.Event()
        self.evals, self.best, self.history = 0, 0.0, []
        self._fn = fn
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        try:
            self.result = self._fn()
        except Exception:
            self.error = traceback.format_exc()
        self.done = True

    def cancel(self):
        self.stop.set()


def _loss(args):
    world, genes = args
    return damage.evaluate(world, genes).damage


def test_all(world, storms, pool):
    """Loss of each stored storm on this layout, computed on the process pool."""
    return Job(lambda: list(pool.map(_loss, [(world, g) for g in storms])))


def rerun_worst(world, storms, pool):
    """Re-run every saved storm on this layout. Returns (losses, index of worst, worst replayed)."""
    losses = list(pool.map(_loss, [(world, g) for g in storms]))
    k = int(np.argmax(losses))
    return losses, k, damage.evaluate(world, storms[k], record=True)


def score_town(defended, undefended, storms, pool):
    """Losses of the scoring set on this layout and on the undefended layout (pooled)."""
    def losses(w):
        return list(pool.map(_loss, [(w, g) for g in storms]))
    return Job(lambda: (losses(defended), losses(undefended)))


class ChallengeWorker(Job):
    def __init__(self, world, budget, seed, pool):
        super().__init__(lambda: self._search(world, budget, seed, pool))

    def _search(self, world, budget, seed, pool):
        def progress(n, best, hist):
            self.evals, self.best, self.history = n, best, hist

        res = core.run(world, budget, seed, pool=pool, progress=progress, stop=self.stop)
        if self.stop.is_set():
            return None
        return res, damage.evaluate(world, res.best_genes, record=True)
