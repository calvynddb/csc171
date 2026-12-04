"""Seeded generator for the four check-in maps. Usage: python scripts/make_maps.py"""
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RAW = json.loads((ROOT / "highground/engine/params.json").read_text())
P = {k: v["value"] for k, v in RAW.items() if isinstance(v, dict) and "value" in v}
N = int(P["grid_n"])
DX = P["cell_size_m"]
SEED = 171
# synthetic-terrain design values (PLAN.md 3.3: synthetic terrain), not physical constants
NOISE_M = 0.3
ROAD_PERIOD = 8


def smooth(a, passes=6):
    for _ in range(passes):
        p = np.pad(a, 1, mode="edge")
        a = (4 * p[1:-1, 1:-1] + p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 8
    return a


def river_hydrograph():
    t = np.arange(0, P["sim_duration_s"] + 1, P["rain_block_s"], dtype=float)
    tp = P["river_peak_time_s"]
    q = P["river_base_m3s"] + P["river_peak_m3s"] * (t / tp) * np.exp(1 - t / tp)
    return {"t_s": t.tolist(), "q_m3s": [round(x, 3) for x in q]}


def build(name, idx, rng_seed_offset):
    rng = np.random.default_rng(SEED + rng_seed_offset)
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    cy, cx = (N - 1) / 2, (N - 1) / 2
    noise = smooth(rng.normal(size=(N, N)))
    z = NOISE_M * noise / noise.std()
    channel = np.zeros((N, N), dtype=bool)
    surf = np.full((N, N), "grass", dtype=object)
    bare = smooth(rng.normal(size=(N, N))) > 0.4
    surf[bare] = "bare"
    surf[(yy.astype(int) % ROAD_PERIOD == 4) | (xx.astype(int) % ROAD_PERIOD == 4)] = "road"
    buildings, barriers, drains, ponds, outflow, inflow = [], [], [], [], [], None
    outflow_cells = []

    if name == "riverside":
        z += 0.002 * DX * (N - 1 - yy)
        channel[:, 19:22] = True
        z[channel] -= 1.5
        surf[channel] = "water"
        inflow = {"cells": [[0, j] for j in range(19, 22)], "hydrograph": river_hydrograph()}
        outflow_cells = [(N - 1, j, "S") for j in range(19, 22)]
        barriers.append({"row": 10, "col": 14, "height_m": P["barrier_height_m"]})
    elif name == "basin":
        z += 6.0 * (np.hypot(yy - cy, xx - cx) / (N / 2)) ** 2
        z[N - 1, 20] -= 6.0  # gap through the ring
        surf[21, 21] = "water"
        ponds.append({"row": 21, "col": 21, "depth_m": P["pond_depth_m"]})
        outflow_cells = [(N - 1, 20, "S")]
    elif name == "flat":
        z += 0.0005 * DX * (N - 1 - yy)
        outflow_cells = ([(0, j, "N") for j in range(N)] + [(N - 1, j, "S") for j in range(N)]
                         + [(i, 0, "W") for i in range(N)] + [(i, N - 1, "E") for i in range(N)])
    elif name == "slope":
        z += 0.02 * DX * (N - 1 - yy)
        outflow_cells = [(N - 1, j, "S") for j in range(N)]
    else:
        raise ValueError(name)

    occupied = np.zeros((N, N), dtype=bool)
    occupied[channel] = True
    for b in barriers:
        occupied[b["row"], b["col"]] = True
    for p in ponds:
        occupied[p["row"], p["col"]] = True

    crossings = [(i, j) for i in range(N) for j in range(N)
                 if i % ROAD_PERIOD == 4 and j % ROAD_PERIOD == 4 and not occupied[i, j]]
    n_drains = {"riverside": 4, "basin": 3, "flat": 6, "slope": 2}[name]
    for k in rng.choice(len(crossings), size=n_drains, replace=False):
        i, j = crossings[k]
        occupied[i, j] = True
        drains.append({"row": i, "col": j, "capacity_m3s": P["drain_capacity_m3s"]})

    candidates = [(i, j) for i in range(N) for j in range(N)
                  if surf[i, j] in ("grass", "bare") and not occupied[i, j]]
    n_houses = {"riverside": 60, "basin": 60, "flat": 100, "slope": 60}[name]
    for k in rng.choice(len(candidates), size=n_houses, replace=False):
        i, j = candidates[k]
        surf[i, j] = "roof"
        buildings.append({"row": i, "col": j,
                          "value": int(rng.integers(P["house_value_min"], P["house_value_max"] + 1))})

    for i, j, side in outflow_cells:
        outflow.append({"row": int(i), "col": int(j), "side": side})

    z = np.round(z, 3)
    return {
        "name": name, "seed": SEED + rng_seed_offset, "nx": N, "ny": N, "cell_size_m": DX,
        "elevation_m": z.tolist(), "surface": surf.tolist(),
        "buildings": buildings, "barriers": barriers, "drains": drains, "ponds": ponds,
        "outflow": outflow, "river_inflow": inflow, "budget": P["budget_units"],
    }


def build_all():
    names = ["riverside", "basin", "flat", "slope"]
    return {name: build(name, idx, idx) for idx, name in enumerate(names)}


def main():
    out = ROOT / "maps"
    out.mkdir(exist_ok=True)
    for name, m in build_all().items():
        (out / f"{name}.json").write_text(json.dumps(m))
        print(f"wrote {out / (name + '.json')}")


if __name__ == "__main__":
    main()
