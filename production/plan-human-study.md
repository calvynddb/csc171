# Plan: human study, per-room fitting and folder cleanup

Written 2026-12-06. Replaces the bot-only adaptation study (design/research/adaptation-study.md) as the paper's main evidence. The bot pilot (research/results/adaptation-study.md) stays as a pre-check: the profile detects habits (M0 met), but the punishment, specificity and adaptation bars were missed on bots.

## Decisions behind this plan

- The goal is a director that adapts to the player room by room. Human play is the evidence; bots are a pre-check.
- The starting difficulty (cold start) comes from the bot-fitted defaults, raised through one knob, and is corrected by the first human rooms.
- Every room's data is logged. During a run only two numbers are fitted live (a skill scale and a bias); the full predictor is refitted offline from pooled human logs.
- "Closer fight" is defined before any session: per room, the absolute difference between observed health loss and the target loss, averaged per player. Secondary: death rate, room-to-room variation, a blind rating of "felt adapted" and "felt fair", and whether the player's habit shifted after being countered.
- Two algorithms are featured: hill climbing (adaptive planner) and minimax (boss). No algorithm tournament.

## Phase A: folder cleanup (reversible, one commit)

1. Move the superseded planning documents from the root to `docs/archive/`: BELOW_THE_BELL_PLAN, ENDLESS_PLAN, PHASE1_SPEC, PHASE23_SPEC, PHASE_RESULTS, PIVOT_PLAN, STRIP_SPEC, THE_ARCHITECT_PLAN, CODEX_TASKS. Keep EXPERIMENT.md at the root (tests/experiment.test.ts reads it) and REDESIGN_TASKS.md (the epic links to it). Update the links in the story files.
2. Remove bun.lock (the project uses npm), x.json (a stray test output; the study test is changed to write to a temp folder), `README (2).md`, `.pytest_cache` and `.venv`.
3. Move `research/results/shards/` and `research/results/adaptation/` to `research/results/archive/` (ignored by git). The merged reports stay.
4. Keep `tools/codex` (the author will use Codex again).
5. Not touched, decision pending: the two stale agent worktrees under `.claude/worktrees/`, `my-game/`, `handoff/`, `metadata.json`, `dist/`.
6. Commit the uncommitted work in logical groups before the cleanup commit (only on the author's instruction).

## Phase B: build

| # | Piece | Where | Verified by |
|---|-------|-------|-------------|
| 1 | Per-room session log: profile before the room, plan features, predicted and observed loss, clear time, active counters, director in use | `src/crawler` (new `sessionLog.ts`), hooked in `StripPlay.tsx` | unit test on the log shape; a played session produces a file |
| 2 | Online fit: skill scale and bias updated after each room from predicted versus observed loss | `profile.ts` / `planner.ts` | unit test with synthetic rooms; convergence and bounds |
| 3 | Director selector: neutral, performance director, adaptive algorithm; blind randomised order per player | `StripPlay.tsx`, `planner.ts` (`planPerformance` exists) | tests that each option plans legally; order is deterministic from a player id |
| 4 | Cold-start knob: one scale on room budget and target loss, set above the bot-fitted default | `difficulty.ts` (data value) | first human rooms; adjusted from the log |
| 5 | In-game survey after each session: felt adapted, felt fair | `StripPlay.tsx` | screenshot in `production/qa/evidence/` |
| 6 | Reactive bot: switches habit when the counters hurt it | `src/crawler/bots.ts` | unit test; used for the pre-check only |
| 7 | Analysis script for human logs: closeness, death rate, variation, within-player paired bootstrap, bars fixed in advance | `scripts/human-merge.ts` | tests with synthetic logs |
| 8 | Browser check of all of the above, with retained screenshots | manual | `production/qa/evidence/` |

Items 6 and 7 are scripts and can be built in parallel with 3-5. Items 1 and 2 come first. Claude subagents build; each piece is verified before the next depends on it.

## Phase C: study and paper

1. Write the human study plan (bars fixed before any session) in `design/research/human-study.md`.
2. Run 8-12 players, all three directors each, random order, blind.
3. Refit the predictor offline from the pooled logs, then re-check the cold start.
4. Report every result, including what failed. Held-out strip seeds (3001-3024) are not used by this plan; they stay unused.

## Out of scope for now

Sprite generation (in progress by the author, with prompts in design/art/gemini-sprite-prompts.md), the art loader, heavy-weapon difficulty (story 005).
