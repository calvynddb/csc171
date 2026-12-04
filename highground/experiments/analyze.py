"""Stats and plots for an experiment folder, per map and layout: python -m highground.experiments.analyze DIR"""
import csv
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from scipy.stats import wilcoxon  # noqa: E402


def read(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def main(folder):
    folder = Path(folder)
    rows, evals, lib = read(folder / "summary.csv"), read(folder / "evals.csv"), read(folder / "library.csv")
    out = []
    for m in dict.fromkeys(r["map"] for r in rows):
        for lay in dict.fromkeys(r["layout"] for r in rows if r["map"] == m):
            sub = [r for r in rows if r["map"] == m and r["layout"] == lay]
            best = np.array([float(r["best_pct"]) for r in sub])
            at20 = np.array([float(r["best_at_20_pct"]) for r in sub])
            libmax = float(sub[0]["library_max_pct"])
            libvals = np.array([float(r["loss_pct"]) for r in lib if r["map"] == m and r["layout"] == lay])
            q25, med, q75 = np.percentile(best, [25, 50, 75])
            diff = best - libmax
            p = wilcoxon(diff).pvalue if np.any(diff != 0) else 1.0
            stats = {"library_max_pct": libmax, "library_median_pct": float(np.median(libvals)),
                     "pso_median_pct": med, "pso_q25_pct": q25, "pso_q75_pct": q75,
                     "median_diff_pp": float(np.median(diff)), "frac_beating_library": float(np.mean(diff > 0)),
                     "improve_20_to_end_pp": float(np.median(best - at20)),
                     "wilcoxon_p_vs_library": float(p), "n_seeds": len(sub),
                     "median_runtime_s": float(np.median([float(r["runtime_s"]) for r in sub])),
                     "steps": int(sub[0]["steps"]), "max_dt_s": float(sub[0]["max_dt"]),
                     "max_refined_rel_diff": max(float(r["refined_rel_diff"]) for r in sub)}
            for k, v in stats.items():
                out.append([m, lay, k, v])
                print(f"{m} {lay} {k}: {v:.4g}" if isinstance(v, float) else f"{m} {lay} {k}: {v}")

            fig, ax = plt.subplots(figsize=(7, 4.5))
            curves = {}
            for r in evals:
                if r["map"] == m and r["layout"] == lay:
                    curves.setdefault(int(r["seed"]), []).append((int(r["eval"]), float(r["best_so_far_pct"])))
            M = np.array([[v for _, v in sorted(c)] for c in curves.values()])
            x = np.arange(1, M.shape[1] + 1)
            q25, med, q75 = np.percentile(M, [25, 50, 75], axis=0)
            ax.plot(x, med, label="PSO median")
            ax.fill_between(x, q25, q75, alpha=0.2, label="PSO IQR")
            ax.axhline(libmax, color="k", ls="--", label="library maximum")
            ax.set_xlabel("evaluations")
            ax.set_ylabel("best loss so far (% of house value)")
            ax.set_title(f"{m} layout {lay}")
            ax.legend()
            fig.tight_layout()
            fig.savefig(folder / f"anytime_{m}_{lay}.png", dpi=120)
            plt.close(fig)

    with open(folder / "stats.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["map", "layout", "metric", "value"])
        w.writerows(out)


if __name__ == "__main__":
    main(sys.argv[1])
