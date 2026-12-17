# Three-weapon development qualification report

The Trial 10 bot runner completed ten ordinary-input runs on development layout 1006. Three profiled first arms reproduced exactly, including input and terminal state hashes. Reed completed a two-arm pair export. The standard trial reader accepted both arms and the native reward ledger reproduced three skipped milestones. The adaptive arm ended in defeat after six clears. All observed endpoints were natural.

| Weapon | Firing share, personal / generic / profile | Triggers per active minute, personal / generic / profile | Close-range samples, personal / generic / profile | Ordinary clears, generic / profile |
| --- | --- | --- | --- | --- |
| Echo | 84% / 73% / 76% | 74 / 66 / 75 | 47% / 50% / 49% | 6 / 7 |
| Fan | 51% / 59% / 34% | 61 / 62 / 45 | 84% / 77% / 98% | 6 / 6 |
| Reed | 60% / 71% / 58% | 82 / 85 / 84 | 58% / 33% / 36% | 8 / 8 |

Range telemetry from the personal exports uses the last available cumulative sample in each observed chunk. Smoke range telemetry uses the last simulation step in each included cleared room. Timing and encounter composition differ across the two layouts, so these are reference distances rather than paired fidelity estimates.

Echo gained a clear and moved closer on cadence. It attempted 235 bank-aim frames. Reflected damage was 52 versus the generic driver's 54.5, so this does not establish a gain in bank-shot success. Reed issued 492 tracking frames and improved its cadence match, while still operating too far away. Fan's firing restriction overshot the intended close share and missed by 16 triggers per active minute. Treat Fan as a working prototype that failed the transfer check, and do not advance all three to the benchmark. No stay/switch policy was qualified here. New personal captures should come from a second layout. Prefer recording reachable shot opportunities and approach/retreat by weapon before revising the Fan policy.

## Personal calibration export audit

One player, three distinct weapon pairs on development layout 1001, all depth-first. All six arms reached eight ordinary clears. The input inventory, SHA-256 hashes, duplicate detection and per-room effect identifiers are in the lock. The byte-identical Reed copy was excluded. Earlier incompatible DEV-02 Reed and unverified downloads were excluded. Reed's original JSON contains no screenshots. Fan and Echo each contain five screenshots per arm. Image bytes and raw gameplay files were not copied to this evidence folder.

| Stage | Adaptive | Depth-only |
| --- | ---: | ---: |
| Observed ordinary-room decisions | 24 | 24 |
| Decisions with at least one detector qualification | 23 | 23 |
| Decisions with a matching family in logged legal alternatives | 4 | 0 |
| Non-fallback named family choices | 11 | 0 |
| Named choices with admissions matched to births | 11 | 0 |
| Any reserve admission matched to births | 24 | 24 |
| Native coordination effects | 3 | 0 |
| Runs with a native coordination effect | 3/3 | 0/3 |

The native effects were two Crossfire co-releases and one paired Bait release. All three shared a family with a recorded tactic qualification. Their native reader status was effect-only. These counts establish neither independent historical counter fit nor an attributable player answer. The legal alternatives listing does not establish symmetric exhaustive eligibility. The depth arm's zero named choices does not imply it could not coincidentally create a matching formation. Keep the archived reserve-ablation result of 65 aware runs and 69 independently verified fitting executions across the 576-pair design separate from this whole-director self-play audit.

## Reproduction

From the game root, run the following against an empty evidence destination. The lock and evidence files are exclusive-write. The failed preflight lock was retained for provenance. It produced no simulations.

```powershell
node --test scripts/three-weapon-proxy.test.mjs
node scripts/three-weapon-proxy.mjs lock C:/Users/local-user/Downloads
node scripts/three-weapon-proxy.mjs smoke C:/Users/local-user/Downloads
git diff --check
```

The full adaptive/depth rerun and any budget-equal diagnostic stay pending. Formal collection, the prior benchmark and the paper are unchanged.
