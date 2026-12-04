"""Steady-generation GA over storms (moved from play.py breed())."""
import numpy as np

from highground.engine.rain import N_GENES
from highground.engine.sim import P

# shortcut: GA operator settings fixed from the plan (elite 2, tournament 3, SBX eta 15, mutation eta 20)
ELITE, TOURNAMENT = 2, 3


def breed(pop, fit, rng):
    """Elitism 2, tournament 3, SBX crossover, polynomial mutation. Returns len(pop) children, elites first."""
    order = np.argsort(fit)[::-1]
    children = [pop[order[0]].copy(), pop[order[1]].copy()]

    def pick():
        k = rng.integers(len(pop), size=TOURNAMENT)
        return pop[k[np.argmax(fit[k])]]

    while len(children) < len(pop):
        a, b = pick(), pick()
        if rng.random() < 0.9:
            u = rng.random(N_GENES)
            beta = np.where(u <= 0.5, (2 * u) ** (1 / 16), (1 / (2 * (1 - u))) ** (1 / 16))
            a, b = 0.5 * ((1 + beta) * a + (1 - beta) * b), 0.5 * ((1 - beta) * a + (1 + beta) * b)
        for c in (a, b):
            u = rng.random(N_GENES)
            d = np.where(u < 0.5, (2 * u) ** (1 / 21) - 1, 1 - (2 * (1 - u)) ** (1 / 21))
            c = np.clip(c + d * (rng.random(N_GENES) < 1 / 16), 0, 1)
            if len(children) < len(pop):
                children.append(c)
    return children


def run(rec, budget, rng):
    if budget <= ELITE:
        rec.eval(rng.random((budget, N_GENES)))
        return
    pop = rng.random((min(int(P["ga_pop"]), budget), N_GENES))
    fit = rec.eval(pop)
    while rec.left > 0 and not rec.stopped:
        order = np.argsort(fit)[::-1]
        children = breed(pop, fit, rng)
        new = children[ELITE:][:rec.left]  # elites are reused, not re-evaluated
        nf = rec.eval(new)
        pop = np.vstack([pop[order[:ELITE]], new])
        fit = np.concatenate([fit[order[:ELITE]], nf])
