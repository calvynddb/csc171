# Multi-counter development benchmark

This benchmark measures the single pre-announcement reserve decision. Both arms use the same room planner input, native rules, budgets, safety gates, reward skips and Reed starter. Only the reserve score sees the tactic vector in the aware arm. The blind arm still traverses the same candidates and can execute a compatible native formation incidentally. This does not evaluate the between-room optimizer or the human protocol.

## Locked design

Use seeds 1001 through 1024 inclusive with sustain-stay, close-stay, sustain-close and close-sustain. Each seed runs all four paired scripts, two aware-first and two blind-first. Scripts use identical reactive policies within a pair. The checkpoint is 90 ticks after entering the first ordinary room with visible combat. Stay scripts use the same anchor; only switch scripts change movement preference. Count opportunities after the anchor once there are 45 observed target samples in the most recent 120 ticks in that room. The terminal rules are eight ordinary clears, 43,200 active ticks, defeat, or a separately reported technical limit of 45,000 steps. Keep all assignments.

The family catalog is Bait (Barbel with Caster or Harrier) and Crossfire (Harrier with Caster). Lamprey is outside this projectile-specific Crossfire measure. Search uses the existing 0.24 signal threshold and a stable one-step traversal from the actual reserve. All cloned comparisons keep the same candidates and legal placement checks, including exact reserve cost and body cap. Evaluate close, sustain, and both masked vectors on each captured natural state. Legal controlled fixtures and their artificial setup stay separate. A close witness needs at least 60% of observed target samples at 110 pixels or less. A sustained-lane witness needs at least two real shots from outside 110 pixels with bearing cosine at least 0.82, with less than 60% of samples close.

Family fit checks native legal placement, 82-pixel separation, and player-relative bearing cosine at most 0.76 for Bait or 0.62 for Crossfire. Verify actual same-wave actor identities and birth positions in both arms. Bait needs an actual lead retreat of at least 12 pixels with at least 8 pixels away from the initial player position, a lead release, and a directed partner projectile from a windup started in the lead recovery window and released within 90 ticks of its start. Crossfire needs actual re-angling and two directed projectiles with line of sight from distinct lanes (cosine at most 0.62) released within 150 ticks of each other. This allows sequential pressure through the shared attack slot and does not imply simultaneous threat. The first controlled releases can be more than 130 ticks apart because the existing slot includes live projectiles. Neither a selected tag nor damage proves execution. Retain interruptions, missing traces, incompatible births, pressure, geometry failures, decisions before the anchor and no opportunity separately.

The primary outcome is any independently verified, tactic-fitting execution in the evaluation window per assigned run. Switch scripts are credited only against their new tactic. Report aware minus blind per paired assignment, including an interval from 10,000 deterministic whole-seed bootstrap draws. Report switch scripts, stay scripts, and each family separately. Report executions per eligible opportunity alongside all assigned cases and undefined rates for zero eligible opportunities. Measure selection-to-release and anchor-to-release delays where observed. Count matched rewards, defeats, reach and technical ends.

## Engineering acceptance (set before running)

- Controlled legal cases select the fitting family when the appropriate cue changes. Both masked vectors are identical on every clone. Candidate traversal and evaluations are equal within every clone.
- Both Bait and Crossfire have at least one independently verified tactic-fitting natural execution in an aware assigned run.
- The aware-minus-blind assigned-run success difference is at least 10 percentage points overall and on the prespecified switch subset. This corresponds to about one additional verified response per ten assignments, a practical bar for a player-facing response that should be more than exceptional. Show the interval regardless of width. Statistical significance is not a release criterion.
- No overspend, cap or legal-placement failures attributable to the experimental selection, uncontrolled technical ends, or deterministic fixture failures. Neither reach-six nor reach-eight may fall by 10 percentage points or more, and early defeat before six may not increase by 10 points or more. A loss on that scale could account for a ten-point outcome difference via exposure alone.
- If a gate fails, archive the result, identify the failure stage and version only a supported fix. Keep the same metrics, resources, policies and seeds. A measurement defect requires documenting and recomputing comparable versions. Repeated development comparisons provide engineering evidence only.

## Commands

Run from the game checkout.

```powershell
node --test tests/counter-benchmark.test.mjs
node scripts/counter-benchmark.mjs --lock design/research/counter-benchmark-dev-v1
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v1 0/1
node scripts/counter-benchmark.mjs --verify design/research/counter-benchmark-dev-v1
```

For parallel batches, use one process per distinct shard, such as 0/4 through 3/4. Restart with the same arguments to skip completed pairs. The verifier reconstructs outcomes from raw pair records and hashes each file.
