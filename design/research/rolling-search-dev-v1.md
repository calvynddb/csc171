# Rolling-room search comparison, development protocol v1

Design recorded 14 December 2026, Manila. The source- and assignment-locked manifest timestamps execution. This development study compares the production three-room roster and geometry search with two budget-matched comparators. The within-room reserve selector is held fixed. Historical counter studies answer different questions. Formal seeds 3001–3024 and player data are excluded.

## Fixed-input question and primary endpoint

Each planned pair supplies the first ordinary room request that reaches rolling search and is committed after the shared opening. Take its production hill-climbing arm request and compare it with the random arm's pre-treatment request when both are available. Save the whole request, including profile history, build, budget inputs, frozen slots, revision and seed. Use the production worker entry and its shared layout, staging and dress pipeline for the offline clones. A missing rolling request stays missing and is counted against the planned input bank. Do not replace it with a late or synthetic request. Shared early history produces at most one primary request per pair.

The primary effect is the mean within-request difference in the score stored on the emitted ordinary room, hill climbing minus independent one-edit random search. Lower is better. This is the production room stamp, inherited or computed on staging before final height and dressing. It combines 1.5 times absolute predicted-loss error and a 0.15 penalty for no recognized opening. It is an internal objective and describes the stored score, rather than a physical rescoring of final decorated geometry. Include normal initial/legal layout fallbacks as emitted. Record both pre-search and committed fallback flags, and whether layout generation reused its input. Layout input reuse is a sentinel and can include an unchanged winner. Report emitted-score wins, ties and losses, raw three-room search energy and post-processed stretch energy separately.

The shared initial solution, evaluation function, operators and proposal seeds come from the live planner. Hill climbing uses its native incumbent update and accepts legal ties. Random search draws every edit from the original plan and retains the best legal plan encountered, with the same last-tie rule. It cannot reach combinations that require successive accepted edits. A secondary radius-three comparator restarts after each three attempted edits, takes the last legal proposal as the next parent within that group regardless of score, and retains the best legal proposal across groups. All three get 900 proposals and 901 evaluator calls, including the initial plan. Invalid and duplicate proposals consume budget and are counted, so valid-evaluation totals can differ. Common initialization, staging and layout work lies outside this search-call count. Both seeded generators are reused, though branching consumes draws differently on different candidate states. Timings cover the instrumented search loop and include the cost of identifying duplicates.

## Live question and plan

Replace only the rolling planner search inside the current production engine with the independent one-edit comparator. Run both arms using the adaptive options of Trial 10, including the same live reserve response, progression, safety, controls, room and boss rules. The shared opening is unchanged. Echo Bell, Shell Fan and Reed Blowpipe use the archived upgraded reactive policies, without arm identity. Each run starts fresh. The first arm makes legal upgrades and the second uses the native mate ledger for compatible shared offers. Missing and incompatible milestones remain reported. Realized budgets, enemy exposure, HP, rewards reached and subsequent planner inputs can diverge as effects of the assigned rolling planner.

An assigned run clearing eight ordinary fights within 12 active minutes is the primary live outcome. Defeat and timeout remain in this endpoint. Technical stops are reported separately and remain assigned, with a worst/best missing bound if present. Allow at most 45,000 controller steps for nonadvancing inputs and menus. Report reach by ordinary ordinal, defeats, HP, planned/staged/spawned cost, reward comparability, and matched-run completion. Also report absolute damage-target error on recorded ordinary room closures. The native numerator is damage taken, divided by entry HP, compared with the room's loss-fraction target. A recorded defeat closure contributes its observed damage. Missing and unreached rooms have no error estimate. This secondary comparison is conditional on exposure and does not establish a difficulty or player-benefit claim.

## Allocation and analysis

QA uses only 73091 and 73092, separate from measurement. It exercises all three weapons, both orders, legal upgrades, deterministic native hill parity, worker-to-engine commit parity, and invalid/duplicate proposal accounting. The evaluation uses 48 new seeds, 73101–73148, with three weapons per seed, for 144 pairs and 288 assigned runs. Each weapon has 24 close and 24 sustain assignments and 12 per order within each style. Opening geometry signatures are checked against one another and the previous 1001–1024 and 61001–61096 development layouts. This is a fresh development sample, not independent human or held-out confirmation. A seed is the shared layout block. Forty-eight blocks keep the experiment practical and put a worst-case normal approximation near ±28 percentage points for a single signed binary paired contrast per block at 95%, before any gain from averaging correlated weapon observations. No powering claim follows from this bound.

Report signed matched effects with 10,000 percentile bootstrap replicates resampling whole seed blocks. Give every defined pair equal weight within a replicate, disclose missing blocks and count assigned units independently. Descriptive weapon/style summaries do not change the primary endpoint. No post-result tuning, favorable-subset selection or further comparisons of versions enter this lock.

Run from the game checkout, using Node 24 and installed project dependencies:

```powershell
node scripts/rolling-search-benchmark.mjs qa
node scripts/rolling-search-benchmark.mjs lock
node scripts/rolling-search-benchmark.mjs run
node scripts/rolling-search-benchmark.mjs audit
node scripts/rolling-search-report.mjs
```

The Node loader intercepts exactly the rolling search call and permits fixed offline experiment layouts. Browser code and browser seed guards are untouched. Six disjoint workers persist one gzip result per completed pair. Retain the source hashes, fixed inputs, full fixed plans and prime outcomes with the package.
