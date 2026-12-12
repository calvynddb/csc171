# Phase 4 development qualification

Fresh paired runs export `strip-50+btb-pair-director-18` with decision protocol and trace schema `1`. Strip replays use `strip-50+btb-1`. Older checkpoints keep their assigned rules and do not acquire a trace. A completed arm's trace survives reload. Reload restarts an unfinished arm at the same assignment and restores its reward choices. Combat state and evidence start fresh.

## Matched control

Both fresh arms stage the same total budget, opening/reserve cost shares and body cap at a given room and depth. The adaptive planner still runs the seeded hill climber. If its committed wave schedule or staged costs differ from the depth plan, it uses the depth plan for that room. Neither arm earns a streak budget increase. The existing depth-weighted roster selector remains committed before combat. Its passive evidence does not select a roster. The shared pressure and safety gates use the current room state. Adaptive squad actions, specialists and post-spawn teammate cover remain part of the adaptive package. The consolidated plan records VOID//RUN as a public comparator and preserves the frozen control's provenance. [Consolidated plan](<../../../Below-the-Bell-Research-Plan.md>) · [Depth selector](../../src/crawler/researchDepth.ts) · [Budget and plan check](../../src/crawler/stripPlanning.ts)

A reserve can reach the timing gate as soon as the opening roster is gone, or 2.75 seconds after entry once at least 33% of the opening cost is gone. At 7.5 seconds the opening-cost requirement lifts. Both arms still need an exact-cost default roster that fits current pads and body slots. High pressure vetoes overlap with living openers. When they are gone, high pressure adds 24 ticks before the common 36-tick announcement. Admission may wait for safe pads after the tell. An unsafe revised landing can fall back to the default roster. The trace records scheduled admission and actual births separately. The current policy can wait until the room or run ends, with no fixed post-tell expiry. Different encounters can therefore spend different amounts before their endpoints. [Gate and admission](../../src/crawler/strip.ts) · [Shared timing](../../src/crawler/singleReinforcement.ts)

## Decision and answer evidence

The trace samples live qualification every 15 ticks before the reserve locks and records a fresh snapshot at the actual decision. The applied adaptive decision may also use the previous-room profile. Selected and default rosters, role slots, the eight highest-scoring placed squad alternatives, up to four improving legal flex edits, placement rejection counts and pressure/geometry vetoes are recorded separately. Fresh evidence seen during the lock is recorded as a rejected late switch. No second search runs. A room exit, death or manual end can leave an unevaluated reserve or an unresolved attack. [Trace schema and runtime](../../src/crawler/decisionTrace.ts) · [Evidence gates](../../src/crawler/squadPlanner.ts)

| Family | Qualification and geometry | What the trace can support |
| --- | --- | --- |
| Bait | Close pursuit or repeated short firing episodes. Paired roles require different attack angles. | Dodge the partner's actual attack, interrupt its windup or hit during recovery. Breaking pursuit without a linked event stays unclassified. |
| Crossfire | Strafe or long-range habits. Roles require the widest angular separation. | Follow a specific actor's projectile or melee contact into a dodge, or link a player attack to that actor's recovery. |
| Screen | Long-range or sustained fire. The guard lands ahead of a nearby ranged partner on the same line. | Interrupt the partner or exploit recovery. Moving around the guard alone does not establish an answer. |
| Sweep | Cover, bank shots, dodges or stationary fire. Paired roles must occupy different angles. | Link an overlap or hit to its native attack. A specialist zone or lane tell can have phase ticks without contact attribution. |
| Split | Two fired attacks in 300 ticks must each have at least two eligible targets and hit at least two distinct targets. Roles require at least 82 units of separation and a legal angle. | Record landed separation, the first subsequent sampled ready opportunity and the first attack that hits one or both roles within 90 ticks of birth. One role hit alone does not establish deliberate focus. |
| Procession | Post-boss depth 7 or higher, reserve at least 7, and lane strength at least .54. The follow-up needs a separate lane from the screen. | Separate each role's own attack and response. Development-only fixtures cover the geometry and actions. |
| Open Gate | Weak evidence, pressure or candidate failure can favor an ordinary or relief formation. | Apply the same passive attack observer. A landed change can be counted separately from a matching default or blocked choice. |

The overlap label requires actual attack geometry, a dodge that began on or after the warning and no other invulnerability. Recovery hits and lethal warning interruptions require a player attack released during the relevant phase. These observations are bounded by a 90-tick window. A collision without a qualifying answer is ambiguous. An attack with no attributable event is unavailable. The recorder retains the first 96 warnings per wave and counts excess warnings. It does not drive damage, targeting, spawn timing or id allocation. [Native attack hooks](../../src/crawler/enemies.ts) · [Hit hooks](../../src/crawler/combat.ts) · [Attack evidence](../../src/crawler/attackEvidence.ts) · [Replay and export](../../src/crawler/stripReplay.ts)

## Reproduction

The qualification command runs the real engine on an inspected literal allow-list of `1001, 1005`. Each seed runs Echo, Reed, Fan, Lance, Mortar and Chakram in both arms using scripted mobile input and skip rewards. It checks stored budgets against a separate synthetic planning sweep and leaves the script's 9,000-step endpoint distinct from an in-game limit or defeat. The evidence file is write-once. [Qualification script](../../scripts/paired-decision-qualification.ts) · [Development evidence](../../production/qa/evidence/paired-decision-qualification/phase4-dev-1001-1005.json)

```powershell
node scripts/paired-decision-qualification.ts
npm run lint
git -c core.safecrlf=false diff --check
```

The focused tests exercise replay hashes, observer non-interference, legacy envelopes, checkpoint exports, first-kill parity, attack evidence, reserve safety, rewards, specialist lifecycle and close-of-room behavior. The late-switch fixture confirms a new qualifying signal leaves the selected wave locked. The Split fixture uses two known landing pads and checks ready/cooldown, rejection of pre-birth and duplicate hits, and a later second role hit. [Decision fixtures](../../tests/decision-trace.test.ts) · [Live Split qualification](../../tests/attack-evidence.test.ts)


## Result

The planning sweep matched 108 seed, starter and ordinary-room envelopes. The 24 scripted games visited 54 common room positions across pairs. All matched their staged budget, reserve and body cap. Neither arm accrued a streak budget. Across all visited positions, both arms staged 166 reserve points. Depth-only spent 152, and adaptive spent 163. Four of 12 pairs differed in actual reserve spend.

| Measure | Depth-only | Adaptive |
| --- | ---: | ---: |
| Ordinary rooms entered / completed | 61 / 55 | 61 / 57 |
| Reserve opportunities evaluated / staged | 57 / 61 | 60 / 61 |
| Reserve waves with a pressure veto | 9 | 3 |
| Material revisions arriving at the scheduled admission tick | 0 | 40 / 41 |
| Default matches / admission fallbacks / late locks | 0 / 0 / 0 | 5 / 14 / 18 |
| Logged warnings / releases / recovery starts | 578 / 474 / 325 | 630 / 488 / 331 |
| Logged warnings with a linked answer | 188 | 186 |
| Six-clear, defeat and script step-limit endpoints | 6, 3, 3 | 8, 3, 1 |

The adaptive arm logged 41 landed material revisions, including placement or role changes at equal cost. In 21 of those waves the evidence contains a released attack with a linked answer. The script observed 15 adaptive waves with an admission geometry wait. Fourteen fell back to the default roster. The depth-only arm had 5,301 pressure-veto ticks across its nine waves. The adaptive arm had 323 across its three. Warning counts include opening attacks. The recorder omitted 30 warnings in the adaptive arm under the per-wave cap. The 20 first-arm reward skips produced 17 matched second-arm stops and three unmatched stops.

On seed `1001`, Echo, room index `7`, Bait qualified at tick 4365 and the one legal squad changed Diver to Caster at tick 4385. Both reserve actors spawned at scheduled tick 4421 and spent four points. Caster `119` began attack `58` at 4567, released at 4615, entered recovery at 4628 and received player attack `130` at 4646. On the same seed, Echo's room `0` logged a late change at 465 with the original decision still locked and admitted at 486. In room `3`, unsafe admission postponed birth by 30 ticks and reverted to the default roster. This scripted coverage shows dispatch, release and a mechanically linked answer under ordinary gameplay inputs.

Fan on seed `1005`, room `4`, hit two distinct targets on each of attacks `165` and `168`. Split qualified at `.70`. The search recorded one legal squad alternative and selected Open Gate. No live Split or Procession landing occurred in this sample. The Split follow-up is covered by a synthetic fixture. Sweep, Screen and Crossfire qualified in some rooms, but the selected families here were Bait and Open Gate. The run did not produce a default-geometry veto before selection. Pure repositioning and some specialist effects still lack reliable player-answer attribution.

These are development checks. The script has one policy, fixed arm order, two seeds, no human participants and no measured runtime or readability rating. The paired paths diverged in reached rooms and actual pressure. Fan depth-only hit the script cap at one and two clears, while its adaptive mates completed six. Mortar and Chakram also had early endpoints. No held-out seeds were used to generate or play a run. The frozen Fan pair, fixed-room bot diagnostic, and archival planner results keep their separate records.


## Phase 4 handoff

- Trace, gates and planning touched `src/crawler/decisionTrace.ts`, `src/crawler/strip.ts`, `src/crawler/stripPlanning.ts`, `src/crawler/squadPlanner.ts`, `src/crawler/singleReinforcement.ts`, `src/crawler/researchReinforcement.ts` and `src/crawler/attackEvidence.ts`.
- Attack lifecycle hooks touched `src/crawler/enemies.ts`, `src/crawler/combat.ts` and `src/crawler/firstKillObservation.ts`.
- Paired activation, checkpoint/export and legacy replay handling touched `src/crawler/StripPlay.tsx`, `src/crawler/pairedStudy.ts` and `src/crawler/stripReplay.ts`.
- Focused changes covered `tests/decision-trace.test.ts` and `tests/attack-evidence.test.ts`. Version expectations were updated in `tests/descent.test.ts`, `tests/strip-entry.test.ts`, `tests/enemy-warning.test.ts` and `tests/paired-rewards.test.ts`.

All 146 tests in the focused run passed. Type checking and the diff whitespace check passed.

```powershell
node --test --test-concurrency=1 --test-reporter=spec tests/decision-trace.test.ts tests/paired-planning.test.ts tests/paired-research-reinforcement.test.ts tests/paired-rewards.test.ts tests/paired-study.test.ts tests/attack-evidence.test.ts tests/first-kill-observation.test.ts tests/squad-planner.test.ts tests/single-reinforcement.test.ts tests/teammate-cover.test.ts tests/strip-replay.test.ts tests/descent.test.ts tests/enemy-warning.test.ts tests/strip-entry.test.ts tests/chain-ferry.test.ts tests/silt-mason.test.ts tests/sluice-tender.test.ts tests/wickkeeper.test.ts tests/research-depth.test.ts tests/modular-squad-integration.test.ts tests/squad-specialist-integration.test.ts tests/reinforcement-formations.test.ts tests/reinforcement-move-planning.test.ts
```
