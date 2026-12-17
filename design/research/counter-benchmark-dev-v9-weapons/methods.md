# V9 six-starter development benchmark

Locked before the full matrix. This is an exploratory extension of the archived [V9 Reed benchmark](../counter-benchmark-dev-v9/report.md). The [archived benchmark protocol](../counter-benchmark-dev-v9/source/design/research/counter-benchmark.md) defines outcomes and engineering thresholds. Neither human play nor a held-out test is part of this extension.

Use the literal archived V9 source and Node v24.16.0. Cross 24 development seeds (1001 through 1024), four reactive scripts (sustain-stay, close-stay, sustain-close, close-sustain), six game-config starter keys (echo, reed, fan, lance, mortar, chakram), and both reserve modes. Only the tactic vector is masked in the control. Keep the same seed, starter, order formula and policy in each pair, with the same reward skips, 90-tick anchor, candidate evaluations, resource restrictions, verifier and stop rules. Each starter uses the existing weapon parameter of the common archived controller. The ordinary-room tactic overlay keeps the archived movement targets and fire command, even when those distances are poorly suited to a weapon. Real shots and target ranges are reported. There is no weapon-specific adjustment to the evidence threshold.

Reuse the original 96 Reed records after checking archived hashes and re-running the four seed-1001 scripts for exact wrapper parity. The other five starters each contribute 96 new pairs. All assigned arms stay in the denominator. The primary outcome is a run with at least one verified response fitting the target tactic in the evaluation window, including the new tactic after a switch. Conditional opportunity rates are diagnostics. Report the same paired effect for each starter and separate stay and switch subsets. Use the archived percentile bootstrap with 10,000 resamples of whole seed blocks, retaining all matching pairs within each seed. Pooling is descriptive with equal pair weights; its interval resamples the same 24 reused seeds across all weapons together. Keep onset/selection/warning/birth/verification, no opportunity, late/no anchor, interruption and technical ends distinct. Apply the original budget, body-cap, reach and defeat guardrails without choosing weapons or cases based on their outcomes.

Run from the game root. Node resolves the copied archive inside the game checkout. Each `--lock` writes an immutable archive/engine/wrapper/generated-source lock and a runner manifest. The runner's saved pair names include the starter. Its per-pair exclusive locks prevent duplicate workers, and a resumed shard skips an existing record. A stale lock requires checking the owning session has exited before recovery. Use disjoint shards with a fixed partition when launching a matrix.

```powershell
node scripts/counter-benchmark-v9-weapons.mjs --lock echo
node scripts/counter-benchmark-v9-weapons.mjs --run echo 0/4
node scripts/counter-benchmark-v9-weapons.mjs --run echo 1/4
node scripts/counter-benchmark-v9-weapons.mjs --run echo 2/4
node scripts/counter-benchmark-v9-weapons.mjs --run echo 3/4
node scripts/counter-benchmark-v9-weapons.mjs --verify echo
```

Repeat for Fan, Lance, Mortar and Chakram. For Reed wrapper parity run shards 0/96 through 3/96, then use the preserved original matrix. No human build, allocation, consent or protocol change is implied.
