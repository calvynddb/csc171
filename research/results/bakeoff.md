# Bake-off (216 problems)

Phase A: 900 attempted evaluations, reproducible. Phase B: equal time (SA Phase A ms per problem), machine-dependent and NOT reproducible.
Error is the mean room |predicted - target| over unfrozen rooms. Differences are paired, bootstrapped by seed.

| phase | algorithm | energy | minus SA [95%] | error | legal rate | ms p50 | ms p95 | cells | evaluations |
|---|---|---|---|---|---|---|---|---|---|
| A | rules | 0.1423 | 0.0926 [0.0922, 0.0930] | 0.0790 | - | 0.0 | 0.1 | - | 0 |
| A | random | 0.1017 | 0.0521 [0.0492, 0.0551] | 0.0379 | 0.761 | 106.3 | 161.5 | - | 900 |
| A | hill | 0.0494 | -0.0002 [-0.0009, 0.0005] | 0.0014 | 0.780 | 94.4 | 133.3 | - | 900 |
| A | sa | 0.0496 | 0.0000 [0.0000, 0.0000] | 0.0016 | 0.778 | 98.2 | 136.6 | - | 900 |
| A | genetic | 0.0509 | 0.0013 [0.0000, 0.0028] | 0.0020 | 0.769 | 101.0 | 138.1 | - | 900 |
| A | elites | 0.0512 | 0.0016 [0.0006, 0.0027] | 0.0022 | 0.777 | 167.2 | 238.5 | 2.9 | 900 |
| B | rules | 0.1423 | 0.0913 [0.0897, 0.0924] | 0.0790 | - | 0.0 | 0.1 | - | 0 |
| B | random | 0.1022 | 0.0513 [0.0475, 0.0544] | 0.0390 | 0.759 | 98.4 | 136.7 | - | 832 |
| B | hill | 0.0495 | -0.0015 [-0.0031, -0.0003] | 0.0014 | 0.779 | 98.3 | 136.7 | - | 921 |
| B | sa | 0.0510 | 0.0000 [0.0000, 0.0000] | 0.0023 | 0.779 | 98.3 | 136.8 | - | 908 |
| B | genetic | 0.0525 | 0.0015 [0.0000, 0.0031] | 0.0028 | 0.768 | 98.3 | 136.8 | - | 918 |
| B | elites | 0.0592 | 0.0083 [0.0068, 0.0099] | 0.0076 | 0.769 | 98.3 | 136.7 | 2.7 | 553 |

## Played (dev seeds, echo, rotating bots)

- mean |observed - target|: hill 0.1492, sa 0.1297; hill minus sa by run 0.0146 [-0.0234, 0.0461], n 22
- mean |observed - predicted|: hill 0.1495, sa 0.1311; hill minus sa by run 0.0135 [-0.0242, 0.0452], n 22
- hill: 129 windows, 1 timeouts, 6 deaths
- sa: 119 windows, 4 timeouts, 3 deaths
