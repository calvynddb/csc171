# Below the Bell paired study protocol v2

The project owner approved the eight-clear amendment on 12 December 2026 at 13:21 Manila time. It supersedes only the six-clear cap in v1. The 96 arms allow at most 768 ordinary clears.

The project owner approved these rules on 12 December 2026 at 13:03 Manila time. This is the authoritative record for the proposed collection. Approval covers study design only. Human playability, the final implementation details below, build freeze and collection remain separate gates.

## Assignment and stopping

One player completes 48 matched pairs. Assign eight pairs to each of Echo, Reed, Fan, Lance, Mortar and Chakram, four depth-first and four adaptive-first. Within a pair keep seed and starter fixed. Compare the assigned director packages. The comparison cannot isolate hill climbing or establish benefits for other players.

End each arm at the first of eight completed ordinary combat rooms, 12 active minutes, defeat or manual stop. Bosses, shrines and traversal do not count as ordinary clears. Retain observed events from unfinished rooms. Keep all assignments, including early stops and divergent rewards, in reach reporting. Only a documented technical failure permits replacement. Retain the original record and link its replacement. Never replace a valid loss or manual stop.

## Measurement

Use the same passive observations in both modes. Score tactic episodes active at the first eligible reinforcement decision, including qualification on that tick. Report expired episodes separately. Compare the actual native births for that opportunity before room exit against mapped roles and player geometry at birth. A coincidental depth match counts equally. Selector intent, a revision, Open Gate or generic movement alone earns no credit. Report solo matches separately from full multi-role matches. Preserve overlapping tactics and shared enemy IDs. Repeat the analysis allowing at most one credit per wave as a sensitivity check.

| Observation | Treatment |
| --- | --- |
| Relevant roles actually landed with qualifying birth geometry | Count a match, retaining tick and enemy IDs. |
| Fully observed eligible opportunity without a qualifying landing | Count an observed miss, including an incompatible substitution or fallback. |
| No eligible decision while qualified | Report no opportunity, including a persistent pressure or geometry veto. A delay followed by a decision uses the eventual observation. |
| Missing file, incomplete coverage or interrupted follow-up before resolution | Report missing or censored separately. Preserve already resolved outcomes. |

Report assignments, arms reached, verified episodes, eligible opportunities, observed matches, misses and unresolved cases by mode. Show numerators and denominators. A conditional rate with zero eligible episodes is **undefined**. Never impute zero. Report how many pairs have defined contrasts. Landed-only summaries are diagnostic and cannot filter the assigned-mode comparison.

Compare adaptive minus depth within pair. Group uncertainty by reused seed. Rooms, waves and attacks are nested observations. Report order, starter, repeat exposure, reward divergence and differential reach. Inference is limited to this player's schedule.

## Implementation and remaining decisions

- Current candidate uses `strip-51+btb-pair-director-20`, trace 1, episode telemetry 2 and [classifier 3](../../scripts/paired-episodes.mjs). Retain raw exports and the catalog fingerprint. Use each landing's matches and solo flag. The legacy row flag refers to decision geometry. The extractor supplies candidates, not final protocol scores, sensitivity estimates or paired inference.
- [Allocation](../../src/crawler/pairedStudy.ts) maps slots 1-48 to 24 development seeds used twice each, odd slots depth-first. Starter selection is manual. The app does not enforce starter balance or the study-wide assignment count. Finalize the slot-to-starter manifest, play order, practice, spacing and breaks before collection. First-arm choices constrain corresponding second-arm milestones. Reload restarts an unfinished arm with saved choices, so log restarts externally.
- Verify human comfort, warning readability and pacing using the [development card](freeze-candidate.md#development-playability-card). Keep this check outside the assigned cohort. No held-out confirmation is authorized.

## Scoring v1 approved 12 December 2026 at 13:12 Manila time

The project owner approved this addendum to protocol v1. Count each tactic active at the decision once, including same-tick qualification. Credit only an actual full matching formation. Report solo matches separately. Weight each defined pair equally and resample entire groups sharing a seed. Only a documented technical failure permits a linked rerun of both modes.

## Secondary depth analysis

Report ordinary rooms 7 and 8 separately by assigned mode. For each ordinal report reach and clears over all assignments, with early exits and missing records shown separately. Retain unfinished observations. Report full matches over resolved tactics and paired differences where both rates exist. Unreached rooms, missing observations and zero denominators supply no rate. Keep primary scoring across the entire run unchanged.

The gated route has ordinary chunk indices 0, 1, 3, 4, 6, 7, 10 and 11. Reward stops at 2, 5 and 8 and the Bell Keeper at 9 do not count. Post-boss progression permits deeper encounters but does not guarantee Procession or a qualifying decision.

Decision protocol 2 uses an explicit eight-clear replay option. Reward-enabled pairs without that option retain six clears (director-17 without decision protocol and director-18 with protocol 1). Earlier pre-reward pairs retain their original eight-fight rule. Keep these cohorts separate from v2 analysis.

### Shared Warden screen (decision protocol 3)

In the first ordinary reserve, a native Warden can screen a nearby caster or harrier in either mode. An intercepted shot aligned with the partner locks facing for the remaining hold, up to 36 ticks from engagement. The arc disappears at release or interruption. Wave screen telemetry records guard and partner IDs, first qualifying block, angle and terminal tick when observed. An unfinished hold can lack both terminal ticks. Birth scoring remains independent. Director-19 checkpoints retain decision protocol 2 and their original behavior. Analyze them separately.

## Development dry run v6

The following operational details implement the rules above. The manifest label `logged-v1` selects the development input format. It does not authorize collection.

Run `node --test scripts/paired-dry.test.mjs` for synthetic assignments and births. For local development files run `node scripts/paired-dry.mjs manifest.json pair1.json pair2.json`. Supply raw paired exports. Expand `{"draft":"logged-v1","code":"DEV-99","slots":[{"slot":1,"weapon":"fan"}]}` to 48 slots as in the test. Use a separate code for practice. Duplicate or mismatched exports stop processing. Document invalid files and omit them from the input list so their assignments remain missing. Validation covers assignment and classifier compatibility only.

Protocol v2 above governs assignment, endpoints, reach, birth matching and paired comparisons. Output v6 is development-only. Each arm reports reward divergence separately from scoring. A null rewards field means unavailable ledger. A recorded ledger with null unmatchedFrom and empty notReached means no recorded divergence, even if no reward was reached. It counts gap intervals, waves missing coverage, expired tactic intervals and still-active tactics on covered no-decision waves separately. Censored episodes are separate from unresolved mappings.

- **Evidence.** Use logged tactics active at lock, including same-tick onset. The output prints the draft family map. Require a corresponding active classifier row. Unmapped tactics stay unresolved. Flag earlier gaps separately when an exact decision sample and observed follow-up establish the outcome. Build boosts alone cannot create tactics. This can omit selector-only opportunities.
- **Overlap.** Count each active tactic once per decision wave across mapped families. Keep candidate enemy IDs. Full matches take precedence over solo-only observations. Divide full matches by resolved episodes, including solo-only and misses. For sensitivity, report waves with any full match over waves with any resolved episode. This reduces overlap weighting. Undefined rates are null.
- **Timing.** Use room exit without an extra timeout. Preserve observed births before an early stop. Censor unfinished admissions without births. Keep no-decision waves and expired intervals outside the rate.
- **Analysis.** Average adaptive minus depth rates across pairs with both rates defined. Repeat for the wave sensitivity. Both retain all assigned slots in reach reporting. The development implementation draws 24 whole seed blocks with replacement per replicate, preserving both slots. Average defined pair differences within each draw. Report and omit empty draws. Use 10,000 draws, LCG seed 42, nearest-rank 2.5% and 97.5% percentiles. Suppress the interval below two informative seeds. These numerical settings are implementation defaults. Sparse blocks limit interpretation.
- **Technical failures.** Attach `"technicalFailure":{"reason":"documented incident reference","rerunCode":"DEV-98"}` to the affected development slot only. Supply both exports when available. Keep the slot, seed, order and starter fixed. A distinct code links the new attempt. The audit retains the original summary or missing-file marker. Archive raw originals separately. Only the rerun contributes to scoring. Missing rerun arms stay missing. Never combine attempts. Verify incident documentation manually. This tool supports one replacement per slot.
- **Scheduling remains open.** Finalize the balanced play order, spacing and rest plan before collection. Keep practice separate. Synthetic slots are test fixtures only.
