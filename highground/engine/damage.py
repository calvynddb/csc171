"""Storm -> building losses with the depth-damage curve from params.json."""
from collections import namedtuple

import numpy as np

from highground.engine import rain, sim
from highground.engine.sim import P, RAW

Evaluation = namedtuple("Evaluation", "damage per_building depth affected result rain")
CURVE = RAW["damage_curve"]


def evaluate(world, genes=None, record=False, alpha=None, t_end=None, dt_cap=None):
    """genes=None means uniform rain. affected = houses losing more than 5% of their value."""
    rn, grid = rain.uniform(world.grid) if genes is None else rain.decode(genes, world.grid)
    ny, nx = world.grid.zb.shape
    ij = np.array([(i, j) for i, j, _ in world.buildings], dtype=int).reshape(-1, 2)
    track = np.zeros((ny, nx), dtype=bool)
    track[ij[:, 0], ij[:, 1]] = True
    res = sim.simulate(grid, rn, t_end=P["challenge_sim_s"] if t_end is None else t_end,
                       alpha=alpha, dt_cap=dt_cap, record=record, track=track)
    values = np.array([v for *_, v in world.buildings], dtype=float)
    depth = res.maxma[ij[:, 0], ij[:, 1]]
    per = np.interp(depth, CURVE["depth_m"], CURVE["fraction"]) * values
    return Evaluation(float(per.sum()), per, depth, int((per > 0.05 * values).sum()), res, rn)
