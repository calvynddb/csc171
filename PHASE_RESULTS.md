# Phase 2 and 3 results

Branch `crawler-pivot`, Node 24.16.0, Windows 11, 28 logical cores. Spec: `PHASE23_SPEC.md`. Seeds: fit 1-18, dev 1001-1024. Held-out 3001-3024 were never run (`--final` not used). All results are against scripted bots, not people.

## Phase 2 criteria

| Criterion | Result | Verdict |
|---|---|---|
| `npm test` green, strip-compat hashes unchanged | all pass | PASS |
| Headroom: v2 mean room abs(pred-target) <= 0.03 and at most 2 of 54 rooms over 0.05 | v2 0.2800, max 0.8600, 27 over. v1 0.3916, 51 over | **FAIL** |
| Dev MAE <= 0.9 x constant guess | 0.2034 vs 0.2612, ratio 0.779 | PASS |
| Layout moves prediction: a layout coefficient > 0 and full beats threat-only by >= 0.005 | frozen open 0.0365, chokes 0.0698; full minus threat-only dev MAE -0.0007 (0.2044 vs 0.2051), round 1: +0.0004 | **FAIL (negative result)** |
| Dev mean abs(observed-target) below v1 strip, paired bootstrap | v2 0.2358, v1 0.2461; by-run difference -0.0210 [-0.0531, 0.0121], n 133 | **NOT ESTABLISHED** (interval includes 0) |

Other `--baseline` comparisons: v1 under the matched fixed-budget request 0.2638, difference -0.0477 [-0.0870, -0.0085], n 141. v2 under the live shipping request 0.2377 (v2 fit request 0.2358), difference -0.0263 [-0.0670, 0.0189], n 124.

## Phase 2 findings

- Fallback condition is met but `targetScale` was **not** added. Mortar dev observed loss is 0.7513 (target 0.1213) and chakram 0.5754 (0.1355). The spec gives no rule for choosing the values, so this needs a decision. "At minimum spend" was inferred from predictions far above target, not measured directly. The shipped strip equips echo only.
- **Pre-existing crash:** `planStretch` throws `Annealing requires a legal fallback` when `budgetBias` is -3 at slot 0 (budget 3). It occurs with and without `difficulty: 2`. In `--baseline`, 8 of 144 shipped-v1 runs (lance, chakram) and 17 of 144 live-v2 runs (reed, chakram) crashed; no echo run did. Crashed runs are excluded from the pairs. Not fixed.
- Dev timeouts 8 of 144 runs (5.6%, under the 10% bar). Fit timeouts 1 of 216.
- Early and noOpening coefficients are 0; exposure is 0.

Frozen coefficients (`p2-2`, order = `PREDICTOR2_FEATURES`): `[0.05,0.09959,0.06278,0.04922,0.2986,1.3474,0.75675,0,0.03652,0.06977,0,0]`

## Deviations from the spec

- Bot navigation was room-local. `toward`, `attackInput` and `cover` now pass `game.arena` (undefined in rooms, so room behaviour is unchanged).
- `stripBot` goal is `EXIT.y - 80`, not `- 40`: the specified goal is 2 px short of the seam and bots stalled there.
- `stripBot` shows bots only solids within one chunk (marked `shortcut:`).
- Probe gate: 9 chunks took 13.6-21.2 s per run before the solids cull and 10.9-15.5 s after. Chunks cut to 6: 4.6-11.0 s, still over 4 s. Weapons were not also cut; instead the script runs cases on 14 worker threads (about 2 min per 216 runs).
- Two fit rounds were used (`p2-1`, then `p2-2`).
- The lethal partial window is logged for chunk `windowsClosed` (the open window), not the chunk under the player.
- `--baseline` and the other flags report a throwing planner as a crashed run instead of aborting.
- Window download does not duplicate windows already saved to localStorage.
- Genetic initial population: each of the 19 members is one proposal from `initial` (the spec did not give a chain length).
- Steps 2.1+2.2 and 2.3+2.4 were committed in pairs.

## Commands

```
npm test (191 pass); npm run lint (clean); npm run build (ok)
node scripts/strip-calibrate.ts --probe | (none) | --report | --ablate | --headroom | --baseline
node scripts/bakeoff.ts --quick | (none) | --played
node scripts/champion-check.ts --quick | (none)
```

## Strip calibration output, round 1 (coefficients p2-1)

```
fit: 216 runs, 863 windows, 2 timeouts, 132 deaths, 126 s on 14 threads
[0.05,0.15665,0.1553,0.11119,0.35188,1.34011,0.81686,0,0,0,0,0]
constant guess 0.2807
fit: 863 windows, MAE 0.1998, constant-guess MAE 0.2891, ratio 0.691
dev: 144 runs, 599 windows, 0 timeouts, 76 deaths, 84 s on 14 threads
dev: 599 windows, MAE 0.2000, constant-guess MAE 0.2672, ratio 0.749
  echo: 130 windows, mean observed 0.1149, mean target 0.1441, mean |obs-target| 0.1535
  reed: 132 windows, mean observed 0.1198, mean target 0.1438, mean |obs-target| 0.1606
  fan: 126 windows, mean observed 0.2088, mean target 0.1430, mean |obs-target| 0.1775
  lance: 120 windows, mean observed 0.2241, mean target 0.1416, mean |obs-target| 0.2032
  mortar: 25 windows, mean observed 0.9115, mean target 0.1131, mean |obs-target| 0.7984
  chakram: 66 windows, mean observed 0.5727, mean target 0.1341, mean |obs-target| 0.4549
== report
fit: 216 runs, 873 windows, 2 timeouts, 128 deaths, 102 s on 14 threads
[0.05,0.15665,0.1553,0.11119,0.35188,1.34011,0.81686,0,0,0,0,0]
constant guess 0.2726
fit: 873 windows, MAE 0.2037, constant-guess MAE 0.2839, ratio 0.717
dev: 144 runs, 611 windows, 0 timeouts, 75 deaths, 90 s on 14 threads
dev: 611 windows, MAE 0.1997, constant-guess MAE 0.2540, ratio 0.786
  echo: 133 windows, mean observed 0.1075, mean target 0.1441, mean |obs-target| 0.1366
  reed: 134 windows, mean observed 0.1473, mean target 0.1439, mean |obs-target| 0.1729
  fan: 127 windows, mean observed 0.2303, mean target 0.1435, mean |obs-target| 0.1780
  lance: 117 windows, mean observed 0.2533, mean target 0.1422, mean |obs-target| 0.2076
  mortar: 28 windows, mean observed 0.7386, mean target 0.1160, mean |obs-target| 0.6386
  chakram: 72 windows, mean observed 0.5918, mean target 0.1369, mean |obs-target| 0.4736
== ablate
fit: 216 runs, 873 windows, 2 timeouts, 128 deaths, 104 s on 14 threads
dev: 144 runs, 611 windows, 0 timeouts, 75 deaths, 91 s on 14 threads
full  [0.05,0.09959,0.06278,0.04922,0.2986,1.3474,0.75675,0,0.03652,0.06977,0,0]
threat-only [0.05,0.15261,0.13209,0.10634,0.34858,1.3952,0.80343,0,0,0,0,0]
dev MAE full 0.1983, threat-only 0.1979, full minus threat-only 0.0004
== headroom
v2: 54 rooms, mean |pred-target| 0.2883, max 0.8480, over 0.05: 27
v1: 54 rooms, mean |pred-target| 0.3916, max 0.7880, over 0.05: 51
== baseline
dev v2: 144 runs, 611 windows, 0 timeouts, 75 deaths, 81 s on 14 threads

```

## Strip calibration output, round 2 (frozen p2-2)

```
== report
fit: 216 runs, 868 windows, 1 timeouts, 132 deaths, 113 s on 14 threads
[0.05,0.09959,0.06278,0.04922,0.2986,1.3474,0.75675,0,0.03652,0.06977,0,0]
constant guess 0.2747
fit: 868 windows, MAE 0.2053, constant-guess MAE 0.2831, ratio 0.725
dev: 144 runs, 556 windows, 8 timeouts, 74 deaths, 93 s on 14 threads
dev: 556 windows, MAE 0.2034, constant-guess MAE 0.2612, ratio 0.779
  echo: 119 windows, mean observed 0.1191, mean target 0.1438, mean |obs-target| 0.1297
  reed: 104 windows, mean observed 0.2044, mean target 0.1424, mean |obs-target| 0.2194
  fan: 116 windows, mean observed 0.1922, mean target 0.1431, mean |obs-target| 0.1552
  lance: 121 windows, mean observed 0.2388, mean target 0.1429, mean |obs-target| 0.2096
  mortar: 30 windows, mean observed 0.7513, mean target 0.1213, mean |obs-target| 0.6374
  chakram: 66 windows, mean observed 0.5754, mean target 0.1355, mean |obs-target| 0.4598
== ablate
fit: 216 runs, 868 windows, 1 timeouts, 132 deaths, 116 s on 14 threads
dev: 144 runs, 556 windows, 8 timeouts, 74 deaths, 94 s on 14 threads
full  [0.05,0.12675,0.12713,0.11885,0.32019,1.41576,0.75337,0,0.04686,0,0,0]
threat-only [0.05,0.14073,0.14006,0.13338,0.33177,1.42583,0.7626,0,0,0,0,0]
dev MAE full 0.2044, threat-only 0.2051, full minus threat-only -0.0007
== headroom
v2: 54 rooms, mean |pred-target| 0.2800, max 0.8600, over 0.05: 27
v1: 54 rooms, mean |pred-target| 0.3916, max 0.7880, over 0.05: 51
== baseline
dev v2: 144 runs, 556 windows, 8 timeouts, 74 deaths, 99 s on 14 threads
v1 shipped strip (criterion): 144 runs, 558 windows, 0 timeouts, 76 deaths, 65 s on 14 threads
  crashed: seed 1005 lance bot 0: Error: Annealing requires a legal fallback
  crashed: seed 1001 chakram bot 0: Error: Annealing requires a legal fallback
  crashed: seed 1004 chakram bot 3: Error: Annealing requires a legal fallback
  crashed: seed 1008 chakram bot 3: Error: Annealing requires a legal fallback
  crashed: seed 1012 chakram bot 3: Error: Annealing requires a legal fallback
  crashed: seed 1020 chakram bot 3: Error: Annealing requires a legal fallback
  crashed: seed 1023 chakram bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1024 chakram bot 3: Error: Annealing requires a legal fallback
  mean |obs-target|: v2 0.2358, v1 shipped strip (criterion) 0.2461; paired v2 minus other by run -0.0210 [-0.0531, 0.0121], n 133
v1 matched request: 144 runs, 543 windows, 2 timeouts, 86 deaths, 105 s on 14 threads
  mean |obs-target|: v2 0.2358, v1 matched request 0.2638; paired v2 minus other by run -0.0477 [-0.0870, -0.0085], n 141
v2 live request (informational): 144 runs, 483 windows, 1 timeouts, 74 deaths, 76 s on 14 threads
  crashed: seed 1003 reed bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1007 reed bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1011 reed bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1013 reed bot 0: Error: Annealing requires a legal fallback
  crashed: seed 1015 reed bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1019 reed bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1022 reed bot 1: Error: Annealing requires a legal fallback
  crashed: seed 1001 chakram bot 0: Error: Annealing requires a legal fallback
  crashed: seed 1003 chakram bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1005 chakram bot 0: Error: Annealing requires a legal fallback
  crashed: seed 1009 chakram bot 0: Error: Annealing requires a legal fallback
  crashed: seed 1011 chakram bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1012 chakram bot 3: Error: Annealing requires a legal fallback
  crashed: seed 1015 chakram bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1016 chakram bot 3: Error: Annealing requires a legal fallback
  crashed: seed 1023 chakram bot 2: Error: Annealing requires a legal fallback
  crashed: seed 1024 chakram bot 3: Error: Annealing requires a legal fallback
  mean |obs-target|: v2 0.2358, v2 live request (informational) 0.2377; paired v2 minus other by run -0.0263 [-0.0670, 0.0189], n 124
```

## Phase 3 criteria

| Criterion | Result | Verdict |
|---|---|---|
| Tests 1-8 | pass | PASS |
| Table with 6 algorithms x 2 phases | `results/bakeoff.md`, `results/bakeoff.json`, 216 problems, 237 s | PASS |
| `--played` under 10 min | 402 s | PASS |
| No change to `DIRECTORS`, room or strip default planner, default `bossPolicy` | unchanged | PASS |

## Bake-off readings

- Phase A: hill 0.0494 and SA 0.0496 are not distinguishable (-0.0002 [-0.0009, 0.0005]). Genetic is +0.0013 [0.0000, 0.0028], MAP-Elites +0.0016 [0.0006, 0.0027].
- Genetic legal rate (0.769) is not lower than the others, so seam crossover costs little legality.
- Phase B is machine-dependent and not reproducible.
- Played: hill minus SA abs(observed-target) +0.0146 [-0.0234, 0.0461], n 22 of 24 seeds. No difference shown.
- Boss MCTS at equal mean rollouts (54), full run: a stronger boss than minimax on this measure. Player win rates echo/reed/fan are 15/31/55% against MCTS and 22/35/66% against minimax, and player HP lost is higher for all four bots. Repeated-tactic vulnerability is lower (9.1 vs 11.2). One deterministic seed, no interval; in `--quick` the HP-lost comparison is also higher for three of four bots (not `stand`). The script policy used 0 rollouts and is a no-search reference.

## champion-check --quick (72 s)

```

minimax
win rate by weapon: echo 46%, reed 67%, fan 83%
HP lost by player bot: mobile 51.3, dodgy 43.8, cover 81.8, stand 84.0
repeated-tactic vulnerability (stand - dodgy HP lost): 40.2
attack variety: 2.83 bits over 617 decisions
rollouts per decision: p50 24, p95 90, mean 29.5
decision latency: p50 0.87 ms, p95 4.12 ms, n 617
mcts budget set to 30 rollouts

script
win rate by weapon: echo 29%, reed 58%, fan 75%
HP lost by player bot: mobile 65.5, dodgy 54.7, cover 96.3, stand 72.2
repeated-tactic vulnerability (stand - dodgy HP lost): 17.5
attack variety: 2.96 bits over 552 decisions
rollouts per decision: p50 0, p95 0, mean 0.0 (no-search reference)
decision latency: p50 0.00 ms, p95 0.01 ms, n 552

mcts
win rate by weapon: echo 42%, reed 58%, fan 79%
HP lost by player bot: mobile 63.0, dodgy 57.8, cover 91.4, stand 82.1
repeated-tactic vulnerability (stand - dodgy HP lost): 24.2
attack variety: 2.79 bits over 479 decisions
rollouts per decision: p50 30, p95 30, mean 30.0
decision latency: p50 0.94 ms, p95 1.89 ms, n 479
```

## champion-check full (723 s)

```

minimax
win rate by weapon: echo 22%, reed 35%, fan 66%
HP lost by player bot: mobile 71.1, dodgy 68.0, cover 95.2, stand 79.3
repeated-tactic vulnerability (stand - dodgy HP lost): 11.2
attack variety: 2.94 bits over 6227 decisions
rollouts per decision: p50 28, p95 200, mean 53.6
decision latency: p50 0.78 ms, p95 5.93 ms, n 6227
mcts budget set to 54 rollouts

script
win rate by weapon: echo 17%, reed 33%, fan 52%
HP lost by player bot: mobile 75.5, dodgy 70.7, cover 97.8, stand 80.5
repeated-tactic vulnerability (stand - dodgy HP lost): 9.8
attack variety: 2.80 bits over 6277 decisions
rollouts per decision: p50 0, p95 0, mean 0.0 (no-search reference)
decision latency: p50 0.00 ms, p95 0.00 ms, n 6277

mcts
win rate by weapon: echo 15%, reed 31%, fan 55%
HP lost by player bot: mobile 77.5, dodgy 75.6, cover 96.9, stand 84.8
repeated-tactic vulnerability (stand - dodgy HP lost): 9.1
attack variety: 2.92 bits over 5437 decisions
rollouts per decision: p50 54, p95 54, mean 53.6
decision latency: p50 1.49 ms, p95 2.99 ms, n 5437
```

## Not checked

- No held-out run, no human play, no `--human` input file.
- The window-log download button and localStorage write were not exercised in a browser.
- The strip's sneak path (bots wake sleepers).
- Whether the budget-3 crash is reachable with echo in human play.
- `--probe` ms were measured on one machine, single runs.
