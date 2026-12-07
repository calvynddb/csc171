# Handoff to Codex (2026-12-08)

## Where things stand

- Folder: `C:\Users\local-user\Desktop\CSC171\csc171 - Copy` (work here, not in the original).
- Branch `crawler-pivot`; main is `main`. The work since `d368e29` was committed as a
  checkpoint on 2026-12-08, not pushed.
- Last full test run: 455/455, **before** the 2026-12-08 gameplay and animation changes.
  Since then only the type check and build have run. Run `npm test` first.

## What the game does now (live strip)

Descent room with shop and weapon choice, then a seamless northward run of gated rooms with a
climbing tide, 6 weapons, 17 weapon mods, 15 enemy kinds, 3 bosses, 5 traps, 3 room quirks and tall
rooms (1x, 1.5x, 2x). `design/game-brief.md` is the design record.

## Recent changes (2026-12-08, not play-tested)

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
- `results/strip-directors.md`: no search algorithm clearly beats the rules planner. Secondary finding.
- `results/adaptation-study.md`: adaptation study output. Read it before quoting any result.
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
