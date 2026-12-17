# Adaptation study: does the dungeon learn the player and punish the habit?

Status: approved by the author on 2026-12-06. Main experiment for the paper. It replaces story 006 as the headline; the earlier search-versus-rules comparison (`research/results/strip-directors.md`) stays as a secondary finding.

## Claim to test

A director that learns the player's habits and builds rooms against them makes those habits cost more than a director that does not, adapts when the habit changes, and still leaves an opening.

## The algorithm (decided 2026-12-06, by design argument, not by tournament)

Two algorithms, both from the course list: **hill climbing** for the adaptive encounter planner and **minimax** for the boss.

- One encounter plan holds every decision for the next rooms: enemy kinds and count (budget), positions, entry side, wave timing, approach (chase, flank, hold, ambush), cover and layout, and the power-up offers.
- One seeded hill climber edits any part of that plan (started from the rules plan) against one objective: difficulty (the predictor's distance from the target loss) + habit pressure (share of the room that counters the habits in the profile) + fairness (an opening in every room, no repeated rooms).
- The profile is data for the objective, not an algorithm. The exact budgeted selection is only the starting plan. Annealing, genetic, PSO and MAP-Elites are not used: earlier dev-seed results showed no accuracy gain from them (research/results/strip-directors.md), and PSO and crossover fit discrete rooms poorly.
- Minimax chooses boss attacks.

## Arms (ablations of the one objective)

All arms get the same enemy budget per room, so only the plan differs, not the total difficulty. Adaptive budget is off in every arm.

| Arm | Profile | Counter and habit terms | Search |
| --- | --- | --- | --- |
| `static` | empty | off | none (starting plan only) |
| `learn` | live | on | none (starting plan only) |
| `full` | live | on | hill climbing (the featured planner) |
| `mismatch` | live | on, but aimed at a different habit than the detected one (fixed seeded derangement) | none (starting plan only) |

`full` minus `learn` shows what search adds. `learn` minus `mismatch` shows the effect is specific to the right habit. Movement (approach and entry side) is part of the plan in `full`; once it is built, an extra arm `fullNoMoves` (hill climbing with approach and entry side frozen) shows what movement adds.

## Players

Scripted bots with one clear habit each. The true habit of a bot is the tactic it was written to use.

| Bot | True habit (tactic) |
| --- | --- |
| `close` | `close` |
| `mobile` | `sustain` (fires continuously while moving; amended 2026-12-06 before the pilot, a probe showed the profile reads this bot as sustain, not far) |
| `dodgy` | `dodge` |
| `switch` | `sustain` (the `mobile` bot) for fight rooms 1-4, then `dodge` (the `dodgy` bot) |

The cover-camping bot is dropped (amended 2026-12-06 before the pilot): at the default setting it dies in the first rooms on every weapon, and a setting that lets it survive (mostly firing) is no longer read as cover by the profile. That is reported as a finding, and cover is not tested. Weapons: Echo, Reed Repeater and Shell Fan only (the three weapons whose difficulty is calibrated). Seeds: development seeds 1001-1024 for the pilot. One confirmation run on the held-out strip seeds 3001-3024, once, after the plan and the code are frozen.

Runs are 8 rooms (10 for the `switch` bot so that there are rooms after the switch). Fight rooms only count toward the measures; shrine and boss rooms are excluded.

## Measures (fixed before running)

- **M0 detection.** After room 3, the bot's true habit is among the profile's top two habits (`relevantTactics`, the two the planner counters). Reported as a rate per bot, among runs that reach room 3 (the share of runs that reach it is reported next to it). Bar: at least 80% over the habit bots. *Amended 2026-12-06 before any pilot run: the first rule (top one) was dropped after a single smoke run showed a constant-fire bot is read as `sustain` ahead of its range habit, which is what the profile should say about a bot that never stops firing; the planner counters two habits, so top two is the measure of what the director acts on.*
- **M1 punishment.** Mean loss fraction over fight rooms 4 to 8, `learn` minus `static`, paired by (weapon, bot, seed). Positive means the habit costs more. Bar: at least +0.03 with the paired 95% bootstrap interval above zero. Also reported for `full` (and `fullNoMoves` once it exists).
- **M2 specificity.** The same rooms, `learn` minus `mismatch`, and `full` minus `mismatch`. Bar: at least +0.03 with the interval above zero.
- **M3 adaptation speed.** For the `switch` bot only. Counter share against the new habit per room is the share of the room's enemy budget that counters the bot's current true habit. The adaptation time is the number of rooms after the switch until that share reaches 0.5 or more and stays there. Bar: 2 rooms or fewer.
- **M4 fairness guard.** Every fight room has an opening for the weapon (`hasOpening`), and the death rate of `learn` is no more than 10 points above `static`.
- Secondary: mean absolute error to the target loss (as in the earlier study), planner p95 time, and encounter variety.

## Verdict rule

The claim is supported only if M0, M1, M2, M3 and M4 all meet their bars for the `full` arm (and the report also states them for `learn`). Each arm is judged separately and the report states which bars each arm met and which it missed. If a bar is missed, the paper says so.

## Limits to state in the paper

- Bots, not people. A small blind human test is the follow-up.
- Bots have fixed habits, so a bot that is easy to detect may flatter the learner.
- Development seeds for tuning; held-out seeds once for confirmation.
- Loss fraction is a health-loss measure, not a measure of fun.

## Shard schema (runner output, one JSON array per shard)

Each row is one run: `{ arm, weapon, bot, seed, trueHabit, detectedHabit, loss4to8, roomsClosed, died, allOpenings, counterShareByRoom, switchRoom, adaptRooms, plannerP95Ms }`.

- `arm`: `static`, `learn`, `full`, `fullNoMoves` or `mismatch`.
- `trueHabit`: the tactic the bot uses (for `switch`, the habit in the first four rooms).
- `detectedHabits`: array of the top two profile tactics (`relevantTactics`) after room 3, or `null` if the run ended earlier. M0 is `detectedHabits` includes `trueHabit`.
- `reachedRoom3`: true if the run closed at least 3 fight rooms.
- `loss4to8`: mean loss fraction over closed fight rooms 4 to 8, or `null` if none.
- `allOpenings`: true if every planned fight room had an opening.
- `counterShareByRoom`: per fight room, the share of its budget that counters the bot's current true habit.
- `switchRoom`: the fight-room index at which the `switch` bot changes habit, else `null`.
- `adaptRooms`: rooms after the switch until the counter share reaches 0.5 and stays, or `null` if it never does.
- `plannerP95Ms`: p95 planning time per room.

## Exploratory coordination test for the renewed live kit

The existing study arms above retain their original content. In the renewed live kit, the search chooses individual enemies and their approaches. At runtime, compatible roles can share positions. A shield can move into the line between a ranged ally and the player. Multiple melee enemies spread wider around the player when facing an area weapon. The live attack budget still limits simultaneous attack commitments.

For the exploratory comparison, hold seed, roster, arena, attack budget and player inputs constant and switch coordination on or off. Measure time ranged enemies spend screened, viable attacks by role, spacing and peak attack weight. A second paired comparison can vary the player's weapon or observed habit while holding the fixture constant to isolate specificity. Report the resulting movement and attack effects separately from the original learning measures.

In the development seed 1001 fixture, the same Warden and Harrier screened the Harrier for 3.35 seconds of a 12-second approach with coordination and zero seconds without it. Harrier projectiles stayed at seven and peak attack weight stayed at one. In the lateral fixture, screening rose from 0.42 to 1.57 seconds with twelve projectiles and the same peak weight. In the Clay Floodpot spacing fixture, coordinated melee were 339 pixels apart after two seconds, compared with 229 pixels in the independent run. These are controlled observations from one seed and an invulnerable scripted player. The results measure behavior, with human difficulty and perceived fairness still unmeasured.
