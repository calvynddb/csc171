# Development bot v2 · 12 December 2026

Same engineering targets, skipped rewards, ordinary controls and endpoints as bot-dev-v1.md. The controller estimates lateral velocity from consecutive observations, compensates for the paired curved projectile, lines up its return and checks visible slam circles and quake lanes for clear exits. No arm-specific logic. The controller has simulation precision. No game or human protocol changes.

Run from checkout with Node 24. Each new pair includes a fresh replay with regenerated input assertions. Existing files are skipped unless --verify is supplied. Summary output goes to stdout.

~~~powershell
node --test tests/paired-bot-v2.test.mjs tests/paired-bot-benchmark.test.mjs
node scripts/paired-bot-v2-run.mjs --calibrate
node scripts/paired-bot-v2-run.mjs --evaluate
node scripts/paired-bot-v2-report.mjs
~~~

Shakedown 1018 excluded. Locked controller and runner SHA-256 28fd0ac4a8836125af3e8befbb1401a6360e6409c2c2ed963320bc6892420d3a. Evaluation 1020–1023, 32 pairs, 64 matching original and replay hashes. See production/qa/evidence/bot-dev-v2/evaluation/summary.json, SHA-256 9125f363c0bcf006ca6c48871df3d2d1e1117e869ca639b4c1306a24d813efb6.

| Survival starter | Six / 8 | Eight / 8 | Profile hit IDs / shot events |
|---|---:|---:|---:|
| Echo | 7 | 0 | 794/1094 |
| Reed | 8 | 5 | 968/1430 |
| Fan | 8 | 0 | 1623/3915 |
| Lance | 8 | 3 | 560/1036 |
| Mortar | 7 | 3 | 482/606 |
| Chakram | 2 | 0 | 319/527 |

Hit IDs include expired IDs per live stats window. Projectile counts differ from trigger pulls. Survival passed six (40/48 vs 36 required), failed eight (11/48 vs 24). V1 reached 39 and 11 on different seeds. No causal comparison. Both Reed specialists qualified 8/8, with sustain also observed in 3/8 burst runs.

All policies combined produced 47 deaths, 16 completions and one clock exit (1023 depth Mortar after seven clears, 43,200 ticks), zero technical exits. Last damage during boss actions occurred ten times (seven toll, two charge, one sweep). Context alone cannot identify the killer.

Adaptive and depth respectively recorded 213 and 220 decisions, 110 and 31 waves with vetoes, 697/725 and 733/797 reserve spent, 419 and 347 native births. Shared room budgets passed parity checks. Adaptive had 155 revisions, 47 geometry fallbacks and 11 default matches. Full matches were 29/469 across 24 waves and 0/479. Solo counts 65 and 43. Unexpired tactics without decision 10 and 30. No coverage gaps or unresolved lock outcomes. Equal-pair mean +5.0754 percentage points across 32 defined pairs.

Depth had 220 decisions with 347 births. All 127 two-body waves landed 64 pixels apart, below the 82 minimum for spread formations. None had Screen species. Adaptive had 44/130 two-body waves at 64. V1 depth also clustered 121/121. The difference includes placement and species availability. Two adaptive Screen geometry matches and two bindings, one engagement, zero blocks, releases or interruptions. No natural interception demonstrated. No inference about isolated optimization, player benefit or perceived adaptation.
