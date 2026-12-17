# Three-weapon qualification results

The Fan now fires through 180 pixels with a clear lane and no delay beyond its native cooldown. Echo bank aiming and Reed tracking remain weapon-specific. All three use the same close and sustained movement targets and the same four tactic schedules.

## Locked development screen

All 144 runs cleared three ordinary fights and realized the scheduled tactic after the checkpoint. No defeats, timeouts, technical failures, or missing windows occurred. Each cell used the same 12 development seeds, 1013–1024. Opening layout hashes matched across schedules within each weapon and seed. Layout hashes differed by weapon at the same seed, so cross-weapon differences are descriptive. The personal fit and earlier smoke used 1001 and 1006 respectively. The validation layouts appeared in earlier development work. Exact replay and observer-disabled parity passed for all 12 cells on seed 1013.

| Weapon | Schedule | First tactic | Later tactic | Both windows | Native triggers | Qualified |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Echo | Sustain throughout | 1/12 | 12/12 | 1/12 | 593 | Yes |
| Echo | Close throughout | 0/12 | 12/12 | 0/12 | 512 | Yes |
| Echo | Sustain then close | 1/12 | 12/12 | 1/12 | 519 | No |
| Echo | Close then sustain | 0/12 | 12/12 | 0/12 | 602 | No |
| Fan | Sustain throughout | 0/12 | 12/12 | 0/12 | 681 | Yes |
| Fan | Close throughout | 0/12 | 12/12 | 0/12 | 346 | Yes |
| Fan | Sustain then close | 0/12 | 12/12 | 0/12 | 377 | No |
| Fan | Close then sustain | 0/12 | 12/12 | 0/12 | 651 | No |
| Reed | Sustain throughout | 12/12 | 12/12 | 12/12 | 542 | Yes |
| Reed | Close throughout | 0/12 | 12/12 | 0/12 | 496 | Yes |
| Reed | Sustain then close | 12/12 | 12/12 | 12/12 | 477 | Yes |
| Reed | Close then sustain | 0/12 | 12/12 | 0/12 | 535 | No |

The switch gate required both tactics on at least 10/12 layouts. The first 90 ticks are the bottleneck. On 1016, the Fan close-first run spent 46/90 visible samples within 110 pixels, below the 60% requirement. Measure time to first viable firing position against the first reinforcement decision before changing the checkpoint. A second personal layout per weapon would help test fidelity. The early-window failure already reproduces in the neutral runner. These checks measured real triggers and bank-aim or tracking inputs. They did not measure bank-shot damage gains or human fidelity.

## Evidence inventory

| Stratum | Unique pairs | Independently verified fitting executions | Native coordination effects |
| --- | ---: | --- | --- |
| Archived tactic-aware vs masked reserve ablation | 576 | 69 aware across 65/576 runs. Masked 0 across 0/576. | Separate endpoint. |
| Personal Trial 10 calibration, adaptive vs depth-only | 3 | Unknown under archive verifier. | 3 adaptive across 3/3 runs. Depth-only 0 across 0/3. |
| Prospective comparative rerun | 0 | Pending. | Pending. |
| Inventory total | 579 | Separate endpoints. | Separate endpoints. |

The personal pairs used three weapons on development layout 1001. Adaptive logged 11 named choices matched to admissions and births. Depth-only logged zero named choices. Both arms logged 24 reserve admissions matched to births. The three native actions were two Crossfire co-releases and one paired Bait release. The archive verifier did not establish independent fit for these exports. The depth-only zero describes logged native actions. The duplicate Reed and incompatible records remain excluded. The 144 neutral arms add zero matched pairs.

## Verification

The 19 focused tests passed. Archive fixtures verified Bait and Crossfire under both conditions and rejected absent or interrupted motion and release. Those fixtures do not estimate natural execution rates.

```powershell
node --test scripts/three-weapon-qualification.test.mjs scripts/three-weapon-proxy.test.mjs tests/counter-benchmark.test.mjs
node scripts/three-weapon-qualification.mjs lock
node scripts/three-weapon-qualification.mjs run 1013 1015
node scripts/three-weapon-qualification.mjs run 1016 1018
node scripts/three-weapon-qualification.mjs run 1019 1021
node scripts/three-weapon-qualification.mjs run 1022 1024
node scripts/three-weapon-qualification.mjs report
git diff --check
```

See the [locked rubric](three-weapon-qualification-v2.md) and [raw evidence](../../../production/qa/evidence/three-weapon-proxy-v2/). Six stay cells and one switch cell qualified. No comparative rerun, held-out, or formal runs were conducted.

