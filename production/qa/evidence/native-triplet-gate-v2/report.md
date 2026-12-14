# Eight-room bot triplet qualification

Revision 2, 14 December 2026, Asia/Manila. Development only. The gate failed and the main benchmark did not start.

## What changed

The development runner repairs stale, unused optimizer offers with the stock offer generator when the cached tuple is illegal. It checks that the original mounted room can still be reconstructed. All 10 previously blocked archived checkpoints became evaluable. The capture, actual reward history and archived files were preserved.

The Fan bot uses the native controller, aiming to approach 52 px and restricting close-style fire to 78 px. Sustained style aims to hold 148 px. Defense and reward decisions keep their existing priority. The fresh seed and schedule lock includes all 16 assigned captures, four layouts crossed with two steady and two switched schedules.

The depth diagnostic redraws the roster on a behavior-neutral staged shell. It reproduced the same result when given either observed profile and held the neutral shell and per-wave spend fixed in 48/48 archived diagnostics and 16/16 fresh diagnostics. It matched the captured adaptive shell in 0/48 archived and 0/16 fresh cases. This verifies a shared-shell construction in isolation. It does not establish a shared schedule and native terminal replay across all three planners and eight rooms.

## Locked gate

| Switch | Behavior threshold met | Changed emitted plan | Changed native first-group births |
|---|---:|---:|---:|
| Close to sustain | 4/4 | 1/4 | 0/4 |
| Sustain to close | 4/4 | 2/4 | 0/4 |

All 16 checkpoints were reached. All 16 fresh/delayed first-group comparisons recorded births at the same planned cost, staged cost and body cap. All 16 fresh/sham pairs reproduced checkpoint and first-group outputs. The locked gate required verified first-group birth changes in both directions.

On 73303 close to sustain the emitted Barbel lost a hold approach tag, with the same actors, coordinates and birth costs. On 73301 and 73304 sustain to close the emitted changes were in the later group. The first-group probe cannot establish delivery of those later changes. A planned role is not a verified birth, and a birth is not verified counterplay.

In the four close-to-sustain checkpoints the set of ranked tactics did not change and never included sustain. The planner's sustain weight depends on firing share across combat ticks, blended across fights and with the weapon prior. That explains why a verified movement and shots shift need not register as a sustain shift. The sample does not establish that changing the weighting alone would alter births.

## Remaining gate

Show a tactic-responsive change to actual first-group births at equal cost, then verify one native three-arm, eight-room trace with a shared seed-only shell and point schedule, matched reward rules and terminal replay. A candidate that changes the firing signal needs a new pre-results lock and comparable stay controls. Do not use the later-wave plans or a weaker label-based endpoint to pass the existing gate. The main arms remain production hill climbing, best-of matched-budget random search, and behavior-blind depth-only.

## Reproduction

Run from the game root with the source hashes in [lock.json](lock.json). The runner writes once per file. Use a disposable checkout with empty output slots and the original protocol and archive when reproducing. Raw records are stored per seed and policy. [summary.json](summary.json) contains all 16 raw SHA-256 hashes, and [archive-audit.json](archive-audit.json) contains the repair and depth audit.

    node --experimental-strip-types scripts/native-triplet-gate.mjs lock
    node --experimental-strip-types scripts/native-triplet-gate.mjs audit
    73301..73304 | ForEach-Object -Parallel { foreach($schedule in 'close-close','close-sustain','sustain-close','sustain-sustain'){ node --experimental-strip-types scripts/native-triplet-gate.mjs one "$_-$schedule"; if($LASTEXITCODE -ne 0){ throw "Pilot failed: $_-$schedule" } } } -ThrottleLimit 4
    node --experimental-strip-types scripts/native-triplet-gate.mjs summary

Both new scripts passed Node syntax checks and the tracked diff passed the Git whitespace check. This run exercised the checkpoint planner and native game engine, through first-group observation. It did not exercise a complete eight-room triplet or the browser. Human-study code, data and settings were untouched.
