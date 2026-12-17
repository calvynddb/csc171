# Below the Bell adaptive difficulty study

Planning draft, 14 December 2026, Manila. This document precedes fresh evaluation. The executable lock will record the exact engine fingerprint, assignments, thresholds, metrics and commands after development checks.

## Questions and comparisons

Can the director keep observed damage closer to a common challenge target after strong and weak performance? Does score-guided hill climbing add value to that director over a resource-matched unguided search? Lower internal planner loss will be reported separately from the damage outcome.

| Arm | Between-room policy | Purpose |
| --- | --- | --- |
| Adaptive hill climbing | Production rolling three-room search with performance and tactic inputs | Candidate policy |
| Adaptive random walk | Same starting plan, legal proposals, scoring, inputs and limits. Advance at each legal proposal regardless of score and retain the best legal plan seen | Isolates score-guided acceptance |
| Depth-only | Seeded fixed-depth room planner with no performance or tactic inputs to between-room selection | Practical policy baseline |

All arms use the same native controller, opening, game rules, reinforcement policy, boss, bot and reward-choice rules. If stock depth-only uses a different shell or gates, use a labeled depth-only research policy inside the shared controller. Audit shell-generation inputs, pacing, entry state and spend. Differences in adaptive spend belong to the whole-policy contrast and prevent attributing that contrast to roster composition alone. The common reserve selector may still respond during combat in the depth baseline.

## Challenge target and performance manipulation

Start from the production damage target evaluated at the neutral horizon slot for each ordinary combat depth. This sets a common ruler before either arm acts. Damage is gross player damage divided by ordinary-room entry HP over a fixed combat window. Audit production units and depth mappings on disjoint development inputs. Report signed deviations, absolute deviations, actual damage, entry HP, and staged and realized cost separately. A harder room only improves the result if it moves damage toward the target.

Use actual native telemetry to identify strong and weak prior clears and define nonoverlapping performance bands before evaluation. In a development mechanism check, clone a planning input, hold the layout, next-room entry state, tactic, resources outside the performance rule, frozen slots, and RNG fixed, and exchange only the performance information. Confirm the perturbed quantities really enter the planner. Follow the selected slot through commit and native exposure under the same reactive probe where feasible. Preserve under-budget or infeasible decisions and report fallback. Strong prior play should move pressure upward and weak play downward when the planning system has a legal opportunity. Test both directions and include identical-input replay. Identify the earliest mutable committed slot and its ordinary-room lag. A result at a later slot supports a lagged response only.

## Native triplets and outcomes

Each assignment runs the same seed and reactive weapon/style policy in all three arms. Counterbalance all six arm orders, match legal upgrades by stable choice ID at common milestones, and report absent milestones or incompatible offers. Stop at eight ordinary clears, the existing time limit, or natural defeat. Log shrines, bosses and traversal outside the ordinary-room count. Never discard a run because it died, took an upgrade or never reached a late room.

Proposed primary measure is mean absolute challenge error across the eight assigned ordinary-room ordinals. Cap the observed damage fraction at one for scoring and retain uncapped damage in diagnostics. Score a terminal defeat room and subsequent unreached assignments at the maximum possible miss for that room under the common ruler. This penalty is an assignment convention and will be shown separately from observed damage. Use a fixed early-combat window per room, with a genuine early clear ending observation. Mark technical loss and partial observation distinctly. Predeclare completion/defeat, observed-only, missing-data bounds and alternative penalties as sensitivity analyses. If an advantage comes chiefly from reach, the result supports the assigned-run composite and leaves damage regulation among observed fights unresolved.

The primary contrast is adaptive hill climbing minus adaptive random walk, where smaller error favors hill climbing. Report the separate depth-only package contrast. A five percentage-point reduction in mean absolute error is the proposed practical threshold. Estimate intervals by resampling whole layout triplets. Show the paired distribution, observed room reach and each component by depth. Rooms and multiple observations within a layout are not independent samples.

## Layout allocation and precision

Use disjoint development mechanism and runner layouts before opening fresh evaluation. Audit seed history and effective layout signatures. Use a new experiment-only range outside the reserved 3001–3024 range and all previous cohorts. The provisional design uses 48 layout blocks, with balanced Echo Bell, Shell Fan and Reed Blowpipe steady profiles and balanced arm order. At a paired standard deviation of 0.19 damage-fraction units, 48 blocks give a normal-approximation 95% half-width near 0.054. This is a planning assumption. It does not guarantee precision. Record actual uncertainty and do not add runs based on interim contrasts.

## Gates and data audit

1. Check that the production comparator delegates unchanged to hill climbing. For random walk verify proposal RNG, score and tie semantics, equal attempts and objective calls, legal emissions, start parity and explicit invalid or duplicate proposals.
2. Check identical openings and entry policy within a triplet. Inspect one native completion or defeat and deterministic rerun per arm. Compare complete input and staged-plan digests independent of replay input storage caps. Verify legal rewards, room ordinals, threat bounds and terminal reasons. Keep dispositions and adverse cases.
3. Verify the performance manipulation and actual lag. If it changes only the internal score, say which deployed evidence is missing. A reproducible legality, measurement or control failure stops evaluation. A valid but weak development result can motivate at most a separately versioned, justified correction before locking.
4. Freeze exact inputs, outcome and missing rules, code and configuration hashes, and layout assignment before fresh evaluation. Run deterministic disjoint shards with one writer per layout. Use six local workers only with adequate memory. Verify complete assignment coverage and hashes before analysis. Preserve unexpected results and never replace a seed because of its outcome.

## Reproduction and paper use

The run directory will contain the machine lock, commands, engine and runner fingerprints, per-layout raw records, audit and a compact report. Keep earlier optimizer and tactic-specific studies separate. The mechanism check supports claims about sensitivity and lag at the tested planning step. The native triplets estimate performance in these simulated scenarios. Neither design establishes player enjoyment, fairness, human playability or live effectiveness beyond this controller, these profiles and the tested layouts. The human study stays separate.
