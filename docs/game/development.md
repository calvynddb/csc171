# Below the Bell development and verification

[Player guide](README.md) · [Systems and code map](systems.md) · [Study and reproduction](research-reproduction.md)

## Run and check a change locally

Use Node.js 24. From the repository root, run `npm ci` if dependencies need installation, then `npm run dev`. Open [localhost:3000](http://localhost:3000/). **Descend**, equip a weapon at a rack with **E** or a click, try it on the practice bell, and enter the north gate. Plain localhost is the primary free-play entry. [Package scripts](../../package.json) · [Browser routing](../../src/crawler/Crawler.tsx) · [Descent](../../src/crawler/descent.ts)

For a repeatable development check, start at [seed 1001 without saved director memory](http://localhost:3000/?seed=1001&memory=0). That flag affects director memory. Local unlocks and preferences can still differ across browser profiles. Check the same weapon, build, seed, mode, and settings when comparing changes. Room selection uses behavior observed during play, so a repeatable seed alone does not guarantee identical later rooms. [Browser options and saves](../../src/crawler/StripPlay.tsx) · [Director](encounter-director.md)

For example, to verify a gate or depth-sorting change, reach the arch while enemies are alive, try to cross it, then clear the waves and walk through its center. Watch the player pass under the arch and check that the camera follows without dragging the surrounding water. For an attack or warning change, let the windup reach release once, then interrupt that windup on a second attempt. Check the rendered warning, the actual hit area, and any projectile or hazard that was already released. Use [rooms and hazards](rooms.md) and [combat](combat.md) to locate the relevant behavior.

## Focused checks

Run the check closest to the change first. The following commands run from the repository root.

```sh
node --test --test-concurrency=1 tests/strip-gates.test.ts tests/strip-layouts.test.ts tests/themed-trap-placement.test.ts
node --test --test-concurrency=1 tests/strip-planning.test.ts tests/strip-replay.test.ts
node --test --test-concurrency=1 tests/live-kit.test.ts tests/forge-path.test.ts tests/forge-evolved.test.ts
npm run lint
npm run build
```

The first three commands check room traversal and placement, planning and replay, and weapon/progression behavior respectively. `npm run lint` type-checks. `npm run build` also bundles to `dist/`. `npm test` runs the serial suite when broad validation is needed. Check seed selection before running a study or experiment command. Development strip seeds are 1001–1024. Held-out seeds 3001–3024 are reserved for a separately authorized confirmation. [Project instructions](../../AGENTS.md) · [Package scripts](../../package.json)

Use the [development sprite gallery](http://localhost:3000/?gallery) for a first look at assets and free play for motion and overlap. `npm run shots` starts a separate Vite server on port 4173 and launches Edge or Chrome through Playwright from the supported standard Windows paths. It writes PNGs under `production/qa/evidence/fx-fix/pixelfx/`. The script can skip parts of combat with development tools, so use the output as visual evidence. [Capture script](../../scripts/screenshot.ts) · [Existing visual reference](visual-reference.md)

## Replay and export compatibility

- **Download replay** on the results screen saves initial commits, run options, per-step inputs, later commits, and the final state hash. This checkout writes `strip-36+btb-1`. Recording is bounded at 36,000 inputs and 256 later commits; reaching a cap clears the recording buffers and disables replay download. The results screen reports that limit. Older replays still carry their own envelope.
- `replayStrip` loads exactly three opening commits, applies the recorded inputs at the fixed timestep, and inserts later commits at their recorded positions. Deferred worker commits preserve their timing. Playback needs neither the planner nor a worker. The decoder checks the content envelope and compatible feature options, rejects missing or out-of-order commits, and checks the final hash.
- **Export log** saves study observations and answers. **Download window data** saves encounter records. Only a replay contains the inputs and commits needed to reconstruct that run. Keep a copy of the code revision and content version with a reproducibility artifact.

When changing live behavior, use the live gates (`game.liveKit`, `options.mods`, or the corresponding explicit feature option), bump `STRIP_CONTENT`, and retain older compatibility branches. Existing Room, experiment, and supported replay behavior must stay bit-identical. Check archived replay fixtures alongside the new live case. [Replay codec](../../src/crawler/stripReplay.ts) · [Replay tests](../../tests/strip-replay.test.ts) · [Session export](../../src/crawler/StripPlay.tsx) · [Project instructions](../../AGENTS.md)

On the `strip-36` checkout, the Forge compatibility test named `new Forge option is recorded without changing old envelopes` fails with `Missing expected exception`. The fixture replaces `33` with `32` in the current `strip-36+btb-1` tag, leaving the current tag intact. A direct check on development seed 1002 confirmed that the current tag still round-trips and that explicitly passing `strip-32+btb-1` rejects the evolved Forge option. [Forge compatibility fixture](../../tests/forge-evolved.test.ts)

## Add or tune content

| Change | Start here | Verify in a real run |
| --- | --- | --- |
| Enemy or boss | Define tuning in [content.ts](../../src/crawler/content.ts) or [difficulty.ts](../../src/crawler/difficulty.ts). Trace behavior in [enemies.ts](../../src/crawler/enemies.ts) or [bosses.ts](../../src/crawler/bosses.ts). If availability changes, trace [planner.ts](../../src/crawler/planner.ts) and the room pad rules. | Legal entry and pressure at the intended depth, warning and recovery, cover navigation, and gate clear. |
| Weapon or upgrade | Trace input and impact from [arsenal.ts](../../src/crawler/arsenal.ts) to [combat.ts](../../src/crawler/combat.ts). For Forge paths, also check [forgePath.ts](../../src/crawler/forgePath.ts) and [mods.ts](../../src/crawler/mods.ts). | Visible equipped rig in motion, practice bell, live attack and recovery, applicable Forge choice, and replay. |
| Room or hazard | Edit the relevant motif in [stripLayouts.ts](../../src/crawler/stripLayouts.ts) or placement in [rooms.ts](../../src/crawler/rooms.ts). For timing and hit areas, use [traps.ts](../../src/crawler/traps.ts). | Both gate approaches, dry route, spawn pads, warning and hitbox agreement, and correct depth while crossing. |
| Art or sound | Follow [presentation and assets](presentation.md) for the appropriate source and credits. Rebuild generated sprite sheets from [rig3d](../../scripts/art/rig3d/README.md). | Inspect at normal scale and in motion. Confirm the audio mix and settings. Leave gameplay RNG and collision with the simulation. |

## Known verification limit at strip-36

The older evolved-Forge compatibility case in [forge-evolved.test.ts](../../tests/forge-evolved.test.ts) attempts to downgrade a recording by replacing `33` in its version string. At `strip-36+btb-1` it never changes that string, so its expected older-envelope rejection is not exercised and the assertion fails. The current replay round-trip and the separate replay tests pass; a separate read-only check explicitly used `strip-32+btb-1` and confirmed evolved Forge is rejected. The documentation audit did not modify the test. See the [verification matrix](verification-matrix.md) for subsystem checks.

## Troubleshoot

| Symptom | Check |
| --- | --- |
| Localhost serves the wrong page | Read Vite's printed URL. Port 3000 may already belong to another process. Use the Below the Bell checkout that contains `package.json` and check that the URL has no study parameters. |
| North exit remains blocked | Confirm all waves entered and all active enemies are defeated. A closed gate and the solid cap ahead of a pending commit have different conditions. Review the [gates guide](rooms.md) and [worker path](systems.md). |
| Sprite is missing or appears misaligned | Check the generated sprite sheet and manifest together. Rebuild from the rig and inspect at the current facing, animation frame, and floor position. |
| Music is silent | Interact with the game to unlock browser audio, then check the music slider and mute independently of sound effects. |
| Replay reports an incompatible version, bad commit, or hash mismatch | Confirm the file is a replay, then use the matching revision and preserve its starting commits, options, and inputs. A session or window export cannot serve as replay input. |
