# Below the Bell: systems and code map

[Player guide](README.md) · [Study and reproduction](research-reproduction.md) · [Design record](../../design/game-brief.md)

Below the Bell runs a fixed-step TypeScript simulation in a React/Vite app and draws its world with Canvas 2D. Its current free-play rules and older research rules use different options.

## From input to the next room

1. [StripPlay.tsx](../../src/crawler/StripPlay.tsx) handles controls, menus, settings and the frame loop. [descent.ts](../../src/crawler/descent.ts) handles the lobby, equipment and entry gate.
2. [strip.ts](../../src/crawler/strip.ts) streams the northbound rooms and closes combat windows on clear in gated mode. [simulation.ts](../../src/crawler/simulation.ts) steps actor state; [combat.ts](../../src/crawler/combat.ts) resolves damage, projectiles and hazards. [arsenal.ts](../../src/crawler/arsenal.ts) handles weapon-specific input and attacks.
3. [enemies.ts](../../src/crawler/enemies.ts), [bosses.ts](../../src/crawler/bosses.ts) and [traps.ts](../../src/crawler/traps.ts) own action phases and hazards. Attack windups, releases and recovery are simulation states, not inferred from sprite frames. [forgePath.ts](../../src/crawler/forgePath.ts) and [relicCatalog.ts](../../src/crawler/relicCatalog.ts) define progression choices; [meta.ts](../../src/crawler/meta.ts) handles between-run progression.
4. [profile.ts](../../src/crawler/profile.ts) records signals such as firing range, cover and dodging, and folds each completed fight into a running profile. [onlineFit.ts](../../src/crawler/onlineFit.ts) adjusts only a per-player scale and bias on the fixed loss predictor.
5. [stripPlanning.ts](../../src/crawler/stripPlanning.ts) snapshots the profile and commits rooms ahead of the player. The first three chunks are committed at the opening; in the gated strip, the close of chunk `w` supplies evidence for `w+3`, not for the encounter that just finished. [planning.worker.ts](../../src/crawler/planning.worker.ts) runs lookahead off the UI thread.
6. [planner.ts](../../src/crawler/planner.ts) starts from legal candidate rooms and uses seeded hill climbing in the adaptive encounter path. It evaluates predicted health loss against target, room repetition, weapon openings, and, depending on mode, habit counters and reward choices. [stripLayouts.ts](../../src/crawler/stripLayouts.ts) and [rooms.ts](../../src/crawler/rooms.ts) handle layouts and dressing. Boss minimax in [champion.ts](../../src/crawler/champion.ts) is separate from encounter planning.
7. [render.ts](../../src/crawler/render.ts) reads simulation state and draws it. [roomLighting.ts](../../src/crawler/roomLighting.ts), [roomScenography.ts](../../src/crawler/roomScenography.ts), and [vfx](../../src/crawler/vfx/) handle visual presentation. Keep presentation out of simulation RNG and collision. [adaptationCue.ts](../../src/crawler/adaptationCue.ts) translates supported committed changes into short player-facing cues.

## Browser entry and frame loop

[main.tsx](../../src/main.tsx) mounts [Crawler.tsx](../../src/crawler/Crawler.tsx), which reads the URL and hands control to [StripPlay.tsx](../../src/crawler/StripPlay.tsx). Plain localhost uses seed `171` and opens free play. `?gallery` opens the sprite gallery in development. Explicit participant links and the study menu select controlled session options. The older discrete Room component still lives in `Crawler.tsx`.

1. The browser collects held keys and buttons, queued taps, and the pointer position. On `requestAnimationFrame`, the loop adds elapsed time to an accumulator, capping a single frame contribution at 0.1 seconds.
2. Every `1/60` second of accumulated time, the loop builds an input snapshot. In the dungeon it projects the pointer into world space using the current snapped camera. Held inputs persist across steps. One-shot inputs are consumed by the first step that sees them. The loop calls `stepDescent` in the lobby or the strip controller in the dungeon.
3. `stepStrip` handles room entry, gates, streaming demand, and the fight lifecycle around the actor step. Actor systems update health, attacks, collisions, hazards, and combat events. The strip owns the world and committed geometry. The controller owns profile snapshots, outstanding jobs, and replay recording.
4. The UI collects events from every simulated step, hands the accumulated events to the renderer and feedback handlers, and paints the canvas once per animation frame. HUD refreshes are throttled to roughly 80 ms during the run. Focus loss clears held input and timing debt, and can pause gameplay according to preferences. Presentation uses its own timing and randomness, leaving collision, game state, and simulation RNG under simulation ownership.

A browser frame can contain zero or several simulation steps. An attack windup advances on steps, so changing a sprite frame or effect lifetime cannot change when the hit occurs. [Input and frame loop](../../src/crawler/StripPlay.tsx) · [Fixed-step simulation](../../src/crawler/simulation.ts) · [World stepping](../../src/crawler/strip.ts)

## Worker planning and fallback

[StripPlay.tsx](../../src/crawler/StripPlay.tsx) starts a Vite module worker via `new URL('./planning.worker.ts', import.meta.url)`. In the Descent it can prepare the opening for the equipped weapon. A ticket and signature let the UI discard a stale opening after an equipment change. At the lobby gate, free play waits for a matching result or a five-second timeout. If the worker cannot supply one in time, synchronous preparation supplies the first three commits. Explicit study sessions do not use the lobby preparation worker.

Lookahead sends a snapshot to [planning.worker.ts](../../src/crawler/planning.worker.ts), which returns a serializable commit. [stripPlanning.ts](../../src/crawler/stripPlanning.ts) matches the reply to the pending request key, revision, and chunk index before use. Those checks are for job identity, not a second room-legality pass. Duplicate, stale, or disposed replies cannot install a room. If a usable reply is late, the game keeps stepping and the north cap stays solid until that chunk can be committed. The controller keeps the original job snapshot while it waits. If the worker is unavailable or fails, local planning keeps the run playable. A browser fallback can use simpler geometry shaping to avoid spending the layout search budget on the UI thread. A headless caller configured without a worker can run search synchronously.

The controller installs commits after a simulation step and records when they arrived. Closing gated chunk `w` can inform `w+3`. Chunks already committed keep their geometry and spawn plan. The gated strip retires old closed chunks more than two behind the furthest room and retains at most 64 recent combat windows; immutable does not mean stored forever. The replay uses recorded commits and timing, so its result does not depend on a worker's speed. [Director and worked example](encounter-director.md) · [Development and replays](development.md)

For the ready, late, failed, and retired-worker cases, use the [verification matrix](verification-matrix.md). The [archive guide](archive-guide.md) explains which older descriptions apply to a different runtime.

Continue with [rooms and hazards](rooms.md), [combat](combat.md), [progression](progression.md), or [presentation and assets](presentation.md).
