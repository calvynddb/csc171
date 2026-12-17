# First seamless strip prototype

Build a separate `?mode=strip` entry point. Keep the default crawler, its `step(game, input)` API, the experiment runner, and version 1 room replays on their current path. Share the fixed-step combat implementation. Give the strip its own progression, planning coordinator, and replay format.

I recommend a **finite northbound strip of 24 combat chunks at depth 1**. Start at the first shell’s `ENTRY` with the Echo Bell, 100 HP, and an empty profile. The player can fight, bypass enemies, and backtrack to the start. Reaching the north marker in chunk 23 finishes the run, even with enemies alive. These are prototype design choices. A finite strip lets the first implementation retain every visited shell and support retreat without building a streaming save system. The 3–5 minute descent in `PIVOT_PLAN.md` is a playtest criterion. A player who runs past everything can finish sooner.

I made no file edits. On the current checkout, **111 tests passed** and **`npm run lint` passed**. I did not run `npm run build` because Vite writes `dist/`. All source references below are relative to `src/crawler/` unless otherwise indicated.

## 1. Fixed-arena inventory

| Concern | Current source | What the implementation must account for |
|---|---|---|
| Shell coordinates and planner legality | `planner.ts:7–22,63–106,136–150,161–176,275–295` | `800 × 448`, `ENTRY=(400,386)`, `EXIT=(400,42)`, cover, pads, entry distance, opening checks, and the reachability grid are shell-local. Keep planner inputs and outputs in this space. Its flood fill proves reachability between interior points. It does not prove that an actor can cross the join between two shells. |
| Planning unit and freeze rules | `planner.ts:11–17,196–206,340–349,366–391,393–428,431–440`; `planning.worker.ts:4–7`; `simulation.ts:75–90` | The planner returns three rooms and shrine offers. Room mode freezes slots based on the current room and door. The worker already accepts `{req}` and returns `{key,plan}`. Preserve that protocol, including the exact reply shape tested at `tests/planner.test.ts:47–65`. |
| Actor bounds and navigation | `geometry.ts:5–10,17–30,61–67,75–96` | Collision implicitly prepends four solid arena edges. Movement calls it on each substep. Waypoint search uses a zero-origin `50 × 28` grid and indexes the start directly. Its straight-line shortcut and LOS inspect the supplied walls. Changing only `WIDTH` or only the movement clamp leaves other paths broken. |
| Bootstrap, landmarks, and resets | `simulation.ts:21–44,54–72,92–106,151–177,184–225` | Start coordinates, racks, practice bell, shrine points, and boss chamber are fixed. Equipping invokes synchronous room planning. Entering a room clears entities, resets combat counters, teleports the player, changes walls, and grants invulnerability. Strip startup must bypass `equipWeapon`, `enterSlot`, and `enterRoom`. |
| Enemy and wave spawn | `simulation.ts:109–149`; `enemies.ts:60–75,198–206,249–261` | One plan, clock, cursor array, living cost, and nine-enemy cap serve the room. Entry spawns use authored positions. Reinforcements use alternate pads. Wave events use the constant `ENTRY`. Swarmling packs and splitting enemies create children through a separate path with its own cap. |
| Movement, aim, and attacks | `simulation.ts:267–319`; `enemies.ts:17–25,30–49,87–104,165–188`; `arsenal.ts:30–41,82–93` | Simulation aim already expects a world point. Player movement, dodge, AI steering, and lunges inherit the fixed collision bounds. Mortar clamps its target against `BOUNDARY` alone. Blink sweeps `BOUNDARY` plus cover, then calls `move`. Preserve the mortar’s ability to lob over interior cover. |
| Projectile, zone, and effect space | `combat.ts:66–95,115–154,157–197,206–244`; `arsenal.ts:109–116` | Ordinary shots sweep `BOUNDARY` plus walls on every segment, including the segment after a rebound. Lobs carry absolute destinations and marks. Returning shots use the owner’s current position. Landing injects a practice-bell target. Zones, hit effects, and events already carry positions. |
| Clear, healing, adaptation, death | `simulation.ts:179–201,228–263,320–347`; `profile.ts:40–51,69–75,107–132`; `arsenal.ts:135–138` | Clearing folds stats, heals, adjusts skill and budget, increments revision, replans, emits `clear`, and unlocks an exit. Boss death also heals. `useExit` tests fixed coordinates. Death writes a room log. Profile collection gates on `room`. Brine Skin uses the identity of `game.live` for its once-per-room charge. |
| Boss-specific arena | `bosses.ts:34–43,53–58,108–117,152–161,193–198,224`; `champion.ts:69–87,316` | Flood columns, boss and choir origins, summon pads, charge sweeps, and champion rollout legality assume one arena. Keep `boss=null` in strip mode. |
| Camera, terrain, and attack warnings | `render.ts:22–34,57–85,94–139,140–201`; `art.ts:177–218,238–251,262–282` | Telegraph lanes stop at `[24,WIDTH-24] × [24,HEIGHT-24]`. The renderer caches one background, draws it at `(0,0)`, and draws an arch each frame. Scenery paints full-width end blocks and closed border strokes independently of collision. Actors, marks, muzzle flashes, and interpolated player positions share the existing origin. |
| Browser input, planning, and room UI | `Crawler.tsx:26–38,86–105,118–134,179–218,239–256,269–306`; `crawler.css:35–37`; `src/main.tsx:3–8` | Pointer events convert CSS coordinates directly to arena coordinates. The loop reuses the last aim while the mouse is stationary. Prefetch is driven by `clear` and shrine use. HUD, restart, route pips, inspection, and persistent rewards assume rooms. The canvas’s `800 × 448` backing size can remain the viewport. |
| Compatibility consumers | `bots.ts:9–41,54–74`; `experiment.ts:17–18,21–82`; `meta.ts:26–41`; `simulation.ts:350–359` | Bots navigate to room landmarks, experiment play switches on `doorOpen` and records `RoomLog`, meta banks clears/deaths, and `stateHash` serializes enumerable game state. Keep these consumers on the room API. Do not attach strip state to games returned by ordinary `createGame()`. |

## 2. World and gameplay contracts

### Coordinates and seams

Number chunks `0…23` from south to north. Chunk `i` has origin `(0,-448*i)`. For any shell-local point, `worldX=localX` and `worldY=localY-448*i`. Determine the player’s chunk with `clamp(floor((448-worldY)/448),0,23)`. Thus `y=1` is chunk 0, `y=0` is chunk 1, and `y=-448` is chunk 2. Use this one convention for movement, activation, camera tests, and backtracking.

Use side walls 24 pixels thick. At each internal join `s=-448*i`, `i=0…22`, make two solid jambs covering `y=[s-24,s+24]`, one spanning `x=[0,352]` and the other `x=[448,800]`. The opening is 96 pixels wide and centered at `x=400`. Emit each join’s geometry once. Put solid end walls at chunk 0’s south edge and chunk 23’s north edge. The finish marker is the final shell’s translated `EXIT`, inside that wall. Finish when a living player comes within 24 pixels of the marker.

Commit each `RoomPlan` as an immutable **local** snapshot. Translate cover and spawn candidates when constructing runtime geometry or spawning. Never add an offset to a planner-owned rectangle, spawn, or `altPads` array in place. A live actor, projectile, lob destination, AI aim point, zone, event, or effect always has **world** coordinates. Generate entity IDs from the existing run-wide `nextId`. Nothing is rebased or renumbered at a seam.

### Activation and retreat

- Chunk 0 activates during bootstrap. Each other chunk activates on the first fixed step in which the player’s center enters it. Committing terrain does not start its encounter. Entry enemies appear with the existing reveal phase.
- Only the player’s current chunk advances its wave clock or admits queued spawns. Other chunks retain their clocks, activation flags, and cursors. Returning resumes them. Already-spawned nearby enemies continue fighting across seams.
- Reuse the three wave trigger rules from `simulation.ts:125–129`. Compute living cost using enemies born in that encounter, including children. Tag their `homeChunk` once and preserve it during pursuit. Cap each encounter at nine living enemies, including parked enemies and children. This prevents nine enemies left behind from emptying every subsequent encounter.
- For entry spawns, try the translated authored position first. Require a clear disk, separation from all live actors, and at least 142 pixels from the player. If unsafe, try translated `altPads` in authored order with the existing 180-pixel reinforcement distance. Reinforcements always use that latter rule. If no pad fits or the cap is full, leave the cursor in place and retry on a later eligible tick. Preserve spawn order and full reveal time.
- Keep enemies in the player’s current spatial chunk or either adjacent spatial chunk in `game.enemies`. Park more distant enemies with their existing ID, HP, position, phase, and timers. Use **actual position** for this decision so a pursuer beside the player stays active regardless of its birthplace. Restore by ascending ID before the next combat update. Remove a parked acolyte’s aura zone and let `updateAura` recreate it on waking. Other shots, marks, zones, and effects continue to expire on world time. Dead enemies never enter parked storage.
- Retain all committed plans and encounter state for the finite run. Drop a chunk’s **rendered background** once it leaves the viewport. Rebuild it from its original local plan and decoration seed on retreat. Release simulation storage on restart or unmount. This gives the prototype a definite upper bound without adding chunk serialization.

### Healing and adaptation

Use forward-distance windows of exactly 448 pixels, measured from starting `ENTRY.y`. Window `k` closes on the first living tick with `player.y <= ENTRY.y - 448*k`, for `k=1,2,…`. Keep a monotonic count. Retreat, standing still, and recrossing a threshold cannot award a second heal or profile update. Combat during retreat still counts in the open window.

Run `recordTick` before closing the window. Use `live.damageTaken / max(1,entryHp)` for observed loss and the plan of chunk `k-1` for the reference target and prediction. Reuse the existing `foldRoom`, skill gain, and budget-bias arithmetic from `simulation.ts:231–242`. Heal 6 HP capped at maximum, start fresh live stats, and capture post-heal HP for the next window. Keep gross damage, healing totals, combat clocks, entity IDs, and cooldowns intact. Distinguish these windows from cleared rooms in data and UI. Death takes precedence over a window reward or finish on the same tick.

Use the existing planner with the updated profile and budget for future requests. Keep depth at 1 throughout so a living enemy’s damage and speed do not change as the player advances. Omit shrines, carry, shops, boss, and room rewards from this prototype.

## 3. File-by-file implementation contract

Use explicit `.ts` imports and `import type` in Node-tested modules. Use literal unions. Add no dependencies.

**`geometry.ts`** — Add `ArenaGeometry { perimeter: Rect[]; solids: Rect[]; bounds: Rect }`. Add optional final `arena?: ArenaGeometry` arguments to `collides`, `move`, and `waypoint`. With the argument absent, preserve current calculations, iteration order, and defaults. With it present, `solids` already includes perimeter and translated cover. Do not prepend `BOUNDARY` again. Keep `wallHit` and `circleHit` unchanged.

For strip navigation, index the 16-pixel grid relative to its world origin and verify the start index is in range. Bound an enemy’s search to its own spatial chunk and the next chunk toward the goal, clipped to committed terrain. If a goal is farther away, first steer toward `(400,seamY ± 32)` on the destination side of the next join. Use the same solids for the direct-path test and grid occupancy. Test a blocked path at negative Y so the direct-path shortcut cannot conceal a broken grid.

**`simulation.ts`, `combat.ts`, `arsenal.ts`, `enemies.ts`** — Add optional `Game.arena?: ArenaGeometry` and `Enemy.homeChunk?: number`. Leave these properties absent in room objects. Extract `stepActors(game: Game, input: Input = {}): boolean` from `simulation.ts:268–319`. It handles input latching through dead-enemy filtering in the current order, returns `false` when no simulation tick advanced, and leaves lethal-HP handling to its caller. The existing `step` calls it and then executes the current room death, wave, clear, boss, and exit code in order.

Pass the optional arena through player movement, enemy steering/lunges, and child placement. Use `arena.solids` for ordinary shot and blink sweeps, `arena.perimeter` for the mortar edge clamp, and the existing defaults for rooms. In a strip game set `game.walls=arena.solids` so existing LOS users see cover and seam jambs. Keep the ordinary room wall list untouched. Extend `spawnEnemy(game,spawn,position?,homeChunk?)`. In the separately constructed swarmling child, inherit the parent’s `homeChunk` and apply the same encounter cap. Factor the common profile/skill/budget calculation and HP restoration out of `finishCombat` without moving room logging, replanning, or events into those helpers.

**New `strip.ts`** — Own strip state and the deterministic lifecycle. The following are the required API boundaries. The recording controller can own the log arrays.

```ts
interface StripChunk {
  index: number
  plan: RoomPlan
  entered: boolean
  encounterTicks: number
  cursors: number[]
  activated: boolean[]
}

interface StripRun {
  game: Game
  chunks: StripChunk[]        // contiguous committed prefix
  parked: Enemy[]
  furthestChunk: number
  windowsClosed: number
  finished: boolean
}

interface StripCommit {
  index: number
  key: string
  plan: RoomPlan              // local coordinates
}

function chunkIndexAt(worldY: number): number
function toWorld(index: number, point: Point): Point
function buildStripArena(chunks: readonly StripChunk[]): ArenaGeometry
function createStrip(seed: number, initial: readonly StripCommit[]): StripRun
function commitChunk(run: StripRun, commit: StripCommit): void
function stepStrip(run: StripRun, input: Input): void
function stripHash(run: StripRun): string
```

Initialize from `createGame(seed)` for the combat state, then assign the starter build directly, set `room='combat'`, `boss=null`, `plan=null`, `doorOpen=false`, and place the player at `ENTRY`. Use `entered` and strip cursors for lifecycle. `commitChunk` accepts only the next contiguous index and never replaces a plan. Rebuild derived geometry only on commit. Cap the **uncommitted** north frontier just outside the committed prefix so even long-range shots cannot enter missing geometry. The temporary cap is always offscreen and is removed when the prefix grows.

For a playing tick, restore eligible enemies, run `stepActors`, handle lethal HP first, reconcile parking, process distance windows, activate/advance the current encounter, then test the finish marker. A paused, dead, or finished run advances none of these systems. Bootstrap admits chunk 0’s entry wave before the first playable frame. Use the translated chunk entry for wave events.

**New `stripPlanning.ts`** — Wrap `planStretch` and `requestKey`. Leave `planner.ts` and `planning.worker.ts` on their existing contracts.

- At startup request a depth-1 stretch with initial build/profile, `revision=0`, `frozen=[null,null,null]`, `adaptiveBudget=true`, and `budgetBias=0`. Commit result slots `0,1,2` to chunks `0,1,2` before accepting input or drawing terrain. A startup loading state is sufficient.
- For subsequent target `j`, build one immutable request with `revision=j`, the run seed/ID, current build/profile snapshot, current bias, and the same remaining fields. Use result slot `j % 3` for this chunk. Discard the two unused rooms and offers. This costs planner work but preserves its public API and scoring.
- Prefetch chunk 3 immediately after bootstrap. For `j >= 4`, prefetch on closing distance window `j-3`, **after** updating the profile. Example: first entry to chunk 1 requires chunk 3. Sixty-two pixels later the first window closes and issues the request for chunk 4, well before first entry to chunk 2.
- On first entry to chunk `i`, commit through `min(23,i+2)` **before any next fixed step or draw**. Do this in the controller immediately after `stepStrip`, including between two fixed steps within one RAF. A worker reply only fills a pending cache. It never directly mutates `StripRun`. On a cache miss or unavailable worker, call `planStretch` on the **same saved request**. A slow worker can cause a hitch but cannot change the selected plan. Do not submit requests beyond 23.
- A pending record contains `{generation,index,key,req}`. Accept replies only from the current worker generation matching the pending request and `plan.key`. Clear consumed records, ignore duplicate/late replies, and terminate the worker on restart/unmount. At most one future target is pending. Returning south never queues replacement work.

**New `stripReplay.ts`** — Add a separate `StripReplay` with `version:1`, `mode:'strip'`, a strip content-version string, seed, initial three commits, world-space `Input[]`, subsequent `{afterInput,index,key,plan}[]`, and final hash. `afterInput` is the zero-based input-array index after whose step the controller applied a commit. An input index remains unambiguous when several pause inputs share one simulation tick.

Provide `replayStrip(record: StripReplay): StripRun`. Bootstrap from recorded plans, step through the inputs, and apply the indexed commits before the next input. Playback creates no worker and makes no planner calls. Reject missing required commits, duplicate/out-of-order indices, and incompatible content versions. Hash deterministic combat state plus committed plans, cursors, parked enemies, progress, and finish state. Exclude worker/cache state, canvases, pointer coordinates in CSS pixels, RAF time, and recording buffers. Keep `experiment.ts` and its `Replay` format intact.

**`art.ts`, `render.ts`** — Add a strip background drawing branch that accepts chunk-local cover and draws side walls and the matching halves of the jambs. Suppress the full end blocks, closed border strokes across the opening, and arch. Use a stable decoration seed derived from run seed and chunk index. Draw the final marker in chunk 23 from its first visible frame.

Add `stripCamera(playerY:number): Point` returning `{x:0,y:clamp(playerY-224,-23*448,0)}` and `screenToWorld(screen:Point,camera:Point):Point`. Keep the viewport `800 × 448`. Draw visible layer canvases at their world origins, then reuse the existing world-entity drawing pass under `translate(-camera.x,-camera.y)`. Include telegraphs, projectiles, zones, marks, and event FX in that transform. Clip strip lanes against world solids. For the first prototype, use the current fixed-step player position for both strip camera and player drawing, with no strip camera interpolation or shake. This gives input and drawing one invertible transform.

**`Crawler.tsx`, new `StripPlay.tsx`** — Select `<StripPlay/>` for `?mode=strip`, preserving the current gallery precedence and default `<Play/>`. Use the same WASD, fire, dodge, pause, focus-loss handling, and fixed-step accumulator. Store the pointer in canvas backing pixels after CSS scaling. At **each fixed step**, add the current camera origin and feed the result to `Input.aimX/aimY`. A stationary mouse must keep targeting the same screen position as the camera scrolls. Record that resolved input.

Show health, dodge, progress, pause, restart, and terminal outcome. Explain that the player can continue north while enemies are alive. Restart creates a fresh strip controller, renderer, and replay recorder. Do not write strip results into room logs, best depth, or meta storage. A small local replay download at the end of the run makes the recording usable without changing the room experiment UI.

## 4. Ordered implementation and verification

Each step should leave the room suite green. Use ordinary `node:test` files and small hand-authored plan fixtures for geometry and lifecycle tests. Use the real planner where planner behavior is the subject of the test.

| Step | Exact tests and acceptance checks |
|---|---|
| **1. Extract the combat tick with room parity.** | Before editing, capture `stateHash` and `RoomLog[]` for a fixed seed-171 Reed script on the existing room implementation, including a combat clear. Add `tests/strip-compat.test.ts` with **`room fixed-input trace retains its pre-strip hashes and log`**. Compare against those captured values, rather than generating expectations with the edited implementation. Run `npm test`. |
| **2. Build translated shell geometry.** | In `tests/strip-geometry.test.ts` add **`exact seam coordinates select the northern chunk`**, **`all 15 shell-cover variants connect ENTRY and EXIT to both seam mouths`**, **`a radius-11 player can cross and recross the center but cannot cross a jamb or side wall`**, and **`blocked negative-y pursuit finds a traversable detour`**. Exercise the actual `move`/`waypoint` functions and verify the original plan JSON stays identical after projection. |
| **3. Connect shared combat to world geometry.** | Add **`a shot crosses the opening and hits an enemy in the next chunk`**, **`Echo rebounds off a jamb and consumes remaining sweep time`**, **`mortar crosses an opening and cover but clamps at a jamb`**, and **`blink crosses the opening and stops at solid masonry`**. Exercise shots, items, and movement through their production entry points. Run `node --test tests/combat.test.ts tests/strip-geometry.test.ts`. |
| **4. Implement encounters and distance progression.** | In `tests/strip-simulation.test.ts` add **`entry with survivors preserves position ids cooldowns projectile zone and effect`**, **`backtracking never respawns an entry wave`**, **`blocked reinforcement retries the same cursor at a translated safe pad`**, **`parked enemies and children retain ownership without consuming a different encounter cap`**, **`a pursuer crossing a seam stays active and a distant survivor resumes once`**, **`one forward window folds gross damage and heals once despite recrossing`**, and **`lethal damage wins over healing and completion`**. Also assert no `clear` event, boss, room log, or `doorOpen` transition. |
| **5. Add worker lookahead and immutable commits.** | In `tests/strip-planning.test.ts` use a controllable fake worker. Add **`startup exposes chunks zero through two before the first frame`**, **`each new furthest chunk has two successors before the next step or draw`**, **`early late failed and absent workers commit the same local plan`**, **`old-generation duplicate and post-restart replies are ignored`**, **`only future requests receive a closed-window profile`**, and **`retreat and final lookahead neither rewrite terrain nor request chunk 24`**. Deep-compare every previously visible plan before and after each delivery. Include one real `planStretch` round trip. |
| **6. Add recording and playback.** | In `tests/strip-replay.test.ts` add **`JSON replay reproduces per-commit and final hashes without a planner`**, **`pause retreat and multiple steps in one frame preserve commit ordering`**, and **`missing duplicate or incompatible commits fail playback`**. Compare player, live and parked enemies, encounter cursors, and window count as well as hashes. Keep `tests/replay.test.ts` passing without changing its fixtures. |
| **7. Wire browser presentation and finish.** | In `tests/strip-camera.test.ts` add **`camera clamps at both finite ends`**, **`world to screen to world round trips across a seam`**, and **`stationary CSS-scaled pointer changes world aim as the camera advances`**. Manually play both entry points. In strip mode cross a seam during combat, fire back through it, retreat, pause/resume, and reach the final marker with an enemy alive using a test fixture. Inspect both sides of the join for false wall art, stale FX, or a one-frame terrain gap. Run `npm test`, `npm run lint`, and `npm run build`. |

## 5. Risks and deferrals

- **Frame time.** The most likely hitch is a synchronous planner miss; the most likely sustained cost is repeated enemy BFS. Check a late-worker run and a retreat with several pursuers before optimizing. The prototype already bounds navigation to nearby chunks and keeps planner work off the normal fixed-step path.
- **Difficulty interpretation.** A skipped encounter can yield a low-loss window. Its result legitimately affects later planning under this design, but does not mean the player defeated that shell. Keep strip measurements out of existing room experiment exports. Playtest the 24-chunk length and six-HP distance heal before tuning either.
- **Visual and physical agreement.** A seam can pass movement tests and still look blocked because `art.ts` draws borders independently. Conversely, a visually open seam can still stop a shot, blink, or telegraph. The cross-seam combat tests and browser inspection cover different failure modes.
- **Deferred work.** Rising tide, dungeon memory, predictor changes, new searches, patrol/sleeper behaviors, spatial shrines, bosses, cross-run upgrades, indefinite streaming, and experimental comparison of modes all come after this playable strip.