# Selecting and evaluating the encounter director

The [strip-47 exploratory results](../../research/results/two-timescale-exploratory.md) include a one-player paired pilot against depth-only and a 36-pair Fan bot diagnostic per firing policy. The pilot's analysis unit is one player; its repeated rooms and earlier versions are not new participants. The bot test holds room and roster fixed and toggles teammate cover, not the full director. Count first-kill warnings and actual releases with their denominators, separately from planned selections and damage. The historical methods and registered bars below remain unchanged.

## Primary adaptability measure: time to counter the new habit

Use **M3, adaptation latency**, as the primary metric for habit responsiveness. After four sustained-fire fights, the scripted player switches to dodge-heavy play in fight 5. For each closed fight, divide the planned enemy cost carrying the new habit's counter tag by the room's total enemy budget. Adaptation is the first fight at or above 50% that stays at or above 50% through the remaining observed fights. The existing bar is a median latency of at most two fights; the original indexing makes fight 5 offset zero and fight 7 the deadline. Show the **fraction on time out of all assigned runs**, plus the fractions reaching fight 5 and observed through fights 7 and 10. A run that never adapts is not dropped from the median. A run that ends early did not demonstrate adaptation; distinguish it from a run that reached the test and missed the threshold. Report any offset-zero successes separately because the first switched fight can already be committed before the new habit is observed.

The scorer in [adaptation-deadline.ts](../../scripts/adaptation-deadline.ts) independently recomputes M3 from the observed counter-share sequence, checks the stored result, and reports a conservative check that requires evidence through fight 10. The [original adaptation protocol](../../design/research/adaptation-study.md) and its other measures and thresholds are unchanged. Damage-target error is a calibration check, deaths and openings are safety checks, and whether a tagged counter actually pressures the player is a separate validity question. To test the director's damage relief, compare the next uncommitted room's enemy budget after high versus typical damage at the same depth. Test the rising progression budget separately with relief held fixed. The habit-switch test keeps performance-based budget adjustment off and does not establish either of those effects.

| Arm | Archived: closed fight 5 | Archived: sustained by fight 7 | Archived: sustained only later | Fresh: closed fight 5 |
| --- | ---: | ---: | ---: | ---: |
| Static rules | 60/72 | 0/72 | 0/72 | 0/12 |
| Habit-aware rules | 68/72 | 0/72 | 29/72 | 0/12 |
| Habit-aware rules + hill climbing | 62/72 | 0/72 | 6/72 | 0/12 |
| Hill climbing, movement held fixed | 65/72 | 0/72 | 11/72 | 0/12 |
| Wrong-habit rules | 65/72 | 0/72 | 0/72 | No completed shard |

The archived raw development shards are in the local results archive. The fresh development rerun produced 48 rows using four development seeds (1001, 1006, 1012, 1024), three weapons (Echo, Reed, Fan), and the four runnable arms. All runs ended after one or two closed fights, before the scripted switch; 46 ended in death, and the other two terminated without a recorded death. The wrong-habit control was stopped by the harness check because the forged target set unexpectedly included Bank. No assertion or threshold was relaxed to produce a result. The fresh run diagnoses an exposure problem, **not** a fresh comparison of adaptability. The older 288-game calibration rerun had no standardized habit switch, so it cannot supply M3.

### Fixed-budget planner diagnostic

A separate [profile-swap benchmark](../../scripts/director-profile-swap.ts) gives each method the same 12 synthetic seed and weapon pairs. It changes sustained-fire versus dodge evidence while holding the other profile fields, build, depth, and per-room enemy budgets constant. Search arms get 900 attempted proposals from the rules start, with the same proposal RNG seed across the two profiles. These are finished planner outputs before the room is shaped for play, with no combat. The signed shift is the increase in dodge-counter budget share plus the decrease in sustained-fire counter share. An initial flexible-spending diagnostic often produced unequal paired budgets and was not used for the fixed-budget comparison.

| Method | Dodge-counter gain (pp) | Sustained-fire counter drop (pp) | Net shift (pp) | Positive pairs |
| --- | ---: | ---: | ---: | ---: |
| Habit-aware rules | 21.16 | 6.19 | 27.35 | 12/12 |
| Hill climbing | 25.71 | -2.06 | 23.65 | 12/12 |
| Simulated annealing | 23.20 | -6.66 | 16.54 | 11/12 |
| Genetic search | 23.14 | 9.72 | 32.86 | 12/12 |
| MAP-Elites | 23.98 | 8.62 | 32.60 | 12/12 |

Hill climbing put more budget into the correct new counter, but it did not reliably retire the old counter in this panel, as reflected in the negative mean drop. Genetic search and MAP-Elites had the largest descriptive net shifts, not a win on adaptation latency or a reason to switch the game. No bots or people played these snapshots.

**Next valid gameplay comparison:** qualify a switch bot on these development seeds so that it consistently survives past the switch; verify the policy switch in input telemetry; then freeze its behavior before comparing planners. Include the same bot continuing the old tactic as a no-switch control, plus the matched static and wrong-habit controls. Log when the post-switch evidence enters the profile, when the new habit is detected, when the first mutable room commits, and how both counter shares change. This separates slow learning from room look-ahead, an unavailable counter, or search. Do not tune on held-out seeds.

## Assisted style-switch rerun with equal room spending

The [switch harness](../../scripts/director-switch-bench.ts) and [summary](../../scripts/director-switch-summary.mjs) distinguish observed player behavior, the profile's selected habits, the committed room's selected targets, and its actual share of counter-tagged enemy budget. Development seeds 1001 and 1006 qualified the Echo bot. Both unassisted runs switched but closed only six fights; their assisted counterparts and matched no-switch runs closed ten. The bot holds fire in fights 1–4 and in the switched condition periodically dodges and pauses firing from fight 5. Across the evaluated active planners, the switch dropped the fire-input share from 100% to about 60% of combat ticks and increased executed dodges from zero to about 43 per minute. The no-switch controls stayed at 100% fire input and zero dodges.

The diagnostic uses the gated experiment kit with the tide off, a fixed Echo loadout with no Shrine picks, adaptive budget disabled, and a harness-only health top-up when HP falls below 55 during combat. The pilot with ordinary hill climbing revealed unequal realized budgets in 22 of 24 paired post-switch fights despite disabling adaptive budget. For the fixed rerun, hill candidates had to spend the rules budget in each slot. Validation confirmed equal committed spending in **24 of 24** paired post-switch fights. Eight new fixed-hill simulations replaced their unconstrained counterparts; the same 16 rules and control rows from the initial panel were reused. The four comparison seeds (1002–1005) differ from the qualification seeds, but all are development seeds.

| Fixed-budget diagnostic arm | Reached ten fights | At or above 50% by fight 7 and stayed there | First sustained threshold only late |
| --- | ---: | ---: | ---: |
| Habit-aware rules, switch | 4/4 | 0/4 | 4/4, fight 10 only |
| Hill climbing, switch | 4/4 | 0/4 | 0/4 |
| Habit-aware rules, no switch | 4/4 | 0/4 | 0/4 |
| Hill climbing, no switch | 4/4 | 0/4 | 0/4 |
| Static rules, switch | 4/4 | 0/4 | 0/4 |
| Stale-profile rules, switch | 4/4 | 0/4 | 0/4 |

Both adaptive arms recognized Dodge when fight 5 closed and first committed a fight explicitly targeting Dodge at fight 7 in all four cases. At fight 7, rules spent about 22% on dodge counters and fixed-budget hill climbing spent 0% despite listing Dodge. Rules alternated between about 22% and 60% over fights 7–10; their fight-10 crossings do not establish that the response would persist after the run. Over fights 5–10, rules spent 20.0 percentage points more on dodge counters than their matched no-switch runs. Hill climbing was 2.1 points below its own no-switch control, and 21.2 points below switched rules. These are descriptive, paired means, not population estimates.

In this harness, detection was prompt; two preplanned fights delayed the first response, and room selection then failed to maintain counter coverage. Keep rules as a baseline. Next, check which legal counter mixes can meet the existing bar at identical spend and with an opening. If such mixes exist but the objective keeps passing them over, evaluate a consistency constraint on the next editable rooms rather than raising the overall budget. This diagnostic is one weapon, one forced switch, four evaluation seeds, and assisted combat. It cannot validate damage relief, fairness, effect on human players, or any change to production. No held-out seeds were used.

Raw qualification, unconstrained comparison, and exact-budget comparison data are under the local results folder. To reproduce in a fresh output directory:

```powershell
node scripts/director-switch-bench.ts qualify research/results/new-switch
node scripts/director-switch-bench.ts compare research/results/new-switch
node scripts/director-switch-bench.ts fixed research/results/new-switch
node scripts/director-switch-summary.mjs research/results/new-switch fixed
```

## What similar work actually tested

| Primary study | Who or what played? | What the design can establish |
| --- | --- | --- |
| [Generating Game Levels of Diverse Behaviour Engagement, IEEE CoG 2022](https://doi.org/10.1109/CoG51982.2022.9893697) | Hand-authored A* Runner, Killer and Collector policies. They tried the same 15 Mario levels five times per persona and used completion, kills, coins, and time to distinguish the agents' priorities. | Prescribed styles can stress different parts of a generator. This is not a measurement of human preference. The policies used path search; ours directly select combat inputs. |
| [Dungeons & Replicants II, IEEE Transactions on Games 2023](https://ieeexplore.ieee.org/document/9760165/) | Separate behavior models learned from action traces of 213 Aion players, then fought scripted opponent archetypes under controlled difficulty sweeps. The learning agents selected among skills from the observed state and preceding action. | Simulations cover substantially more matchups than a human can play. An agent fitted to player traces is stronger evidence about behavior distributions than a hand-written script, but its simulated outcomes are still not ratings from people. |
| [Biemer and Cooper, FDG 2024](https://bi3mer.github.io/pdf/2024_solution_path_heuristics.pdf) | A* described routes through generated roguelike segments; 143 people completed at least one segment, after a common tutorial, and rated difficulty and enjoyment separately on seven-point items. | Computational features were useful for predicting rated difficulty, but did not surpass a simple baseline for enjoyment. This was not an adaptive-versus-control trial. |
| [Gold and Dhou, IHSI 2026](https://doi.org/10.54941/ahfe1007068) | 42 adults completed the study. Each was assigned to one short, fixed-wave brawler session with adaptive or fixed AI. Starting and post-play flow questions were used; no performance logs were collected. | A direct comparison of player experience while keeping combat rules and presentation fixed. Its short exposure and lack of logs leave calibration and long-run behavior unanswered. |
| [Lin, Bakkes and Pfau, FDG 2026](https://fdg2026.org/abstracts/) | 20 people played both a scripted final boss and a boss trained to imitate the same player's prior Hades run. They reported experience and perceived imitation after playing. | This hybrid is close in genre, although it concerns a boss, not room generation. The authors found no statistically significant difference on the reported experience metrics, despite some players recognizing their own tactics. |

## What our old bots can and cannot do

The archived four bots are not random input. They aim at a nearest opponent, choose firing points using collision and line of sight, and follow waypoints. The mobile policy changes firing position. Close limits when it shoots; it mostly inherits the same movement policy. Cover follows a timed hide-and-peek cycle. Dodgy can dodge when any enemy winds up, without checking whether the marked attack would hit the player or whether its movement is going into danger. They use exact simulation state that a player would have to infer from the screen. An additional room-loss-triggered style switch exists in the code but was not in the original director benchmark. [Bot definitions](../../src/crawler/bots.ts) · [Original runner](../../scripts/strip-directors.ts)

Use fixed scripts as repeatable regression probes. Before calling an upgraded bot stronger evidence, measure whether it behaves as named: firing distance, time behind cover, the share of threatening tells escaped after a reaction delay, deaths, stalls, and encounters completed. Measure early exits on all runs including those with no error estimate. Compare several distinct policies, not just one strong bot. A cue-aware scripted policy is still scripted; it becomes a human proxy only after validation against appropriate, separately collected human traces.

## Computational comparison

The December 17 retrospective cap check reused 48 firing-profile requests from 24 Shield layouts. Compared with 750 attempts, 900 reduced mean composite cost by 0.00643 and added 19.73 ms to the median paired time on the measurement machine. Higher caps reduced mean proxy cost further. The encounter diagnostics retain 900 attempts, the original common evaluation count. [Cap study methods](../../research/proposal-cap-study/notes.md) · [Cap study summary](../../research/proposal-cap-study/summary.json)

The December 17 encounter diagnostic compares matched openings at equal spend. It counts roster changes at first-wave birth and checks required roles and geometry separately at commitment and birth. The Shield audit reconstructs geometry on a 24-layout sample. The larger firing archive retains co-presence counts. Bootstrap resampling uses layouts because multiple scenarios can share one layout. [Encounter diagnostic](../../research/encounter-diagnostic/results.tex) · [Shield audit](../../research/shield-audit/README.md)

1. Use one build, matched `seed × weapon × policy` cases, the same start rules, and the same objective and legal moves for each search arm. Rules alone is the control. The performance catalog is contextual, not a search-only ablation. Give each optimizer the same proposal limit; measure an additional fixed wall-clock budget in a separate serial timing run if real-time cost is a decision criterion.
2. Score realized calibration using the absolute difference between the actual room damage fraction and the committed target; average by run before pairing. A model prediction or improved planner score is not a realized outcome. Always report signed error, deaths and stalls, missing pairs, and variety separately. Do not fill missing errors with zero. Distinguish a diagnostic computed only on surviving or measurable runs from an all-run result.
3. Preserve the existing archived comparison bar. Do not select a winning algorithm from a small development subset, from a bot that rarely clears a room, or from a tie broken by raw averages. For a future confirmation, fix the practical gain and acceptable planning cost before looking at held-out results. Compare across seed blocks and report divergence between policies. Keep the held-out seeds unused during development.

## Proposed human comparison, not yet run

**Question:** Does search improve difficulty calibration over the same habit-aware rules without making encounters feel less fair? Use two versions of the same build. In both, hold UI, content, progression, profile rules, budget relief, and feedback policy fixed. The only change is whether the rules-built encounter is refined by the chosen search method. The current three-arm Study screen does not implement this isolated contrast.

- Obtain the required institutional approval and informed consent before recruitment. Use participant codes and collect only telemetry required for analysis. Include players across the experience range the study is intended to represent; record prior action-roguelike familiarity. Determine the confirmatory sample size from a specified worthwhile paired difference and a justified variance estimate. Do not borrow sample sizes from the papers as if they were power calculations for this game.
- Give each person a standard practice segment and the same assigned weapon in both runs. Reset learned history between runs. Counterbalance version order and seed-set assignment independently: randomize across A-X then B-Y, B-X then A-Y, A-Y then B-X, and B-Y then A-X. Keep exposure and stopping rules equal. Do not tell players which version uses search. If content changes are visible, report which information was hidden rather than claiming perfect blinding.
- Log the assigned condition, build, seed, order, weapon, committed target before combat, entry HP, gross damage, healing, and why each run stopped. Before recruiting, smoke-test both arms and inspect exports. The current session schema records a predicted loss value, which cannot stand in for the committed target.
- Choose one primary paired outcome in advance, such as absolute target error averaged over eligible encounters after the immutable opening. Measure perceived fairness separately and keep perceived challenge and enjoyment distinct. After each run, ask the same fairness and difficulty questions and invite one short explanation tied to a room. Report paired estimates with uncertainty, include deaths and withdrawals, and predefine how fatal rooms and participants without an eligible pair will be analyzed. A lower error does not by itself imply higher fairness.

Treat the scripted and human stages as complementary. The scripted stage can reject slow, unstable, or poorly calibrated methods under specified behaviors. The human stage tests whether any remaining difference matters to people who can change tactics, read the game's cues differently, or stop playing.



## Same-request snapshot check

The [snapshot benchmark](../../scripts/director-snapshot-bench.ts) compares five optimizers on the same 12 synthetic requests, using four development seeds and three representative profile/weapon combinations. Each search gets 900 proposals from the same rules seed. The [raw snapshot output](../../research/results/director-snapshot-2026-12-09/snapshot.json) records request keys, costs, legal proposal counts and predictions in the current live objective before the room shaper. These are estimated losses, not fights played. Timings were not used.

| Search | Mean internal energy gain | Mean predicted absolute target error |
| --- | ---: | ---: |
| Rules alone | 0.0000 | 7.07 percentage points |
| Hill climbing | 0.2116 | 1.93 percentage points |
| Simulated annealing | 0.2203 | 1.33 percentage points |
| Genetic search | 0.2026 | 2.48 percentage points |
| MAP-Elites | 0.2048 | 2.33 percentage points |

Annealing fit the model best on these requests. This is useful when debugging the search objective, not a claim that annealing produces better realized combat. A comparison of played outcomes can disagree even if all optimizers consistently lower the predicted cost.

## Cue-aware stress test

The [reactive probe](../../scripts/director-reactive-probe.ts) ran 36 cases in the archived gated/tidal combat harness: three development seeds, Echo and Fan, rules/hill climbing/annealing, and either ordinary mobile input or the reactive wrapper. At about 200 ms after a nearby visible tell, the wrapper tries wall-valid escape directions and temporarily releases fire when it finds a safer move. It has exact engine coordinates and does not model all cues. It was not trained or validated on humans.

On shared completed-fight prefixes, rules tracked the target better than either search method under both input policies. Relative to rules, the mean absolute target error rose 1.79 percentage points with hill climbing and 1.40 points with annealing using mobile input; with reactive input, those differences were 1.63 and 3.35 points. Hill had six measurable pairs per policy and annealing had five. Under reactive input, rules and hill each completed 36 fights with zero deaths; annealing completed 20, with three deaths and one stall among six runs. The small panel is a sensitivity check, not confirmation. Annealing also exposed a flaw in the wrapper: it suppressed firing for far more ticks than in the other arms. Do not interpret this as evidence that an actual player would be trapped or prefer the other method. See the [probe report and raw rows](../../research/results/reactive-director-probe-2026-12-09/README.md).


### Qualify a reactive policy before using it to rank planners

Check an identical set of encounters before the main comparison: a warning aimed away from the bot should not trigger an emergency response; a visible and avoidable threat should sometimes prompt a response after the configured delay; repeated warnings should not suppress nearly all fire; blocked lanes should not be treated as penetrating cover; and the bot should resume its original tactic after danger passes. Log the share of play with fire suppressed, time to first fight clear, and target distance. Include these controls on development seeds only and freeze all bot parameters before the next comparative run. Our current cue-aware wrapper failed the firing check in one run (4,887 of 5,899 ticks suppressed), so it remains a stress case rather than a qualified stand-in for players.


## Fresh matched combat rerun

The [recheck report and reproducibility record](../../research/results/director-recheck-2026-12-09/report.md) cover 288 new simulations on four development seeds in the legacy gated/tidal harness. The fixed panel used Echo, Reed and Fan with four unchanged bot policies, and the same 900 attempted search evaluations as the prior benchmark. This was not current free play, a human comparison, or a held-out confirmation. The performance catalog is a contextual control rather than an optimizer.

| Method | Measurable pairs of 48 | Change in mean absolute target error vs. rules (pp) | Paired 95% interval (pp) | Deaths of 48 |
| --- | ---: | ---: | --- | ---: |
| Rules | 45 measurable runs | Reference | Not applicable | 12 |
| Performance catalog | 40 | -0.18 | [-2.53, 2.30] | 16 |
| Hill climbing | 44 | -0.42 | [-3.42, 2.42] | 18 |
| Simulated annealing | 41 | -1.83 | [-4.93, 0.68] | 13 |
| Genetic search | 44 | -1.75 | [-5.62, 1.90] | 15 |
| MAP-Elites | 44 | -1.90 | [-4.79, 0.49] | 12 |

Negative changes favor the alternative. All five reported intervals include zero, and none reaches the original requirement of at least five percentage points lower mean error with the full paired interval below zero. Pairing removes runs with no measurable fight from the error comparison, but the death denominator remains all 48 planned runs per method. The recheck produces the same no-pass verdict as the original archive, although 281 of the 288 matching archival keys differ in one or more gameplay summaries. This is a new run on the current checkout's legacy harness, not exact recovery of the old build. Do not pool them as if they were same-version replicates. Concurrent wall-clock timings are not an isolated latency comparison.

**Decision:** Keep habit-aware rules as the baseline and the lower-compute option when the primary goal is target tracking. Retain hill climbing as the main human-study challenger because it is already implemented and its marginal benefit can be tested directly, not because the benchmark established it as best. Annealing was best at fitting the proxy on fixed snapshots, but the small cue-aware stress test did not reproduce that advantage in played outcomes. No production planner was changed.

The raw results under `research/results/` are local, Git-ignored outputs. Preserve the raw files and their provenance alongside the study materials if moving or sharing this guide.

