# Reactive director probe: archived gated development harness

This is a six-case exploratory sensitivity check per planner and policy, not a rerun of the full benchmark or a qualification for human play. It uses the existing archived gated/tidal fit harness with frozen predictor coefficients, disabled adaptive budgeting, and no current free-play kit. Seeds 1001–1003, Echo and Fan, rules/hill/simulated annealing, mobile and reactive; 36 runs. Each run stops after eight chunks (six ordinary fights if complete), death, or the harness 90-second room stall. No held-out seeds.

## Policy check

The control is existing mobile. The reactive variant keeps its target/path/firing policy but waits 12 ticks (~200 ms) after seeing one of a subset of nearby warning footprints, tests eight wall-valid escape directions with short lookahead, and temporarily releases fire only for a safer move. It may dodge on a committed threat if a short move is still unsafe and a longer one improves clearance. Shape detection is an approximation of visible cues, not pixel vision: it accesses exact live actor orientation, lock state, zones, walls, and cooldown; direction scoring can overestimate lines beyond walls. It inherits engine-exact target/collision information from mobile. It is not an oracle: no future outcomes or director internals. It does not solve bullet patterns, track all attacks, learn over runs, explore builds or aim like a person. Fire interruptions below count ticks of suppressed input, not confirmed canceled shots.

## Per-condition results

Each number is the unweighted mean of per-run means over completed ordinary fight windows, not a mean over all accumulated rooms. Death/stall and completed windows are shown separately; zero-window runs would be excluded only from loss/error means. Loss is cumulative gross damage divided by entry HP for each window.
| Policy | Planner | Runs with windows / total | Deaths | Stalls | Completed fights | Mean target error | Mean gross loss | Reactive movement ticks | Held-fire suppressed ticks | Dodge requests |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| mobile | rules | 6/6 | 0 | 0 | 36 | 0.0795 | 0.0574 | 0 | 0 | 0 |
| mobile | hill | 6/6 | 1 | 0 | 33 | 0.0943 | 0.0468 | 0 | 0 | 0 |
| mobile | sa | 5/6 | 1 | 0 | 30 | 0.0989 | 0.1067 | 0 | 0 | 0 |
| reactive | rules | 6/6 | 0 | 0 | 36 | 0.0761 | 0.0608 | 102 | 102 | 1 |
| reactive | hill | 6/6 | 0 | 0 | 36 | 0.0923 | 0.0485 | 888 | 888 | 1 |
| reactive | sa | 5/6 | 3 | 1 | 20 | 0.1184 | 0.1128 | 5916 | 5916 | 5 |

## Matched-seed contrasts

Pair by seed and weapon, and truncate each pair to its shared completed fight prefix. The unit is the seed/weapon case; negative error differences favor the first condition. Prefix matching reduces the mismatch in number of completed fights but does not remove survivor bias or make the rooms identical. No confidence claim is made from three seeds.

| First minus second | Pairs / intended | Common fights | Mean target-error difference | Mean gross-loss difference | Target-error wins / ties / losses |
|---|---:|---:|---:|---:|---:|
| mobile: hill - rules | 6/6 | 33 | +0.0179 | -0.0144 | 2/0/4 |
| mobile: sa - rules | 5/6 | 30 | +0.0140 | +0.0549 | 2/0/3 |
| reactive: hill - rules | 6/6 | 36 | +0.0163 | -0.0123 | 2/1/3 |
| reactive: sa - rules | 5/6 | 20 | +0.0335 | +0.0598 | 0/1/4 |
| rules: reactive - mobile | 6/6 | 36 | -0.0035 | +0.0035 | 2/3/1 |
| hill: reactive - mobile | 6/6 | 33 | -0.0056 | +0.0044 | 1/5/0 |
| sa: reactive - mobile | 5/6 | 20 | +0.0191 | -0.0062 | 1/2/2 |

The reactive policy did not qualify as uniformly stronger. On seed 1001 with Fan and SA, it stalled after one fight and suppressed held fire on 4,887 out of 5,899 run ticks. The mobile control cleared six on that same seed and weapon. On seed 1002 with Fan and SA, both policies died before closing a fight, at tick 832; those records contribute to death counts but not target error. Rules had lower matched-prefix mean target error than hill or SA under either policy in this small probe.

The rules, hill and simulated annealing planners saw exactly matched mode policies; they can nevertheless generate different rooms and targets. Pilot effect sizes or rankings here should not change the original acceptance thresholds. Calibration, archived build behavior and opponent reaction are intentionally not conflated. Raw per-window observations and action counts are in [rows.json](rows.json).
