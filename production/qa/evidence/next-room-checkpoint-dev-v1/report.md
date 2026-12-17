# Room-to-room adaptation checkpoint pilot

14 December 2026. Development only. Study 04, the normal game and formal allocations were unchanged. The pilot completed all 48 assigned checkpoints across four new layouts. All 48 native prefixes reached the checkpoint. On layout 73203, ten mounted incumbents passed the original request and the neutral request with the cached equipment, but failed when checked against the current upgraded build. They remain blocked assignments. The other 38 replayed the fresh branch exactly under sham, including native births and the probe trace. The 48 assignments share four layout blocks.

| Comparison | Comparable checkpoints | Raw plans changed | Staged rosters or approaches changed | Native first groups changed | Mean fractional HP loss difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fresh vs one fight delayed | 38 | 29 | 16 | 6 | 0 pp |
| Fresh vs cached production evidence | 38 | 29 | 16 | 6 | 0 pp |
| Fresh vs tactic-blind hill climbing | 38 | 38 | 28 | 14 | +2.92 pp |
| Next-room priority vs ordinary objective | 38 | 2 | 2 | 2 | −1.50 pp |

The first-group endpoint uses enemy kind, position and resource cost from native births. Comparable pairs had the same entry HP, planned and staged spending and a six-body cap. There were no deaths or missing births in the 38 paired windows, and no flagged core fallback. Planned resource envelopes ranged from 11 to 16 points and staged spend ranged from 13 to 28 across cases. All arms attempted 900 proposals. Fresh and delayed averaged 377.47 and 377.11 legal proposals respectively. Median timings in fixed execution order ranged from 182 ms to 1,294 ms. The fresh branch ran first, so these timings include initialization and warm-up and cannot estimate gate latency.

## Evidence age and the live follow-up gate

- Only 9 of 24 assigned switch cases met both observed separation checks, and only one of those changed the native first group. Close to sustain and sustain to close qualified at 2/4 and 0/4 for Reed, 2/4 and 3/4 for Fan, and 0/4 and 2/4 for Echo. No weapon met the locked gate in both directions. Of the remaining five fresh/delayed birth changes, three were stays and two were unqualified switches.
- The one eligible crossed native probe was Fan on 73204, sustain to close. Fresh minus delayed was 0 pp under both tested tactics, so the difference-in-differences was 0 pp. That one case provides no useful estimate of a wider effect.
- Cached production evidence and the deliberate one-fight delay were separate branches. In this checkpoint the actual request contained two cumulative fights and the current profile contained three. All five substituted tactical inputs agreed between the cached and deliberately delayed branches in all 38 comparable cases. This does not measure a wider distribution of production staleness.
- The shipped research depth generator was checked using each saved request and the current build. None of the 48 shaped depth plans matched the held geometry or resource schedule. The tactic-blind arm in the table is the exact-shell control. It retains hill climbing and cannot estimate a contrast against the shipped depth director.

## Objective and neighborhood

- Next-room priority cleared the minimal change-count screen. Both changes came from the same Fan layout, 73204, and both were accompanied by an earlier second-group boundary than the ordinary objective. The negative HP-loss differences are therefore from unequal exposure durations. They do not support a harm reduction claim or a large validation run. Keep the prototype isolated. A new objective comparison would need independent affected layouts and either a shared observation duration or an explicit joint endpoint for damage and time to next group.
- On the preselected Reed checkpoint, the fixed-slot species operator yielded 27 distinct single replacements, 14 legal at the same shell and cost. The incumbent energy was 0.3077037604. The best single scored 0.3075147106. The best of 91 legal joint replacements scored 0.3074201858. Lower is better, and a legal improving single already existed. This fixture does not establish a single-edit trap. No new joint operator was added. It does not rule out traps elsewhere.
- The evidence-age gate failed. The unseen-room finalization worker, gate-wait UI, browser preview and larger native evaluation were not activated. The native check used the existing headless controller and real inputs and upgrades. It did not cover browser timing, other depths, or human response.

## Reproduce and audit

Run from the game checkout with the existing Node installation. `lock.json` binds the protocol and sources. `summary.json` binds all 48 compressed raw assignment records. `lock-preflight-failed.json` records the runner correction before any assignment was emitted. The scripts and archived files use a separate pilot-only directory. To regenerate, use a disposable checkout and evidence directory with only `protocol.md` in it before locking. Skip any already-verified pair file on resume.

```powershell
node scripts/next-room-checkpoint.mjs lock
$jobs = foreach ($seed in 73201..73204) { foreach ($weapon in 'reed','fan','echo') {
  foreach ($mode in 'close-close','close-sustain','sustain-close','sustain-sustain') { "$seed-$weapon-$mode" }
} }
$jobs | ForEach-Object -ThrottleLimit 4 -Parallel {
  $id = $_
  if (!(Test-Path "production/qa/evidence/next-room-checkpoint-dev-v1/$id.json.gz")) {
    node scripts/next-room-checkpoint.mjs one $id
    if ($LASTEXITCODE -ne 0) { throw "Pilot assignment failed: $id" }
  }
}
node scripts/report-next-room-checkpoint.mjs --save
node scripts/report-next-room-checkpoint.mjs --verify
node scripts/check-next-room-joint-swap.mjs
```

For the delivered archive, use only the last two verification commands. Runtime values are measurements from this execution and will differ in a fresh run. All results are descriptive. No held-out seeds were used.
