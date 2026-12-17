# Strip directors: algorithms vs rules

Shards read (72): elites-echo-close.json, elites-echo-cover.json, elites-echo-dodgy.json, elites-echo-mobile.json, elites-fan-close.json, elites-fan-cover.json, elites-fan-dodgy.json, elites-fan-mobile.json, elites-reed-close.json, elites-reed-cover.json, elites-reed-dodgy.json, elites-reed-mobile.json, genetic-echo-close.json, genetic-echo-cover.json, genetic-echo-dodgy.json, genetic-echo-mobile.json, genetic-fan-close.json, genetic-fan-cover.json, genetic-fan-dodgy.json, genetic-fan-mobile.json, genetic-reed-close.json, genetic-reed-cover.json, genetic-reed-dodgy.json, genetic-reed-mobile.json, hill-echo-close.json, hill-echo-cover.json, hill-echo-dodgy.json, hill-echo-mobile.json, hill-fan-close.json, hill-fan-cover.json, hill-fan-dodgy.json, hill-fan-mobile.json, hill-reed-close.json, hill-reed-cover.json, hill-reed-dodgy.json, hill-reed-mobile.json, perf-echo-close.json, perf-echo-cover.json, perf-echo-dodgy.json, perf-echo-mobile.json, perf-fan-close.json, perf-fan-cover.json, perf-fan-dodgy.json, perf-fan-mobile.json, perf-reed-close.json, perf-reed-cover.json, perf-reed-dodgy.json, perf-reed-mobile.json, rules-echo-close.json, rules-echo-cover.json, rules-echo-dodgy.json, rules-echo-mobile.json, rules-fan-close.json, rules-fan-cover.json, rules-fan-dodgy.json, rules-fan-mobile.json, rules-reed-close.json, rules-reed-cover.json, rules-reed-dodgy.json, rules-reed-mobile.json, sa-echo-close.json, sa-echo-cover.json, sa-echo-dodgy.json, sa-echo-mobile.json, sa-fan-close.json, sa-fan-cover.json, sa-fan-dodgy.json, sa-fan-mobile.json, sa-reed-close.json, sa-reed-cover.json, sa-reed-dodgy.json, sa-reed-mobile.json

## Verdict

Rule: beats rules only if mean paired diff <= -0.05 AND whole 95% interval < 0, primary weapons (echo, reed, fan) pooled.

None clearly beats rules.
Best by mean diff: elites (n=44, mean diff -0.0190, 95% CI [-0.0479, 0.0049], mean absError 0.1208).

## Primary weapons pooled

absError = mean |observed - target| per run, lower is better. Diff = algorithm - rules, negative is better.

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 40 | 0.1102 | -0.0018 | [-0.0253, 0.0230] | 41.1236 | 11.8899 | 0 | 0.3333 | 2.7708 | 8 |
| hill | 44 | 0.1313 | -0.0042 | [-0.0342, 0.0242] | 265.1766 | 138.6765 | 0 | 0.3750 | 4.2083 | 4 |
| sa | 41 | 0.1180 | -0.0183 | [-0.0493, 0.0068] | 247.1574 | 135.2211 | 0 | 0.2708 | 4.6458 | 7 |
| genetic | 44 | 0.1224 | -0.0175 | [-0.0562, 0.0190] | 264.9065 | 115.7548 | 0 | 0.3125 | 4.1250 | 4 |
| elites | 44 | 0.1208 | -0.0190 | [-0.0479, 0.0049] | 328.0894 | 180.2164 | 0 | 0.2500 | 4.5417 | 4 |

## Primary weapons per weapon

### echo

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 13 | 0.1043 | -0.0351 | [-0.0816, 0.0002] | 39.7322 | 12.1211 | 0 | 0.2500 | 2.8750 | 3 |
| hill | 14 | 0.1253 | -0.0440 | [-0.1111, 0.0075] | 242.0714 | 135.5851 | 0 | 0.3750 | 3.9375 | 2 |
| sa | 14 | 0.1225 | -0.0468 | [-0.1152, 0.0003] | 233.0408 | 135.8989 | 0 | 0.2500 | 4.8125 | 2 |
| genetic | 14 | 0.1009 | -0.0684 | [-0.1582, -0.0004] | 129.6893 | 74.3026 | 0 | 0.2500 | 4.1250 | 2 |
| elites | 14 | 0.1181 | -0.0512 | [-0.1260, 0.0067] | 328.0894 | 187.8830 | 0 | 0.1875 | 5.0000 | 2 |

### reed

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 13 | 0.1208 | 0.0140 | [-0.0216, 0.0645] | 41.1236 | 12.5042 | 0 | 0.4375 | 2.7500 | 3 |
| hill | 16 | 0.1521 | 0.0076 | [-0.0288, 0.0635] | 224.6127 | 136.8053 | 0 | 0.3750 | 4.4375 | 0 |
| sa | 15 | 0.1259 | -0.0077 | [-0.0545, 0.0260] | 234.8826 | 143.9303 | 0 | 0.2500 | 4.6875 | 1 |
| genetic | 16 | 0.1500 | 0.0055 | [-0.0464, 0.0683] | 239.6330 | 123.6601 | 0 | 0.2500 | 4.3125 | 0 |
| elites | 16 | 0.1343 | -0.0102 | [-0.0359, 0.0140] | 276.7425 | 160.7019 | 0 | 0.1875 | 4.6250 | 0 |

### fan

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 14 | 0.1059 | 0.0144 | [-0.0171, 0.0481] | 40.3585 | 11.0444 | 0 | 0.3125 | 2.6875 | 2 |
| hill | 14 | 0.1135 | 0.0220 | [-0.0061, 0.0500] | 265.1766 | 143.6391 | 0 | 0.3750 | 4.2500 | 2 |
| sa | 12 | 0.1029 | 0.0018 | [-0.0319, 0.0399] | 247.1574 | 125.8339 | 0 | 0.3125 | 4.4375 | 4 |
| genetic | 14 | 0.1123 | 0.0072 | [-0.0279, 0.0562] | 264.9065 | 149.3018 | 0 | 0.4375 | 3.9375 | 2 |
| elites | 14 | 0.1082 | 0.0031 | [-0.0261, 0.0382] | 303.1883 | 192.0643 | 0 | 0.3750 | 4.0000 | 2 |

## Secondary weapons pooled (not in verdict)

Weapons: none

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 0 | n/a | n/a | [n/a, n/a] | n/a | n/a | 0 | n/a | n/a | 0 |
| hill | 0 | n/a | n/a | [n/a, n/a] | n/a | n/a | 0 | n/a | n/a | 0 |
| sa | 0 | n/a | n/a | [n/a, n/a] | n/a | n/a | 0 | n/a | n/a | 0 |
| genetic | 0 | n/a | n/a | [n/a, n/a] | n/a | n/a | 0 | n/a | n/a | 0 |
| elites | 0 | n/a | n/a | [n/a, n/a] | n/a | n/a | 0 | n/a | n/a | 0 |

## Missing shards

None (every algorithm has rows for every weapon seen).

## Limitations

- Bots, not humans: errors reflect scripted players.
- Dev seeds only (1001-1024): no held-out seeds; do not read as generalisation.
- Windows per run differ; each run is weighted equally, not each window.
- Small n where a row shows few pairs: bootstrap intervals are then unreliable. Rows missing a pair are dropped from the paired stats.
- Planner, timeout, death and variety columns use all of an algorithm's rows, paired or not.
- Runs that closed no fight (the bot died or stalled in the first room) have no error to measure and are left out of the paired error. This is most of the "missing pair" counts and is heavy for lance, mortar and chakram (death rate about 75%), so the secondary table rests on the few runs that survived a first room and must not be read as a ranking.
