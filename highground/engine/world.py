"""Load and validate map JSON into an engine Grid (PLAN.md 7 map format)."""
import json
import math
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from highground.engine.sim import Grid, RAW

SIDES = {"N": 0, "S": 1, "E": 2, "W": 3}
LAYOUT_KEYS = ("buildings", "barriers", "drains", "ponds")


@dataclass
class World:
    name: str
    grid: Grid
    buildings: list  # (row, col, value)
    budget: float
    surface: np.ndarray = None  # (ny, nx) str surface class
    terrain_z: np.ndarray = None  # elevation without defences
    defences: dict = field(default_factory=dict)  # (i, j) -> "barrier" | "drain" | "pond"
    raw: dict = field(default_factory=dict)  # effective source dict (map plus layout)


def _finite(x, name, lo=-math.inf, hi=math.inf):
    x = float(x)
    if not (math.isfinite(x) and lo <= x <= hi):
        raise ValueError(f"{name} must be finite in [{lo}, {hi}], got {x}")
    return x


def load(map_path, layout_path=None):
    m = json.loads(Path(map_path).read_text())
    if layout_path is not None:
        lay = json.loads(Path(layout_path).read_text())
        if lay.get("map") != m["name"]:
            raise ValueError(f"layout is for map {lay.get('map')!r}, not {m['name']!r}")
        m.update({k: lay[k] for k in LAYOUT_KEYS if k in lay})
    return from_dict(m)


def save_layout(world_or_dict, path):
    m = world_or_dict.raw if isinstance(world_or_dict, World) else world_or_dict
    lay = {"map": m["name"], **{k: m[k] for k in LAYOUT_KEYS}}
    Path(path).write_text(json.dumps(lay, indent=1))


def from_dict(m):
    dx = _finite(m["cell_size_m"], "cell_size_m", lo=0.0)
    nx, ny = int(m["nx"]), int(m["ny"])
    if nx < 1 or ny < 1:
        raise ValueError("nx, ny must be positive")
    z = np.array(m["elevation_m"], dtype=np.float64)
    if z.shape != (ny, nx) or not np.isfinite(z).all():
        raise ValueError(f"elevation_m must be finite with shape {(ny, nx)}")
    surf = m["surface"]
    if len(surf) != ny or any(len(r) != nx for r in surf):
        raise ValueError(f"surface must have shape {(ny, nx)}")
    classes = RAW["surfaces"]
    n = np.zeros((ny, nx))
    il = np.zeros((ny, nx))
    cl = np.zeros((ny, nx))
    for i in range(ny):
        for j in range(nx):
            if surf[i][j] not in classes:
                raise ValueError(f"unknown surface class {surf[i][j]!r} at {i},{j}")
            c = classes[surf[i][j]]
            n[i, j] = c["manning_n"]["value"]
            il[i, j] = c["IL_mm"]["value"]
            cl[i, j] = c["CL_mmh"]["value"]

    taken = np.zeros((ny, nx), dtype=bool)

    def place(item, kind):
        i, j = int(item["row"]), int(item["col"])
        if not (0 <= i < ny and 0 <= j < nx):
            raise ValueError(f"{kind} outside grid at {i},{j}")
        if taken[i, j]:
            raise ValueError(f"overlapping occupancy at {i},{j}")
        taken[i, j] = True
        return i, j

    zb = z.copy()
    drain = np.zeros((ny, nx))
    buildings = []
    defences = {}
    for b in m["buildings"]:
        i, j = place(b, "building")
        buildings.append((i, j, _finite(b["value"], "building value", lo=0.0)))
    for b in m["barriers"]:
        i, j = place(b, "barrier")
        defences[(i, j)] = "barrier"
        zb[i, j] += _finite(b["height_m"], "barrier height_m", lo=0.0, hi=10.0)
    for d in m["drains"]:
        i, j = place(d, "drain")
        defences[(i, j)] = "drain"
        drain[i, j] = _finite(d["capacity_m3s"], "drain capacity_m3s", lo=0.0)
    for p in m["ponds"]:
        i, j = place(p, "pond")
        defences[(i, j)] = "pond"
        zb[i, j] -= _finite(p["depth_m"], "pond depth_m", lo=0.0, hi=10.0)

    outflow = np.zeros((ny, nx, 4), dtype=bool)
    for o in m["outflow"]:
        i, j, side = int(o["row"]), int(o["col"]), o["side"]
        if not (0 <= i < ny and 0 <= j < nx) or side not in SIDES:
            raise ValueError(f"bad outflow entry {o}")
        on_edge = {"N": i == 0, "S": i == ny - 1, "E": j == nx - 1, "W": j == 0}[side]
        if not on_edge:
            raise ValueError(f"outflow {o} is not on the {side} edge")
        outflow[i, j, SIDES[side]] = True

    inflow_w = np.zeros((ny, nx))
    inflow_t, inflow_q = np.zeros(1), np.zeros(1)
    r = m.get("river_inflow")
    if r:
        if not r["cells"]:
            raise ValueError("river_inflow needs cells")
        for i, j in r["cells"]:
            if not (0 <= i < ny and 0 <= j < nx):
                raise ValueError(f"river cell outside grid at {i},{j}")
            inflow_w[i, j] = 1.0
        inflow_w /= inflow_w.sum()
        inflow_t = np.array(r["hydrograph"]["t_s"], dtype=np.float64)
        inflow_q = np.array(r["hydrograph"]["q_m3s"], dtype=np.float64)
        if inflow_t.ndim != 1 or inflow_t.shape != inflow_q.shape or inflow_t.size < 1:
            raise ValueError("hydrograph t_s and q_m3s must be equal-length 1-D lists")
        if not (np.isfinite(inflow_t).all() and np.isfinite(inflow_q).all()):
            raise ValueError("hydrograph values must be finite")
        if inflow_t[0] < 0 or (np.diff(inflow_t) <= 0).any() or (inflow_q < 0).any():
            raise ValueError("hydrograph t_s must be increasing from >= 0, q_m3s >= 0")

    grid = Grid(dx=dx, zb=zb, n=n, il=il, cl=cl, drain=drain, outflow=outflow,
                inflow_w=inflow_w, inflow_t=inflow_t, inflow_q=inflow_q)
    return World(m["name"], grid, buildings, _finite(m["budget"], "budget", lo=0.0),
                 surface=np.array(surf), terrain_z=z, defences=defences, raw=m)
