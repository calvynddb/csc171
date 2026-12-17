# Paired readiness smoke: development data, not participant evidence

Run from the checkout with Node 24:
- `node scripts/paired-readiness-smoke.ts`: Echo, seeds 1001 and 1002, both paired arms.
- `node scripts/paired-readiness-smoke.ts --switch`: Echo, seed 1001, both arms, deliberately switch from the mobile sustain policy to close fighting at chunk 3 and request frequent dodges.

The script uses the real Descent, isolated starting meta, normal directional movement to the Echo rack, normal interact input, the gate handoff, and ordinary aim/fire/movement/dodge inputs. No health, kill, position or simulation shortcuts; no browser, worker running in a browser, human participant or held-out seed. Synchronous worker fallback semantics are exercised. It is a heuristic bot with exact engine input/state, not a proxy for human difficulty. JSON files are written with no-overwrite semantics.

## Results

| Seed | Input | Arm | Ordinary fights cleared | Reached chunk | Ending | Reinforcement waves admitted | Refined waves |
| --- | --- | --- | ---: | ---: | --- | ---: | ---: |
| 1001 | Mobile | Depth | 6 | 9 | Keeper defeat | 5 | 0 (control) |
| 1001 | Mobile | Adaptive | 6 | 9 | Keeper defeat | 5 | 0 |
| 1002 | Mobile | Depth | 6 | 9 | Keeper defeat | 5 | 0 (control) |
| 1002 | Mobile | Adaptive | 6 | 9 | Keeper defeat | 5 | 0 |
| 1001 | Switch | Depth | 6 | 9 | Keeper defeat | 5 | 0 (control) |
| 1001 | Switch | Adaptive | 5 | 7 | Regular-fight defeat | 4 | 0 |

Each first spawn occurred 36 ticks after announcement; no stalls. The switch adaptive attempt ended with six fight log rows because a death window is logged but is not a clear. The adaptive arm detected sustain before the switch and close at each of three subsequent decisions (78/79, 101/103, and 111/112 close samples; 3-4 shots, 1-2 dodges, 0 cover shots per decision window). In both input variants the adaptive decisions evaluated zero eligible replacements. All switch-run adaptive reserves contained only cost-1 or cost-2 bodies; Echo-compatible counters for the observed close tactic require a cost-3 candidate slot under the current pool. A correctly detected switch therefore did not change a same-room wave under this smoke.

The mobile runs separately round-tripped through the real paired export functions in memory using a synthetic code: each stage retained six fight rows, ten windows (including landmarks), 40-45 behavior samples, and five reinforcement records with actual spawn data. The raw JSON files here are developer diagnostics, not participant exports. Do not combine them with human-study data.
