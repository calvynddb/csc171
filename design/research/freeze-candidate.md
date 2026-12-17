# Below the Bell candidate review Â· 2026-12-12

**[Protocol v2](study-protocol.md) amended 12 December 2026 at 13:21 Manila time. Scoring v1 approved at 13:12 Manila time the same day. Human check and freeze pending.** This is the dirty crawler-pivot checkout. No pilot, freeze or confirmation run occurred.

## Paired Study launcher

Double-click [Play Paired Study.cmd](../../launchers/Play%20Paired%20Study.cmd). It builds the production director-20 app and opens [Paired Study](http://127.0.0.1:5197/paired-study). Keep the launcher window open and use the same browser profile to resume. Ctrl+C stops the server. Port 5197 conflicts stop startup. Shared Descent development stays on 5196.

Collection stays locked until freeze and collection authorization are recorded and the approved local schedule is installed. Put the approved manifest in `%LOCALAPPDATA%\BelowTheBell\approved-paired-schedule.json` after authorization. The manifest uses the scorer's existing `draft: "logged-v1"`, participant `code` and 48 `slots` entries with `slot` and `weapon` in approved play order. It also requires `protocol: 2`, `scoring: 1`, `contentVersion: "strip-51+btb-pair-director-20"` and `collectionAuthorized: true`. The launcher does not provision a manifest. It derives both arms from each slot using the existing allocator. It keeps the schedule and checkpoints in its own browser storage. A technical replacement still needs a documented, linked rerun under the approved protocol.

## Manual development setup

Run `npm run build` then `npm run preview -- --host 127.0.0.1`. Open the printed root URL in Chrome. Choose Paired study, assigned code, one-based slot and starter. Leave screenshots off unless approved. Confirm logging and start Gate 1. Keep the same browser profile through both runs. Reload restarts the unfinished arm with saved choices. Retain both downloads and verify the pair ID before changing profiles.

- Paired content `strip-51+btb-pair-director-20`, decision protocol v3, pair envelope, reward protocol and trace v1. Episode telemetry v2 and offline classifier v3. Standalone replay content `strip-51+btb-1`. Pair JSON contains observations, not raw replay inputs.
- Fresh flags come from [matchedDecisionOptions](../../src/crawler/decisionTrace.ts) and [StripPlay](../../src/crawler/StripPlay.tsx). Both use gated, living, liveReinforcement, singleReinforcement, decisionTrace, firstKillObservation, attackEvidence, closeControlEvidence, tacticControlEvidence, reinforcementMoves, reinforcementFormations, reinforcementFallbacks and matchedRewards. Tide off, memory null. Only adaptive enables tacticalSquads, specialistSquads and teammateCover. Depth keeps its precommitted selector. Both use common staged costs and safety checks.

Both modes stop at eight ordinary clears, 12 active minutes, defeat or manual stop, whichever comes first. Maximum 768 clears across 48 pairs. Check that the counter stays at six through the reward stop and Bell Keeper, then advances to seven and eight.

## Earlier development verification (before the eight-clear amendment)

```powershell
node --test tests/forge-evolved.test.ts
node --test tests/search.test.ts tests/relic-stops.test.ts
node --test --test-concurrency=4 --test-skip-pattern='seed rules: dev range|seeds outside the dev range are refused|invalid or unavailable storage fails visibly|calibration never touches held-out seeds|only strip dev seeds are accepted|refuses seeds outside 1001-1024' --test-reporter=spec tests/*.test.ts
npm run lint
npm run build
git diff --check
```

- Focused 8/8 and 12/12. Current hashes, v33 evolved, v32 rejection and non-evolved playback, v30/v29 boundary and paired hill-only call checked. Runtime guards unchanged. Initial serial selection passed 824/826 before correcting the stale relic and search checks. Final selection passed 826/826. Lint, build and whitespace passed. Vite warned about bundle size.
- The pattern filters six parser, synthetic merge, storage and calibration boundary tests before counting. Nested adaptation and strip director shards use 1001. Historical non-study unit fixtures keep their own inputs. No held-out execution.
- Chrome via playwright-core, isolated contexts, slots 1 and 2 on 1001. All six select values worked. Fan entered combat. Tab reached an input. No horizontal overflow at 1024Ã—768, 1280Ã—720 or 1366Ã—768. Normal keyboard and mouse play showed a marked attack lane, seven warnings, twelve shots and two hits in one sample. No forced clears in combat observation.
- Separate development navigation used goto for chunks 2â€“5 and clearRoom at 3 and 4. Shrine tick stayed fixed over 350 ms. Echo Mark and two Forge picks restored after reload and matched in arm two. Forge rank remained one. Both manual endpoints exported explicitEnd. Automatic and manual downloads parsed equal to active and archived storage for both orders.
- Production preview repeated the adaptive-first export check. No window.__btb or console errors after linking the bundled bell icon. One local load took 773 ms. No frame-time guarantee or human readability claim.

## Development playability card

Allow about five minutes for one short check. Use a fresh Chrome Incognito window with no saved pair. Keep this outside study collection. Do not upload a record.

```powershell
Set-Location -LiteralPath 'C:\Users\local-user\Desktop\CSC171\csc171 - Copy'
npm run build
npm run preview -- --host 127.0.0.1
```

1. Open the printed URL. Choose **Paired study**, code **DEV-02**, allocation slot **2** (seed 1001, adaptive first), **Shell Fan**. The combat HUD calls it **Shell Rake**. Leave screenshots off. Review the local logging checkbox and choose **Start at Gate 1** if comfortable.
2. Move with WASD or arrows. Aim with the mouse and hold the left button to fire. Space dodges, Shift sprints, E interacts and Esc pauses.
3. Play normally for one or two rooms. Can you tell where an attack will land and dodge in time? Can you see a reinforcement warning while firing? Note rushed or empty stretches, stutter, visual strain or hand discomfort. If no warning appears, report that separately.
4. Stop after two rooms, five minutes, defeat or any discomfort, whichever comes first. Press Esc and close the isolated window. No second arm or study export needed. Stop the preview with Ctrl+C.
5. Report room or passage, approximate time or tick if available, what was visible, what you tried and what felt unclear. Include screen size and whether pacing and comfort were acceptable.

## Sign-off checklist

- [x] Record [approved protocol v2](study-protocol.md) and retain the technical verification above. Existing QA is not human validation.
- [ ] Record the human playability result and resolve concrete issues.
- [x] Offline development output v6, scoring v1, classifier v3. Reject earlier six-clear and director-19 cohorts. Report ordinary rooms 7 and 8 separately under the protocol.
- [x] Validate the [proposed seed-blind template](play-order-template.csv). Follow play order, using slot for allocation. Each G label marks two placeholders 24 positions apart. Each repeat switches starter and first mode. No seeds or participant codes assigned.
- [ ] Confirm the manifest and schedule before collection. Suggested rest after each pair is five minutes, ending the session after three pairs or sooner for discomfort. Keep practice and development fixtures separate.
- [ ] Record build identity and obtain separate freeze and collection authorization. Preserve frozen Fan, bot diagnostics and archived planner comparisons separately.

Review [existing scripted evidence](paired-decision-qualification.md) separately from human play. Across 12 pairs on 1001 and 1005, 54 matched positions had 166 reserve per arm. Depth spent 152 and adaptive 163. Split qualified once without a legal landing. Procession required post-boss depth beyond the historical six-clear cap. The new route can reach that depth. Exposure remains unverified. Neither supports an exposure claim. No extended run or threshold changes here.
