# Three-weapon development rerun

The four local workers completed 144 matched pairs and 288 arms on development layouts 1001–1024 in 7 minutes 12 seconds after worker launch, about 19.9 newly computed pairs per minute. The observer-parity preflight supplied the first pair. The release was `strip-64+btb-trial-10`, with source and assignment fingerprint `ea343381b660aa40991cad5dfe3daa529ca45888348b9d85a27e9a61a80b8d19`.

## Assigned-run outcome

Adaptive produced at least one independently verified, tactic-matched reserve execution in 12/144 runs (8.3%). Depth-only produced one in 0/144. The paired difference was +8.33 percentage points (95% development seed-block percentile interval +4.17 to +13.19). There were 12 Adaptive-only pairs and 132 pairs with neither event. No assigned primary outcome was undefined. One run per arm had no observed tactic-matching reserve decision. Each row below used 24 assigned pairs.

| Starter | Measured tactic and fitting family | Adaptive runs | Depth-only runs | Paired difference, percentage points |
| --- | --- | ---: | ---: | ---: |
| Echo | Close, Bait | 4 | 0 | +16.7 |
| Echo | Sustain, Crossfire | 1 | 0 | +4.2 |
| Fan | Close, Bait | 0 | 0 | 0.0 |
| Fan | Sustain, Crossfire | 2 | 0 | +8.3 |
| Reed | Close, Bait | 1 | 0 | +4.2 |
| Reed | Sustain, Crossfire | 4 | 0 | +16.7 |

## What the director did

| Measure | Adaptive | Depth-only |
| --- | ---: | ---: |
| Observed reserve decisions | 943 | 1,014 |
| Decisions with adequate observation and measured tactic fit | 515 | 529 |
| High pressure at those decisions | 44 | 15 |
| Matching selection tag, admitted with native births at those decisions | 143 | 0 |
| Independently verified fitting reserve executions | 13 | 0 |
| Independently verified reserve executions across either family, ignoring tactic fit | 40 across 34 runs | 0 |
| Native coordination effects, using the separate in-game audit | 75 across 61 runs | 0 |

The 13 fitting executions comprised six Bait and seven Crossfire events. There were 102 independent verifier interruption statuses among Adaptive decisions with measured tactic fit. That describes a delivery stage and does not assign a cause or credit a player response. The native audit recorded 23 paired Bait releases and 52 two-actor releases. Its events can overlap the independently verified events. Selection and admission counts describe what the director tried. The independent fit and execution check establishes what happened. No cross-arm rate conditional on legal alternatives is available. Only Adaptive exposes its logged alternatives, with 26 showing a fitting alternative at a measured-fit decision, and those logs do not enumerate every legal possibility. The scorer does not verify opening-wave coordination.

## Reach, spending and scope

Adaptive cleared ordinary room six in 120/144 runs and room eight in 35/144. Depth-only cleared them in 133/144 and 67/144. Defeats were 105 and 73, respectively. Four runs per arm reached the active-time limit. There were no technical endpoints. Both arms used the matched, skip-only reward policy. The ledgers retain divergence and unreached milestones. Adaptive logged 16 arms with an unmatched or unreached milestone and Depth-only logged 13.

Among runs entering ordinary room six, mean staged and realized spend were 19.41 and 19.28 points for Adaptive and 10.00 and 10.00 for Depth-only. At room eight the means were 24.10 and 22.23 versus 16.00 and 15.41. See the JSON for room-by-room reach denominators and planned, staged, opener and reserve spending. The arms compare full directors and differ in both budget and realized pressure. The paired difference cannot isolate tactic evidence, prove solver superiority, or show a human effect. This compares steady policies on reused development layouts. Switches, held-out layouts and formal participant runs were outside this batch.

## Evidence and reproduction

The [locked method](three-weapon-director-dev-v1.md) contains the preflight, lock and worker commands. Run `node scripts/three-weapon-director-report.mjs` from the game root to reproduce the [JSON summary](../../../production/qa/evidence/three-weapon-director-dev-v1/summary.json). The summary validates pair identifiers, assignment and export versions and records the SHA-256 of every raw pair file. The [source and assignment lock](../../../production/qa/evidence/three-weapon-director-dev-v1/lock.json) and [worker records](../../../production/qa/evidence/three-weapon-director-dev-v1/workers.json) are stored beside the 144 raw pair files.

The local provenance inventory now contains 723 pair records across three distinct strata: 576 archived reserve-ablation pairs, three unique personal calibration pairs, and 144 pairs in this rerun. The archive has 69 independently verified fitting executions. Personal calibration has three native coordination actions. This rerun has 13 independently verified fitting executions. Each stratum retains its own denominator and endpoint.

