---
status: reverse-documented
source: src/crawler/
date: 2026-12-05
---
# Game Brief: Below the Bell

> **Reverse-documented from implementation** by `/reverse-document` from `src/crawler/`
> on 2026-12-05, at commit `5128c65`. It records what the code does; intent marked
> `INTENT UNKNOWN` was inferred, not confirmed by the author. Where this document and
> the code disagree, do not assume the document is the requirement.

## In your words
i also want to add to the goals to change the frontend to be a proper game and not this current layout, maybe we can assign this work to codex cli; in which i need proper game animations and assets; still 2d or 2d in essence

**Pitch:** A dungeon shooter that learns how you play, counters it, and always leaves you an opening.

**Genre:** Top-down roguelike dungeon shooter *(inferred (strong))*

**Controls:** WASD move, mouse aim, hold left button to fire, Space dodge, E interact, Q item, Esc pause.

**Question:** Is this genre more fun and more challenging when a seamless dungeon adapts to the player?

**Hooks:** The dungeon learns you.

## Look and references
- Look: A proper game screen rather than the current page layout, with real game animations and assets. Flooded stonework and bell machinery under a fictional Philippine riverside town; distinct silhouettes and telegraphs.
- References: INTENT UNKNOWN: none confirmed.
- View: 2D, or 2D in essence · Camera: overhead, scrolling north in seamless mode.

## First minute
You start the descent with the Echo Bell and walk north through open gates. Enemies patrol, sleep or ambush, and the water starts rising behind you after 4 seconds. *(inferred (strong))*

## Challenge
Enemies appear from the first chunk. Death ends the run. A room-mode run scales health, damage and speed with depth; seamless mode stays at depth 1.

## Core loop
- Push forward and fight, sneak past or retreat.
- Take a shrine offering (perk, item or heart, plus healing).
- The planner builds unseen space against your habits, leaving an opening.

## Goal & fail state
Seamless: reach the bell chamber (chunk 23) and kill the keeper. HP at 0 ends the run. Water drains HP but never below 1.

## Features
- [x] Seamless 24-chunk strip; seen chunks never change
- [x] Planner that counters weapon and habits, with dungeon memory
- [x] Rising tide, living encounters, shrine, keeper
- [ ] Own playtest accepts seamless over rooms
- [x] Planner never crashes at minimum budget
- [ ] Proper game frontend with animations and 2D assets
- [ ] Weapon choice in seamless mode (it equips Echo only)
- [ ] Lance, Mortar and Chakram near difficulty targets
- [ ] Find a search algorithm that beats rule directors in play

## Keep

## Avoid
- Copying Soul Knight's room-by-room flow.
- The current page-like layout.

## Out of scope
- INTENT UNKNOWN: not stated. Room mode (depth loop, 3 bosses, shard upgrades) stays in the code as the earlier version.

## Build order
1. Fix the planner crash.
2. Playtest seamless mode.
3. Rebuild the frontend: layout, animations, assets.
4. Add weapon choice; tune the three heavy weapons.
5. Blind playtests, then choose the paper topic.

---
**Kill condition:** You do not prefer seamless mode to rooms *(inferred (strong))*

**Who it's for / what they feel:** INTENT UNKNOWN

**Games you love / don't:** Don't want a copy of Soul Knight's flow.
