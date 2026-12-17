# Strip directors: algorithms vs rules

Shards read (144): elites-chakram-close.json, elites-chakram-cover.json, elites-chakram-dodgy.json, elites-chakram-mobile.json, elites-echo-close.json, elites-echo-cover.json, elites-echo-dodgy.json, elites-echo-mobile.json, elites-fan-close.json, elites-fan-cover.json, elites-fan-dodgy.json, elites-fan-mobile.json, elites-lance-close.json, elites-lance-cover.json, elites-lance-dodgy.json, elites-lance-mobile.json, elites-mortar-close.json, elites-mortar-cover.json, elites-mortar-dodgy.json, elites-mortar-mobile.json, elites-reed-close.json, elites-reed-cover.json, elites-reed-dodgy.json, elites-reed-mobile.json, genetic-chakram-close.json, genetic-chakram-cover.json, genetic-chakram-dodgy.json, genetic-chakram-mobile.json, genetic-echo-close.json, genetic-echo-cover.json, genetic-echo-dodgy.json, genetic-echo-mobile.json, genetic-fan-close.json, genetic-fan-cover.json, genetic-fan-dodgy.json, genetic-fan-mobile.json, genetic-lance-close.json, genetic-lance-cover.json, genetic-lance-dodgy.json, genetic-lance-mobile.json, genetic-mortar-close.json, genetic-mortar-cover.json, genetic-mortar-dodgy.json, genetic-mortar-mobile.json, genetic-reed-close.json, genetic-reed-cover.json, genetic-reed-dodgy.json, genetic-reed-mobile.json, hill-chakram-close.json, hill-chakram-cover.json, hill-chakram-dodgy.json, hill-chakram-mobile.json, hill-echo-close.json, hill-echo-cover.json, hill-echo-dodgy.json, hill-echo-mobile.json, hill-fan-close.json, hill-fan-cover.json, hill-fan-dodgy.json, hill-fan-mobile.json, hill-lance-close.json, hill-lance-cover.json, hill-lance-dodgy.json, hill-lance-mobile.json, hill-mortar-close.json, hill-mortar-cover.json, hill-mortar-dodgy.json, hill-mortar-mobile.json, hill-reed-close.json, hill-reed-cover.json, hill-reed-dodgy.json, hill-reed-mobile.json, perf-chakram-close.json, perf-chakram-cover.json, perf-chakram-dodgy.json, perf-chakram-mobile.json, perf-echo-close.json, perf-echo-cover.json, perf-echo-dodgy.json, perf-echo-mobile.json, perf-fan-close.json, perf-fan-cover.json, perf-fan-dodgy.json, perf-fan-mobile.json, perf-lance-close.json, perf-lance-cover.json, perf-lance-dodgy.json, perf-lance-mobile.json, perf-mortar-close.json, perf-mortar-cover.json, perf-mortar-dodgy.json, perf-mortar-mobile.json, perf-reed-close.json, perf-reed-cover.json, perf-reed-dodgy.json, perf-reed-mobile.json, rules-chakram-close.json, rules-chakram-cover.json, rules-chakram-dodgy.json, rules-chakram-mobile.json, rules-echo-close.json, rules-echo-cover.json, rules-echo-dodgy.json, rules-echo-mobile.json, rules-fan-close.json, rules-fan-cover.json, rules-fan-dodgy.json, rules-fan-mobile.json, rules-lance-close.json, rules-lance-cover.json, rules-lance-dodgy.json, rules-lance-mobile.json, rules-mortar-close.json, rules-mortar-cover.json, rules-mortar-dodgy.json, rules-mortar-mobile.json, rules-reed-close.json, rules-reed-cover.json, rules-reed-dodgy.json, rules-reed-mobile.json, sa-chakram-close.json, sa-chakram-cover.json, sa-chakram-dodgy.json, sa-chakram-mobile.json, sa-echo-close.json, sa-echo-cover.json, sa-echo-dodgy.json, sa-echo-mobile.json, sa-fan-close.json, sa-fan-cover.json, sa-fan-dodgy.json, sa-fan-mobile.json, sa-lance-close.json, sa-lance-cover.json, sa-lance-dodgy.json, sa-lance-mobile.json, sa-mortar-close.json, sa-mortar-cover.json, sa-mortar-dodgy.json, sa-mortar-mobile.json, sa-reed-close.json, sa-reed-cover.json, sa-reed-dodgy.json, sa-reed-mobile.json

## Verdict

Rule: beats rules only if mean paired diff <= -0.05 AND whole 95% interval < 0, primary weapons (echo, reed, fan) pooled.

None clearly beats rules.
Best by mean diff: hill (n=267, mean diff -0.0016, 95% CI [-0.0130, 0.0098], mean absError 0.1200).

## Primary weapons pooled

absError = mean |observed - target| per run, lower is better. Diff = algorithm - rules, negative is better.

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 265 | 0.1370 | 0.0165 | [0.0031, 0.0290] | 50.6683 | 2.5579 | 0 | 0.2917 | 2.9479 | 23 |
| hill | 267 | 0.1200 | -0.0016 | [-0.0130, 0.0098] | 334.1224 | 78.5042 | 0 | 0.2882 | 4.2396 | 21 |
| sa | 266 | 0.1256 | 0.0004 | [-0.0130, 0.0134] | 262.7517 | 78.1567 | 0 | 0.2708 | 4.7153 | 22 |
| genetic | 267 | 0.1339 | 0.0110 | [-0.0019, 0.0240] | 554.8605 | 79.1312 | 1 | 0.2674 | 4.1111 | 21 |
| elites | 267 | 0.1380 | 0.0164 | [0.0031, 0.0304] | 329.5791 | 123.0224 | 0 | 0.2500 | 4.0694 | 21 |

## Primary weapons per weapon

### echo

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 82 | 0.1470 | 0.0374 | [0.0068, 0.0651] | 36.7454 | 2.5592 | 0 | 0.2813 | 2.9583 | 14 |
| hill | 85 | 0.1044 | -0.0104 | [-0.0341, 0.0099] | 213.5439 | 72.5046 | 0 | 0.2500 | 4.1250 | 11 |
| sa | 85 | 0.1081 | -0.0066 | [-0.0322, 0.0161] | 220.9953 | 76.7516 | 0 | 0.2396 | 4.6354 | 11 |
| genetic | 85 | 0.1092 | -0.0056 | [-0.0333, 0.0187] | 231.7425 | 81.3711 | 0 | 0.2188 | 4.3125 | 11 |
| elites | 84 | 0.0995 | -0.0130 | [-0.0385, 0.0093] | 329.5791 | 141.3183 | 0 | 0.1667 | 4.2083 | 12 |

### reed

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 91 | 0.1295 | -0.0224 | [-0.0408, -0.0046] | 50.6683 | 3.3741 | 0 | 0.3021 | 2.9792 | 5 |
| hill | 90 | 0.1485 | 0.0006 | [-0.0179, 0.0192] | 334.1224 | 88.8431 | 0 | 0.2813 | 4.3125 | 6 |
| sa | 92 | 0.1544 | 0.0002 | [-0.0252, 0.0271] | 262.7517 | 84.7971 | 0 | 0.2708 | 4.8438 | 4 |
| genetic | 92 | 0.1668 | 0.0126 | [-0.0106, 0.0376] | 554.8605 | 88.5206 | 1 | 0.2708 | 3.9583 | 4 |
| elites | 90 | 0.1844 | 0.0349 | [0.0138, 0.0591] | 261.6444 | 122.7357 | 0 | 0.2813 | 3.9479 | 6 |

### fan

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 92 | 0.1355 | 0.0362 | [0.0197, 0.0540] | 20.5816 | 1.7404 | 0 | 0.2917 | 2.9063 | 4 |
| hill | 92 | 0.1065 | 0.0043 | [-0.0134, 0.0243] | 218.4837 | 74.1647 | 0 | 0.3333 | 4.2813 | 4 |
| sa | 89 | 0.1126 | 0.0072 | [-0.0085, 0.0244] | 249.3836 | 72.9212 | 0 | 0.3021 | 4.6667 | 7 |
| genetic | 90 | 0.1237 | 0.0251 | [0.0096, 0.0424] | 224.3296 | 67.5019 | 0 | 0.3125 | 4.0625 | 6 |
| elites | 93 | 0.1279 | 0.0250 | [0.0044, 0.0504] | 201.7782 | 105.0131 | 0 | 0.3021 | 4.0521 | 3 |

## Secondary weapons pooled (not in verdict)

Weapons: chakram, lance, mortar

| algorithm | n pairs | mean absError | mean diff vs rules | 95% CI | planner p95 max ms | planner p95 mean ms | timeouts | death rate | mean variety | rows missing pair |
|---|---|---|---|---|---|---|---|---|---|---|
| perf | 154 | 0.2201 | -0.0506 | [-0.0796, -0.0212] | 40.6289 | 2.2489 | 0 | 0.7500 | 1.8472 | 134 |
| hill | 154 | 0.2595 | -0.0191 | [-0.0475, 0.0093] | 224.2580 | 62.6817 | 0 | 0.7569 | 2.3438 | 134 |
| sa | 151 | 0.2503 | -0.0354 | [-0.0591, -0.0126] | 228.4967 | 62.3486 | 0 | 0.7639 | 2.4861 | 137 |
| genetic | 158 | 0.2410 | -0.0384 | [-0.0645, -0.0127] | 216.1690 | 61.5038 | 0 | 0.7674 | 2.2674 | 130 |
| elites | 163 | 0.2940 | 0.0065 | [-0.0146, 0.0276] | 297.1647 | 96.0165 | 0 | 0.7708 | 2.2639 | 125 |

## Missing shards

None (every algorithm has rows for every weapon seen).

## Limitations

- Bots, not humans: errors reflect scripted players.
- Dev seeds only (1001-1024): no held-out seeds; do not read as generalisation.
- Windows per run differ; each run is weighted equally, not each window.
- Small n where a row shows few pairs: bootstrap intervals are then unreliable. Rows missing a pair are dropped from the paired stats.
- Planner, timeout, death and variety columns use all of an algorithm's rows, paired or not.
- Runs that closed no fight (the bot died or stalled in the first room) have no error to measure and are left out of the paired error. This is most of the "missing pair" counts and is heavy for lance, mortar and chakram (death rate about 75%), so the secondary table rests on the few runs that survived a first room and must not be read as a ranking.
