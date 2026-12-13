# Shield interception pilot, development v2

## Verdict

The native Warden approach and the shot verifier passed the controlled gate in both arms. Live Screen delivery remains unqualified. Verified interceptions occurred in **0/4 assigned aware runs and 0/4 assigned blind runs**. Both arms had zero eligible opportunities, so verified executions per eligible opportunity are undefined. This locked development round ended after the four assigned pairs.

## Locked comparison

The two arms used a common neutral Trial 8 shell, initial Lance build, seed, reserve points and matched reward rules. At the local reserve decision, the same single-pass hill climb received either live tactic evidence or an empty vector. The production warning, safety, spawning and native enemy mechanics remained common. Equal candidate-evaluation counts and stable ties were enforced within each snapshot. Reachable Screen retained the existing 0.24 signal cutoff and exact point cost. This is a reserve-step ablation. The aware arm could also select Bait under close pressure; it did so once, on seed 1004 sustain, chunk 7 at tick 4227. The earlier v1 results remain separate.

The lock records two seeds, two input policies, their order, eight ordinary clears, 43,200 active ticks, defeat and a separate 45,000-step technical limit. Both policies use the same movement and aim with no arm input. Both release Lance by letting go after charging. Burst deliberately waits 12 ready ticks after every two shots within a room. In the live matrix it spent 1,560 of 9,434 ready ticks waiting and completed 130 full pauses. Sustain spent 0 of 6,903 waiting by policy. Sustain reached the detector cutoff in 26/32 decisions and burst in 12/28, across both arms. Those counts show overlap between tactics as well as a cadence difference.

## Controlled and cloned decisions

The controlled ordinary court uses a five-point Warden and Caster reserve. Its opener is deliberately removed to exercise the reserve scheduler. The guard begins off the firing line. The test uses native placement, escape checks, warning, births and collision, then charges and releases a real Lance shot into the screen. Sustain selected Screen, close did not, and both masked vectors agreed. Each clone evaluated 18 candidates including the initial roster. Aware bound the selected Screen and blind bound the same legal starting formation incidentally. The same native mechanic prevented a hit in each arm. This is controlled feasibility, without a claim that masked play generally delivers Screen.

Across 60 reached decision snapshots (30 per arm), masked sustain and masked close returned identical results in all 60. Each snapshot used the same 2–25 evaluations across all four vectors and the live vector. Neither injected sustain nor either live arm found a legal Screen. Injected close chose Bait in 10 snapshots. Snapshots are repeated observations within runs and pair members can diverge after the live intervention.

The read-only v1 check inspected seed 1003, ordinary room 6 (chunk 7, tick 4232). It had five reserve points, four available bodies and no pressure veto. Static saved-pad geometry yielded a 93.39 px path to the first native approach target at 80.5 px/s, about 70 ticks of travel. Adding the 60-tick entry and conservative 36-tick turn exceeds the native 132-tick engagement limit. A shorter third target would need 52 travel ticks and still exceeds the bound with entry and turn. The native routine also tries targets in order. Saved walls and pads alone cannot establish admission, escape or later actor motion. This case remains a diagnostic near miss.

## Assigned runs

| Seed | Policy | First arm | Aware clears / end | Blind clears / end |
| --- | --- | --- | --- | --- |
| 1004 | Sustain | Aware | 8 / cap, 12.66 HP | 8 / cap, 8.08 HP |
| 1004 | Burst | Blind | 6 / defeat | 6 / defeat |
| 1005 | Sustain | Blind | 8 / cap, 66 HP | 8 / cap, 66 HP |
| 1005 | Burst | Aware | 7 / defeat | 7 / defeat |

All four pairs matched three skipped reward milestones. Four runs ended by defeat before the clear cap, and four reached eight. None ended by active time or the technical limit. All eight had no eligible Screen opportunity. First failing requirements were classified in order so rows count once.

| Stage | Aware | Blind |
| --- | ---: | ---: |
| Decisions evaluated | 30 | 30 |
| Sustain at or above 0.24 | 19 | 19 |
| First failure: pressure at decision | 3 | 4 |
| First failure: reserve below five | 16 | 16 |
| First failure: no role roster in fixed neighborhood | 4 | 3 |
| First failure: no legal placement or timely approach | 7 | 7 |
| Strict spawn-corridor legal candidates at any decision | 0 | 0 |
| Decisions with a legal reachable Screen | 0 | 0 |
| Screen selected / compatible births / bound / engaged | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| Contacts / verified / truncated or unverifiable trajectories | 0 / 0 / 0 | 0 / 0 / 0 |

Pressure deferrals before a reached selection reside in the raw decision traces. The table concerns the 60 snapshots that reached the selector. Placement and approach failures share a count because the saved live rows establish that no candidate cleared the composite gate. The earliest large bottleneck was cost. None of the remaining role-compatible neighborhoods supplied a native legal placement with a timely approach in this sample.

## Verification

Admission rechecks the placed guard’s path and current pressure before the wave is born. The passive contact and offline verifier match guard, protected ally, wave, native binding and engagement interval, then require the actual shot to stop and the first no-shield impact to hit the ally. Ordinary guard-body collision remains in the no-shield branch. The bounded reconstruction retains other actors, walls, movement and projectile expiry from recorded frames. Fixtures reject misses, prior wall or actor hits, nonpiercing hits on the guard body, continued shots that hit the ally, and invalid binding or timing. Offline verification checked all eight saved hashes and recomputed the event rows. Because there were no live contacts, genuine trajectory reconstruction was tested only in controlled cases.

Reportable claim: the local selector can choose a legal, verifiably working Screen in a controlled ordinary room and masks tactic changes consistently. The pilot supplies no live execution estimate conditional on eligibility, human outcome, solver superiority or between-room planner effect. Keep formal human collection locked. The live go/no-go gate remains unmet: an independently legal natural opportunity must occur, and an actual interception in that opportunity must pass event-level verification before interpreting the outcome as live delivery. The locked pilot was not extended.

## Reproduction and evidence

Run from the literal game checkout. The first two commands create and use a new directory for the declared matrix. The pilot refuses to run over populated evidence. Use the last two script commands for read-only checks of the saved round.

```powershell
node scripts/shield-pilot-v2.mjs --lock design/research/shield-pilot-dev-v2
node scripts/shield-pilot-v2.mjs --run design/research/shield-pilot-dev-v2
node scripts/shield-pilot-v2.mjs --verify design/research/shield-pilot-dev-v2
node scripts/shield-pilot-v2-audit.mjs design/research/shield-pilot-dev-v2
node --test tests/shield-pilot-v2.test.mjs tests/shield-pilot.test.mjs tests/reinforcement-screen.test.ts tests/single-reinforcement.test.ts tests/paired-research-reinforcement.test.ts
npm.cmd run lint
git diff --check
```

The 30 focused tests passed. TypeScript lint and diff check passed. The manifest records the source fingerprint and assignments. Eight per-arm JSON files contain decisions, warnings, births, traces, reward ledgers and input digests. See `summary.json`, `stage-audit.json` and `verified.json` for endpoint totals, first failures and raw-file SHA-256 digests.
