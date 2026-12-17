# Redesign tasks (2026-12-06)

Spec: `design/game-brief.md`. Each task names a role brief in `.claude/agents/`; read it and work in that role.
Rules: no commits; `npm test`, `npm run lint`, `npm run build` pass; do not run held-out seeds; keep room-mode code (experiments use it); report anything not verified.

| # | Task | Role | Done when |
|---|---|---|---|
| R1 | Gated rooms in the strip: the north gate stays solid until every enemy of the room (all waves) is dead; repeat fight, fight, power-up room; power-up uses the existing shrine offers. Tide keeps climbing into locked rooms (HP floor 1). | gameplay-programmer | Tests cover locked gate, opening, room pattern, tide, replay hash |
| R2 | Per-room difficulty windows, budget adjustment and habit counters; power-up offers chosen by the search | ai-programmer | Tests show the next unseen room changes with performance and habits |
| R3 | Endless run, boss every N rooms (data value), minimax in the strip fast enough to replace the script | ai-programmer | Decision p95 under 8 ms measured; replay deterministic |
| R4 | Search-generated cover layouts with connectivity and spawn-safety as hard rules and a stated layout score | ai-programmer | Compared against fixed shells on dev seeds |
| R5 | Canvas at screen resolution; profile simulation and drawing; fix the measured bottleneck | performance-analyst | Before and after frame timings |
| R6 | Descent room: shopkeeper (`meta.ts` upgrades), weapon racks, gate that starts the run | gameplay-programmer, ui-programmer | Game starts here; purchases persist |
| R7 | Enemies hop from side water and land; seamless is the only mode in the UI | technical-artist | Screenshots in `production/qa/evidence/` |

Stories 002, 004 and 006 in `production/epics/below-the-bell/` are superseded or follow these tasks (002 after R7, 004 inside R6, 006 after R4).
