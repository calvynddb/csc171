"""Batch steepest ascent with restarts. Batch size is fixed, so results do not depend on workers."""
import numpy as np

from highground.engine.rain import N_GENES
from highground.engine.sim import P


def run(rec, budget, rng):
    x = rng.random(N_GENES)
    fx = rec.eval(x[None])[0]
    since = 0
    while rec.left > 0 and not rec.stopped:
        k = min(int(P["hc_batch"]), rec.left)
        nb = np.clip(x + rng.normal(0.0, P["hc_step"], (k, N_GENES)), 0.0, 1.0)
        fb = rec.eval(nb)
        i = int(np.argmax(fb))
        if fb[i] > fx:
            x, fx, since = nb[i], fb[i], 0
        else:
            since += k
        if since >= P["hc_restart_after"] and rec.left > 0 and not rec.stopped:
            x = rng.random(N_GENES)
            fx = rec.eval(x[None])[0]
            since = 0
