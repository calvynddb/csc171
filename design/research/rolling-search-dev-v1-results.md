# Rolling-room hill climbing versus matched-budget random search

Development evaluation, 14 December 2026 (Manila). The frozen protocol is [rolling-search-dev-v1.md](rolling-search-dev-v1.md). The evaluation used the production three-room planner and the native game engine with adaptive Trial 10 settings. The live comparison changed only the rolling search algorithm. The within-room reserve selector, safety rules, boss and reward system were common.

## Results

Hill climbing lowered the internal three-room objective, with an inconclusive effect on the objective score stored on the room emitted to the game. Across 143 fixed inputs, mean search energy was 0.24514 for hill climbing, 0.47044 for independent one-edit random search, and 0.44423 for the three-edit sensitivity. The paired difference against one-edit search was −0.22530 (95% seed-block interval [−0.24313, −0.20760]). Hill climbing scored lower on all 143 of these three-room searches. For the prespecified emitted-room score, the paired difference was +0.00071 (95% interval [−0.00057, +0.00212], lower is better), with 61 wins, 31 ties and 51 losses. The three-edit sensitivity gave +0.00085 (95% interval [−0.00047, +0.00229]) on the same emitted-room measure.

| Mean fixed-input score | Hill climbing | One-edit random | Three-edit random |
| --- | ---: | ---: | ---: |
| Common initial three-room plan | 0.58959 | 0.58959 | 0.58959 |
| Selected three-room plan | 0.24514 | 0.47044 | 0.44423 |
| Selected room before layout and staging | 0.15370 | 0.16201 | 0.16202 |
| Stored score on emitted room | 0.17343 | 0.17272 | 0.17258 |

The room score is a stored production estimate of target loss error and openings. It does not rescore the final dressed geometry. No fixed case used the flagged initial or emitted-room fallback. The shared layout returned its input in 1 hill-climbing case and 12 cases per random comparator. This sentinel includes unchanged results and cannot establish why the score advantage shrank. Every captured fixed input was the first eligible rolling commit, at revision 3 with one learned room and zero frozen slots. The Reed pair on seed 73101 supplied no committed rolling request in the hill arm, which timed out after three clears. The random arm cleared eight. Both runs remain in the live denominator. Performance on later fixed requests remains unmeasured.

The two random comparators retained their best legal plan under the same objective, initial state, proposal operators, and attempt and evaluation limits. One-edit search repeatedly sampled from the initial plan. The sensitivity allowed up to three successive edits before resetting to that plan, advancing to the last legal proposal without score-guided acceptance. These comparators cover different reachable neighborhoods from the iterative incumbent, even with the same operators and number of calls. Across 143 inputs, each used 128,843 objective calls, including one initial call per request, and 128,700 attempted edits. Hill climbing, one-edit random and three-edit random generated 30,897, 29,403 and 29,375 invalid proposals, respectively. Duplicate calls numbered 44,535, 78,283 and 62,283. Invalid and duplicate proposals consumed the common budget. Median instrumented search times were 109.7, 100.8 and 100.9 ms (95th percentiles 130.0, 116.7 and 116.7 ms) under concurrent load, including duplicate accounting.

## Live engine validation

The eight-clear endpoint was met in 65/144 hill-climbing runs and 62/144 random-search runs. The paired difference was +2.08 percentage points (95% seed-block interval [−5.56, +9.72]). Both arms completed in 44 pairs, only hill climbing in 21, only random search in 18, and neither in 61. Hill climbing had 78 defeats and random search had 81. Each had one active-time limit and zero technical stops. Mean ordinary clears were 6.81 and 6.92, respectively.

| Weapon | Hill climbing clears 8 | Random search clears 8 | Paired difference in percentage points [95% interval] |
| --- | ---: | ---: | ---: |
| Echo Bell | 23/48 | 26/48 | −6.25 [−25.00, +12.50] |
| Shell Fan | 2/48 | 1/48 | +2.08 [−4.17, +8.33] |
| Reed Blowpipe | 40/48 | 35/48 | +10.42 [−6.25, +25.00] |

Eighty-one hill-climbing runs and 84 random-search runs reached the eighth ordinary fight. The full ordinary-ordinal reach and clear counts are in the machine-readable report. Mean absolute error against the room's damage target was 0.2033 across 1,030 recorded hill-climbing closures and 0.1876 across 1,037 random-search closures, including 50 and 40 defeat closures, respectively. Damage is cumulative damage taken divided by entry HP. The diagnostic reflects rooms with recorded closures, provides no estimate for unreached rooms, and cannot establish player benefit.

All 288 runs applied real upgrades. There were 401 matched rewards across shared milestones, no mismatching shared choices, and 12 first-arm-only and 17 second-arm-only milestones. Mean planned, staged and spent costs per entered ordinary room were 11.79, 14.61 and 14.38 for hill climbing and 10.44, 13.15 and 13.06 for random search. Later rooms can differ in progression, history and resources as a consequence of earlier encounters. The live engine comparison therefore measures the two planner policies across a run under shared rules. The fixed-input comparison isolates search on identical requests.

## Evidence and scope

The 144 pairs used 48 fresh development layouts and three weapons, with 24 close and 24 sustain assignments per weapon. Each style had 12 pairs per order within each weapon. Intervals resample 48 whole seed blocks with 10,000 replicates. Six separate QA pairs checked native planner and committed-plan parity, deterministic engine input replay, both orders, and actual upgrades. Six disjoint workers completed the evaluation in roughly 5 minutes 18 seconds. The audited archives include one record per pair and a SHA-256 for each gzip file in the report.

The data support an internal three-room optimization result against the two tested local baselines. The emitted-room and live endpoints leave practical improvement unresolved. The experiment used development bots and measured neither human experience nor perceived adaptation. Historical counter experiments answer separate questions.

- [Locked design and reproduction commands](rolling-search-dev-v1.md)
- [Assignment and source lock](../../production/qa/evidence/rolling-search-dev-v1/lock.json) (`c0a6869576809ebfceaf93345b2e71a0310401927ec09f3961b1140c11b643a6`)
- [Machine-readable results and raw checksums](../../production/qa/evidence/rolling-search-dev-v1/report.json)
- [QA evidence](../../production/qa/evidence/rolling-search-dev-v1/qa.json) and [raw paired records](../../production/qa/evidence/rolling-search-dev-v1/)
