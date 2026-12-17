# V9 development benchmark and counter counts

V9 passed the existing engineering gates. It chose the fitting family more often than V8. It did not increase the number of runs with a completed response. These are repeated development assignments, with no fresh confirmatory sample.

## What the director chose

One decision means one pre-announcement reserve choice per run, room and wave. The raw count includes attempts later abandoned. A retained choice changed the roster species and survived placement. The locked target also requires observed behavior, the script's intended tactic after the checkpoint, legal placement and no pressure veto.

| Aware arm, 96 assigned runs | V8 | V9 |
|---|---:|---:|
| Explicit counter selections | 219 | 221 |
| Runs with any selection | 92 | 92 |
| Placement fallbacks | 19 | 20 |
| Retained roster changes | 200 | 201 |
| Runs with a retained change | 91 | 91 |
| Target-eligible decisions | 123 | 117 |
| Fitting selections | 102 | 109 |
| Runs with a fitting selection | 50 | 60 |
| Fitting retained, warned, born and bound | 94 | 100 |
| Verified target executions | 21 | 21 |
| Runs with a verified execution | 20 | 20 |

V9 selected 197 Crossfires and 24 Baits across 712 evaluated waves. A supplementary check found 165 of 221 matched the independently observed behavior regardless of the assigned script. This broader descriptive count cannot replace the locked outcome. Among the 117 target-eligible opportunities, 109 matched (93.2%, versus V8's 82.9%). Nine fitting choices fell back. Each of the remaining 100 had a warning, a first birth and a bound pair. The masked arm had 698 evaluations and zero explicit directives by construction. The verifier accepts incidental pairs in either arm. Two incidental Bait bindings occurred in each arm across all windows. Comparing explicit directives alone would overstate the evidence for adaptation.

## Delivery and limits

The 96 pairs used Reed, the same reactive policy and skipped rewards within each pair, seeds 1001 through 1024 and four scripts. Only the reserve hill climber's access to the tactic vector differed. The comparison excludes the production room objective, adaptive budget and the depth-only director. Technical ends were zero. All scripts reached the 90-tick checkpoint. The table retains runs with no eligible opportunity.

| Script | Aware success | Masked success | No opportunity, aware / masked |
|---|---:|---:|---:|
| Sustain throughout | 9/24 | 0/24 | 2 / 2 |
| Close throughout | 1/24 | 0/24 | 14 / 15 |
| Sustain then close | 1/24 | 0/24 | 16 / 15 |
| Close then sustain | 9/24 | 0/24 | 2 / 2 |
| All | 20/96 | 0/96 | 34 / 34 |

The assigned-run difference was +20.83 percentage points overall (95% whole-seed bootstrap interval +13.54 to +29.17) and +20.83 on switches (10/48 versus 0/48, +10.42 to +31.25). Both cleared the 10-point engineering threshold. V8 had 11/48 successful switches. The switch endpoint requires fit to the new tactic. These results do not establish rapid adaptation to a switch. Both Bait successes came from seed 1014.

| Target | Eligible aware / masked | Fitting choices, aware | Bound, aware | Verified per eligible, aware / masked |
|---|---:|---:|---:|---:|
| Bait | 24 / 21 | 18 | 18 | 2/24 / 0/21 |
| Crossfire | 93 / 95 | 91 | 82 | 19/93 / 0/95 |

Combined execution was 21/117 versus 0/116. Conditional rates are undefined with no eligible case. The 16 interrupted Baits included 14 with at least one dead participant in the final actor trace. The other two saw lead expiry. Crossfire had 55 interruptions and eight failures to produce the required separated releases among the 82 fitting bindings. V8 delivered three Baits and 18 Crossfires. Player kills, spacing, warning windows and timeouts remain effective. The median decision-to-release latency was 230 ticks for Bait and 186 for Crossfire. Median checkpoint-to-release latency was 2915.5 and 6941 ticks respectively, including intervening rooms.

The V9 choice rule uses recent close evidence to distinguish sustained fire at short range. It favors cleared, feasible moves with partner reach margin. The game separately recognizes a workable Harrier and Caster angle in its between-room planner. That addition has fixture and integration coverage only. This matrix cannot evaluate its contribution. Neither director labels nor damage count as execution. The study does not establish solver superiority, enjoyment, perceived adaptation or fairness.

## Controls and safety

All 1410 captured states had invariant masked outputs and matched evaluation counts across interventions. Changing the cue changed 698 choices. There were 384 states with both families feasible, 712 with neither, and 86 pressure vetoes. The synthetic sustained vector selected the fitting counter in 462/462 legal cases and close in 531/531. States are nested within runs. Controlled cases are separate tests.

Aware and masked runs reached six clears 91/96 and 92/96 times and eight clears 47/96 and 45/96 times. Early defeats were 5 and 4, total defeats 49 and 51. No budget, body cap, reseating, admission or timing violations were recorded. All 1405 shared V8/V9 room comparisons retained their opening and reserve costs. At most one reserve followed the opener. Common reward milestones had no mismatch. Masked inputs and classified waves matched V8 for all 96 runs. Two final hashes differed (1004 and 1012 sustain-close). In each, the first arm's reach changed the matching status of shrine-8 in the saved ledger. The other 94 hashes matched.

## Evidence and reproduction

The source snapshot and manifest precede the matrix. Manifest SHA-256 is c5aef198a348ba5d18bba605e373b76df38164df010f6804745881aa1e2bcd35. The 96 seed-script files are raw pairs. verification.json contains hashes, endpoint estimates and clone counts. stages.json records lifecycle and placement. budgets.json compares V8. counts-v8.json and counts-v9.json separate choices from delivery. delivery.json adds descriptive checks after collection. algorithm.diff compares archived sources including the prior V8 game integration. entry.diff records the V9 menu and launch wiring.

From the checkout root, the original lock command was `node scripts/counter-benchmark.mjs --lock design/research/counter-benchmark-dev-v9`. Keep this evidence directory intact. The run used eight disjoint shards from its source directory, with `node scripts/counter-benchmark.mjs --run .. 0/8` through `7/8`. For read-only verification from the checkout root use

```powershell
$d='design/research/counter-benchmark-dev-v9'
$v8='design/research/counter-benchmark-dev-v8'
Push-Location "$d/source"
node scripts/counter-benchmark.mjs --verify ..
Pop-Location
node scripts/counter-benchmark-audit.mjs $d $v8
node "$d/compare-budgets.mjs" $v8 $d
node scripts/counter-counts.mjs $v8
node scripts/counter-counts.mjs $d
node "$d/delivery-audit.mjs"
node --test tests/counter-benchmark.test.mjs tests/reserve-coordination-v6.test.ts tests/coordinated-reserve.test.mjs tests/reserve-priority.test.mjs tests/single-reinforcement.test.ts tests/keeper-reposition.test.mjs
npm.cmd run lint
npm.cmd run build -- --outDir "$env:TEMP/btb-v9-<unique-directory>"
git -c core.safecrlf=false diff --check
```

V9 is active in fresh normal Descent (strip-64+btb-1) and adaptive development Trial 10 (strip-64+btb-trial-10). Trial 10 depth uses no priority or coordination flag. Earlier versions retain their readers. The formal study is unchanged. Chrome opened http://localhost:3000/ and followed Paired study, Play Trial 10, slot 2, Reed. Both explicit stops, second-arm reload, downloaded browser-smoke.json and Trial 9 rejection passed. These are menu smoke checks outside the benchmark. Normal Descent with ?seed=1001 equipped Reed and entered combat with both flags in the worker request. A separate controller run bound Crossfire at tick 2848 and replayed. A normal browser replay download is available only after a result and was not tested. No human or held-out evidence was collected.
