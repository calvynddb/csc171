"""Experiment CLI: storm search per map, method and seed, written to CSV.

python -m highground.experiments.run --maps riverside basin --methods random hillclimb ga --seeds 10 --budget 300 --workers N --out results/NAME
"""
import os
import argparse
import csv
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from highground.engine import damage, world
from highground.engine.sim import P
from highground.search import core

ROOT = Path(__file__).resolve().parents[2]


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--maps", nargs="+", required=True)
    ap.add_argument("--layout", default=None)
    ap.add_argument("--methods", nargs="+", default=["random", "hillclimb", "ga"])
    ap.add_argument("--seeds", type=int, default=10)
    ap.add_argument("--budget", type=int, default=300)
    ap.add_argument("--workers", type=int, default=max(1, min(8, (os.cpu_count() or 3) - 2)))
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    pool = ProcessPoolExecutor(a.workers) if a.workers > 1 else None
    try:
        with open(out / "evals.csv", "w", newline="") as fe, open(out / "summary.csv", "w", newline="") as fs:
            we, ws = csv.writer(fe), csv.writer(fs)
            we.writerow(["map", "method", "seed", "eval", "damage", "best_so_far"])
            ws.writerow(["map", "method", "seed", "best_damage", "uniform_damage", "affected", "runtime_s",
                         "mass_balance_rel_error", "alpha_half_rel_diff"])
            for name in a.maps:
                w = world.load(ROOT / "maps" / f"{name}.json", a.layout)
                uniform = damage.evaluate(w).damage
                for method in a.methods:
                    for seed in range(a.seeds):
                        res = core.run(w, method, a.budget, seed, pool)
                        ev = damage.evaluate(w, res.best_genes)
                        half = damage.evaluate(w, res.best_genes, alpha=P["alpha_convergence"]).damage
                        rel = abs(half - res.best_damage) / max(abs(res.best_damage), 1e-9)
                        if rel > 0.02:
                            print(f"FLAG alpha_half_rel_diff {rel:.4f} > 0.02: {name} {method} {seed}", file=sys.stderr)
                        bsf = np.maximum.accumulate(res.damages)
                        for k, (d, b) in enumerate(zip(res.damages, bsf), 1):
                            we.writerow([name, method, seed, k, d, b])
                        ws.writerow([name, method, seed, res.best_damage, uniform, ev.affected,
                                     res.runtime_s, ev.result.balance["rel_error"], rel])
                        with open(out / f"best_{name}_{method}_{seed}.json", "w") as fb:
                            json.dump({"genes": res.best_genes.tolist(), "damage": res.best_damage}, fb)
                        print(f"{name} {method} seed={seed} best={res.best_damage:,.0f} uniform={uniform:,.0f}")
    finally:
        if pool is not None:
            pool.shutdown()


if __name__ == "__main__":
    main()
