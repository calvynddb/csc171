"""Stats and plots for an experiment folder: python -m highground.experiments.analyze results/NAME"""
import csv
import sys
from itertools import combinations
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from scipy.stats import mannwhitneyu  # noqa: E402


def a12(x, y):
    """Vargha-Delaney A = P(x > y) + 0.5 P(x = y), from mid-ranks of the pooled sample."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    _, inv, counts = np.unique(np.concatenate([x, y]), return_inverse=True, return_counts=True)
    mid = np.cumsum(counts) - (counts - 1) / 2  # mean rank of each distinct value
    r1 = mid[inv][:len(x)].sum()
    m, n = len(x), len(y)
    return (r1 / m - (m + 1) / 2) / n


def holm(p):
    p = np.asarray(p, float)
    order, adj, running = np.argsort(p), np.empty(len(p)), 0.0
    for rank, idx in enumerate(order):
        running = max(running, min(1.0, (len(p) - rank) * p[idx]))
        adj[idx] = running
    return adj


def read(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def main(folder):
    folder = Path(folder)
    rows, evals = read(folder / "summary.csv"), read(folder / "evals.csv")
    maps = list(dict.fromkeys(r["map"] for r in rows))
    out = []
    for m in maps:
        mrows = [r for r in rows if r["map"] == m]
        methods = list(dict.fromkeys(r["method"] for r in mrows))
        best = {me: np.array([float(r["best_damage"]) for r in mrows if r["method"] == me]) for me in methods}
        uniform = float(mrows[0]["uniform_damage"])
        for me in methods:
            q25, med, q75 = np.percentile(best[me], [25, 50, 75])
            out.append([m, "descriptive", me, "", med, q25, q75, "", "", "", ""])
            print(f"{m} {me}: median {med:,.0f} IQR [{q25:,.0f}, {q75:,.0f}] uniform {uniform:,.0f}")
        pairs = list(combinations(methods, 2))
        tests = [mannwhitneyu(best[a], best[b], alternative="two-sided") for a, b in pairs]
        padj = holm([t.pvalue for t in tests])
        for (a, b), t, pa in zip(pairs, tests, padj):
            out.append([m, "pair", a, b, "", "", "", t.statistic, t.pvalue, pa, a12(best[a], best[b])])
            print(f"{m} {a} vs {b}: U={t.statistic:.1f} p={t.pvalue:.4f} holm={pa:.4f} A12={a12(best[a], best[b]):.3f}")

        fig, ax = plt.subplots(figsize=(7, 4.5))
        for me in methods:
            curves = {}
            for r in evals:
                if r["map"] == m and r["method"] == me:
                    curves.setdefault(int(r["seed"]), []).append((int(r["eval"]), float(r["best_so_far"])))
            M = np.array([[v for _, v in sorted(c)] for c in curves.values()])
            x = np.arange(1, M.shape[1] + 1)
            q25, med, q75 = np.percentile(M, [25, 50, 75], axis=0)
            ax.plot(x, med, label=me)
            ax.fill_between(x, q25, q75, alpha=0.2)
        ax.axhline(uniform, color="k", ls="--", label="uniform rain")
        ax.set_xlabel("evaluations")
        ax.set_ylabel("best damage so far")
        ax.set_title(m)
        ax.legend()
        fig.tight_layout()
        fig.savefig(folder / f"anytime_{m}.png", dpi=120)
        plt.close(fig)

    with open(folder / "stats.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["map", "kind", "method_a", "method_b", "median", "q25", "q75", "U", "p_raw", "p_holm", "A12"])
        w.writerows(out)


if __name__ == "__main__":
    main(sys.argv[1])
