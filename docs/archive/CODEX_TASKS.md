# Below the Bell: subagent tasks

Read first: `design/game-brief.md`, `PHASE_RESULTS.md`, `PHASE23_SPEC.md`, `EXPERIMENT.md`, `results/bakeoff.md`.
The game is `src/crawler/` (entry `src/main.tsx`). `src/App.tsx` is an old, unused game.

Rules for every task: no commits unless asked; `npm test`, `npm run lint` and `npm run build` must pass; report failures and negative results as they are.

## Task 1: fix the planner crash (do first)

`planStretch` throws `Annealing requires a legal fallback` when `adaptiveBudget` is true, `budgetBias` is -3, slot 0 (budget 3). Write the failing test first, then fix it in the shared planner. Successful plans and recorded hashes stay unchanged. Done when `node scripts/strip-calibrate.ts --baseline` reports no crashed runs.

## Task 2: proper 2D pixel-art frontend

Goal: it looks and plays like a game, not a web page. Full-window canvas, in-canvas style HUD, title, pause and death screens.

- Art: pixel art. Mix CC0 sprite packs with code-drawn pixel sprites.
- Animation: frame by frame. Player idle, walk, dodge, fire; each enemy idle, walk, telegraph, attack, recover, death; bosses; projectiles; water; shrine.
- Assets: only CC0 or equivalently free licences. List every pack, author, URL and licence in `public/assets/CREDITS.md`.
- Pixel scaling is nearest-neighbour. Honour `prefers-reduced-motion`. Telegraphs stay readable.
- Both modes keep working; seamless (`?mode=strip`) is the priority.

May change: `render.ts`, `art.ts`, `Crawler.tsx`, `StripPlay.tsx`, `crawler.css`, `index.html`, `public/assets/`.
Must not change: simulation, strip, planner, predictor, combat, enemies, or any test hash. Animation reads game state and events only.

Done when: checks pass, and screenshots of title, play, telegraph, shrine, boss and death are saved in `production/qa/evidence/`.

## Task 3: find the algorithm that fits and beats rule directors

Question: which search algorithm suits this game's features (seamless unseen-chunk replanning, habit counters, dungeon memory, about 100 ms per plan) and beats a rules director **in played outcomes**?

Known: on planner score, search beats build-aware rules (about 0.050 against 0.142), and hill climbing ties simulated annealing. In play, no clear win is established: room mode C minus B was -0.84 points, below the proposed 5-point threshold. A better planner score alone does not count.

1. Compare in the strip, paired by seed and bot: performance rules, build-aware rules, hill climbing, simulated annealing, genetic, MAP-Elites. Reuse `search.ts`, `runStrip` and `fitPlanner`.
2. Primary measure: mean |observed - target| per window, with paired bootstrap intervals. Also report planner p95, timeouts, deaths and variety of encounters.
3. Fix the measure and threshold before running. The 5-point threshold is proposed, not approved: ask the author.
4. Echo, Reed and Fan are primary. Report Lance, Mortar and Chakram separately.
5. Use dev seeds only. Never run held-out seeds 3001-3024 or use `--final`.
6. Check the course allows algorithms beyond annealing and minimax; flag it if unknown.

Done when: a script and `results/strip-directors.md` give a recommendation, or state that no algorithm clearly beats rules.
