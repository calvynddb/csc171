# Active Session State — [project or branch]

<!--
  HOW THIS FILE WORKS. Read this before editing it.

  This file has TWO regions and they are not interchangeable:

    1. The CHECKPOINT region below (STATUS + CHECKPOINT blocks) is the part
       machines read. session-start.sh shows it verbatim in the context, so it is
       BOUNDED BY CONSTRUCTION: keep it under ~25 lines. It is OVERWRITTEN on
       every update, never appended to.

    2. Everything after `<!-- /CHECKPOINT -->` is free-form narrative for humans
       and for a returning agent that wants detail. No hook ever injects it, so
       it may grow — but see Rotation below.

  Why the split exists: one append-only file doing both jobs grows without
  bound, and every consumer then reads a different slice of it: the top, the
  bottom, or a block nothing writes. They disagree because there is no contract
  to agree on. With the named regions, every consumer reads the same part.

  ROTATION. When the narrative below grows past ~200 lines, move it to
  `production/session-logs/` and start it fresh:
      bash .claude/scripts/rotate-session-state.sh
  Nothing is lost — and the commit history already records most of what the
  narrative repeats.
-->

<!-- STATUS -->
Epic:
Feature:
Task:
<!-- /STATUS -->

<!-- CHECKPOINT -->
**Updated:** 2026-12-07 afternoon
**Branch:** `crawler-pivot` (NOTHING COMMITTED; commit only when user says)
**Current task:** live-strip overhaul. Lint clean, 406/406 tests, build OK as of this checkpoint.
**DONE (live strip only, gated by game.liveKit / options.mods; rooms+experiment bit-identical; replay STRIP_CONTENT=strip-13):**
 - rush mechanic (rush.ts, STRIP_SETTINGS.rush): misses speed casts +25% (max +100%), 1/10 instant cast, boss included
 - weapon rebalance LIVE_WEAPONS (content.ts) + reed spin-up, echo bounce x1.5, mortar puddle, chakram return x1.3 + catch resets cooldown
 - weapon mods: mods.ts (17 mods), drawModOffer (planner.ts), run.modChoice + Input.pick (strip.ts), pop-up in StripPlay.tsx (keys 1/2), only when options.mods (set by UI; bots never stall)
 - AI: modPrior (+0.25/tag) + modBudget; planner now counters top 4 habits (firm.counters:4) with layering (firm.layer:0.15) in live strip
 - 9 perks + 3 items (Codex stage 4), 12 icons (Codex, scripts/art/items/build-new-icons.mjs), game-feel pass (Codex: hit sparks, damage numbers, recoil, sounds, juiceFx/juice/soundFx)
 - pixelfx vendored: src/crawler/pixelfx (MIT), PX('name') in vfx/index.ts; credits in public/CREDITS.md
**NOT VERIFIED BY EYES/EARS:** mod pop-up, new icons, hit sparks/damage numbers/recoil, sounds, balance of 4-counter planner (no playtest yet). Known edge: at budget cap 40 layered squads may have no legal 2-wave split (tests/strip-waves.test.ts relaxed).
**DONE 2026-12-07 (Codex):** enemy revamp (live only): tracking aim that locks 0.25 s, 10 kinds reworked, 5 new kinds, 6 boss attacks, director habit counters (addLiveKinds), STRIP_CONTENT=strip-15; title screen (TitleScreen.tsx); shots script covers title + mod pop-up. 441/441, lint, build. Not play-tested; new kinds are recoloured grid sprites.
**DONE 2026-12-07 (Codex):** strip boss flood/summon room-offset bug; room themes (rooms.ts), 5 traps + 3 quirks (traps.ts), STRIP_CONTENT=strip-16. 450/450, lint, build, shots OK.
**DONE 2026-12-07 afternoon (Codex):** visible themes, trap visuals, painted sheets for 5 new kinds, tall rooms 1x/1.5x/2x (RoomPlan.h, StripChunk.top). 455/455 + lint re-verified; build + shots per Codex. All planned build work done. Nothing running.
**TODO next:** user play-test + session log; recalibrate predictor (weights predate revamp; ask first, affects study); optional: remaining medium mods, more pixelfx, camera lookahead, per-weapon sounds, music.
**DONE 2026-12-07 evening:** difficulty eased + pixelfx effects (strip-18, 455/455). Art direction design/art/sprite-direction.md (Opus supervisor agent; it reviews, does not paint). Art pipeline scripts/art/actors/. SLICE AWAITING USER APPROVAL: candidates production/qa/evidence/sprites/{player,keeper,warden}-candidate.png (NOT installed in public/sprites), cistern room lighting IS live. In-game shot slice-cistern-new.png. If approved: install candidates, paint rest per doc section 10 (split Claude painters + Codex), other 5 themes.
**DONE 2026-12-07 night:** user approved Gemini art route. Player imported into public/sprites (scripts/art/import-gemini.mjs, full strips in design/art/gemini/player/strips; backups design/art/gemini/_backup). Slice candidates from letter maps REJECTED. Prompts for the rest: design/art/gemini-generate-all.md; user sends Warden ZIP first. 455/455.
**Codex how-to:** node tools/codex/node_modules/@openai/codex/bin/codex.js exec -m gpt-6-luna -c model_reasoning_effort=medium -s workspace-write -C <repo> - < prompt.txt (no astra; no --full-auto)
**User manual:** delete tmp_prev/ by hand; type /model opusplan; /compact then play-test (npm run dev -- --configLoader runner) and send a new session log
<!-- /CHECKPOINT -->` is free-form narrative for humans
       and for a returning agent that wants detail. No hook ever injects it, so
       it may grow — but see Rotation below.

  Why the split exists: one append-only file doing both jobs grows without
  bound, and every consumer then reads a different slice of it: the top, the
  bottom, or a block nothing writes. They disagree because there is no contract
  to agree on. With the named regions, every consumer reads the same part.

  ROTATION. When the narrative below grows past ~200 lines, move it to
  `production/session-logs/` and start it fresh:
      bash .claude/scripts/rotate-session-state.sh
  Nothing is lost — and the commit history already records most of what the
  narrative repeats.
-->

<!-- STATUS -->
Epic:
Feature:
Task:
<!-- /STATUS -->

<!-- CHECKPOINT -->
**Updated:** 2026-12-06
**Branch:** `crawler-pivot`
**Current task:** story 006 experiment run: 3456 runs on dev seeds, result in results/strip-directors.md: none clearly beats rules
**Next step:** user: /story-done story-006 (needs review of results), then story 005 heavy weapons, then commit
**Blocked on:** nothing; Codex quota out, use Claude subagents
**Files in progress:** uncommitted: scripts/strip-directors.ts, strip-merge.ts, tests, experiment.ts (stalled field), results/strip-directors.md, design/art/gemini-sprite-prompts.md, brief ticks
**Open questions:** commit; story 005; art via Gemini
<!-- /CHECKPOINT -->

---

## Notes

[Free-form. Decisions and their rationale, what was tried and rejected, context
that would be expensive to reconstruct. Not machine-read — write for the person
or agent picking this up cold.]

<!--
  FIELD NOTES

  STATUS block
    Drives the status-line breadcrumb (`Combat System > Melee > Hitboxes`), and
    only at Production / Polish / Release stage. All three fields are optional —
    leave a field blank when it does not apply, and blank all three when there is
    no active focus. Do not delete the markers themselves — `statusline.sh`
    expects them to exist.

  CHECKPOINT block
    The recovery payload. `session-start.sh` shows it when a previous session
    left state, and again after a compaction (SessionStart runs then too).
    It reads THIS region and nothing else, which is what keeps the cost fixed
    no matter how long the narrative gets.

    Keep `Branch` current. This file is not committed, so it stays put when you
    switch branches; session-start.sh compares `Branch` with the branch you are
    on and adds one line when they differ.

    Write it so a cold reader can resume without reading anything else. "Current
    task: fixing the thing" is useless; "Current task: adding wall-jump to
    player_movement.gd" is not.
-->

## 2026-12-08: rig3d art installed
All 19 characters + player now come from scripts/art/rig3d/ (user approved; no Codex any more). `node scripts/art/rig3d/build.mjs all --install`. 8-direction sheets. Backups: design/art/gemini/_backup/pre-rig3d/. 455/455, lint, build OK. Weak: choir side views, warden contrast, barbel, mirrorCrab, acolyte. Not play-tested.

## 2026-12-08: weapon anims, attack ranges, motion pass
Live strip only: live.wake/view/engage in difficulty.ts; STRIP_CONTENT=strip-19. rig3d core.js motion(); player has fire_<weapon> rows; weaponMotion() in render.ts. Lint + sprite build ok. Tests, build, screenshots NOT run (user: save credits).

## 2026-12-08: jank fixes (art-director reviewed twice)
Attack frames now follow phase timers (were global clock); 6 held poses; hand-tracked weapon (manifest hands); hit flash; direction hysteresis. Lint+build ok; tests not run; motion not watched.
