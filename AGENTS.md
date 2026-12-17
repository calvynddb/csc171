# Below the Bell: agent instructions

Top-down roguelike dungeon shooter (TypeScript, React, Vite, Canvas 2D). It is also the CSC171
research project: a director that learns the player's habits and builds rooms against them.

**Read `docs/CODEX_HANDOFF.md` before your first change.** It holds the current state and open work.

## Rules from the user

- Keep replies short and plain. No filler.
- Make the smallest change that solves the task. Do not refactor or reformat untouched code.
- Do not commit or push unless the user asks.
- Do not spend paid credits (SpriteCook, Sprite Fusion) or sign in to services without approval.
- Keep the user's name and email out of anything sent to outside services.
- Never use an "astra" model.
- Start with focused checks and concise tool output. Run the full suite when requested or needed for integration coverage, after focused failures are resolved.
- Say what you did not run or did not look at.
- A visible change is not done until you have looked at it, unless the user says to skip checks to save credits.

## Research rules (do not break these)

- **Never run held-out seeds** (strip seeds 3001-3024). They are for one confirmation run after the
  plan and code are frozen. Tune on development seeds 1001-1024.
- The bars in `design/research/human-study.md` and `design/research/adaptation-study.md` are fixed.
  Do not weaken them. Report misses.
- Room mode, experiment mode and recorded replays must stay bit-identical. Put new gameplay behind
  the live-strip flags (`game.liveKit`, `options.mods`).
- When live behaviour changes, bump `STRIP_CONTENT` in `src/crawler/stripReplay.ts` and keep the
  older experiment versions accepted there.
- Rendering and effects code must never read the simulation RNG or change simulation state.
- Ask before recalibrating the predictor: it affects the study.

## Commands

```
npm run dev                               # play, http://localhost:3000
npm run lint                              # type check
npm test                                  # node test runner, serial, slow
npm run build                             # chunk-size warning is expected
npm run shots                             # screenshots to production/qa/evidence/fx-fix/pixelfx/
node scripts/art/env/review-cistern.mjs   # fight-room still: production/qa/evidence/sprites/slice-cistern.png
node scripts/art/rig3d/build.mjs <id...|all> --install   # rebuild character sprites
```

The default URL starts free play. The development title screen opens a paired rehearsal. Use `launchers/Play Paired Study.cmd` for the formal route. The archived three-arm setup accepts `?study=1&player=test&session=1`. The sprite gallery uses `?gallery` in development.

## Code map (`src/crawler/`)

| File | Holds |
| --- | --- |
| `StripPlay.tsx` | game loop, input, HUD, menus, session logging |
| `strip.ts`, `simulation.ts`, `combat.ts` | simulation |
| `enemies.ts`, `bosses.ts`, `rush.ts`, `traps.ts`, `rooms.ts`, `mods.ts` | enemy and room behaviour |
| `planner.ts`, `search.ts`, `profile.ts`, `stripPlanning.ts` | the director: habit profile and room search |
| `difficulty.ts`, `content.ts` | tuning numbers |
| `render.ts`, `art.ts`, `juice*.ts`, `vfx/`, `pixelfx/` (vendored, MIT) | drawing and effects |
| `stripReplay.ts`, `sessionLog.ts`, `studyOrder.ts` | replays and study data |

## Character art (rig3d)

Characters are 3D primitive rigs posed in code and rendered to 8-direction pixel sheets by headless
Edge. Source: `scripts/art/rig3d/` (`README.md` has the actor contract). Never hand-edit
`public/sprites/<id>.png` or its `manifest.json` entry; change the actor and rebuild. The build must
print `ok`, not `CLIPPED` (enlarge `cell`/`foot` if it clips). Review sheets:
`production/qa/evidence/sprites/rig3d/<id>-view.png`.

## Windows notes

Windows 11, PowerShell 7 and Git Bash. Bash heredocs can collapse backslashes: write scripts that
contain escapes with a file-editing tool. Many source files use CRLF; keep each file's line endings.
