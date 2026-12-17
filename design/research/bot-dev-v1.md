# Development bot benchmark v1 · 12 December 2026

Offline engineering diagnostic only. No human assignments. The experimental unit is a matched seed, weapon and policy pair. The four development seeds repeat across policies. Descriptive results cannot isolate hill climbing, establish human perception or certify fairness. The earlier optimizer comparison measures its own objective.

## Methods adapted

- [Spronck et al., §§4.4 and 5.4](https://doi.org/10.1007/s10994-006-6205-6) tested fixed and switching opponents. Difficulty scaling used 100 tests per condition with 150 encounters each and scored the last 100. Here fixed policies repeat across seeds. No learning warmup or discarded deaths.
- [Liapis et al., §§3.2–3.3](https://doi.org/10.1007/978-3-319-16549-3_27) used a worst-case survival persona as a feasibility check and ten randomized plays for specialized critics. Here survival is a measured baseline. No level filtering or claim of reproducing evolved personas.
- [Silva et al., §§4–6](https://doi.org/10.1016/j.entcom.2016.10.002) compared static and dynamic agents over 20 matches per experiment, examined 15-second logs and tested people separately. Here each run logs 900-tick snapshots plus event traces. No inference about perceived difficulty.
- [Hansen et al., §2.2](https://arxiv.org/pdf/1605.03560#page=5) distinguish quality at fixed evaluations from evaluations to a target. They prefer fixed targets. This distinction applies only to the separate optimizer benchmark.

## Reproduce from checkout with Node 24

~~~powershell
node scripts/paired-bot-benchmark.mjs --calibrate
node scripts/paired-bot-benchmark.mjs --evaluate --verify
node scripts/paired-bot-report.mjs
node --test tests/paired-bot-benchmark.test.mjs tests/shield-practice.test.mjs
npm.cmd run lint
git diff --check
~~~

Evidence lives in production/qa/evidence/bot-dev-v1. The runner writes exclusive pair checkpoints. Omit --verify to skip completed pairs when resuming. Verification replays saved inputs through a fresh simulator while checking the regenerated policy inputs and final result hash. Independent input recording continues beyond the game's 36,000-input recording cap. No claim that a long record exercised that boundary. The lock hashes the two runner/controller sources and records the content version, matrix and targets. Use the same checkout and source line endings.

Development used 1001–1004. An initial serial calibration stopped after two pairs to switch to parallel workers. The complete parallel pass before ring avoidance cleared eight in 0/64 runs. The locked version reached eight in 12/64 calibration runs. Both reached six in 47/64. These overlapping calibration results are excluded from evaluation. The final calibration workers were still finishing when the locked evaluation began. No evaluation-driven controller changes.

The evaluation lock predates the first evaluation result. One attempt per arm on 1013, 1015, 1016 and 1017 across six survival starters and Reed sustain and burst. Alternate arm order by seed and case. Reruns check determinism only. Each run starts fresh with director-20, protocol 3, shared planted Screen, matched settings and all rewards skipped through the real offer ledger. Stop on death, eight ordinary clears or 720 active seconds. Separate guard at 45,000 input calls. No forced spawns, HP changes, injected clears or boss shortcuts.

The controller reads simulation coordinates and visible attack state at tick resolution. It uses a local movement waypoint, lateral escape, missile projections and visible boss ring timing. These reactions can exceed human precision. Survival generally fires with line of sight. Sustain keeps firing within range. Burst waits after two accepted Reed shots for at least ten ready ticks or a third of cooldown, whichever is longer. Its range and line-of-sight estimates approximate real opportunities. Judge manipulation by recorded qualifications. A talent for surviving one weapon does not establish competence on others.

The report uses classifier v3 native birth geometry, same-tick active tactics, full formations only, separate solo outcomes and incidental depth matches. Multiple active tactics can share a wave. A zero resolved denominator produces null. Counts of veto samples are repeated observations. A last-damage boss action is context only. Progress tuples contain tick, HP, ordinary clears, shots, x and y. A technical or time exit is distinct from death. No independent causal classifier for temporary path stalls. The report counts bounded attack answers separately from Screen blocks. Movement alone earns no credit.

The isolated Reed 1002 fixture uses contrived positions. Both arms block at tick 7 and release at 37. The protected caster ends at 40 HP under frontal fire versus 7.5 after a flank. The six-cost scheduler fixture checks admission parity separately. Neither contributes to natural exposure.
## Locked results

All 32 pairs completed with matched starting HP and equal planned budget, body cap and reserve at shared ordinary rooms. All 64 regenerated input sequences and result hashes agreed. No step guard or clock exits. No run reached the built-in recording cap. Three second arms reached extra reward milestones. All picks stayed empty.

| Measure | Adaptive | Depth |
|---|---:|---:|
| Runs, deaths, eight clears | 32, 19, 13 | 32, 25, 7 |
| Entered ordinary 7 / 8 | 18 / 17 | 22 / 15 |
| Cleared ordinary 6 / 7 | 27 / 17 | 27 / 15 |
| Reserve decisions / observed waves | 208 / 214 | 212 / 220 |
| Waves with veto samples | 89 | 14 |
| Reserve spent / available across reached rooms | 680 / 713 | 693 / 738 |
| Native reinforcement births | 397 | 333 |
| Full / solo / miss per resolved tactic | 37 / 56 / 357 | 0 / 40 / 406 |
| Distinct waves with full credit | 29 | 0 |
| Unexpired tactics without decision | 13 | 18 |
| Expired intervals / gaps | 140 / 3 | 150 / 0 |
| Recorded warnings / omitted | 928 / 60 | 652 / 0 |
| Attributed / ambiguous / unavailable attacks | 210 / 49 / 669 | 192 / 63 / 397 |

Adaptive decisions produced 163 material revisions with births, 30 geometry fallbacks and 15 default matches. All 32 pair differences were defined. Mean equally weighted adaptive minus depth full-match rate was +7.34 percentage points, 19 positive and 13 tied. Zero observed coincidental full control matches warrants checking control catalog reachability before attributing differences to behavior selection. Differences in reached rooms affect totals. Three earlier gaps retain exact lock samples. No censored or unresolved active tactics. Interrupted rooms without a decision remain visible. Generic motion earns nothing. Dodge overlap occurred twice per arm and does not establish intent.

Only one active Screen formation matched by geometry. Two Screen bindings occurred in adaptive Reed sustain 1015, chunks 10 and 11. One engaged. Neither logged a block, release or interruption. No natural demonstration of a planted shield changing play.

Survival reached six in 39/48 (target 36) and eight in 11/48 (target 24, failed). Eight-clear counts out of eight per starter were Echo 2, Reed 5, Fan 1, Lance 3, Mortar 0 and Chakram 0. Both specialist policies met the 6/8 qualification target with 8/8 each. Burst qualified in zero sustain runs. Sustain also qualified in seven burst runs and all 48 survival runs. Policies overlap substantially. No clean sustain-only causal contrast.

Evaluation summary SHA-256 is 918e406062eb7bb3c0bbe6c2b623698421fbac6aa1320853dea53b179b8874e1. Each pair includes its compressed record digest in summary.json. Nine focused tests, TypeScript lint and diff check passed.
