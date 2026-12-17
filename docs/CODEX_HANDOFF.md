# Below the Bell handoff · 18 December 2026

Use the [project README](../README.md) for launchers and the [development guide](game/development.md) for current checks. The game branch is `crawler-pivot`. Free play uses `strip-64+btb-1`. The development rehearsal uses Trial 10. The formal paired route has a separate [protocol and export format](game/research-reproduction.md).

Read the [December findings](game/experimental-results.md) alongside the [run logs](game/run-logs.md). The development runs do not authorize a held-out run or a change to study thresholds. Keep the earlier replay versions readable.

# Historical handoff · 8–9 December 2026

The following notes describe the earlier checkout. Test counts, content versions, outstanding tasks and local setup refer to that checkpoint.

## Where things stand

- Branch `crawler-pivot`; main is `main`. The work since `d368e29` was committed as a
  checkpoint on 2026-12-08, not pushed.
- Latest full verification: 630/630 tests and production build. Plain localhost checks covered the animated title, centered health bar, popup interactions at 320px and desktop/fullscreen, actual adaptation feedback, and no tide in default free play. No held-out study simulations were run.

## Free-play shrines and Sewer Forge

Plain `http://localhost:3000/` starts the latest kit. The first shrine is in chunk 2 and the first Forge in chunk 5. Each shrine offers a choice of three simple bonuses, with at most six unique picks from eight; later shrines offer healing. At each of four Forge stops, choose two upgrades. The first visit has four distinct base upgrades; visits two and three add new combat behaviors. You can mix paths through the third visit. More picks in one path lock its Form; a 3–3 tie is settled by picking both final upgrades from one path. Stop four grants its Ascendant weapon. Study mode and `strip-31` and earlier replays retain their original rules.

## What the game does now (live strip)

Start in the descent room to shop and choose a weapon, then fight through a seamless northbound run. There are six weapons, 16 enemy kinds, bosses, traps and tall rooms (1x, 1.5x, 2x). New free play has decorative canals but no pursuing tide. The experimental tide is preserved in study mode and legacy replays. `design/game-brief.md` is the design record.

## Presentation and comfort

See [the researched lighting overhaul plan](../design/art/lighting-overhaul.md) for the art direction, Canvas design and criteria. Standard free play has fixture-driven lighting: wall sconces, open gates, and lit hearths provide the local light. The same light field drives directional shading and cast shadows for actors and interactive props; attack warnings and UI stay readable over it. Atmospheric is default; select Brighter or Classic and adjust brightness from Settings. The study renderer stays on its original path. Descent sconces now match amber on both sides, and the sprite shadows use stepped raster edges with stride-driven motion. The score crossfades warmed cues, releases outdated tracks even during a late decode, and resumes paused licensed tracks from their prior position. Standard free play prepares the opening three rooms on the planning worker after weapon selection, and prebuilds room zero’s scenery and light mask. Crossing the Descent threshold latches the dungeon score for the attempt, even if the player steps back before the gate seals. The map assembles with solid brick courses that fly in from alternating sides, ease into their joints, and kick off small PixelFX sparks at their seams. The Descent builds outward from its center; dungeon rooms start at the entrance and build toward the far wall. The first dungeon room assembles while the Descent gate is still shut, and later rooms assemble once when they first become visible. The title has a bell windup, strike, and water shockwave; the Descent bell also tolls when its gate unlocks. Reduced motion skips the moving assembly and bell effects.

- Current free play uses the centered brass health instrument, contextual rack/shrine/forge prompts and a separate boss bar. It does not draw the old test HUD or adaptation meters. Adaptation feedback is tied to a real committed opening counter: an entry-stone pulse and short chime lead into a sentence about what changed.
- The title uses authored SVG animation only for the lit bell, droplets and reflected water. The motion setting and the device preference each switch it back to the original static artwork. Larger interface text uses [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans), bundled with its license; display headings use the title serif. Benchmarked hierarchy against [Hades](https://www.supergiantgames.com/games/hades/) and pixel panels against [Enter the Gungeon](https://store.steampowered.com/app/311690/Enter_the_Gungeon/).

- The title and pause menu share saved controls for music, SFX, player outline, damage numbers, hit flashes, camera shake, motion effects, sprint behavior, and focus-loss pausing. Device reduced motion overrides animation, shake, and flashing without overwriting saved choices. Arrow keys also move; very short mouse taps are captured in free play.
- The art pass uses one upper-left light direction and a subtle foreground/water parallax, without moving collision or drawing over hazard tells. See [Godot's 2D parallax guide](https://docs.godotengine.org/en/stable/tutorials/2d/2d_parallax.html) and [2D lights and shadows](https://docs.godotengine.org/en/stable/tutorials/2d/2d_lights_and_shadows.html). Motion settings follow the [Xbox accessibility guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117).
- The free-play director may draft a Mender alongside at least two allies. Watch for its raised staff and ground ring; Warden shields still hard-block but other armor only reduces damage. Study and earlier recordings do not draft Menders.
- Full-loop chiptunes are by [Aureolus_Omicron](https://opengameart.org/content/15-melodic-rpg-chiptunes) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Track credits are in `public/audio/score/CREDITS.txt`.

## Trap fixture and placement pass (2026-12-09)

Standard free play now draws five trap types as low-resolution orthographic renders of 3D meshes, with palette-specific metal and masonry, local lighting, and floor warnings sized to the actual collision geometry. The trap layout follows the finished room cover and gate alignment, leaves at least one safe path, and fits hardware to the theme. The new placement runs on current free-play plans (strip-34); recorded strip-33 plans and study placement remain unchanged.

The Bell Keeper now walks around obstructed charge lanes during recovery. It only starts a charge when its body fits, commits to a straight line, and cannot hit through solid cover. This behavior ships in free play (strip-35); the study and older replays retain the original AI.
See [the environment composition pass](../design/art/environment-composition.md) for references and the baked setpieces. Six themes have different bank structures and an asymmetric rear focal point; the Forge uses industrial art instead of the shrine backdrop. Lanterns, gate paths, and jet nozzles have reserved space. Study art and level collision are unchanged.
## Art and free-play updates (2026-12-08)

- Plain `npm run dev` and `http://localhost:3000/` start free play; the Study Session menu and explicit participant links still work.
- Free play has larger standard combat rooms, a slightly smaller player drawing (same collider), Shift sprint with a dedicated run cycle for all player rigs, and an idle pose that keeps the last facing.
- The 15 enemies and five boss rigs default to their prior alternate attack on compatible moves and have a new alternate. The six abstract room shapes remain render-only previews.
- Visible sewer dividers match the existing gate jambs. Weapon charge uses staged Pixelfx; damage adds red enemy tint, a flinch, and a short player camera kick plus edge cue. These effects do not change collisions or damage.
- Gate release and successful shop purchases have their own PixelFX. At shrines, the chosen reward rises into a light beam while the two unchosen icons break into their own pixel fragments.
- The free-play Hook Disk is one physical thrown object, with wall and shield banks, a damaging return, and a catch. Strip-27 and earlier recordings keep their original behavior. The old screen-centered room-entry toll and shake are removed in free play.
- The original 8-bit score and cues are documented in `design/art/audio-direction.md`. The title can mute all audio; the pause menu has independent persistent music and effects sliders.
- Free play (`strip-29`) fixes melee and ranged commitment dead zones, including attack slots occupied by parked enemies. Earlier replays and study behavior are unchanged.
- Bosses can brace after being crowded or burst down at close range, then release a dodgeable shove. The attack locks one origin and leaves a normal punish window; it does not make the boss invincible. All five boss rigs have distinct brace/release/recovery rows.
- Each of the six room themes has its own longer chiptune arrangement. Clearing a room thins its percussion without restarting the phrase.

## Earlier changes (2026-12-08)

- All characters now come from rig3d. Older art: `design/art/gemini/_backup/pre-rig3d/`.
- Enemies over 340 px away wait (until hurt or 9 s old) and attack only on screen and in range:
  `live.wake`, `patience`, `view`, `engage` in `difficulty.ts`. `STRIP_CONTENT` is `strip-19`.
- One player animation per weapon (`fire_<weapon>` rows, `weaponMotion()` in `render.ts`).
- Jank fixes: attack frames follow phase timers, 6 held attack poses, weapon follows the hand
  (`hands` in the sprite manifest), hit flash, 8-direction hysteresis.
- Nobody has watched the animation in motion. The user's last complaint was that it is janky; they
  have not yet judged the fixes. The art review used still frames. It passed the player, Warden and
  Caster, and failed Keeper and Mudskipper, which were changed again and not re-reviewed.
- Known weak art: Choir from the side, Barbel, Mirror Crab, Acolyte. Weapons and room art are not
  rig-generated.

## Research state

- Algorithms: hill climbing for the encounter planner, minimax for the boss
  (`design/research/adaptation-study.md`). Simulated annealing and others are comparison arms only.
- `research/results/strip-directors.md`: no search algorithm clearly beats the rules planner. Secondary finding.
- `research/results/adaptation-study.md`: adaptation study output. Read it before quoting any result.
- Human study: 3 blind sessions per player; plan in `design/research/human-study.md`.
- The predictor weights predate the enemy revamp. Recalibrating needs the user's approval.
- Before the study: play-test, then commit and freeze (user's call).

## Next work

1. `npm test`, fix what the 2026-12-08 changes broke.
2. User play-test and a session log; tune difficulty and animation from it.
3. Decide on predictor recalibration, then freeze and commit.

Optional ideas, not requested: remaining mid-tier mods, camera lookahead, per-weapon sounds, music.

## What does not carry over from Claude Code

- `.claude/` (agents, skills, hooks, permission rules) and the `CLAUDE.md` files are Claude-only.
  Codex reads `AGENTS.md`. The hooks that checked writes will not run.
- `design/CLAUDE.md`, `docs/CLAUDE.md` and `src/CLAUDE.md` describe the studio template's process;
  `AGENTS.md` is the shorter rule set the user actually works by.
- `production/session-state/active.md` is the old session log. Its top checkpoint is stale; the dated
  notes at the bottom are current. Update this handoff file instead, or the bottom of that one.

## Extensions: what to install in Codex

Checked 2026-12-08 against OpenAI's docs and each project's page. **None of these were installed or tried.**
`codex` is not on `PATH`; either add it (`npm i -g @openai/codex`) or use the `node tools/codex/...` form below.
The caveman installer needs `codex` on `PATH`.

| Used in Claude Code | In Codex | Action |
| --- | --- | --- |
| ponytail plugin | already installed | none |
| `planner` / `builder` agents | `~/.codex/agents/` already has `build`, `deep`, `quick`, `verifier`, `triage`, `escalate` | none |
| caveman plugin | supported | see 1 |
| unslop plugin | plain skill | see 2 |
| find-skills skill | plain skill | see 3 |
| SpriteCook plugin | official Codex plugin | see 4 |
| Sprite Fusion MCP | works as a remote MCP server | see 5 |
| Studio skills (`.claude/skills`, 78) | partly | see below |
| Studio agents (`.claude/agents`, 49) | not directly | see below |
| Studio hooks (`.claude/hooks`) | partly | see below |

```
# 1. caveman (adds skills and a SessionStart hook; then run /hooks in Codex and trust it)
npx --allow-git=root -y github:JuliusBrussee/caveman -- --only codex
# 2. unslop
npx skills add heydamir/unslop -a codex -g
# 3. find-skills
npx skills add vercel-labs/skills --skill find-skills -a codex -g
# 4. SpriteCook (browser sign-in on first use)
codex plugin marketplace add SpriteCook/codex-plugin
# 5. Sprite Fusion
codex mcp add spritefusion --url https://www.spritefusion.com/mcp
codex mcp login spritefusion
```

Install the art tools (4, 5) only if wanted: the game's characters now come from rig3d, and generation
costs credits (last seen: SpriteCook 4, Sprite Fusion 0).

### The studio template

Recommendation: **do not port it.** `AGENTS.md` covers how this project is actually worked on. No Codex
version of the template was found. If a specific piece is wanted later:

- **Skills:** copy that one folder to `.agents/skills/<name>/`. The `SKILL.md` format is shared, but most
  studio skills run inline shell lines and Claude tool names that Codex will not run; edit those first.
- **Agents:** Codex needs one TOML per agent in `.codex/agents/` with `name`, `description` and
  `developer_instructions`. The Markdown files must be converted.
- **Hooks:** Codex reads `.codex/hooks.json` and has `SessionStart`, `PreToolUse`, `PostToolUse`,
  `PreCompact`, `Stop`, `SubagentStart`, `SubagentStop`. There is no `Notification` event. The scripts
  expect Claude's input format, so test each one. Hooks must be trusted with `/hooks`.

## Codex CLI on this machine

Not on `PATH`; installed in `tools/codex`:

```
node tools/codex/node_modules/@openai/codex/bin/codex.js -C .
```

- Default in `~/.codex/config.toml` is `gpt-6.2-sol` at medium (checked 2026-12-08). Never use an
  astra model.
- `gpt-6-luna` at medium is the cheaper choice for scoped builds.
- `--full-auto` is not a valid flag in v0.174.0.
