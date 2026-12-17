# Two-timescale encounter director: exploratory results

**Evidence cutoff:** 11 December 2026. **Frozen versions:** `strip-47+btb-1` and paired export `strip-47+btb-pair-director-14`. This is an evidence and build freeze for the report, not a new preregistration. Piloting and balance tuning stopped. No held-out seeds were run and no confirmatory participant study was completed.

## What was tested

The archival planner experiments concern earlier rules and scripted agents. The Fan bot diagnostic toggles teammate cover in fixed rooms. The single-player paired pilot contrasts the full adaptive package with depth-only under a matched starting weapon and seed. These datasets answer different questions and must not be pooled.

## Behavior-informed Fan bot

The bot was scripted from observed behaviors, not trained to imitate the player and not replayed from inputs. In six short adaptive decision windows the player made 250 of 265 firing samples at close range. Firing duty across the six ordinary adaptive rooms was 26.4%. The bot selected a visible target, held close range, strafed between bursts and dodged occasionally after a readable threat. Its short- and longer-burst variants spent approximately 9% and 17% of combat time firing, respectively. Both underestimated the pilot's firing duty.

Each variant played 36 matched room pairs: three ordinary room indices (0, 3 and 6) on each of 12 development seeds (1001-1012). The same arena, authored waves, enemies, budget, Fan build and starting health were used in both conditions. Only teammate cover was toggled. No bosses, streak boosts, live reinforcement redrafting or cross-room progression were used. Timed-out rooms remained in the comparison at their 45-second cap. Early isolation meant the first kill happened with a teammate remaining but before a warning from one. Both arms used the same warning phase-transition observation rule.

| Metric | Short bursts, cover off / on | Longer bursts, cover off / on |
| --- | ---: | ---: |
| First kill before teammate warning | 28/36 / 28/36 | 28/36 / 28/36 |
| Clears | 35/36 / 35/36 | 36/36 / 36/36 |
| Deaths | 0 / 0 | 0 / 0 |
| Stalls | 1 / 1 | 0 / 0 |
| Mean gross damage | 17.49 / 17.10 HP | 16.68 / 17.07 HP |
| Mean observed time, including caps | 13.35 / 13.63 s | 12.97 / 13.14 s |
| Cover warnings | 0 / 13 | 0 / 12 |
| Successful cover handoffs | 0 / 7 | 0 / 7 |

Mean paired damage differences were -0.39 HP and +0.39 HP. Seed-cluster bootstrap intervals were [-1.17, 0.00] and [-1.61, 2.39] HP. These intervals describe development-seed results, not equivalence. Teammate cover executed, but neither firing policy showed a lower early-isolation rate. [Diagnostic runner](../../scripts/fan-cover-diagnostic.mjs) and [simulated rows](fan-cover-diagnostic.json).

## Human play on the frozen build

One experienced player used Fan, seed 1005, and adaptive first. Both conditions reached six ordinary clears and ended in defeat at the first boss. Gross damage across ordinary fights was 60 HP with adaptation and 42 HP with depth-only. Active time in those fights was 81.83 s and 70.57 s, respectively. The last adaptive room applied the pair's only streak increase, from 12 to 15 budget points. That is a recorded room-to-room pressure change, not an equal-budget comparison.

Each adaptive room reached one reinforcement wave. Four waves selected a tactical squad. Five coordinated attacks released and two reached recovery. No new specialist spawned in this pair. In four of the six adaptive rooms, a teammate warned before the first kill; only two warnings were attributed to the cover feature and no cover handoff was recorded. The depth-only arm did not log the new first-kill measure, so four of six is an adaptive-arm description, not a treatment difference.

Earlier pilots were repeated development runs by the same player on different builds. The v44 Fan pair on seed 1004 produced two actual roster swaps, but none of four assigned special maneuvers released. In the v46 Fan pair on seed 1005, two squads fell back after their landing pads became unsafe; one coordinated attack released and no specialist spawned. Separate v46 generated-room diagnostics showed that all three new specialists could be drafted and execute their moves when supplied qualifying signals. This is feasibility evidence, not a frequency estimate for human play. No private export, participant code, raw input or screenshot is bundled here.

## Supported claims

The current build demonstrates room-to-room pressure adjustment and within-fight reinforcement changes, with both successful execution and failures observable in logs. Neither the fixed-room bot tests nor the single-player pilot establishes fairness, engagement, difficulty superiority, or a population effect. The participant contrast changes several parts of the adaptive package at once; the bot diagnostic isolates only teammate cover. The historical preregistered results and missed thresholds remain in their own reports.

[Research plan](../../design/research/two-timescale-adaptive-dungeon-plan.md) · [Methods](../../docs/game/director-evaluation-methods.md) · [Archive](../../docs/game/experimental-results.md)
