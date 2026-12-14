# Upgraded three-weapon director comparison

Locked December 14, 2026. This offline development comparison uses the Trial 10 build (`strip-64+btb-trial-10`). The source, assignments, qualification records, and analysis are pinned in [the lock](../../production/qa/evidence/three-weapon-director-upgraded-dev-v1/lock.json). Its fingerprint is `feddc963398ce32b9ac5b7190a168ee7f1a27eaa50e430cc4a7137ef1424c594`.

## Design and analysis

- Compare the full Adaptive director with Depth-only. Each pair uses the same opening geometry, seed, starter, reactive policy, and reward choice rule. The policies see ordinary game state and do not read director identity. Actual inputs, room reach, enemy budgets, and opportunities can differ as fights diverge. The comparison does not isolate tactical input from the other differences between the directors.
- Use Echo Bell, Shell Fan, and Reed Blowpipe. Each uses steady close or steady sustained fire. Each of 96 fresh development layout seeds supplies all six cells. Each cell has 48 Adaptive-first and 48 Depth-first pairs. The complete assignment has 576 pairs and 1,152 arms. Opening hashes distinguish all 96 layouts within each weapon and exclude the 24 earlier openings for that weapon. This audit does not assert that every later room differs across seeds or that observations from the same seed are independent.
- The precision target was a 95% margin near 10 percentage points if the SD of the six-cell seed-block contrast is 0.50. The planning margin at 96 layout blocks is 10.0 points. The conservative bound using SD 1.0 is 20.0 points. This is a planning sensitivity, with no claim about the realized interval or power. It uses no observed replacement outcomes. Report a deterministic 10,000-draw percentile interval by resampling entire seed blocks. Show each weapon and style and an equally weighted aggregate. The results apply to these policies, rules, and development layouts.
- End each arm at eight ordinary clears, defeat, or 43,200 active ticks (12 minutes). Log a separate technical stop at 45,000 input steps. Keep all assigned arms in accounting. The main endpoint is at least one independently verified, tactic-fitting **reserve** execution in the assigned arm. Use the original 90-tick observation anchor and same Bait or Crossfire checks in both arms. Count native action and release evidence separately from fitting executions, and keep selection, warning, admission, birth, and execution distinct. Record measured tactic fit and missing traces separately from reported planner vetoes and alternatives. A missing eligible denominator leaves the conditional figure undefined. An absent or unclassifiable primary outcome remains unknown. Report the observed paired difference and bounds over all assigned pairs when primary observations are unknown.
- Keep the first wave's spend and the room's planned, staged, reserve, and realized spend by ordinary ordinal. Present these separately from the reserve endpoint. Logged Adaptive alternatives are diagnostic. Their absence in Depth-only cannot establish lack of a legal formation. Defeat and unreachable rewards stay in the assigned denominator.

## Tuning, upgrades, and verification

The archived skip-only Fan Depth runs motivated a range audit. Only two of 48 cleared eight rooms. Fan now aims to fight at about 64 pixels for close and 125 for sustain, with a 170-pixel fire limit for direct, unobstructed aim when visible defensive cues do not take priority. The original Echo bank-shot and Reed tracking profiles remain in use. The four tuning seeds were 1002, 1003, 1005, and 1007. Movement, shots, and exposure guided the change. No director outcome was used for tuning.

Qualification used 1013–1024 with a target of 10/12 for third-combat reach and intended tactic after the anchor per cell. All six cells recorded 12/12 for both and 12/12 for applying an upgrade. Actual shots in close and sustain were 512 and 595 for Echo, 417 and 492 for Fan, and 489 and 537 for Reed. These runs establish the measured tactic and upgrade checks under the qualification conditions. They do not rank package performance or guarantee deep reach.

The fixed reward policy takes the first available weapon preference or the first offered shrine upgrade. For Forge it takes the first native-legal pair ordered by the weapon preference. If no choice is legal, the ledger records an empty pick. The runner checks native application, then compares exact offers, picks, and before/after builds at shared milestones and builds on entry to shared fights. It retains mismatches and milestones reached in one arm only. It cannot force an upgrade at a milestone an arm never reached.

The paired preflight ran all six cells in both directors, balanced the two orders, and applied real upgrades in every arm. It repeated each arm with the independent observer disabled and matched inputs, final state, reward ledger, and native decision trace. The recorded-input replay also passed in six separate weapon/style checks on 1013–1018, with the same final hash, decision trace, and applied rewards. The replay check covers the first three clears and does not imply that every benchmark input was recorded by the game's bounded replay feature.

## Reproduction

Run from the game root with Node v24.16.0. The benchmark's offline seed adapter admits 61001–61096 only in that CLI in addition to existing development seeds. Browser guards and the study entry point keep their normal scope. The `tune`, `qualify`, `preflight`, and `lock` commands write new evidence only and refuse to overwrite existing files. Preserve this directory before reproducing the setup elsewhere.

```powershell
node scripts/three-weapon-upgraded.mjs layout-check
node scripts/three-weapon-upgraded.mjs tune
node scripts/three-weapon-upgraded.mjs qualify
node scripts/three-weapon-upgraded.mjs preflight
node scripts/three-weapon-upgraded-replay.mjs
node scripts/three-weapon-upgraded.mjs lock
# Run one process for each shard 0 through 5 after the lock exists.
node scripts/three-weapon-upgraded.mjs run 0
# After all shards finish, validate assignments and hash the atomic records.
node scripts/three-weapon-upgraded-report.mjs
```

A shard holds its own lease and saves each pair atomically. A restart checks the same lock and skips completed pair files. After an abrupt termination, confirm that the recorded lease PID belongs to a stopped worker before clearing that shard's stale lease. Each worker waits for at least 2.25 GiB free before taking another pair.

| Evidence | Role in reporting |
| --- | --- |
| 576 archived reserve-ablation development pairs | Separate tactic-visible versus masked comparison. |
| Three distinct personal DEV calibration pairs | Controller development. Native actions are a separate tally from independently verified executions. |
| 144 skip-only whole-director pairs | Excluded pilot. Preserve the original files and omit these pairs from the main count and results. |
| 576 upgraded whole-director pairs | Complete replacement development comparison. |

The provenance register contains 1,155 pairs across the three included strata. Each stratum keeps its own denominator and endpoint.

## Results

All 576 pairs and 1,152 arms completed and passed the [assignment and raw-file hash audit](../../production/qa/evidence/three-weapon-director-upgraded-dev-v1/report.json). Six shards saved the pairs over 15.7 minutes between the first and last checkpoints. All 576 pairs had defined primary outcomes. Every pair kept the same starting build and opening layout within its weapon. The reward audit matched all 1,612 shared milestones and found no differences in offers, picks, resulting builds, or entry builds for shared fights. A further 115 reward milestones were reached by one arm only. Across both arms the bots applied 2,200 shrine upgrades and 1,139 Forge choices. No reached reward was skipped.

Adaptive produced at least one verified fitting reserve execution in **72/576** arms (12.50%). Depth-only produced **0/576**. The paired difference was **+12.50 percentage points** (95% seed-block percentile interval **+9.90 to +15.10**). There were 72 Adaptive-only positives and 504 pairs with neither positive. The table shows the effect across the 96 layout blocks. The results include every assigned arm, including defeats and time limits.

| Starter and tactic | Adaptive positive arms | Depth-only positive arms | Paired difference, percentage points (95% interval) |
| --- | ---: | ---: | ---: |
| Echo Bell, both tactics | 34/192 | 0/192 | +17.71 (+12.50 to +23.44) |
| Shell Fan, both tactics | 12/192 | 0/192 | +6.25 (+3.13 to +9.90) |
| Reed Blowpipe, both tactics | 26/192 | 0/192 | +13.54 (+8.85 to +18.75) |
| Echo Bell, close | 18/96 | 0/96 | +18.75 (+11.46 to +27.08) |
| Echo Bell, sustain | 16/96 | 0/96 | +16.67 (+9.38 to +23.96) |
| Shell Fan, close | 9/96 | 0/96 | +9.38 (+4.17 to +15.63) |
| Shell Fan, sustain | 3/96 | 0/96 | +3.13 (0.00 to +7.29) |
| Reed Blowpipe, close | 5/96 | 0/96 | +5.21 (+1.04 to +10.42) |
| Reed Blowpipe, sustain | 21/96 | 0/96 | +21.88 (+13.54 to +30.21) |

Adaptive selected the counter family corresponding to the assigned tactic in 823 reserve decisions. Of those, 620 also met the independent tactic-evidence rule at decision time. All 620 had a warning, admission, and a native birth. The independent verifier confirmed 78 fitting executions (35 Bait, 43 Crossfire). Of the 2,138 Adaptive and 2,217 Depth-only decisions with independently measured tactic fit, 78 (3.65%) and zero respectively produced verified fitting executions. Those conditional denominators express observed tactic fit. They include cases with no legal or viable response at that moment. Eight Adaptive and seven Depth-only arms had no tactic-fit decision observed. No arm had an undefined primary outcome. The broader execution check verified 151 Adaptive actions across 130 arms before requiring a match to the assigned tactic.

The fitting-decision trace recorded 511 interruptions under Adaptive and one under Depth-only. Those counts include decisions that selected a different family and do not establish that player actions caused every interruption. The study counted releases and execution; a separate analysis would be needed to measure successful handoffs or recovery after disruption.

Eight-clear completion was **243/576 Adaptive versus 343/576 Depth-only**. Adaptive had 326 defeats and seven time limits, and Depth-only had 233 defeats. Shell Fan remained the weakest late-game profile, with three Adaptive and 27 Depth-only eight-clear completions out of 192 per arm. In reached fourth rooms, the mean realized budget was 19.24 points for Adaptive and 9.00 for Depth-only. Budget, survival, and composition are part of the package comparison. The result supports more observable fitting executions under Adaptive in this development benchmark. It does not isolate how much of that difference arose from conditioning versus increased resources, assess mid-fight tactic switches, or support claims about human experience or balance.
