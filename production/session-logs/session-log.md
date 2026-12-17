## Session End: 20261205_233931
### Commits
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
---

## Session End: 20261205_235918
### Commits
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
tests/planner.test.ts
---

## Session End: 20261206_001429
### Commits
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
src/crawler/planner.ts
tests/planner.test.ts
---

## Archived Session State: 20261206_001652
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
**Updated:** 2026-12-06
**Branch:** `crawler-pivot`
**Current task:** /story-done — production/epics/below-the-bell/story-001-planner-minimum-budget.md: BLOCKED, left open
**Next step:** after Codex Task 2 ends, change the fix: raise the minimum budget so a counter fits (user: "Change it")
**Blocked on:** own call to change
**Files in progress:** none
**Open questions:** tech debt logged: none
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
---

## Session End: 20261206_003719
### Commits
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
index.html
src/crawler/Crawler.tsx
src/crawler/StripPlay.tsx
src/crawler/art.ts
src/crawler/crawler.css
src/crawler/planner.ts
src/crawler/render.ts
tests/planner.test.ts
---

## Archived Session State: 20261206_005606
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
**Updated:** 2026-12-06
**Branch:** `crawler-pivot`
**Current task:** /story-done — production/epics/below-the-bell/story-001-planner-minimum-budget.md: COMPLETE WITH NOTES, closed, commit 90bce39
**Next step:** playtest (story 002); frontend (story 003) built by Codex, uncommitted
**Blocked on:** nothing
**Files in progress:** none
**Open questions:** tech debt logged: none; story 006 needs threshold approval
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
---

## Session End: 20261206_005606
### Commits
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
index.html
src/crawler/Crawler.tsx
src/crawler/StripPlay.tsx
src/crawler/art.ts
src/crawler/crawler.css
src/crawler/render.ts
---

## Session End: 20261206_011720
### Commits
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
design/game-brief.md
production/epics/below-the-bell/EPIC.md
---

## Session End: 20261206_012335
### Commits
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/StripPlay.tsx
src/crawler/difficulty.ts
src/crawler/render.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/search.test.ts
---

## Session End: 20261206_013540
### Commits
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/StripPlay.tsx
src/crawler/difficulty.ts
src/crawler/geometry.ts
src/crawler/render.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
---

## Session End: 20261206_014827
### Commits
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/StripPlay.tsx
src/crawler/difficulty.ts
src/crawler/geometry.ts
src/crawler/planner.ts
src/crawler/render.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/strip-planning.test.ts
---

## Session End: 20261206_015622
### Commits
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/StripPlay.tsx
src/crawler/champion.ts
src/crawler/difficulty.ts
src/crawler/geometry.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/champion.test.ts
tests/combat.test.ts
tests/strip-camera.test.ts
tests/strip-planning.test.ts
---

## Session End: 20261206_030321
### Commits
9c67b6c feat: gated rooms, per-room adaptation and endless minimax bosses
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
---

## Session End: 20261206_030853
### Commits
9c67b6c feat: gated rooms, per-room adaptation and endless minimax bosses
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
src/crawler/geometry.ts
src/crawler/planner.ts
src/crawler/planning.worker.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
---

## Archived Session State: 20261206_031439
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
**Updated:** 2026-12-06
**Branch:** `crawler-pivot`
**Current task:** redesign (REDESIGN_TASKS.md): R1-R3 committed 9c67b6c; R4 done and verified, uncommitted; user paused after R4
**Next step:** user plays ?mode=strip; then R5, R6, R7, then /next-step
**Blocked on:** user break
**Files in progress:** R4 files uncommitted (stripLayouts.ts, results/strip-layouts.md, tests)
**Open questions:** commit R4?; browser play not verified; story 006 threshold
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
---

## Session End: 20261206_031439
### Commits
9c67b6c feat: gated rooms, per-room adaptation and endless minimax bosses
a54bf7c feat: pixel-art frontend with title, canvas HUD and CC0 assets
90bce39 feat: Planner never crashes at minimum budget (Brief MVP feature 5)
5128c65 Phase 3: measured Phase 2 and 3 results
61d3057 Phase 3: search algorithms, boss MCTS, bake-off script
18b3dae Phase 2: strip plans with v2 and logs human windows (2.7)
ab01f16 Phase 2: strip calibration script and round-2 coefficients p2-2 (2.6)
5200e8c Phase 2: strip harness, window log, calibration cases (2.5)
26abe9f Phase 2: bounded flexible spend, shared stretch problem, timed anneal (2.3, 2.4)
d4bfc7a Phase 2: strip settings and predictor v2 (2.1, 2.2)
5d3e022 Phase 1: Keeper script policy
c96ee01 Phase 1: Living encounters
32c10d4 Phase 1: Shrine and bell chamber as places
fc1c8b3 Phase 1: Dungeon memory
8c92558 Phase 1: Rising tide
197609d Phase 1: Options, replay record, content bump
7f9064d Add seamless strip mode and headroom check
ead9ada Add Below the Bell crawler, experiment harness and pivot plan
### Uncommitted Changes
.gitignore
src/crawler/difficulty.ts
src/crawler/geometry.ts
src/crawler/planner.ts
src/crawler/planning.worker.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
---

## Session End: 20261206_130602
### Uncommitted Changes
.gitignore
src/crawler/StripPlay.tsx
src/crawler/art.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/geometry.ts
src/crawler/planner.ts
src/crawler/planning.worker.ts
src/crawler/render.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
tests/strip-camera.test.ts
---

## Session End: 20261206_135402
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
---

## Session End: 20261206_140023
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
design/game-brief.md
---

## Session End: 20261206_153204
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
design/game-brief.md
src/crawler/experiment.ts
---

## Archived Session State: 20261206_154800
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
---

## Session End: 20261206_154800
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
src/crawler/experiment.ts
---

## Session End: 20261206_160409
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/experiment.ts
---

## Session End: 20261206_161501
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/experiment.ts
src/crawler/planner.ts
src/crawler/search.ts
---

## Session End: 20261206_161930
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/experiment.ts
src/crawler/planner.ts
src/crawler/search.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
---

## Session End: 20261206_171404
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/planner.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
---

## Session End: 20261206_173648
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/planner.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
---

## Session End: 20261206_182619
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/bots.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
---

## Session End: 20261206_190719
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/bots.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
tests/strip-replay.test.ts
---

## Session End: 20261206_194357
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/bots.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Session End: 20261206_200050
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/art.ts
src/crawler/bots.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Session End: 20261206_203610
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bots.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/game/scenes/TitleScene.tsx
src/index.css
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Session End: 20261206_211402
### Commits
d368e29 feat: search-made layouts, sharp canvas, descent room with shop, enemy hop entrance
### Uncommitted Changes
.gitignore
design/game-brief.md
package.json
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bots.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/game/scenes/TitleScene.tsx
src/index.css
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Session End: 20261206_221256
### Uncommitted Changes
.gitignore
design/game-brief.md
package.json
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bosses.ts
src/crawler/bots.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/game/scenes/TitleScene.tsx
src/index.css
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-endless.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Archived Session State: 20261207_020621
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
**Updated:** 2026-12-07 (user asleep; all background tasks finished, nothing running)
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
**TODO next:** title screen; tall rooms (1x/1.5x/2x height first), settings, traps/quirks; use more pixelfx in play; playtest + screenshots (npm run shots) of mod pop-up/HUD; tune difficulty from new session log; M mods (tollWave done; crackedBell, venomDarts, conchScream, riptideCharge, clusterShell, sawPath, spiralGuard cut for now)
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
---

## Session End: 20261207_020621
### Uncommitted Changes
.gitignore
design/game-brief.md
package.json
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bosses.ts
src/crawler/bots.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/game/audio/soundFx.ts
src/game/scenes/TitleScene.tsx
src/index.css
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-endless.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Archived Session State: 20261207_103328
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
**Updated:** 2026-12-07 10:35 (paused at user request)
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
**PAUSED 2026-12-07 10:45 by user. Nothing running.**
**TODO next:** (1) themes look near-identical in shots 08-room-*: painted floor tiles likely override THEMES colours (art.ts stripScenery); (2) traps/quirks never seen on screen; (3) tall rooms 1.5x/2x = planner Stage 3 (RoomPlan.h, StripChunk.top, waypoint/stripBot assume 448; rooms.ts stretchRoom); (4) play-test new enemies/bosses, tune from session log; (5) painted sheets for 5 new kinds; more pixelfx.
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
---

## Session End: 20261207_103328
### Uncommitted Changes
.gitignore
design/game-brief.md
package.json
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bosses.ts
src/crawler/bots.ts
src/crawler/champion.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/game/audio/soundFx.ts
src/game/scenes/TitleScene.tsx
src/index.css
tests/combat.test.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-endless.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Archived Session State: 20261207_132657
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
---

## Session End: 20261207_132657
### Uncommitted Changes
.gitignore
design/game-brief.md
package.json
production/epics/below-the-bell/EPIC.md
production/epics/below-the-bell/story-001-planner-minimum-budget.md
src/crawler/Crawler.tsx
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bosses.ts
src/crawler/bots.ts
src/crawler/champion.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/experiment.ts
src/crawler/geometry.ts
src/crawler/meta.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/search.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripLayouts.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/game/audio/soundFx.ts
src/game/scenes/TitleScene.tsx
src/index.css
tests/combat.test.ts
tests/descent.test.ts
tests/predictor2.test.ts
tests/search.test.ts
tests/strip-adaptation.test.ts
tests/strip-compat.test.ts
tests/strip-endless.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-tide.test.ts
---

## Archived Session State: 20261207_173111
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
---

## Archived Session State: 20261207_222646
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
---

## Archived Session State: 20261207_235928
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
---

## Archived Session State: 20261208_000759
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
---

## Archived Session State: 20261208_002215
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
---

## Session End: 20261208_002945
### Commits
c203133 chore: checkpoint live-strip overhaul and rig3d art before Codex handoff
---

## Session End: 20261208_121809
### Uncommitted Changes
AGENTS.md
design/game-brief.md
design/research/adaptation-study.md
package-lock.json
package.json
production/qa/evidence/sprites/rig3d/player-view.png
production/qa/evidence/sprites/rig3d/player.png
public/sprites/manifest.json
public/sprites/player.png
scripts/art/rig3d/actors/player.js
scripts/art/rig3d/core.js
src/crawler/StripPlay.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bosses.ts
src/crawler/champion.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/descent.ts
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/juiceFx.ts
src/crawler/mods.ts
src/crawler/pixelfx/index.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/render.ts
src/crawler/rooms.ts
src/crawler/sessionLog.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripLayouts.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/crawler/vfx/movement.ts
tests/coldStart.test.ts
tests/combat.test.ts
tests/descent.test.ts
tests/elites.test.ts
tests/live-kit.test.ts
tests/live-reach.test.ts
tests/rush.test.ts
tests/sprites.test.ts
tests/strip-adaptation.test.ts
tests/strip-endless.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-retune.test.ts
tests/weapon-mods.test.ts
---

## Archived Session State: 20261208_122222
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
---

## Session End: 20261208_233250
### Uncommitted Changes
AGENTS.md
design/game-brief.md
design/research/adaptation-study.md
docs/CODEX_HANDOFF.md
package-lock.json
package.json
production/qa/evidence/sprites/rig3d/player-view.png
production/qa/evidence/sprites/rig3d/player.png
production/qa/evidence/sprites/rig3d/warden-view.png
production/qa/evidence/sprites/rig3d/warden.png
public/sprites/acolyte.png
public/sprites/barbel.png
public/sprites/bellows.png
public/sprites/caster.png
public/sprites/choir.png
public/sprites/diver.png
public/sprites/harrier.png
public/sprites/keeper.png
public/sprites/lamprey.png
public/sprites/manifest.json
public/sprites/matron.png
public/sprites/mirrorCrab.png
public/sprites/mudskipper.png
public/sprites/netWeaver.png
public/sprites/player.png
public/sprites/shellDrake.png
public/sprites/shopkeeper.png
public/sprites/siltMortar.png
public/sprites/snapjaw.png
public/sprites/swarmling.png
public/sprites/warden.png
scripts/art/rig3d/actors/acolyte.js
scripts/art/rig3d/actors/barbel.js
scripts/art/rig3d/actors/bellows.js
scripts/art/rig3d/actors/caster.js
scripts/art/rig3d/actors/choir.js
scripts/art/rig3d/actors/diver.js
scripts/art/rig3d/actors/harrier.js
scripts/art/rig3d/actors/keeper.js
scripts/art/rig3d/actors/lamprey.js
scripts/art/rig3d/actors/matron.js
scripts/art/rig3d/actors/mirrorCrab.js
scripts/art/rig3d/actors/mudskipper.js
scripts/art/rig3d/actors/netWeaver.js
scripts/art/rig3d/actors/player.js
scripts/art/rig3d/actors/shellDrake.js
scripts/art/rig3d/actors/shopkeeper.js
scripts/art/rig3d/actors/siltMortar.js
scripts/art/rig3d/actors/snapjaw.js
scripts/art/rig3d/actors/swarmling.js
scripts/art/rig3d/actors/warden.js
scripts/art/rig3d/build.mjs
scripts/art/rig3d/core.js
src/crawler/StripPlay.tsx
src/crawler/TitleScreen.tsx
src/crawler/arsenal.ts
src/crawler/art.ts
src/crawler/bosses.ts
src/crawler/champion.ts
src/crawler/combat.ts
src/crawler/content.ts
src/crawler/crawler.css
src/crawler/descent.ts
src/crawler/difficulty.ts
src/crawler/enemies.ts
src/crawler/juice.ts
src/crawler/juiceFx.ts
src/crawler/mods.ts
src/crawler/pixelfx/index.ts
src/crawler/planner.ts
src/crawler/profile.ts
src/crawler/readout.ts
src/crawler/render.ts
src/crawler/rooms.ts
src/crawler/sessionLog.ts
src/crawler/simulation.ts
src/crawler/strip.ts
src/crawler/stripLayouts.ts
src/crawler/stripPlanning.ts
src/crawler/stripReplay.ts
src/crawler/toll.ts
src/crawler/traps.ts
src/crawler/vfx/movement.ts
src/game/audio/soundFx.ts
tests/coldStart.test.ts
tests/combat.test.ts
tests/descent.test.ts
tests/elites.test.ts
tests/juice.test.ts
tests/live-kit.test.ts
tests/live-reach.test.ts
tests/rush.test.ts
tests/sessionLog.test.ts
tests/sprites.test.ts
tests/strip-adaptation.test.ts
tests/strip-endless.test.ts
tests/strip-entry.test.ts
tests/strip-gates.test.ts
tests/strip-layouts.test.ts
tests/strip-replay.test.ts
tests/strip-retune.test.ts
tests/weapon-mods.test.ts
---

