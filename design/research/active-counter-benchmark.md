# Testing whether tactic information improves reserve selection

**14 December 2026. Development benchmark, pending independent review.** No new comparative runs have been collected. The historical checks below concern an earlier full-director comparison. They give no result for the new random baseline.

## Primary comparison

Can the selector use a bot's recent behavior to complete more matching combinations than a selector that chooses randomly among legal combinations?

Both active arms use the same reserve trigger, safety checks, candidate search, placement ranking, upgrades, warning time, binding and execution code. The changes live in offline scripts. A hook masks between-room player history and adaptive budget adjustments in both active arms. The competing squad planner is disabled. This isolates family selection under a common attempt rule. It changes the weak-signal behavior of the deployed policy. It does not compare optimizers or estimate the effect of the entire director.

1. Start with the same seeded layout, weapon, steady reactive bot policy and initial build. Echo Bell, Shell Fan and Reed Blowpipe each support close and sustained-fire policies. Play stops at eight ordinary clears, death, or the time limit of 43,200 ticks. A separate 45,000-step cap catches technical failures.
2. At the ordinary reserve trigger, require safe default placement and honor pressure vetoes. Search one round of same-cost substitutions over the existing roster. Preserve authored roles, body limits and placement rules. A family is legal if the bounded search finds a valid representative. Legality concerns this search space. It does not guarantee later admission.
3. Probe Bait and Crossfire separately. Record the best legal placement per family. The candidate traversal, counts, cost and representative for the chosen family must agree across probes. The evaluation count is per traversal. All three traversals share the placement cache.
4. With no legal family, keep the normal fallback. With one, both arms choose it. With two, the random arm draws a fair bit from SHA-256 of the JSON array ["legal-family-1", seed, weapon, room, wave]. The draw ignores cues, bot style, simulation time and the number of legal rosters per family. It uses no gameplay random numbers. Both styles share the coin within a given weapon and layout.
5. The aware arm uses the existing close and sustained-fire strengths, the 0.24 qualification threshold and placement preference. If no eligible signal produces a legal selection, use the same blind draw. This avoids giving one arm more attempts merely because the other receives no signal. Shared position and movement checks remain available to both. Neither arm sees the assigned target in its selection function.
6. Recheck placement at admission. Log fallback, actual births, role binding, both releases, verified execution and fit separately. Incidental coordinated actions may earn credit under the same rules. Report both the initial choice and what happened. Death, cancellation and loss of sight remain possible.

The runner also records the native depth-only condition for context. It is excluded from the primary contrast. The depth condition uses a different director. Spending and composition may change. Never pool its results with those of either active arm.

## Outcomes and analysis

**Primary unit.** One assigned run scores 1 if any verified sequence matches its assigned tactic and the independent predecision behavior check. Otherwise it scores 0, including early defeat and no opportunity. Technical termination or ambiguous evidence for a potentially qualifying event gives an unknown outcome unless a positive was observed. A detector disagreement is flagged even for an ineligible decision. Keep unknowns visible. Resolve or bound them before estimating an effect. Never drop whole failed assignments from the denominator.

**Behavior check.** Use the previous 120 ticks in the room before the decision, excluding the first 90 ticks after the first observed target. Require at least 45 observations. Bait requires at least 60% of samples within 110 pixels. Crossfire requires a smaller near fraction and at least two shots from beyond that range with an aim cosine of at least 0.82 relative to a common observed shot direction. A close-policy bot must qualify for Bait and a sustained-fire bot for Crossfire. These are project definitions. Neither mapping has been established as a measure of player benefit.

**Targeting diagnostic.** On aware-arm states with qualifying behavior and two legal families, compare the actual choice with the saved blind choice at that exact state. Report the number of states, signal uses, matches for each selector and forced choices separately. Only one choice was played. The recorded alternative estimates selection, never the unobserved combat outcome. The random arm's own two-option states supply a consistency check. Later game states can differ across arms.

**Delivery.** Count both attacks as released only when native attack records match both original actors and their warning and release ticks. Verification checks spawn spacing of at least 82 pixels and both original actors at the same birth. Bait requires separation cosine at most 0.76 at birth, at least 12 pixels of movement and 8 pixels of outward gain. The partner waits for the lead, starts its warning during recovery and fires within 90 ticks of recovery start. Crossfire requires a re-angle of at least 12 pixels, clear sight at both releases, separation cosine at most 0.62 at birth and release, and at most 150 ticks between releases. Require a linked projectile aimed toward the player with cosine at least 0.82 from the partner for Bait and both actors for Crossfire. A hit is unnecessary. All cutoffs are local operational definitions.

**Reporting.** Record planned, staged, opening, reserve and realized cost, room reach, shared and one-sided rewards, interruptions and no-opportunity runs. The runner checks shared active budgets, initial states, caps, opening costs, reserve costs and matched upgrades. Compare the proportion of assigned runs with at least one matching execution by averaging aware minus random within matched jobs. Report percentage points. Group all weapons, policies and arms for one seed when resampling layouts. No confidence interval has been estimated for the new comparison. The same six weapon-policy combinations must be assigned to each chosen layout before inspecting outcomes. The runner accepts development seeds 1001 through 1024 only. They are reused development material. The six arm orders balance over those 24 seeds for each weapon-policy combination. Freeze any future evaluation set and analysis separately.

## What the archived data establish

The audit checked the archived configuration fingerprint, original scoring source hash, all 576 compressed pair hashes and each stored decision and behavior classification. Fingerprint `feddc963398ce32b9ac5b7190a168ee7f1a27eaa50e430cc4a7137ef1424c594`.

| Earlier whole-director evidence | Count |
|---|---:|
| Adaptive decisions / depth-only decisions | 3,968 / 4,251 |
| Adaptive matching selections | 620 |
| Selections with a scorable original pair | 472 |
| Pairs with two native releases | 119 |
| Completed matching sequences | 78 |
| Assigned adaptive runs with at least one match | 72 of 576 |

Across all adaptive decisions, 56 Bait and 95 Crossfire sequences passed the physical and role checks before tactic fit. The 78 fitting events form a subset. The second implementation agreed with the original on all 8,219 classifications. Both read the same game ledger and depend on recorded role assignment. Agreement checks implementation consistency only.

A weaker scan ignored role assignment. It searched same-tick, compatible births at least 82 pixels apart with native attack releases meeting the family timing window. It found 72 of 2,614 unbound adaptive decisions and 25 of 4,250 unbound depth-only decisions. Ordinary attacks can coincide. The archive lacks enough movement and projectile detail to classify these as successful coordination. They are leads for review, not additional executions. Zero verified depth-only events does not establish that viewers saw no similar attacks.

| Changed cutoff group, one group at a time | Matching events | Positive adaptive runs |
|---|---:|---:|
| Original | 78 | 72 |
| Movement 10 / 14 px | 78 / 77 | 72 / 71 |
| Bait and Crossfire windows 81 and 135 ticks | 76 | 72 |
| Windows 99 and 165 ticks | 78 | 72 |
| Separation cosines 0.71 and 0.57 | 74 | 68 |
| Separation cosines 0.81 and 0.67 | 78 | 72 |
| Aim cosine 0.77 / 0.87 | 78 / 75 | 72 / 69 |

These checks change the execution criteria only. The original predecision fit labels stay fixed. The range is a sensitivity diagnostic, not a confidence interval or a basis for selecting the most favorable threshold.

## Independent review before optimization

The [reviewer packet](../../../Below-the-Bell-IEEE-V9/Counter-Execution-Review/Blind-Trace-Review/reviewer/Cases.md) contains 76 de-identified bot cases and a blank labels.json. Give only the reviewer folder to each reviewer. Keep private-key.json outside their folders. The fixed hash sample takes up to eight cases per family in each of five groups covering positive, interrupted, other bound, unbound adaptive and unbound depth-only decisions. One group had only four cases. This enriched sample cannot estimate population prevalence or unbiased deployment precision. It does not contain recordings of the new random arm.

Have two independent reviewers complete separate files before seeing any detector labels. Report raw agreement and Cohen's kappa including uncertain. Resolve disagreements without the detector key, then supply an adjudicated file. For each family, report true and false positives and negatives, precision, recall and the number excluded as uncertain. Empty denominators stay undefined. Inspect disagreements and document any rule changes before tuning. No human ratings have been collected.

The archive supplies sparse tables, not continuous clips. Missing motion can reveal which cases lacked formal roles. A blind review of these records cannot establish visual validity. For any future authorized validation, review randomly sampled clips or continuous traces from both active arms, including failures and unassigned actors. Keep observers blind to condition and output. Freeze the observer before optimization or comparative evaluation. The new passive recorder stores each compatible actor by ID with [tick, x, y, hp, phase, playerX, playerY, lineOfSight] before projectile resolution. It stores the first observation of each enemy projectile as [tick, x, y, vx, vy]. Join through native projectile IDs. These fields do not feed gameplay or the score.

## Reproducibility

Run commands from the game repository with Node 24. The first two commands check fixtures and saved evidence only.

```powershell
node --test --test-concurrency=1 tests/active-counter.test.mjs tests/counter-benchmark.test.mjs
node scripts/audit-active-counter.mjs
```

To rebuild the packet, supply a new destination. The scoring command requires genuinely completed review files. Omit the last file to inspect reviewer agreement before adjudication.

```powershell
node scripts/audit-active-counter.mjs --review NEW_REVIEW_FOLDER
node scripts/counter-review.mjs NEW_REVIEW_FOLDER/private-key.json reviewer-a.json reviewer-b.json adjudicated.json
```

The separate runner in `scripts/active-counter-benchmark.mjs` requires the explicit subcommand `dev-triple`, one development seed, weapon, style and a new .json.gz path. Importing the module starts no jobs. It has no automatic cohort launcher. The new benchmark has been checked on controlled fixtures and initial layouts. Full multiroom behavior and observer overhead remain untested.

The [method evidence audit](../../../Below-the-Bell-IEEE-V9/Counter-Execution-Review/Method-Evidence-Audit.md) distinguishes the published precedents for matched comparisons and manual checks from the local family control and execution rules.
