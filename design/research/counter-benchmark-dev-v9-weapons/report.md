# Results addendum: V9 across six starting weapons

## Paired development results

In 576 matched development pairs, the tactic-aware reserve selector produced at least one independently verified response fitting the bot's target tactic in 65 of 576 assigned runs (11.28%). The tactic-masked selector produced zero in 576. The paired difference was 11.28 percentage points (95% seed-block bootstrap interval, 8.68 to 14.06). The difference was 12.85 points in stay scripts and 9.72 points in switch scripts, where a verified response had to fit the new tactic. Five starters produced verified responses. Echo and Reed produced both Bait and Crossfire. The other three produced Bait only. Lance reached no eligible opportunity in either arm.

This extension kept the V9 engine and verifier fixed. It added 480 pairs for five starters and reused the 96 archived Reed pairs after exact wrapper parity checks. The treatment and control shared mechanics, search rules and resources. Only access to tactic evidence at the bounded reinforcement decision differed. The results measure that decision and subsequent formation delivery for the tested bots. Between-room optimization, full adaptive-versus-depth-only play, and human outcomes are outside this comparison.

| Starter | All successes | All effect (95% interval), pp | Stay successes | Stay effect, pp | Switch successes | Switch effect, pp |
| --- | --- | --- | --- | --- | --- | --- |
| Echo | 18 / 0 of 96 per arm | 18.75 (9.38 to 30.21) | 10 / 0 of 48 per arm | 20.83 (10.42 to 33.33) | 8 / 0 of 48 per arm | 16.67 (6.25 to 29.17) |
| Reed | 20 / 0 of 96 per arm | 20.83 (13.54 to 29.17) | 10 / 0 of 48 per arm | 20.83 (10.42 to 31.25) | 10 / 0 of 48 per arm | 20.83 (10.42 to 31.25) |
| Fan | 8 / 0 of 96 per arm | 8.33 (3.13 to 14.58) | 5 / 0 of 48 per arm | 10.42 (2.08 to 18.75) | 3 / 0 of 48 per arm | 6.25 (0.00 to 14.58) |
| Lance | 0 / 0 of 96 per arm | 0.00 (0.00 to 0.00) | 0 / 0 of 48 per arm | 0.00 (0.00 to 0.00) | 0 / 0 of 48 per arm | 0.00 (0.00 to 0.00) |
| Mortar | 5 / 0 of 96 per arm | 5.21 (1.04 to 10.42) | 4 / 0 of 48 per arm | 8.33 (2.08 to 16.67) | 1 / 0 of 48 per arm | 2.08 (0.00 to 6.25) |
| Chakram | 14 / 0 of 96 per arm | 14.58 (7.29 to 22.92) | 8 / 0 of 48 per arm | 16.67 (8.33 to 27.08) | 6 / 0 of 48 per arm | 12.50 (4.17 to 20.83) |
| Pooled | 65 / 0 of 576 per arm | 11.28 (8.68 to 14.06) | 37 / 0 of 288 per arm | 12.85 (9.72 to 15.97) | 28 / 0 of 288 per arm | 9.72 (6.94 to 13.19) |

Successes are tactic-aware / tactic-masked counts. Each arm contributes the denominator shown. Effects are paired run-level differences, with 10,000 percentile bootstrap resamples of whole seed blocks. The pooled estimate weights pairs equally and resamples the 24 shared seeds across all starters together. With no Lance events, the empirical bootstrap interval collapses to zero and conveys no useful precision about an effect in play with eligible opportunities.

Echo, Reed and Chakram exceeded the original 10-point engineering reference in both overall and switch point estimates. The pooled switch estimate was below 10 points. This comparison uses development seeds reused during prior engineering work. The intervals describe variation over the tested seed blocks. The starter breakdown supports descriptive claims about these policies and seeds.

## Selection and delivery

All 5,371 captured preselection states passed masked invariance and matched evaluation-count checks. Changing the tactic vector changed the selected family in 1,896 states. When independent checks found a legal, non-vetoed option fitting the substituted cue, the selector chose it in 1,071 of 1,071 sustained-vector cases and 1,425 of 1,425 close-vector cases. These are within-state diagnostics, with some states drawn from the same runs. The results describe what could be selected at the captured geometry under each vector.

The director explicitly selected Bait 253 times and Crossfire 370 times, across 312 aware runs and 2,708 evaluated aware decisions. The masked arm evaluated 2,663 decisions and explicitly selected neither family. The shared observer could still recognize compatible incidental execution in either arm. The choice counts include selections outside the target-tactic window. They are useful as an implementation measure of how often the director attempted a named response. Placement fell back 87 times, and 535 selected admissions were recorded.

| Starter | Aware Bait | Aware Crossfire | Aware runs with any choice | Aware / masked evaluations | Placement fallbacks |
| --- | --- | --- | --- | --- | --- |
| Echo | 47 | 74 | 76 | 547 / 543 | 23 |
| Reed | 24 | 197 | 92 | 712 / 698 | 20 |
| Fan | 56 | 49 | 45 | 387 / 386 | 16 |
| Lance | 0 | 0 | 0 | 98 / 98 | 0 |
| Mortar | 37 | 29 | 50 | 538 / 528 | 13 |
| Chakram | 89 | 21 | 49 | 426 / 410 | 15 |

The execution verifier recorded 130 aware family events during evaluation windows (52 Bait and 78 Crossfire) before filtering for the window's target tactic. Of those, 69 fit the target tactic across 65 distinct runs. Bait had 40 verified events on 193 eligible aware opportunities and Crossfire had 29 on 140. The masked arm had 167 and 145 eligible opportunities, respectively, with no verified event. Opportunity rates are descriptive because eligibility after divergence can differ by arm.

| Starter | Family | Eligible | Fitting choice | Warned and born¹ | Bound | Verified | Verified / eligible |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Echo | Bait | 30 / 26 | 28 / 0 | 28 / 0 | 25 / 0 | 8 / 0 | 8/30 / 0/26 |
| Echo | Crossfire | 26 / 25 | 26 / 0 | 26 / 0 | 22 / 0 | 10 / 0 | 10/26 / 0/25 |
| Reed | Bait | 24 / 21 | 18 / 0 | 18 / 0 | 18 / 0 | 2 / 0 | 2/24 / 0/21 |
| Reed | Crossfire | 93 / 95 | 91 / 0 | 91 / 0 | 82 / 0 | 19 / 0 | 19/93 / 0/95 |
| Fan | Bait | 46 / 43 | 45 / 0 | 45 / 0 | 39 / 0 | 8 / 0 | 8/46 / 0/43 |
| Fan | Crossfire | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | Undefined / Undefined |
| Lance | Bait | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | Undefined / Undefined |
| Lance | Crossfire | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | Undefined / Undefined |
| Mortar | Bait | 25 / 23 | 24 / 0 | 24 / 0 | 19 / 0 | 5 / 0 | 5/25 / 0/23 |
| Mortar | Crossfire | 21 / 25 | 1 / 0 | 1 / 0 | 0 / 0 | 0 / 0 | 0/21 / 0/25 |
| Chakram | Bait | 68 / 54 | 67 / 0 | 67 / 0 | 56 / 0 | 17 / 0 | 17/68 / 0/54 |
| Chakram | Crossfire | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | Undefined / Undefined |
| Pooled | Bait | 193 / 167 | 182 / 0 | 182 / 0 | 157 / 0 | 40 / 0 | 40/193 / 0/167 |
| Pooled | Crossfire | 140 / 145 | 118 / 0 | 118 / 0 | 104 / 0 | 29 / 0 | 29/140 / 0/145 |

¹ Warning and at least the first native birth. Binding requires the actors needed for the coordinated effect. Values are aware / masked. For zero eligible opportunities the conditional rate is undefined. The shared verifier tracks interruptions, stillborn or incompatible formations, releases lacking the required separation, and evidence gaps separately. In the aware windows it recorded 354 interruption statuses and 13 cases lacking the required directed projectile evidence. Those are diagnostic statuses, not counts of successful player disruption. The classifier credits the specified movements and releases. These data do not establish a hit, damage, or a human change in tactics.

## Exposure and guardrails

| Starter | Six clears | Eight clears | Defeat before six | All defeats | Time cap | No eligible opportunity | Anchor absent |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Echo | 64 / 58 | 1 / 1 | 31 / 38 | 94 / 95 | 1 / 0 | 52 / 53 | 0 / 0 |
| Reed | 91 / 92 | 47 / 45 | 5 / 4 | 49 / 51 | 0 / 0 | 34 / 34 | 0 / 0 |
| Fan | 47 / 42 | 0 / 0 | 3 / 8 | 50 / 50 | 46 / 46 | 63 / 63 | 0 / 0 |
| Lance | 0 / 0 | 0 / 0 | 69 / 69 | 69 / 69 | 27 / 27 | 96 / 96 | 0 / 0 |
| Mortar | 51 / 49 | 8 / 10 | 43 / 45 | 85 / 83 | 3 / 3 | 56 / 54 | 0 / 0 |
| Chakram | 38 / 37 | 4 / 2 | 38 / 39 | 72 / 74 | 20 / 20 | 53 / 57 | 0 / 0 |
| Pooled | 291 / 278 | 60 / 58 | 189 / 203 | 419 / 422 | 97 / 96 | 354 / 357 | 0 / 0 |

All 1,152 assigned runs produced a natural endpoint and reached the 90-tick anchor. Runs with defeat, no opportunity, or a nonqualifying outcome stayed in the primary denominator. There were no technical endpoints. The arms matched on shared planned/staged budget and body-cap settings at 2,688 comparable room points, and on reward offer/build checks at 1,028 shared reward milestones. Another 59 milestones were unshared. The audit found no overspend, body-cap, admission, chronology, reserve-count or reseating-cap violation. There were 347 reseats. Realized spend can differ when room or wave reach differs. Clear and defeat changes stayed within the locked guardrails.

| Starter | Close / sustain target range, px | Close / sustain real shots per second |
| --- | --- | --- |
| Echo | 124.5 / 185.9 | 1.29 / 1.30 |
| Reed | 156.5 / 214.5 | 1.80 / 1.75 |
| Fan | 134.4 / 226.0 | 1.46 / 1.47 |
| Lance | 90.6 / 162.1 | 0.11 / 0.06 |
| Mortar | 111.8 / 174.6 | 0.82 / 0.77 |
| Chakram | 130.8 / 218.7 | 1.22 / 0.97 |

Values are pooled for the two arms and use the archived reactive controller. Lower target ranges show the intended close-versus-sustain distance separation across starters. Real firing frequency was particularly low for Lance (0.11 / 0.06 shots per second), and neither arm reached six clears. None of its 196 cloned states offered a legal target-family option under the tested cue substitutions. The Lance result cannot diagnose execution after a legal choice. Fan and Chakram admitted some legal Crossfire choices in cloned cue substitutions, but had zero live Crossfire opportunities fitting the target window. Mortar had 21 eligible aware Crossfire opportunities, one fitting choice that reached birth, and zero bindings. These are different delivery gaps. They support reporting opportunity, choice and execution separately.

## Reproduction and audit trail

See the [locked methods](methods.md), [analysis fingerprint](analysis-lock.json), [machine-readable results](results.json), [guardrail audit](guardrails.json), and [19 fixture results](fixtures.txt). The raw pair records and verification manifests are stored separately for [Echo](echo/), [Fan](fan/), [Lance](lance/), [Mortar](mortar/) and [Chakram](chakram/), with the [Reed wrapper parity sample](reed/) separate from the [original Reed evidence](../counter-benchmark-dev-v9/). The original V9 report remains the reference for the Reed benchmark. The root verification JSON for each starter records raw-record and replay-classifier checks.

Use Node v24.16.0 and the commands in the locked methods to reproduce the archive checks, per-starter run and per-starter verification. Some Fan and Chakram jobs were assigned to additional workers as single-job shards. They used the same job index, manifest and exclusive per-pair lock. Completed jobs were skipped. The final audit found 480 unique new pairs and accepted all 96 archived Reed pairs. Four fresh Reed parity pairs matched their archived counterparts apart from the added weapon identity and were excluded from the aggregate. Verification re-ran the archived classifier on recorded evidence and checked hashes and outcomes. It did not independently replay all input sessions through the game.

```powershell
node scripts/counter-benchmark-v9-weapons-report.mjs
node scripts/counter-benchmark-v9-weapons-audit.mjs
```

The full adaptive director, the formal human-study build, the locked Fan human allocation and held-out confirmation are separate.
