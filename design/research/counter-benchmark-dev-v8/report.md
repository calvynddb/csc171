# V8 coordinated reserve · development decision

**Passed the prespecified engineering gates.** This is a test of tactic input at one reserve decision on reused development seeds. The live comparison keeps the room planner common. The masked arm scores no tactic, keeps its default roster and can still earn incidental credit. It differs from the game's depth-only director. The benchmark cannot establish superiority of the between-room search, player perception, fairness or a human treatment effect.

## What failed and what changed

The [V6 replay](../counter-benchmark-v6-replay.json) matched the original game and input hashes and classifications. In close-stay 1008 the Caster died at 3931 before the lead fired at 4000. In 1024 the lead died at 7156 before recovery. In 1017 the player dodged away and the lead expired at 124 px. All three remain valid ways to deny a response. The passive lifecycle trace distinguishes attack-slot ownership, waiting, stun, death, geometry, range and timeout.

The V6 allowance often bought several small enemies. In 115 six-point Crossfire failures the cost was split across three (54) or four (61) bodies. Swapping two could not assemble the pair. [V7](../counter-benchmark-dev-v7-change.md) adds a cost-neutral consolidation move for plain bodies, checks up to 16 midpoints between nearby pads, and places the support at a useful distance. The support maintains spacing, the Harrier angles away from its partner, and the Barbel can return after a short diagonal retreat. Authored roles, legal exits, collision, LOS, pressure, warning, body limits and the shared slot still apply. No extra range or points over V6. The room planner and one reserve wave stay intact.

[V8](../counter-benchmark-dev-v8-change.md) gives a living partner time to finish a handoff only if the lead already warned before the 240-tick cutoff. The deadline cannot refresh and extends at most to warning plus 60 ticks. Only one final run hash changed from V7. In [1005 sustain-close](1005-sustain-close.json), the lead warned at 7598 and released at 7632. The partner stayed at 7642 and started its warning at recovery, 7645. The player killed the lead at 7646. The partner fired at 7692. The verifier observed the retreat and both attacks.

## Locked comparison

[Design and independent definitions](../counter-benchmark.md). Reed, reward skips, 24 development seeds (1001 through 1024), four reactive scripts, two orders balanced within seed. Every version completed 96 pairs. All assigned runs stay in the denominator. Differences use 10,000 whole-seed bootstrap draws. Intervals describe this development sample after iteration.

| Version | Aware vs masked | Difference in percentage points (95% interval) | Switched scripts | Switch difference (95% interval) |
|---|---|---|---|---|
| V6 | 5/96 vs 0/96 | +5.21 (1.04 to 10.42) | 1/48 vs 0/48 | +2.08 (0 to 6.25) |
| V7 | 19/96 vs 0/96 | +19.79 (12.50 to 27.08) | 10/48 vs 0/48 | +20.83 (10.42 to 31.25) |
| V8 | 20/96 vs 0/96 | +20.83 (13.54 to 29.17) | 11/48 vs 0/48 | +22.92 (12.50 to 35.42) |

V8 aware successes were 8/24 sustain-stay, 1/24 close-stay, 2/24 sustain-close and 9/24 close-sustain. Masked recorded zero in each. Observed close and sustain segments spent 48.1% and 6.7% of target ticks near the enemy respectively. Scripts did not guarantee qualifying evidence.

All 1,412 natural snapshots had equal evaluation counts and invariant masked choices. Sustain chose a fitting option on 465/465 legal snapshots and close on 535/535. Both options existed on 389. Choice changed on 702 including changes to or from no offer. 710 showed no change. Snapshots are nested within runs.

| Aware eligible target | Eligible | Selected target | Compatible target births | Verified target events | Masked verified / eligible |
|---|---:|---:|---:|---:|---:|
| Bait | 23 | 6 | 6 | 3 (13%) | 0/21 |
| Crossfire | 100 | 96 | 88 | 18 (18%) | 0/95 |

There were 21 fitting events in 20 runs. Among the 23 close opportunities, Crossfire won 15 and two had no selection. Three of six compatible Bait sequences were interrupted. Of the 96 eligible Crossfire selections, eight lacked a compatible birth, 60 were interrupted and ten lacked separated releases. The blind arm lacked compatible births on its eligible opportunities. Zero-eligible runs were 35/96 aware and 34/96 masked, with undefined conditional rates. Close-range selection remains the weaker case. No score or threshold was changed to favor it.

Across all evaluation windows, including other tactics, 211 Crossfire and eight Bait selections had warning and spawn timestamps. These times establish wave delivery only. The [birth audit](stages.json) found 194 selected Crossfire bindings and six selected Bait bindings, plus two incidental Bait bindings. There were 32 physical Crossfire completions and three Bait completions before requiring tactic fit. Reseating succeeded 118 times, failed on geometry 20 times and was vetoed by pressure twice. No reward, reseat or admission violations were recorded.

V8 reached six rooms in 91/96 versus 92/96, eight in 50/96 versus 45/96. Total defeats were 46 versus 51, early defeats 5 versus 4, technical ends zero. The overall and switch effects on verified responses both exceeded the 10-point target. No reach or early-defeat guardrail failed. No cap violations, overspend or timing violations. Of 1,454 staged ordinary rooms, 794 retained the planned total, 84 gained one point and 576 gained two under the existing V6 rule. At most one opening and one reserve. The [budget audit](budgets.json) compares against V7. Spend and exposure can diverge after choices change.

## Integration and limits

Fresh normal Descent uses `strip-63+btb-1`. At [localhost](http://localhost:3000/) choose Paired Study and **Play Trial 9** for the development pair (`strip-63+btb-trial-9`). Only its adaptive arm opts into the new reserve. Depth retains Trial 8 rules. Existing saves and formal director-20 remain separate. The full game also retains other formation choices and pacing vetoes. The measured effect applies to the locked reserve comparison, not this full combination.

Chromium verified the title, normal equipment and entry using development seed 1001, and a Trial 9 adaptive-first Reed pair, manual stops, depth reload and a matching downloaded record. A full-planner controller check on 1001 bound Crossfire at tick 3078. An earlier integration check on 1005 encountered stale placements. After limiting the pad preference to the new search and retry, the existing Harrier/Lamprey variant bound at 2641. This is outside the projectile-specific Crossfire endpoint. Neither integration example adds a benchmark success. Browser play did not establish natural joint execution or full eight-room completion.

The earlier Fan 1001 Trial 1 human export had three matched rewards. Adaptive ended at eight clears and 53.18 HP. Depth ended in defeat after six. Fight four staged 27 versus nine points and lasted 1,895 versus 873 ticks. The chunk-six feint did not establish joint execution. Older logging cannot resolve the cancellation cause. This separate observation confounds allowance and composition.

## Reproduction

Node v24.16.0. [Manifest](manifest.json) SHA-256 `d340c3d96073cbd24691cc7b6657cf29663fac615f0b008571d07849c33bb344`. All 128 archived source hashes matched. [Algorithm diff](algorithm.diff), [raw hashes and reconstructed endpoints](verification.json), [source](source/). Run from the game checkout. The archive is the pre-integration code and protects prior results from later changes.

```powershell
node --test tests/counter-benchmark.test.mjs tests/reserve-coordination-v6.test.ts tests/single-reinforcement.test.ts tests/keeper-reposition.test.mjs tests/coordinated-reserve.test.mjs
$d = 'design/research/counter-benchmark-dev-v8'
Push-Location "$d/source"
node scripts/counter-benchmark.mjs --verify ..
Pop-Location
node scripts/counter-benchmark-audit.mjs $d design/research/counter-benchmark-dev-v7
node "$d/compare-budgets.mjs" design/research/counter-benchmark-dev-v7 $d
```

Collection used the archived source and `node scripts/counter-benchmark.mjs --lock DIRECTORY`, then `node scripts/counter-benchmark.mjs --run DIRECTORY i/8` once per shard i from 0 through 7. Verification alone reads the saved 96 files. Both archives reproduced their complete verification summaries. No held-out, formal or new human data.
