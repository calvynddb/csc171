# Three-weapon whole-director development comparison

Trial 10 compares full Adaptive with Depth-only, with their native differences in search, reserve selection and budget. This is distinct from the archived reserve-only tactic masking experiment. Results describe development layouts only. They do not revise the formal protocol.

All 24 development seeds 1001–1024 receive Echo, Fan and Reed in both steady tactics. That assigns 144 pairs and 288 arms. Every weapon by tactic cell has 12 pairs in each order, alternating by seed. Policy, seed, starter and base controls match within a pair. Fresh controllers start each arm. Native matched reward options carry first-arm skips into the second arm at corresponding milestones. Preserve missing or unreached milestones. Stop at eight ordinary clears, 43,200 active ticks, defeat, or a separate 45,000-step technical ceiling. A technical first-arm failure leaves the second explicitly unobserved. Retain all assigned jobs. Switch policies remain out of scope.

## Outcomes locked before collection

Primary outcome is whether an assigned run produces at least one independently verified Bait (steady close) or Crossfire (steady sustain) reserve action matching the measured tactic at that decision. Use the first 90 ticks from the first visible ordinary-room target as the anchor. After it, use the preceding 120 ticks from the same fight, requiring 45 visible samples. Use the archived distances, firing-lane criteria and geometry/motion/release/projectile verifier for both arms. Identify the family from actual actor types and linked actions. Incidental bindings can qualify in depth-only. A selection or native action flag alone cannot qualify. Preserve observed zeros, no opportunity, and missing evidence separately. A complete run with observed absence is zero even if it never reaches a qualifying decision. Where qualifying evidence is missing or a technical failure occurs, outcome is undefined unless a verified positive is already observed.

Report planned/entered budget, staged budget, opener spend and reserve spend by reached ordinary room ordinal and arm. Use assigned denominators for reach and defeat. For reserve outcomes separate detected family, pressure veto, alternatives, selection, admission, native birth, native effect and independently verified matching execution. Adaptive search alternatives establish only what its instrumented search logged. Depth-only does not expose the same search alternatives, so independent exhaustive legal eligibility is unknown and a cross-arm rate conditional on legal availability is undefined. The common observed denominator is adequately sampled, tactic-matching decisions, reported with both arm totals. Runtime estimates, if shown, are descriptive. The primary does not verify coordination in opening waves.

Compute Adaptive minus Depth-only over complete binary pairs, with both discordant directions and missing reasons. Report results by weapon and tactic and as an assigned equally balanced design. Report all-assigned lower and upper bounds if any primary outcome is undefined. Resample entire shared seed blocks 10,000 times, preserving whole pairs and all weapon/tactic rows for percentile intervals. Raw pair exports and independent motion evidence remain local. Do not pool these endpoints with the 576 prior reserve-ablation pairs or the three personal Trial 10 pairs.

## Commands

Run from the game root. Start with focused qualification and verifier fixtures. Lock sources and jobs once, then verify a first assigned pair with the observer disabled comparison in both arms. Retain the first pair and reuse its record when the full batch begins. Run disjoint inclusive seed ranges to avoid concurrent duplicate work.

```powershell
node --test scripts/three-weapon-qualification.test.mjs scripts/three-weapon-proxy.test.mjs tests/counter-benchmark.test.mjs
node scripts/three-weapon-director.mjs lock
node scripts/three-weapon-director.mjs preflight 1001
node scripts/three-weapon-director.mjs run 1001 1006
node scripts/three-weapon-director.mjs run 1007 1012
node scripts/three-weapon-director.mjs run 1013 1018
node scripts/three-weapon-director.mjs run 1019 1024
```

