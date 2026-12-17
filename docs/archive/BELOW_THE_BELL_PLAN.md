# Below the Bell

## Build the first descent

Open directly in the Lantern Landing, a dry stone courtyard beneath a fictional Philippine riverside town. The player can move immediately. Three weapons hang beside a practice bell. Take one, try it against the bell, then walk through the arch. Crossing the threshold commits the choice. **The first combat room is planned from the selected weapon before the player has fought a single enemy.**

Build this whole journey as the first playable version: landing → weapon choice → generated combat room → fixed shrine → generated approach → fixed bell chamber → champion → return to the landing. Start with few room pieces and short fights. Use actual SA for the generated spaces and a small minimax decision for the champion from the first complete version. Once that journey works, expand each generated stretch to the three-room horizon described below. Every implementation step should end with something that can be played or replayed.

**Game identity.** An overhead, real-time dungeon shooter. The player explores, fires, dodges, finds perks, and learns to read enemy formations. A faction stationed below the town has enough resources to challenge a strong build, but investing in one counter leaves an opening elsewhere. Use original rooms, silhouettes, weapons, and sound. The flooded stonework and bell machinery give the dungeon its identity. Water in the first build is scenery or an authored obstacle.

**Research question.** At an equal threat budget, can build-aware simulated annealing plan encounters whose observed difficulty tracks an intended floor rhythm more accurately than a performance-based rules director? A second comparison asks how much of any gain comes from search after both directors receive the same build information.

## A run from the player's side

1. **Choose a weapon in the world.** Walk up to a rack, preview its firing pattern, equip it, and leave when ready. Testing a weapon in the courtyard has no effect on the combat profile. Switching before departure updates the prospective first room.
2. **Read a room on entry.** Frame the entrance, first opponents, cover, and at least one open movement lane. Enemies reveal themselves before their first damaging action. Close combat doors only once the player is fully inside.
3. **Fight, gather, choose.** Move with WASD, aim with the pointer, hold to fire, use Space to dodge and E to interact. Give every weapon unlimited basic shots with its own recovery cadence. A small HUD shows health, dodge readiness, and the equipped weapon and perk. Defeating the final wave releases the doors and reveals the planned reward or route choice.
4. **Let the player read the fork.** Doorway silhouettes hint at the room type or reward. A visible preview commits that part of the plan. An enemy already seen stays where the player saw it.
5. **Visit the fixed shrine.** Let the player select one of two visible perks and receive a fixed amount of healing. Record the choice, then generate the next stretch using that build and the player's observed habits. A fresh perk should get a chance to work.
6. **Face the champion.** The bell chamber has recognizable pillars, entrances and safe sightlines. The champion watches the visible situation, telegraphs an action, commits, then recovers. Beating it rings the bell and opens the return stair. Death offers restart at the landing. Research replay can separately restore a saved seed.

### The starting arsenal

| Weapon | What the player feels | What it tells the planner at the start | Example first-room response |
|---|---|---|---|
| Echo Bell | A slow projectile rebounds once off a wall. Angled shots reach around cover. | Strong indirect fire, limited sustained pressure in open space. | Choose an L-shaped room with one useful bank shot and one opponent approaching by a side opening. |
| Reed Repeater | Quick straight shots reward tracking enemies while circling. | Strong sustained fire down open lanes. | Choose an oval room with a central obstacle and stagger opponents from two directions. Leave a break in the approach. |
| Shell Fan | A wide, short-range burst rewards getting close and escaping during recovery. | Strong against clustered targets, limited reach. | Choose a split market aisle. Put a pair within burst range and a bell-caster across a clearly marked gap in the stalls. |

These examples are test cases for a correct planner. Encode weapon traits and room affordances so SA can discover several appropriate openings for each weapon. Use the same opening budget and low difficulty target for all three. A first-room response should offer one satisfying use of the starter and one reason to move. The choice should change geometry, formation, or timing even when total enemy cost stays the same. A weapon is a starting assumption about capability. Observed play gradually establishes whether this particular player leans on that capability.

### An encounter worth shipping

An Echo Bell player repeatedly banks shots from behind a pillar. In the approach to the shrine, a Shell Warden holds the far end of an aisle while a Mudskipper circles the near end. Both are visible before they attack. The obvious bank shot is under pressure. The player steps into the open, draws the Mudskipper across the aisle, and hits both enemies with the rebound. That is a successful counter even if the player takes zero damage. Score difficulty across many encounters and treat creative individual wins as desirable.

## Fixed places and dynamic space

| Layer | Author once | Decide for each descent |
|---|---|---|
| Landmarks | Landing and practice bell, Tide Shrine, bell chamber and return stair. Each has a recognizable footprint and purpose. | The route and combat leading to each landmark. The shrine’s pair of rewards comes from the planner's legal perk pool. |
| Connecting rooms | A small kit of socket-compatible room shells, wall and cover stamps, entrances, enemy spawn pads, reward sockets and encounter rules. | SA selects shells, orientation, links, branch placement, cover arrangement, encounter composition, entry waves, and reward options. Seeded decoration fills the selected rooms. |
| Combat | Movement, collision, enemy costs, projectile behavior, attack cues and recovery windows. | SA assigns ordinary squads before entry. Minimax selects champion actions during combat. |

For the full floor, give each stretch three combat slots along a traversed path. Allow a straight chain or a fork with two alternative middle rooms that reconnect at the last slot. A player visits exactly three rooms either way. The planner can choose the branch structure; the anchors stay recognizable. Charge the threat budget per traversable path. Give both alternative middle rooms the same cost so choosing a branch cannot accidentally double the remaining threat allowance.

Build from compatible pieces rather than requiring arbitrary geometry to work. In every candidate, check door alignment, free player-width passage between entry and exits, clearance around spawns, and reachable reward sockets. Reject a disconnected fork, an enemy isolated behind a sealed door, or an entry threatened before its warning cue. After a fight, replan only unseen, unpromised content using the unspent budget. Once a room or doorway promise is visible, freeze it. Preserve visited rooms if the player walks back through them.

## Combat vocabulary and progression

Start with a Mudskipper that crouches before lunging, a Shell Warden with a frontal guard and exposed side, and a Bell-Caster that marks a lane before firing. These three roles support direct pressure, cover and displacement. Give each a distinct silhouette, anticipation sound and ground cue. Keep ordinary behaviors authored and consistent so the player can recognize why a combination is dangerous.

Start the perk pool with Second Echo (one additional rebound), Quick Recovery (shorter post-shot recovery), and Wake Step (a brief pulse at the end of a dodge). Define stacking limits and legal compatibility in data. Show the effect before selection. SA may position or offer a perk. Only the player equips it. At a fork, reveal enough about each offer to make both routes deliberate choices.

Use max health and a visible dodge cooldown. Estimate player capability using equipped traits and completed-room summaries: distance maintained from enemies, share of attacks made from cover, dodge frequency, clear time, and gross health lost. Start with weapon traits alone; blend in measured habits over the first few completed rooms. Normalize cover use by opportunities to use cover. Mark unavailable observations as missing. A room with no cover supplies no evidence about cover preference. Store damage and healing separately.

## Simulated annealing — plan a playable stretch

**Why SA.** Moving a defender out of the first room can initially worsen the plan. Moving a flanker into the later room may then create a useful pairing while restoring the target pacing. SA explores combinations of such discrete changes under a shared budget. Only SA and minimax are proposed as gameplay search algorithms.

**Inputs.** World seed, weapon and perk traits, recent room summaries, revealed commitments, legal content kit, remaining threat points, and per-slot difficulty targets. Example pilot values are a three-room budget of 12, enemy costs of 1/2/3, and intended health-loss fractions of 0.10/0.20/0.30. Tune all values on development floors. Give each starter the same starting resources. Between stretches, allow budget changes in small bounded increments based on build capability and performance. In research comparisons supply the same budget to every condition for a matched case.

**State.** One candidate is the graph of remaining rooms plus per-room shell, orientation, cover, squads, wave timing and rewards. Start from a seeded legal plan. Keep a catalog of legal low-pressure fallback plans for each path length and remaining budget. Freeze chosen perks, visited rooms and revealed door hints.

**Moves.** Rotate or replace a compatible shell, swap equal-cost enemies or their pads, shift an enemy between two unseen rooms, move a wave within an allowed timing window, change a branch, or swap compatible reward offers. A branch change must pass the per-path budget check. Reserve enough budget for later rooms. Reject proposals that break commitments or invalidate any route.

**Predict pressure cheaply.** For each room, derive active enemy cost, threat arriving together, lane coverage, available cover, weapon range advantage, and overlap between the chosen enemy roles and the observed tactic. Fit or calibrate a small lookup table or weighted formula on development play traces to predict fractional health loss. Publish its coefficients and feature definitions. Use estimates from this predictor during search and measure the actual game afterward. Also score future reward branches using plausible legal choices; recompute after the player takes a perk.

**Example objective.** On each possible path, compute the mean absolute difference between predicted loss and the target sequence. Use the mean path error plus a penalty for the worst path, repeated squads and burying every useful opening for the equipped weapon. Put penalties on comparable 0–1 scales. A starting score to minimize is mean error + 0.5 × worst-path error + 0.15 × repetition + 0.15 × fraction of rooms lacking a useful weapon opportunity. Fix the weights before held-out tests. Geometry, committed content, budget and spawn safety are hard constraints. Prefer lower energy only among legal plans.

```text
current = legal_seed_plan(problem)
best = copy(current)
for step in 0 .. K-1:
    trial = change_one_part(current, proposal_rng)
    if violates_constraints(trial): continue
    delta = energy(trial) - energy(current)
    T = T_start * (T_end / T_start) ** (step / (K - 1))
    if delta <= 0 or acceptance_rng.uniform() < exp(-delta / T):
        current = trial
    if energy(current) < energy(best): best = copy(current)
return best
```

Pilot with K = 500 proposals and positive endpoints. Calibrate the starting temperature from typical positive score changes on development cases; target an initial uphill acceptance probability near one half for a typical such change. Use a much lower ending temperature. Record seed, proposal budget, legal-proposal rate, best score and wall time. Run off the render loop. A request carries the run ID and plan revision. Discard a result from an earlier weapon choice, shrine choice, restart or plan revision. Fixed-step offline runs must replay exactly. If an interactive request misses its latency budget, use its verified fallback and log that fact.

## Minimax — make the champion commit to a readable choice

The Bell Keeper has three signature actions: a marked radial pulse, a shielded approach, and a charge down a marked lane. Choose only at authored decision points such as the end of recovery. Each action spends its normal cooldown and has visible windup, active and recovery phases. Player controls remain live throughout.

Capture a snapshot of distance, cover, current projectiles, health, cooldowns and line of sight. For each legal champion action, simulate a short fixed horizon against plausible player replies such as strafe left, strafe right, hold cover, or dodge through an opening. Model both actors moving during the same interval. Remove replies that require an unavailable dodge or pass through a wall. The champion knows the visible world state and never reads future player inputs.

```text
for each legal champion action a:
    outcomes = []
    for each legal player reply r:
        end = simulate_commitment(snapshot, a, r)
        outcomes.append(champion_value(end))
    guaranteed_value[a] = min(outcomes)
choose legal a with highest guaranteed_value; telegraph, commit, recover
```

Normalize the value terms. Reward damage dealt and a favorable position; penalize damage taken, exposure in recovery, and predictable repetition. Always provide a legal hold/reposition option for both actors. Fixed ordering or a separate seeded stream resolves ties. This is a small adversarial model of a telegraphed exchange. Its limit is the reply catalog. A clever player can deliberately do something the champion failed to anticipate.

Regression fixture: suppose a charge scores +6 against standing and −4 against dodging; a pulse scores +2 and +1. With both replies available minimax chooses the pulse (worst case +1). If the dodge is unavailable and standing is the only legal reply, it chooses the charge. Verify both branches, the warning cue, and commitment even when the player surprises it.

## Implementation in the existing project

The inspected checkout has a React/TypeScript/Vite entry point, a Bun lockfile, Three.js, an existing worker client and High Ground scenes. The README still describes a Python flood game. Build through the active browser entry in `src/main.tsx` / `src/App.tsx`. Introduce the crawler as a coherent game module. Inspect existing seed, sound, input and worker utilities for actual compatibility. The older flood model and Architect plan are historical context.

| Part | Implementation choice |
|---|---|
| Rendering and controls | Canvas 2D for the overhead room, pixel sprites, readable projectile lanes and warning shapes. React handles menus and the HUD. Use the existing [Vite](https://github.com/vitejs/vite) dev and build scripts. |
| Simulation | Fixed-step TypeScript movement, circle/rectangle collision, wall segments for ricochets and swept projectile hits. Draw interpolated positions separately. Use the same simulation for live play, replay, headless tests and minimax rollouts. |
| Content and planning | Define weapons, perks, templates, enemy costs and champion actions in versioned data. Implement a pure floor-planning function and pure champion decision function. Keep separate random streams for floor planning, combat, loot and decoration. |
| Run state | Own the current anchor, visited graph, equipped items, remaining path budget, combat snapshots, and pending plan revision in a single run controller. Commit rewards once. Cancel outstanding jobs on restart. |
| Browser verification | Use [Playwright](https://github.com/microsoft/playwright) for start → select → leave → fight → choose perk → champion → restart. Expose a test-only readout of weapon ID, seed, committed plan hash and room ID so checks can verify actual state as well as pixels. |

The selected stack covers the design. Three.js is already in the older app and can stay available there. Canvas 2D covers the crawler's rendering and collision needs with fewer dependencies. Asset optimization, language-model inference and cinematic postprocessing add no capability required by these game or research checks.

## Experiment — does it beat an adaptive baseline?

Implement all conditions behind the same floor-director interface. Use the same game rules, content, budgets, fair-spawn validation and champion policy. Use an authored, playable scaffold for each condition and let each director choose legal content. Where the comparison is specifically about encounters, lock room geometries and reward schedules across conditions. Then run a second end-to-end comparison with layout and reward placement enabled and label it separately.

| Condition | Decision policy | What the comparison answers |
|---|---|---|
| A. Performance rules | Pick an easy, medium or hard encounter from a seeded legal catalog using recent gross health loss and clear time. Begin in a neutral opening band; still obey global weapon compatibility. Tune thresholds on development cases. | Does the proposal improve on an adaptive director? This is a local adaptation of the published approach in Impact Trial: Hyperchaos. |
| B. Build-aware rules | Give the rules the same weapon traits, habit summary, targets, three-room horizon and costs as SA. Allocate a budget to each room, then select compatible templates and roles using a documented lookup table. | B versus A estimates the benefit of the added information and rule changes. |
| C. Build-aware SA | Begin with B's valid floor plan and let SA search legal rearrangements with the same information, horizon and total budget. | C versus B measures the added value of the search over a competent build-aware starting plan. |

The production first room is C. A is an experiment condition. When testing known weapons at entry, A can use the same compatibility filter yet ignore tactical weapon traits when choosing between eligible openings. Freeze band thresholds, lookup table, predictor, temperatures, target sequence and budgets before the evaluation. Retain the champion policy in all three conditions. Keep its chamber outside the primary floor metric.

**Primary measure.** For a room entered with positive health, record gross damage before healing, divided by entry health. Collect healing at room boundaries in the benchmark, so the loss is bounded by 1; lethal damage counts as 1. If a room's target is 0.20 and the player loses 0.35, its absolute error is 0.15. Average error over matched rooms and report percentage points. Score from played outcomes independently of the predictor used by SA.

**Early death and survivorship.** Run a controlled room test from identical saved entry states for every scheduled slot, including slots a naturally playing character might never reach. This is the primary difficulty-targeting benchmark. Separately play continuous floors and report completion, death location, and visited-room error with its denominator. A method cannot improve its primary average by removing difficult later rooms from observation.

**Test design.** Use separate development and held-out seed sets. Example starter matrix: 24 held-out floor seeds × 3 weapons × 3 scripted tactics (mobile, cover-focused, close-range) × 3 directors = 648 matched floor cases across methods, or 216 seed/weapon/tactic groups. Use the same seed, encounter-entry state, actor and content restrictions within a matched comparison. Keep alternate-branch policy fixed for controlled tests and cover both branches with independent reachability tests. Include some held-out variations in tactic parameters. Log controller failures and fallbacks. Report outcomes by weapon as well as overall.

**How to decide.** Report the paired C-minus-B and C-minus-A differences in absolute error, an uncertainty interval resampling whole seeds, completion and death rates, worst weapon subgroup, planner p50/p95 latency, and fallback rate. Record host and workload. Predeclare a practical improvement threshold on the development set (for example five percentage points lower error) and an acceptable completion/latency tradeoff. If C improves only on A, the evidence supports the overall design more strongly than SA specifically. If B performs just as well, report the simpler director's result. Do not use a lower internal SA score as evidence of better gameplay.

**Champion check.** Freeze a set of encounter states and floor plans. Swap only the champion policy between an authored phase-based script and shallow minimax, using identical actions, cooldowns, telegraphs and player controllers. Measure vulnerability to a repeated tactic, survival/win rate by build, attack variety and decision latency. Separately ask human players whether cues were readable, whether a dodge felt possible and whether they understood how to punish a committed action.

**Human playtest.** Counterbalance director order, hide condition labels and rotate equivalent layouts to reduce memorization. Ask about fairness, perceived adaptation and enjoyment separately. Record an example of a player recognizing and exploiting a counter. Report participant count and uncertainty. Automated tests establish repeatability and difficulty targeting; conclusions about enjoyment require player evidence.

**Reproducibility.** Export one row per room with run/seed, content version, director, input build and profile, horizon, room slot, enemy budget, selected shell, enemies, predicted loss, target, observed loss, clear/death, timing and fallback flag. Save the committed floor plans and initial snapshots. A second invocation must reconstruct the same fixed-step result. Keep held-out outcomes and raw failures alongside summary tables.

## Builder sequence and acceptance checks

| Sequence | Deliver the whole interaction | Continue when |
|---|---|---|
| First descent | Connect landing, physical rack, generated connector, shrine, generated approach, champion and return. Use a minimal content kit, genuine short SA search and the champion's smallest legal action/reply table. | From the normal entry point, two different starter choices produce explainably different first encounters on a curated seed. Walk, shoot, dodge, win or die, and restart. |
| Dynamic floor | Add three-slot stretches, shells, rotations, forks, cover and budget-preserving moves. Persist every commitment. | Across seeds and starters, all paths connect fixed anchors, every fork obeys its budget, and returning to a room leaves its geometry intact. |
| Adaptation and combat | Record behavior, add the full enemy trio, shrine choices, champion rollout states and visual cues. | A perk affects an unseen room. A late worker reply after a rack switch or restart never overrides the latest plan. A player can bait and punish the champion. |
| Baselines and replay | Implement A/B/C, shared entry snapshots, headless scripts and trace export. Calibrate on development cases. | A recorded loss, a clean clear and a planner fallback independently replay. The report recomputes target error from raw outcomes. |
| Evidence and delivery | Run held-out comparisons, test browser flow and record a playable descent. Update actual launch and experiment instructions to match the implementation. | A clean checkout builds and launches into the landing, reproduces one named comparison and explains an observed win, tie or failure without reading the implementation. |

Also test a tiny floor by enumerating all legal arrangements as a verification fixture: the scorer identifies the known optimum and SA never returns an impossible better score. Test room-one counterfactuals over multiple seeds to check variation within a weapon and meaningful differences across weapons. Check projectile-wall corners, dodge cooldown, pause/resume, duplicate clear events, deaths during a reinforcement, hidden-tab resume, keyboard focus and reduced flashing. Verify the UI shows the weapon and its preview before locking the choice. If scope tightens, reduce the number of shells and perks first. Preserve the full playable descent, both core algorithms, and the matched baseline comparisons.

## Research and implementation references

- Manuel Bacallado, *Design and Evaluation of a Dynamic Difficulty Adjustment System in a High-Intensity Arcade Game*. The Hyperchaos rules use player-performance telemetry to adapt waves. Cite this as the inspiration for A and document exactly how the local baseline differs. [Proceedings, paper starting on p. 119](https://secivi.org/cev/actas/actas_cev_26.pdf#page=119)
- Valve, *The AI Systems of Left 4 Dead*. Reference for pacing threat and providing recovery between pressure peaks. [Developer presentation](https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
- *Two-step Constructive Approaches for Dungeon Generation*. Reference for controlling the distinction between layout and encounter furnishing when evaluating generators. [Research paper](https://arxiv.org/abs/1906.04660)
- Edgar demonstrates the use of simulated annealing with authored room templates and a connection graph. The proposed planner also chooses encounters and spending across rooms. [Edgar project](https://github.com/OndrejNepozitek/Edgar-DotNet)
- Churchill, Saffidine and Buro, *Fast Heuristic Search for RTS Game Combat Scenarios*. Reference for bounded adversarial lookahead with actions that take time. The champion's two-ply telegraph/reply model is a project-specific simplification. [Authors' paper](https://davechurchill.ca/publications/pdf/aiide12-combat.pdf)
