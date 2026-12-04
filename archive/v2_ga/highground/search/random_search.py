"""Uniform random storms, evaluated in batches."""
from highground.engine.rain import N_GENES
from highground.engine.sim import P


def run(rec, budget, rng):
    genes = rng.random((budget, N_GENES))
    batch = int(P["ga_pop"])
    for s in range(0, budget, batch):
        if rec.stopped:
            return
        rec.eval(genes[s:s + batch])
