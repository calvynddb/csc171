"""Seeded generator for experiment layouts A and B (same buildings, same spend, different defence cells).

Usage: python scripts/make_exp_layouts.py
"""
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RAW = json.loads((ROOT / "highground/engine/params.json").read_text())
COST = {k: v["value"] for k, v in RAW["costs"].items()}
# same defence counts in A and B, so spend is identical; placement differs by seed
COUNTS = [("barrier", 2), ("drain", 1), ("pond", 1)]
SEEDS = {"A": 101, "B": 202}
MAPS = ["riverside", "flat"]
WATER = "water"


def place(m, rng):
    ny, nx = len(m["surface"]), len(m["surface"][0])
    taken = {(b["row"], b["col"]) for b in m["buildings"]}
    free = [(i, j) for i in range(1, ny) for j in range(nx)  # row 0 is the river mouth on riverside
            if (i, j) not in taken and m["surface"][i][j] != WATER]
    n = sum(c for _, c in COUNTS)
    pick = [free[k] for k in rng.choice(len(free), size=n, replace=False)]
    out = {"barriers": [], "drains": [], "ponds": []}
    cells = iter(pick)
    for kind, c in COUNTS:
        for _ in range(c):
            i, j = next(cells)
            if kind == "barrier":
                out["barriers"].append({"row": i, "col": j, "height_m": RAW["barrier_height_m"]["value"]})
            elif kind == "drain":
                out["drains"].append({"row": i, "col": j, "capacity_m3s": RAW["drain_capacity_m3s"]["value"]})
            else:
                out["ponds"].append({"row": i, "col": j, "depth_m": RAW["pond_depth_m"]["value"]})
    return out


def main():
    out = ROOT / "layouts" / "exp"
    out.mkdir(parents=True, exist_ok=True)
    spend = sum(COST[k] * c for k, c in COUNTS)
    for name in MAPS:
        m = json.loads((ROOT / "maps" / f"{name}.json").read_text())
        assert spend <= m["budget"], "layout spend above map budget"
        for tag, seed in SEEDS.items():
            lay = {"map": name, "buildings": m["buildings"], **place(m, np.random.default_rng(seed))}
            (out / f"{name}_{tag}.json").write_text(json.dumps(lay, indent=1))
            print(f"wrote {out / (name + '_' + tag + '.json')} spend {spend}")


if __name__ == "__main__":
    main()
