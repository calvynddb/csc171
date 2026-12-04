"""Particle swarm over storm genes: synchronous updates, constriction coefficients, clamped velocity."""
import numpy as np

from highground.engine.rain import N_GENES
from highground.engine.sim import P

PARTICLES = int(P["pso_particles"])
W, C1, C2, VMAX = P["pso_inertia"], P["pso_c1"], P["pso_c2"], P["pso_vmax"]


def run(rec, budget, rng):
    if budget < PARTICLES:
        raise ValueError(f"budget must be at least the swarm size {PARTICLES}")
    x = rng.random((PARTICLES, N_GENES))
    v = np.zeros_like(x)
    f = rec.eval(x)
    pbest, pf = x.copy(), f.copy()
    g = int(np.argmax(pf))
    gbest, gf = pbest[g].copy(), pf[g]
    while rec.left > 0 and not rec.stopped:
        k = min(PARTICLES, rec.left)
        r1, r2 = rng.random((2, PARTICLES, N_GENES))
        v = np.clip(W * v + C1 * r1 * (pbest - x) + C2 * r2 * (gbest - x), -VMAX, VMAX)
        raw = x + v
        out = (raw < 0.0) | (raw > 1.0)
        v[out] = 0.0  # clipped components lose their velocity
        x = np.clip(raw, 0.0, 1.0)
        fn = rec.eval(x[:k])
        better = fn > pf[:k]
        pbest[:k][better] = x[:k][better]
        pf[:k][better] = fn[better]
        j = int(np.argmax(pf))
        if pf[j] > gf:
            gbest, gf = pbest[j].copy(), pf[j]
