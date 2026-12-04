"""Experiment CLI: PSO per seed against the fixed storm library, per map and layout.

python -m highground.experiments.run --maps riverside flat --layouts A B --seeds 5 --budget 140 --out DIR
"""
import argparse
import csv
import json
import os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from highground.engine import damage, rain, world
from highground.engine.sim import P
from highground.search import core, library

ROOT = Path(__file__).resolve().parents[2]


def _score(args):
    w, genes = args
    ev = damage.evaluate(w, genes)
    return ev.damage, ev.per_building > 0.05 * np.array([v for *_, v in w.buildings])


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--maps", nargs="+", required=True)
    ap.add_argument("--layouts", nargs="+", default=["A", "B"])
    ap.add_argument("--seeds", type=int, default=5)
    ap.add_argument("--budget", type=int, default=140)
    ap.add_argument("--workers", type=int, default=max(1, min(8, (os.cpu_count() or 3) - 2)))
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    pool = ProcessPoolExecutor(a.workers) if a.workers > 1 else None
    dt_fine = P["dt_cap_s"] / 4  # refined time step; alpha does not change steps while dt_cap binds
    try:
        with open(out / "evals.csv", "w", newline="") as fe, open(out / "summary.csv", "w", newline="") as fs, \
                open(out / "library.csv", "w", newline="") as fl:
            we, ws, wl = csv.writer(fe), csv.writer(fs), csv.writer(fl)
            we.writerow(["map", "layout", "seed", "eval", "loss_pct", "best_so_far_pct"])
            ws.writerow(["map", "layout", "seed", "budget", "best_at_20_pct", "best_pct", "library_max_pct",
                         "affected", "pso_only_houses", "depth_mm", "cell_max_mmh", "areal_max_mmh",
                         "runtime_s", "steps", "max_dt", "balance_rel_error", "refined_rel_diff"])
            wl.writerow(["map", "layout", "storm", "loss_pct", "affected"])
            for name in a.maps:
                for lay in a.layouts:
                    w = world.load(ROOT / "maps" / f"{name}.json", ROOT / "layouts" / "exp" / f"{name}_{lay}.json")
                    total = sum(v for *_, v in w.buildings)
                    args = [(w, g) for g in library.library()]
                    scored = list(pool.map(_score, args)) if pool else [_score(x) for x in args]
                    lib_loss = np.array([d for d, _ in scored])
                    lib_union = np.array([m for _, m in scored]).any(axis=0)
                    for k, (d, m) in enumerate(scored):
                        wl.writerow([name, lay, k, 100 * d / total, int(m.sum())])
                    lib_max = 100 * lib_loss.max() / total
                    for seed in range(a.seeds):
                        res = core.run(w, a.budget, seed, pool)
                        ev = damage.evaluate(w, res.best_genes)
                        fine = damage.evaluate(w, res.best_genes, dt_cap=dt_fine).damage
                        rel = abs(fine - ev.damage) / max(ev.damage, 1e-9)
                        pct = 100 * res.damages / total
                        for k, (p, b) in enumerate(zip(pct, np.maximum.accumulate(pct)), 1):
                            we.writerow([name, lay, seed, k, p, b])
                        hit = ev.per_building > 0.05 * np.array([v for *_, v in w.buildings])
                        ws.writerow([name, lay, seed, a.budget, pct[:20].max(), pct.max(), lib_max, ev.affected,
                                     int((hit & ~lib_union).sum()), *rain.stats(ev.rain).values(),
                                     res.runtime_s, ev.result.steps, ev.result.max_dt,
                                     ev.result.balance["rel_error"], rel])
                        with open(out / f"best_{name}_{lay}_{seed}.json", "w") as fb:
                            json.dump({**rain.storm_record(res.best_genes), "map": name, "layout": lay,
                                       "seed": seed, "loss_pct": pct.max()}, fb)
                        print(f"{name} {lay} seed={seed} best={pct.max():.2f}% library={lib_max:.2f}% "
                              f"steps={ev.result.steps} t={res.runtime_s:.1f}s", flush=True)
    finally:
        if pool is not None:
            pool.shutdown()


if __name__ == "__main__":
    main()
