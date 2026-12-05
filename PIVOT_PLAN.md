# Below the Bell: pivot plan (draft for discussion)

## Goal

Experiment until something makes this genre more fun and more challenging, then make that the paper topic. Until then no topic is fixed.

## Where we are

- Only simulated annealing (SA) was built as the planner. No other search algorithm has been tried.
- Held-out bot run: target error A 42.5, B 39.8, C (SA) 39.0 points.
- The predictor now uses only enemy threat (cost, depth damage, counter weight) and weapon. Layout, wave timing and perks do not change its answer.
- Room budgets are fixed, so SA can barely move predicted loss except by changing which enemies counter the player.
- Rooms overshoot the target by about 33 points, so no arrangement at that budget can hit it.
- SA starts from B's plan, so a small gap is expected when the search has little to improve.

The weak result comes mainly from the problem we gave SA, not from SA itself. This is an inference from the code and results, not yet an isolated test.

## Phase 1: seamless dungeon prototype

Replace "room, door, room" with one continuous descent.

- The map is built from chunks that connect directly. No closing doors, no clear screen.
- The planner only changes chunks the player has not seen. Seen chunks are frozen.
- Encounters live in the space: patrols, sleepers, ambush points, reinforcements from side passages.
- The player may fight, sneak past or retreat. Retreating has a cost (rising water).
- Landmarks (shrine, bell chamber) are places you walk into, not separate screens.

Identity ideas (pick one or two, do not build all):

| Idea | What the player feels | What the planner controls |
|---|---|---|
| Rising tide | Pressure to move, routes close behind and open ahead | Where water rises, which routes stay dry |
| Noise and the bell | Loud weapons draw enemies, quiet play is possible | Where listeners and patrols stand |
| The dungeon remembers | A route you favour gets fortified next descent | Which counters go on which route |

Recommended: rising tide plus dungeon memory. Both use systems that already exist (death records, habit profile).

Reference games with continuous levels rather than sealed rooms: Spelunky, Noita, Nuclear Throne, Dead Cells, Risk of Rain 2. Play or watch two before choosing.

Done when: a 3 to 5 minute descent is playable with no doors, and you prefer it to the room version.

## Phase 2: make difficulty predictable

- Rebuild the predictor around what the player meets: enemy mix, sightlines, cover, simultaneous attackers, escape routes, water.
- Collect your own play logs. Fit on bots first, check on humans.
- Tune budgets and targets on development seeds until bots land near the target.

Done when: layout changes move the prediction, and prediction error is clearly below a constant guess on your own logs.

## Phase 3: algorithm bake-off

Same problem, same scoring function, same number of evaluations, same time limit.

| Candidate | Why test it |
|---|---|
| Random search | Floor. If SA barely beats it, search is not the story |
| Hill climbing | Shows whether SA's uphill moves matter |
| Simulated annealing | Current choice |
| Genetic algorithm | Can combine a good first half of one path with a good second half of another |
| MAP-Elites | Keeps many different good encounters, which targets variety and fun |

Genetic algorithm: not expected to be better for a small plan with about 900 evaluations, because a population spreads that budget thin and crossover often breaks connected layouts. A long seamless map made of reusable segments could change that. Measure it.

Measure in this order: best score reached, legal-proposal rate, planner time, then played difficulty error for the top two only.

For the boss: compare the script, minimax (current) and Monte Carlo tree search.

Check first: the earlier plan names only SA and minimax as gameplay search algorithms. Confirm your course allows others.

## Phase 4: find the topic

Playtest with a few people, blind to which version they play. Ask fun, challenge and fairness separately.

| If this stands out | Possible topic |
|---|---|
| SA or another planner clearly wins the bake-off | Search algorithms for adaptive encounter planning |
| Players like the seamless adaptive map | Replanning unseen space in a continuous roguelike |
| Players notice and exploit the counters | Readable adaptation: do players perceive being countered |
| Nothing wins | Feasibility study with an honest negative comparison |

## Order and risks

1. Prototype the seamless map (largest change; touches simulation, rendering, planner, tests).
2. Predictor and tuning.
3. Bake-off.
4. Playtest and choose the topic.

- Phase 1 invalidates current experiment numbers and most room tests. Keep the room version as a saved copy.
- The project is in git, but all the crawler work is uncommitted. Commit it before Phase 1.
- Course deadline is unknown. If it is close, stop after the current build and write the feasibility paper.

## Revision: Codex review and web search

### Confirmed cause of the weak result
Codex read the code and agrees: walls, spawn positions, wave timing and shrine offers do not change predicted loss, and room spend is fixed. It also reports that for Echo, depth 1, first room, the lowest predicted loss is 32.3% against an 11.2% target (its figure, not rechecked).

### Phase 0, before any rewrite
- Enumerate one small room case to see how far from target the best legal room can be.
- Let spend vary within a limit, so the search can reach the target.

### Phase 1 design
- Start with a scrolling strip of existing room shells with open, matching seams. No tide or memory yet, so their effects are not mixed with the seamless change.
- Keep two chunks planned ahead in the worker. Commit before they can be seen. Record commits so replay still works.
- Must change: room teleports and entity resets, kill-to-open exits, fixed arena bounds, camera and aiming, room-clear healing and difficulty updates.
- Measure difficulty over fixed distance windows, because players can skip or retreat.

### Predictor inputs to add
Time exposed to enemy sightlines on the route, overlapping attack lanes, distance to cover, choke width and escape routes, weapon firing opportunities, entry health.

### Algorithm comparison
- One shared description of 2 to 3 unseen chunks, same starting plan, same scoring, 900 attempted evaluations each, plus an equal-time run.
- Rules only, random search, hill climbing, SA, genetic algorithm (crossover at seams), MAP-Elites (grid by route redundancy and exposure).
- Boss: script, minimax, adversarial MCTS with equal simulation budgets.

### Related work (from search summaries; papers not read in full)
- Biemer, AIIDE 2023: a director assembles platformer and roguelike levels to match skill. Closest to our idea. https://ojs.aaai.org/index.php/AIIDE/article/view/27540
- Gonzalez-Duque et al.: MAP-Elites plus a few trials to find the right difficulty. https://arxiv.org/pdf/2005.07677v2.pdf
- MAP-Elites for dungeons and enemy placement. https://arxiv.org/pdf/2202.09301
- Experience-driven level generation with reinforcement learning (Mario). https://arxiv.org/pdf/2106.15877
- Mouret and Clune, MAP-Elites (cited by Codex). https://arxiv.org/abs/1504.04909

Possible gap: the searches found online level generation, but nothing on seamless top-down shooters that replan unseen space and compare search algorithms. A few searches do not prove nobody has done it.
