# Full browser rehearsal | 13 December 2026

**Passed for DEV. Formal collection remains locked.** This automated software check used a disposable Chrome profile. It provides no participant observations, ratings or estimate of director effectiveness.

## One pair through the title menu

Chrome opened [localhost:3000](http://localhost:3000/) at 1100 × 680, selected **Paired study** and accepted DEV slot `DEV-01-0`. Both runs used Echo, seed 1001 and Shared Descent Trial 10 (`strip-64+btb-trial-10`, V9 adaptive policy). The reactive controller read game snapshots through a DEV-only hook. It moved, aimed, fired, dodged and interacted through browser keyboard and mouse input. Reward selections used the visible buttons. No combat state, health, reward, save or endpoint was injected. Browser timing can vary between repetitions.

| Condition | Stop | Ordinary clears | Active ticks | Item events | Peak measured sprint (px/s) |
|---|---|---:|---:|---:|---:|
| Depth first | Defeat | 6 | 5,284 | 5 | 215 |
| Adaptive second | Defeat | 6 | 5,040 | 4 | 215 |

Both began at 100 max HP with no item, perk or Forge rank. The second run matched all three offers, picks and resulting builds at the corresponding stops. These were Drowning Bell, [Tempered Edge and Braced Grip](2026-12-13T13-03-40-653Z/2-forge-5-review.png), then Lantern Heart. No divergent or unreached reward was recorded. The counts above use exported item events, not attempted key presses. Both surveys were skipped. Game screenshot capture was off. The harness saved separate screenshots of its disposable browser.

The [partial download](2026-12-13T13-03-40-653Z/partial.json) survived reload before run 2. The [completed pair](2026-12-13T13-03-40-653Z/completed.json), local save, automatic download, fallback download and sole IndexedDB record matched byte for byte. Reload retained [one archive](2026-12-13T13-03-40-653Z/completed.png). Other paired, trial and formal local-storage keys stayed unchanged. The earlier [manual-end check](../paired-rehearsal-qa/checks.json) also used legacy sentinels. No uncaught page errors or HTTP errors were recorded. See [verification and ledgers](2026-12-13T13-03-40-653Z/verification.json) and [sampled progress](2026-12-13T13-03-40-653Z/progress.json).

## Release boundary

The [production check](production-lock.json) built with public assets, the paired launcher flag and an empty schedule in a temporary directory. It used a loopback preview and never read an operator schedule. All 142 public files matched their source hashes. Chrome decoded the title, Echo, Warden and Mudskipper. Both `/paired-study` and `/?pairedRehearsal=1` showed locked protocol 2, director-20, with no start button. The offline reader also rejected an unauthorized empty schedule. No assigned production slot was opened.

Natural defeat and matched stops were observed in both runs. Time and clear caps and divergent rewards have fixture coverage only in this check. The earlier manual-end check covered the opposite order and restart at the gate. The production package has no approved Trial 10 collection path. Confirm the human build, endpoint, permissions and data handling before final package validation.

## Recheck from the game root

- `node scripts/paired-rehearsal-readback.mjs` verifies this saved case offline, including matched stops, reset, survey state and the empty schedule rejection.
- `node scripts/paired-rehearsal-full.mjs` uses a running localhost:3000 DEV server and installed Chrome. It saves a new timestamped case. Pass that directory to the readback script to check the same milestones. A different natural stopping point may leave a milestone unreached.
- `node scripts/paired-rehearsal-lock.mjs` checks an isolated production build. Preserve `production-lock.json` before repeating it.
- `node scripts/paired-rehearsal-qa.mjs` repeats the separate manual-end scenarios and replaces their disposable evidence. Preserve earlier files first.
