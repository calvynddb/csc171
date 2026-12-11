# Director response to point-blank control

## Evidence and scope

The first Shell Fan pilot (allocation 4, development seed 1002, director-4) logged four close detections at five adaptive wave opportunities and no roster substitutions. The unchanged responses were two Mudskippers, a single Silt Mortar, a Mudskipper with a Lamprey, and a single Lamprey. The latter was classified as already matched by the scoring tags, not observed combat. This is a design diagnostic, not evidence that all Fan play is dominant. Both halves used the same three shrine rewards; one unpicked offer differed. Do not combine this pilot with the earlier Echo pairs or use it as proof of a tactic-switch response.

## Implemented next: close-control evidence

Track grounded regular enemies whose attack release is observable as the active phase. For each, distinguish an observed close finish from a quick close finish before a release. A quick denial is a finish within 90 simulation ticks of the first observed engagement inside 140 world units, while still inside that range and without a recorded attack release. Finishing one fragile enemy does not suffice. Two quick denials, at least 60% of the observed close finishes, and no more than 12% of entry HP in gross recent damage flag suppression if the player is not under high pressure. This is a conservative proxy: do not infer cause, intent, an exploit, or unfairness from it alone. A ranged kill, airborne kill, or death before a grounded opportunity is not credited. Bosses are outside this measure.

Export counts in each regular fight window and rolling values at the wave decision. Suppression can strengthen an already detected close-range signal, but cannot create one or override pressure protection. A tag-only baseline match is written as baseline-candidate in the new build. The earlier study version remains available to finish an already started pair.

## Astra design: one behavior option alongside roster edits

1. Keep equal-budget roster substitutions as one hill-climbing move. Add a separate one-shot reinforcement behavior as another move, independent of enemy identity and of the authored tactic tag. Select it before the wave warning and attach it to the actor that actually spawns. It may be assigned once per wave.
2. For a mobile body and a crowded player, allow one brief withdrawal into a collision-checked, reachable lane. Cap it at 0.6 seconds and use native movement. Stop, telegraph, commit once using its existing attack pipeline and attack-slot rules, then leave its normal vulnerable recovery and return to the native AI. No speed, health, damage, armor, spawn-count or immunity buffs. If no retreat lane is legal, use a stationary native tell only where it is safe and meaningful, or keep the baseline. Keep the player a traversable escape path.
3. Record planned, spawned, actually started, committed and recovered, or expired, interrupted or blocked, by actor and wave. A warning with no release is not a completed behavior; a fair miss after release is valid. A kill before the actor has a chance to act is a distinct outcome and not credited as success. A baseline deserves credit only after the same independently defined behavior is observed.

## Required development checks before another pilot

- Reproduce the singleton Silt Mortar and Lamprey cases and the cheap two-Mudskipper wave. Verify the first eligible wave after an explicit switch to close Fan play, against a same-seed stay-at-range script and a matched depth-only reference. Keep missed or blocked responses in the report.
- Exercise cramped rooms, low HP, ordinary close play with a healthy exchange of attacks, early death, disengaging during a telegraph, and interrupted wind-ups. Verify no infinite retreat, no changed warning after announcement, unchanged spend, and an escape route. Confirm the chosen behavior appears in a real playable build, not just in a plan.
- Test deterministic playback and versioning in both current modes, without touching legacy study fixtures. Make shrine offers identical before formal comparison. Use development seeds only; hold-out seeds and formal evaluation remain untouched.



## Generalizing beyond Fan

Director-6 keeps outcome and habit separate. It measures quick finishes before an enemy's first attack release at any distance. It also flags a productive low-risk loop when enemies release at least three attacks, the player deals at least 30 damage, and recent incoming damage stays within 8% of entry HP. The quick-denial branch requires at least two denials and a 60% share of observed finishes, with incoming damage no greater than 12%. These are pilot heuristics, not a definition of cheating. The underlying close-only counters remain useful for diagnosis.

Only weight an identified habit if the leading observed signal is strong enough and clearly ahead of alternatives. Retain the raw outcome even for an unattributed pattern. Cover, range, repeated movement, fire, and bank damage are eligible signals; harmless movement and merely avoiding damage without progressing do not provide dominance evidence. A possible tactic not supported by current telemetry remains unattributed rather than receiving an invented label.

Future behavior choices should address the winning loop, not rebalance weapon stats: a readable disengage-and-commit for point-blank burst, a telegraphed side entry or approach for safe long-range lanes, and one alternate legal angle for cover or repeated circling. Do not add wall-piercing, unavoidable tracking, stat buffs, or mid-telegraph rewrites. Verify each response when it actually plays. Close remains the first behavior fixture, not the limit of the design.



## Director-7 implementation and release status

Normal Descent and new Paired Study runs now compare equal-budget roster changes together with one optional native move. Depth control never assigns the adaptive move. Stationary or unsupported bodies retain native behavior when no legal compatible substitution exists. The same body may receive a planned close bait, side approach, or angle shift. Strong co-occurring signals do not cancel each other out if they support the same maneuver; strong measured range can still guide a maneuver when the player is also moving. This does not change how causal attribution is reported.

Execution is tied to the actual actor ID. The export distinguishes a pending assignment, movement, a native wind-up and release, completed recovery, and a blocked, expired or interrupted response. In particular, an enemy can release its attack before dying, which is evidence of a release but not of a completed recovery. An interruption before release remains a miss. Retreat is bounded to 0.6 seconds, uses native speed, and may not cross the room seam, clip through geometry or occupy the gate throat. The 36-tick wave warning and native attack warning remain intact; no new damage, immunity, or health is granted.

Development-only Fan smoke produced actual releases on seed 1001 in paired adaptive and normal Descent. Seed 1002 still produced missed or interrupted responses. These runs establish that the behavior can execute, not that the first eligible reinforcement responds reliably across seeds. A fresh personal pilot is distinct from formal evaluation. Do not repurpose completed older pairs or run reserved seeds.



## Candidate expansion: screening and splittable budgets

A fixed budget need not mean a fixed headcount. Add two alternatives to the same hill-climbing search: a readable shield-bearing body screening a vulnerable ally, and a split that exchanges one expensive body for two or more fragile bodies with the same combined cost. Never add actors on top of the reserve. Require explicit free pads, the existing active-body cap and warning, an escape lane, normal recovery, and a valid opening for the current weapon. Only a shield-bearing enemy may hard-block within a readable arc; soft screens use ordinary collision rather than giving another enemy immunity. A piercing or area-heavy build may make fodder a weak response rather than a good one, so score a screen against the actual repeated tactic and build. Do not deploy a stronger screen when player pressure calls for relief. Log bodies, actual budget, screen contact and interruptions, and score observed effectiveness separately from deaths. These two candidate families are proposed, not part of Director-7.

