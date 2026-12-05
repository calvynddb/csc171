## Phase 1 remainder spec: tide, memory, landmarks, living encounters

I made no edits and ran no tests. Paths are under `C:\Users\local-user\Desktop\CSC171\csc171\`.

### Design decisions

1. **Water and the frozen-terrain rule.** Water is not terrain. It is one run-state number, `run.tideY`, a horizontal waterline in world y. It never changes `arena`, `walls`, plans or collision, so seen geometry stays frozen. Routes "close" behind the player because retreating costs HP, not because walls move.
   - **Never traps:**
     - The waterline never comes closer than `TIDE_LEAD` south of the furthest point the player has reached.
     - Water cannot take HP below 1.
     - Water never enters the bell chamber.
     - Water does nothing during a dodge or while the invulnerable cheat is on.
   - **Not counted as encounter damage.** Water damage goes into `grossDamage` only. It stays out of `live.damageTaken`, so adaptation measures enemy pressure, not self-inflicted retreat cost.
2. **What "route" means today.** There is only one route. Every seam has a single 96 px gate at x 352–448, and `ENTRY` and `EXIT` are at x=400. The only real choice is the lane inside a chunk, west or east of cover.
   - That is a real fork only in `court`, `cistern` and `belfryStair`, which have a central obstacle across x=400.
   - `elbow` and `market` have an open centre line, so side preference there is just a habit, not a route.
   - Memory therefore uses **side**: ticks with x<376 count as west, x>424 as east.
   - The smallest geometry change that would make every seam a two-route fork is twin gates (below). It is deferred because it breaks 4 existing strip-geometry tests that cross at x=400.
   - Twin-gate numbers, for later:
     - Jambs at x [0,280], a pier at [376,424], and [520,800]. This leaves gates at 280–376 and 424–520.
     - `waypoint` seam goal x changes from 400 to the nearer gate centre, 328 or 472.
     - `stripScenery` jamb drawing changes to match.
     - Local `EXIT` y=42 still clears the pier, which ends at y=24, for radius 11.
3. **Memory changes only where counters stand.** It mirrors countered spawns (x → 800−x, same pad row) onto the favoured side, then rechecks `legalRoom`. If the result is illegal, the original plan is kept.
   - Predicted loss does not change, because the predictor uses threat only.
   - It runs in the controller at commit time, so recorded plans already contain it and replay needs no planner.
   - The carried profile is the existing `carryProfile`. It enters the simulation (`game.profile`), so it is stored in the replay through `options`.
4. **Flags.** In `?mode=strip`, `tide=0` turns the tide off and `memory=0` turns memory off. Both default on.
   - Landmarks and living encounters are always on in the controller.
   - `createStrip` and `createStripController` default to `LEGACY_OPTIONS`, which is all off. This keeps the 24 existing strip test fixtures valid, and the legacy run doubles as a baseline.
   - Memory "on with nothing stored" is `freshMemory()`, never `null`, so the record can tell "off" apart from "on but empty".

### Step 1 — Options, replay record, content bump

**`src/crawler/strip.ts`**
- New types and constant:
  ```ts
  export interface StripOptions { tide:boolean; living:boolean; memory:StripMemory|null }
  export const LEGACY_OPTIONS:StripOptions = {tide:false,living:false,memory:null};
  ```
  Import `StripMemory` with `import type` from `./stripMemory.ts`. Create that file in this step with the type and `freshMemory()` only.
- New `StripRun` fields: `options:StripOptions`, `tideY:number` (init `ENTRY.y+TIDE_LEAD`), `furthestY:number` (init `ENTRY.y`), `sideTicks:{west:number;east:number}`, `dormant:Dormant[]` (init `[]`).
- `createStrip(seed, initial, options:StripOptions=LEGACY_OPTIONS)`. If `options.memory?.profile` is set, assign `game.profile = structuredClone(it)`.
- `stripHash`: `const {game,...rest}=run; return hashValue({combat:stateHash(game),...rest});`

**`src/crawler/stripPlanning.ts`**
- Signature becomes `createStripController(seed, makeWorker=()=>null, planner=planStretch, options:StripOptions=LEGACY_OPTIONS)`.
- Add `options` to `StripController`. Pass it to `createStrip`.
- In `request()`, use `profile: structuredClone(run?.game.profile ?? options.memory?.profile ?? EMPTY_PROFILE)`.

**`src/crawler/stripReplay.ts`**
- `STRIP_CONTENT = 'strip-2+'+SETTINGS.contentVersion`.
- Add `options:StripOptions` to `StripReplay`.
- `recordStrip` copies `controller.options`. `replayStrip` calls `createStrip(record.seed,record.initial,record.options)`.

**`src/crawler/Crawler.tsx`**, line 87: `<StripPlay seed={seed} tide={query.get('tide')!=='0'} memory={query.get('memory')!=='0'}/>`.

**`src/crawler/StripPlay.tsx`**
- Add props `tide` and `memory`, and add both to the effect dependencies.
- Build options as `{tide, living:true, memory: memory ? (parseStripMemory(localStorage text) ?? freshMemory()) : null}`. Wrap the storage read in try/catch, as `Crawler.tsx` does.
- Pass the options as the fourth argument.

**Test**, added to `tests/strip-replay.test.ts`: **`options round-trip through the replay record and an edited option fails the hash`**. Record a short controller run with `{tide:true,living:false,memory:null}`, replay it to the same hash, then set `options.tide=false` and expect a throw matching `/hash/`.

**Verify:** `npm test` (all existing tests unchanged and green).

### Step 2 — Rising tide

**`src/crawler/strip.ts` constants:**
- `TIDE_DELAY=4` seconds
- `TIDE_SPEED=40` px/s (24 chunks ≈ 4.5 min of waterline travel)
- `TIDE_LEAD=192` px (a 32 px band stays visible at the bottom of the screen at the cap)
- `TIDE_DPS=12` HP/s
- `TIDE_FLOOR = HEIGHT*(2-STRIP_CHUNKS)+WALL`, which is −9832, the south face of the bell chamber's jamb

**New function:**
```ts
function advanceTide(run:StripRun): void
```
- Do `furthestY=min(furthestY,player.y)`.
- If `game.time>=TIDE_DELAY`, set `tideY = max(furthestY+TIDE_LEAD, tideY-TIDE_SPEED*DT, TIDE_FLOOR)`. This is monotonic: water never recedes.
- If `player.y>tideY && player.dodgeTime<=0 && !game.cheats.invulnerable`, compute `d=min(TIDE_DPS*DT, player.hp-1)`. If `d>0`: `player.hp-=d; game.grossDamage+=d;`. Do not touch `live` and do not emit an event.

**Other changes:**
- `placement()` gains a `run` parameter. Reject pads with `run.options.tide && pad.y>run.tideY`.
- New `stepStrip` order after the lethal check: `reconcile` → `if(options.tide) advanceTide` → `closeWindows` → `advanceEncounter` → finish.

**`src/crawler/render.ts`, `makeStripRenderer`:**
- After `actors`, if `run.options.tide && run.tideY<camera.y+HEIGHT`:
  - `fillStyle='#2b6f8f59'`, then `fillRect(0,run.tideY,WIDTH,camera.y+HEIGHT-run.tideY)`.
  - A 2 px line at `tideY-1` in `'#bfe6f0'`.

**`src/crawler/StripPlay.tsx` HUD:** add a stat "Water behind" showing `Math.max(0,Math.round(run.tideY-p.y))` px, shown only when tide is on.

**New file `tests/strip-tide.test.ts`.** Use the fixture helpers copied from `strip-simulation.test.ts` (`plan`, `commit`, `at`), `createStrip(171,commits,{...LEGACY_OPTIONS,tide:true})`, and leave the cheat off. Tests:
- **`tide off keeps the waterline still and never drains`**: the legacy option keeps `tideY` at 578 after 600 ticks south of the start.
- **`water waits for the delay then rises at TIDE_SPEED to TIDE_LEAD behind the furthest point`**:
  - Teleport to y=−62. After the delay plus 60 ticks, `tideY≈538`.
  - After 1200 more ticks, `tideY===furthestY+192`, which is 130.
- **`standing in water drains 12 HP per second but never below 1 or during a dodge`**:
  - Player at y=200 with water at 130: 60 ticks takes hp 100 → 88.
  - With hp=1.5, hp ends at 1.
  - With `dodgeTime>0`, hp is unchanged.
- **`water damage is gross damage, not window loss`**: `live.damageTaken` stays 0 and `grossDamage` rises by 12.
- **`reinforcements never spawn below the waterline`**: a time-triggered wave whose altPads are all south of `tideY` leaves its cursor at 0.
- **`a tide run replays to the same hash`**: controller with tide on, replay, compare hashes.

**Verify:** `node --test tests/strip-tide.test.ts tests/strip-simulation.test.ts`, then `npm test`.

### Step 3 — Dungeon memory

**One-word exports, no behaviour change:**
- `src/crawler/planner.ts`: `export` on `countered`.
- `src/crawler/meta.ts`: `export` on `profileFrom` and `deathFrom`.
- `src/crawler/simulation.ts`: `export` on `logDeath`.

**`src/crawler/strip.ts`:**
- In the lethal branch, call `logDeath(game)` before setting the message. Room games are unaffected.
- Each playing tick after `stepActors`: if `player.x<376`, do `sideTicks.west++`; else if `player.x>424`, do `sideTicks.east++`.

**New file `src/crawler/stripMemory.ts`** (Node-tested, `.ts` imports):
```ts
export type Side = 'west'|'east';
export interface StripMemory { version:1; west:number; east:number; profile:Profile|null; death:RoomLog|null; deathSide:Side|null }
export const MEMORY_KEY='below-the-bell-strip-memory', MEMORY_DECAY=0.5, MEMORY_MIN_TICKS=600, MEMORY_MARGIN=0.1, DEATH_WEIGHT=600;
export function freshMemory():StripMemory
export function parseStripMemory(text:string|null):StripMemory|null
export function favouredSide(memory:StripMemory|null):Side|null
export function fortify(plan:RoomPlan, side:Side, build:Build):RoomPlan
export function rememberRun(previous:StripMemory, run:StripRun):StripMemory
```
- **`parseStripMemory`**: requires version 1 and finite, non-negative `west`/`east`. Validate `profile` with `profileFrom` and `death` with `deathFrom`. `deathSide` must be `'west'`, `'east'` or `null`. Anything else returns `null`.
- **`favouredSide`**:
  - `w = west + (deathSide==='west'?DEATH_WEIGHT:0)`; `e` likewise.
  - If `w+e<MEMORY_MIN_TICKS`, return `null`.
  - If `w/(w+e)>=0.6`, return west; if `<=0.4`, return east; otherwise `null`.
- **`fortify`**:
  - Work on a `structuredClone`.
  - Only countered spawns (`countered(spawn,plan.counters)`) on the other side are candidates. For each, set `mx=WIDTH-spawn.x`.
  - Move it only if `(mx,spawn.y)` is in `layout(plan.shell,plan.cover).pads` and is at least 48 px from every other spawn in the same wave.
  - Return the clone if `legalRoom(clone,build)`, otherwise the original object.
- **`rememberRun`**:
  - `west = previous.west*0.5 + run.sideTicks.west`; `east` the same way.
  - `profile = carryProfile(run.game)`.
  - If dead: `death = game.rooms.at(-1) ?? previous.death` and `deathSide` comes from `player.x`. Otherwise keep the previous values.

**`src/crawler/stripPlanning.ts`:**
- Compute `side = favouredSide(options.memory)` once.
- Add a local `shape(index, result, build)` that returns a `StripCommit` with `plan: side ? fortify(result.rooms[index%3],side,build) : result.rooms[index%3]`.
- Use it for the initial commits (starter build) and for every later commit (`run.game.player.build`).

**`src/crawler/StripPlay.tsx`:**
- When `memory` is on and the run first becomes finished or dead, set a `saved` guard and write `JSON.stringify(rememberRun(options.memory!,run))` to `MEMORY_KEY` in a try/catch.
- If `favouredSide` is non-null, show "The dungeon remembers: the {side} lane is fortified." in the instruction panel. This is UI only, not `game.message`.

**New file `tests/strip-memory.test.ts`:**
- **`parse rejects malformed memory and validates profile and death with the meta checks`**
- **`favoured side needs 600 ticks and a 60/40 split, and a death adds 600 to its side`**
- **`fortify moves only countered spawns to mirrored pads on the favoured side and keeps every planRules room legal`**:
  - Use echo, `EMPTY_PROFILE` and seed 171.
  - Assert untouched spawns are deep-equal, `predictedLoss` is unchanged, and `legalRoom` is true.
- **`fortify returns the same object when the result would be illegal`**: use `{...room,budget:room.budget+1}`.
- **`rememberRun halves old tallies, carries the profile and records the strip death`**: the death has `room:'combat'`.
- **`memory off requests EMPTY_PROFILE and commits unmodified planner rooms`**: fake planner and recorded requests.
- **`a memory replay reproduces its hash with no storage and no planner`**

**Verify:** `node --test tests/strip-memory.test.ts tests/strip-compat.test.ts tests/meta.test.ts`, then `npm test`.

### Step 4 — Shrine and bell chamber as places

**`src/crawler/simulation.ts`:** split `takeReward`.
- New `export function applyReward(game:Game, reward:Reward):string|null` contains the current lines 191–202: perk, item or heart, maxHp, then `heal(maxHp*0.25)`. It returns the name, or `null` where it currently returns early.
- `takeReward` keeps its guard, calls `applyReward`, then runs `shrineUsed`, `doorOpen`, `revision++`, `replan` and the message, in the current order.

**`src/crawler/strip.ts`:**
- Constants: `SHRINE_CHUNK=12`, `BELL_CHUNK=STRIP_CHUNKS-1`, `SHRINE_REACH=60`, `BELL_ORIGIN={x:400,y:132}`.
- `StripCommit` and `StripChunk` gain `landmark?:'shrine'|'bell'` and `offers?:[Reward,Reward,Reward]`. `StripChunk` also gains `used?:boolean`.
- `commitChunk` copies them and leaves them absent when the commit has none.
- In `stepStrip`, before `stepActors`: `const interact=!!input.interact && !game.inputLatch.interact`.
- After the tide: if the current chunk is a shrine, `interact` is set, and the chunk is not `used`:
  - Find `SHRINE_POINTS` index `i` with `distance(toWorld(chunk.index,point),player)<60`.
  - Call `applyReward(game,chunk.offers[i])`. If that returns a name, set `used=true` and `message=name+' received.'`.
- `advanceEncounter`: on first entry to a bell chunk with `!game.boss`:
  - `game.boss=spawnBoss(bossFor(1),1)`.
  - `Object.assign(game.boss,toWorld(BELL_CHUNK,BELL_ORIGIN),{aimX:400,aimY:toWorld(BELL_CHUNK,ENTRY).y})`.
  - The keeper has no bodies, and its actions are relative to its position plus `game.walls`.
- `closeWindows`: skip `foldOutcome` when `run.chunks[k].landmark` is set. Still reset `live` and `entryHp` and increment.
- Finish rule:
  - If chunk 23 is the bell, the run finishes when `game.boss && game.boss.hp<=0`.
  - Otherwise the existing marker rule applies. Existing tests keep using plain commits.

**`src/crawler/stripPlanning.ts`, `shape`:**
- Index 12 → `{plan:{...base,walls:[],waves:[]},landmark:'shrine',offers:result.offers}`.
- Index 23 → `{plan:{...base,walls:CHAMBER_WALLS,waves:[]},landmark:'bell'}`.
- Landmarks are checked before `fortify`.

**`src/crawler/art.ts`:** add a final parameter `stripScenery(...,landmark?)`.
- For the bell, draw `label(c,400,70,'Bell chamber',true)` instead of the north marker.
- For the shrine, draw `label(c,400,120,'Tide shrine',true)`.

**`src/crawler/render.ts`:**
- Extract the pedestal loop from lines 227–235 into `pedestals(c, origin:Point, offers, used)`. The room calls it with `{x:0,y:0}`, so its pixels are identical.
- In `makeStripRenderer`, call it for visible shrine chunks at `toWorld(index,{x:0,y:0})`.
- Pass `chunk.landmark` to `stripScenery`.

**`src/crawler/StripPlay.tsx`:**
- Add `KeyE` to the handled keys and send `interact:keys.has('KeyE')`.
- Prompt "E · Take {rewardName} + heal" near an unused pedestal.
- End dialog says 'The bell falls' when finished with a dead boss.
- Add the `E` key to the footer controls.

**New file `tests/strip-landmarks.test.ts`:**
- **`controller commits chunk 12 as an empty shrine with the stretch offers and chunk 23 as the bell chamber`**: use the fake planner from `strip-planning.test.ts` and visit 0…23.
- **`interact at a pedestal applies the reward once and heals a quarter; walking past changes nothing`**
- **`the keeper wakes at the translated origin on first entry and the run finishes only when it falls`**: with the boss alive at `toWorld(23,EXIT)`, the run is not finished.
- **`landmark windows neither fold the profile nor move budget bias`**
- **`water never enters the bell chamber`**: with tide on and the player parked in chunk 23 for 3000 ticks, `tideY>=-9832`.

**Verify:**
- `node --test tests/strip-landmarks.test.ts tests/strip-compat.test.ts tests/crawler.test.ts` (room shrine and room trace hashes unchanged).
- `npm run lint`.

### Step 5 — Living encounters (`options.living`)

**`src/crawler/strip.ts` constants:**
- `SLEEP_STUN=1e6`
- `ROLES=['patrol','sleeper','ambush'] as const`, chosen by the spawn's index in wave 0 modulo 3
- `SLEEPER_SIGHT=170`, `PATROL_SIGHT=220`, `AMBUSH_REACH=96`
- `PATROL_SPEED=50`, `PATROL_MIN_X=96`, `PATROL_MAX_X=704`

**Type:** `interface Dormant { id:number; role:'patrol'|'sleeper'|'ambush'; dir:1|-1 }`.

**Mechanism: freeze through the existing stun.** `enemies.ts` `update` returns early while `stun>0`. It does not tick the reveal timer and does not spawn swarmling packs. So a dormant enemy holds still and keeps its full reveal for when it wakes. No shared code changes.

**Admission:**
- When living is on, every wave-0 spawn except `anchored` ones becomes dormant: `stun=SLEEP_STUN`. The anchored affix forces stun to 0 each tick, so anchored spawns stay awake.
- Ambushers also get `phase='submerged'`, which makes them untargetable and drawn at alpha 0.3.
- Push `{id,role:ROLES[next%3],dir:next%2?-1:1}` onto `run.dormant`.

**Pre-placement:**
- On first entry to chunk i, also admit chunk i+1's wave 0. It is always committed by then. Use the same placement rules, set `activated[0]` and the cursor, and emit no `wave` event.
- Bootstrap therefore places chunks 0 and 1.

**New function `updateDormant(run)`**, called after `reconcile`:
- For each record whose enemy is in `game.enemies`:
  - Wake it if `hp<maxHp`, or if the player is within reach. Reach is `AMBUSH_REACH` for ambushers, with no line-of-sight check. Otherwise it is the role's sight radius plus `lineOfSight(enemy,player,game.walls)`.
  - Waking sets `stun=0`. Ambushers also get `phase='reveal'` and `timer=MIN_REVEAL`.
- A patrol that stays dormant moves with `move(enemy,dir*PATROL_SPEED*DT,0,radius,game.walls,game.arena)`. It reverses if it moved less than half a step or left [96,704]. Then set `angle=dir>0?0:Math.PI` and `vx=dir*PATROL_SPEED`.
- Keep records whose id is in `run.parked`. Drop the rest (dead enemies).

**Side reinforcements:**
- Applies only to waves other than `entry`, with living on.
- Order the translated altPads by `flank(p)=((p.x<400)!==(player.x<400)?1000:0)+Math.abs(p.x-400)`, descending, with a stable sort.
- Emit the `wave` event at the first spawned position instead of `ENTRY`.
- There are no real side passages. The outer columns at x 120 and 680 stand in for them. Notching the side walls would be a geometry change and is deferred.

**New file `tests/strip-living.test.ts`** (all with `living:true`):
- **`entering a chunk pre-places the next chunk's entry wave dormant with no wave event`**
- **`roles follow wave-0 index and anchored spawns stay awake`**
- **`a patrol walks its row, reverses at cover or bounds, and never attacks while dormant`**: hp stays 100 with the cheat off.
- **`a sleeper wakes on sight or damage and then serves the full reveal`**
- **`a sleeper behind cover stays asleep at 150 px`**
- **`an ambusher ignores shots until the player is within 96 px, then reveals`**
- **`dormant enemies parked two chunks back stay dormant on return`**
- **`reinforcements arrive at the far-side outer pad and the wave event marks it`**
- **`a living run replays to the same hash`**

**Verify:** `npm test`, `npm run lint`, `npm run build`.

**Manual checks:**
- `?mode=strip` with each of `tide=0` and `memory=0`.
- Sneak past a sleeper.
- Retreat into water and confirm hp floors at 1.
- Take a shrine offer.
- Kill the keeper.
- Second run after favouring one side: the fortify line appears.
- Default mode: room play unchanged.

### Risks
- **Keeper frame time.** The keeper's minimax (`chooseBossAction`) checks against every strip solid, over 100 rects, on each rollout, so a fight could hitch. If it does, set `game.bossPolicy='script'` while the keeper is in the strip.
- **Memory signal can be weak.** Echo's preferred shell is `elbow`, which has no fork. The side tally still records a habit, but "route" only bites in court, cistern and belfryStair chunks until twin gates exist.
- **Sneaking feeds adaptation.** Sneaking lowers window loss, which raises `budgetBias`. That is intended adaptation, but it mixes with sleeper tuning.
- **Stale `opportunity` text.** Mirrored spawns can change `hasOpening`. `legalRoom` catches illegal results, but `opportunity` text is not restamped. It is not shown in the strip, so this is cosmetic.
- **Old replays rejected.** Content version `strip-2` makes every `strip-1` replay fail as Incompatible. That is intended.
- **Memory biases blind playtests.** Stored memory persists between testers. Clear `below-the-bell-strip-memory` in localStorage between them.
- **Fixed-value tests.** Landmark shaping in the controller could break any existing planning assertion that compares a commit for chunk 12 or 23 directly against planner output. My reading is that none does. Check during Step 4.

### What to cut if time is short, in order
1. Patrol and ambush roles. Keep sleepers and side reinforcements.
2. The line-of-sight wake check. Use radius only.
3. Pedestal art reuse. Draw plain rings.
4. Death weighting in memory (`DEATH_WEIGHT`).
5. The shrine. Keep the bell.

Never cut the tide's HP floor, the replay `options` field, or the room-parity test.

**Not checked:**
- `bossTelegraph` or `lane` at world coordinates.
- Whether `crawler.test.ts` has hash constants that touch `takeReward` (the extraction keeps its side effects in the same order).
- How expensive `lineOfSight` is per dormant enemy per tick.
