# Director developer recheck — 2026-12-09

Fresh simulations using the current checkout’s legacy gated research harness. Not the current browser free-play configuration and not participant or held-out evidence.

## Fixed panel and estimator

- 288 runs: six methods (rules, performance, hill climbing, simulated annealing, genetic, MAP-Elites) × three primary weapons (Echo, Reed, Fan) × four scripted behaviors (close, cover, dodgy, mobile) × four development seeds (1001, 1006, 1012, 1024). Chosen before running. No secondary weapons or reserved confirmation seeds.
- Gated, tide/living on, no saved memory, fixed research budgets and fit (skill 1, scale 1, bias 0), default limit eight closed chunks. Landmarks excluded; 900 attempted evaluations per search, no wall-clock cutoff.
- Per run: mean of absolute difference between observed gross damage / entry HP and scheduled target across recorded fight windows. Pair each method with rules on weapon+bot+seed; require at least one recorded fight in both. Zero-window runs excluded from error only, counted for deaths/stalls/variety. PP below = percentage points of entry HP.
- Canonical interval: 10,000 paired-row percentile resamples; comparable to the archived estimator. Extra seed-cluster interval resamples whole seeds and is only a sensitivity check (four seeds). The original rule remains Δ ≤ −5 pp with the entire canonical 95% interval below zero.

## Fresh legacy-harness outcomes

| Method | Pairs / 48 | Zero-window runs | Mean error (pp) | Matched rules error (pp) | Δ vs rules (pp) | 95% interval (pp) | Seed-cluster 95% | Deaths / 48 | Stalls / 48 | Variety |
|---|---:|---:|---:|---:|---:|---|---|---:|---:|---:|
| rules | 45 | 3 | 13.95 | 13.95 | — | — | — | 12 | 0 | 3.83 |
| perf | 40 | 6 | 11.02 | 11.20 | -0.18 | [-2.53, 2.30] | [-0.91, 0.25] | 16 | 0 | 2.77 |
| hill | 44 | 1 | 13.13 | 13.55 | -0.42 | [-3.42, 2.42] | [-3.06, 1.14] | 18 | 0 | 4.21 |
| sa | 41 | 4 | 11.80 | 13.63 | -1.83 | [-4.93, 0.68] | [-3.16, -0.32] | 13 | 0 | 4.65 |
| genetic | 44 | 2 | 12.24 | 13.98 | -1.75 | [-5.62, 1.90] | [-2.78, -0.41] | 15 | 0 | 4.13 |
| elites | 44 | 2 | 12.08 | 13.98 | -1.90 | [-4.79, 0.49] | [-3.25, -0.28] | 12 | 1 | 4.54 |

**No method meets the original numerical bar on this panel.**

## Same cells in the original archive

| Method | Archive pairs | Archive Δ vs rules (pp) | Archive 95% (pp) | Fresh − archived run outcomes changed / 48 |
|---|---:|---:|---|---:|
| rules | 44 | — | — | 47 |
| perf | 44 | 0.91 | [-1.97, 3.63] | 47 |
| hill | 43 | -1.11 | [-3.91, 1.47] | 48 |
| sa | 42 | -0.44 | [-3.00, 2.24] | 48 |
| genetic | 43 | 0.58 | [-1.87, 3.60] | 44 |
| elites | 43 | 2.24 | [-0.31, 5.48] | 47 |

281 of 288 matched run records changed in error (>1e−12), measured window count, death, stall or enemy composition variety. Planner wall time was deliberately excluded from this comparison. Changes by field (not mutually exclusive): absolute error 271, measured windows 75, deaths 33, stalls 4, and variety 164. The archival subset and fresh panel use identical keys, so panel selection alone cannot explain those differences. Without exact archived source provenance, this does not identify a cause or establish a regression.

The [original six-weapon report](../strip-directors.md) covers 24 development seeds and reported no primary winner. Its best pooled point estimate, hill, was −0.16 pp (95% interval −1.30 to +0.98, n=267). A smaller panel is not a replacement for that report and cannot demonstrate equivalence or a general search benefit.

## Timing provenance

Three concurrent child processes, Node v24.16.0, Intel(R) Core(TM) i7-14700HX (28 logical CPUs), win32 10.0.26300. Timing is **concurrent diagnostic telemetry**, not an isolated latency benchmark or statistical comparison. These outcome runs used a fixed number of proposals, not a time cutoff, so speed does not censor candidate evaluation. Overrun = individual planner call ≥ 400 ms. Each per-method table row uses all 48 runs.

| Method | Mean run-level p95 (ms) | Max run-level p95 (ms) | Calls ≥400 ms |
|---|---:|---:|---:|
| rules | 7.77 | 27.90 | 0 |
| perf | 11.89 | 41.12 | 0 |
| hill | 138.68 | 265.18 | 0 |
| sa | 135.22 | 247.16 | 0 |
| genetic | 115.75 | 264.91 | 0 |
| elites | 180.22 | 328.09 | 0 |

Checkout HEAD at report generation: c2031338936df291a4c3717a820bdce8ecb9ab95; see [source and environment snapshot](provenance-end.json) and [raw shards](shards/). The working tree can contain work beyond HEAD. Monitored harness and crawler source hashes were unchanged between the early-run and final snapshots; the early snapshot was captured after launch.

The [canonical merger output](canonical-merge.md) is retained for provenance. Its stock report label names the entire allowed dev seed range and emits empty secondary tables; this recheck used only the four fixed seeds and no secondary weapons.
