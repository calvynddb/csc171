## Spec: Phase 2 (predictable difficulty) and Phase 3 (bake-off)

I made no edits and ran nothing. All paths are under `C:\Users\local-user\Desktop\CSC171\csc171\`.

### Decisions to confirm before coding

1. **Seed sets.** I read "1001-1024 already seen" as burned. They become strip **dev** seeds.
   - Fit seeds: 1-18.
   - New untouched held-out seeds: 3001-3024. Nothing in Phase 2 or 3 runs them. Only `--final` does.
   - If you meant "never touch 1001-1024", swap the dev range to 2001-2024. This is a one-line change.
2. **Versioning: the room game stays on v1.**
   - Do not change `SETTINGS`, `PREDICTOR_FEATURES`, `PREDICTOR_COEFFICIENTS` or the v1 `planStretch` RNG path.
   - Then `tests/strip-compat.test.ts` HASHES `['44f81601','f18a520b','565865d2']`, the `EXPERIMENT.md` numbers and the room replays all stay valid.
   - v2 turns on only with a new request field `difficulty?:2`. It is set only when used: `requestKey` hashes the request, so a stored `undefined` must never appear.
3. **Strip replays are not versioned up.**
   - `STRIP_CONTENT` stays `'strip-2+btb-1'`. Replays carry their own commits, so a predictor change cannot break them.
   - New `StripRun.windows` is excluded from `stripHash`, so stored replay files still verify.
   - New `StripOptions.weapon` is optional. When it is absent the hash input is unchanged.
   - New strip runs at the same seed will plan different chunks once the controller switches to v2 (step 2.7). That is intended.
4. **Shipping planner is unchanged.**
   - `DIRECTORS`, the room `createGame` default and the default `planner` argument of `createStripController` stay as they are.
   - Bake-off algorithms live in a module that only scripts and tests import.

### Measured anchors

- `EXPERIMENT.md`: planner p95 is 77 ms for C at 900 proposals.
- Strip tick cost is unknown, so step 2.5 starts with a timing probe.

---

## Phase 2

### 2.1 Constants (`src/crawler/difficulty.ts`)

Add after `SETTINGS`. Leave `SETTINGS` untouched.

```ts
export const STRIP_SETTINGS = deepFreeze({
  version:'p2-0', biasCap:0.05, spend:{low:0.5,high:1.5}, engage:320,
  run:{chunks:9, maxSeconds:180},
  seeds:{fit:span(1,18), dev:span(1001,1024), heldOut:span(3001,3024)},
  // order = PREDICTOR2_FEATURES; round-0 provisional values, replaced in 2.6
  predictor:[0.02,0.236,0.236,0.236,0.236,0.236,0.236,0,0,0,0,0],
});
```

### 2.2 Predictor v2 (`src/crawler/planner.ts`)

**Request field.** Add to `PlanRequest`: `difficulty?:2`. Use the same "set only when true" convention as `experiment`.

**Features and helpers:**

```ts
export const PREDICTOR2_FEATURES = ['bias',...WEAPON_IDS.map(w => 'threat:'+w),'exposure','early','open','chokes','noOpening'];
const ROUTE = [100,180,260,340].flatMap(y => [200,400,600].map(x => ({x,y})));
const LANE_XS = [80,240,400,560,720];
export function lanes(walls:Rect[]):number            // LANE_XS.filter(x => layoutFor(walls).reaches({x,y:HEIGHT/2})).length
export function exposureShare(room:RoomPlan):number   // cost-weighted mean over spawns of the visible fraction of reachable ROUTE points; 0 if no spawns
function predictorFeatures2(room:RoomPlan,req:PlanRequest):number[]
```

**Feature definitions.** Every non-bias feature is a product with threat, so an empty room predicts `bias` only. This removes the mortar (.628) and chakram (.460) intercept problem by construction: weapon effects become per-weapon threat slopes.

- `pressure(s)` is the same as v1. `threat = Σpressure/10`.
- `route` is the ROUTE points where `layoutFor(room.walls).reaches(p)`.
- `bias = 1`.
- `threat:w = threat` if `w === weapon`, otherwise 0.
- `exposure = Σ pressure(s) × frac(route points p with !blocked(s,p,walls) && distance ≤ 320) / 10`
- `early = Σ` over waves i≥1 with `trigger === 'time'` of `pressure × clamp((14-at)/8) / 10`
- `open = threat × (1 − frac(route points within 64 px of any wall rect))`
- `chokes = threat × (5 − lanes(walls)) / 5`
- `noOpening = threat × (hasOpening ? 0 : 1)`

**Dispatch:**
- `predictorFeatures`: first line `if (req.difficulty === 2) return predictorFeatures2(room,req);`
- `predictLoss`: use the coefficients `req.difficulty === 2 ? STRIP_SETTINGS.predictor : PREDICTOR_COEFFICIENTS`. The rest is unchanged, including `× skill` and the clamp.

### 2.3 Bounded flexible spend (`planner.ts`, inside `planStretch`)

**Proposal count.** Use `move = pick(req.difficulty === 2 ? 11 : 9)`. The v1 path keeps `pick(9)`, so its RNG stream stays identical.

**New moves:**
- **move 9 (add):**
  - Pick a random kind, a random non-entry wave and a random pad.
  - If that wave has fewer than 9 spawns: push `{...pad,kind,affix:null}` and do `room.budget += cost`.
- **move 10 (remove):** if the picked wave has more than 1 spawn, splice it out and do `room.budget -= spawnCost`.

`room.budget` now means actual spend, so `legalRoom` needs no change.

**Spend bounds in `evaluate`.** When `difficulty === 2`, return `null` for any unfrozen room where either of these holds:
- `budget < ceil(0.5 × budgetFor(req,i))`
- `budget > min(40, floor(1.5 × budgetFor(req,i)))`

### 2.4 Shared problem refactor (`planner.ts`)

This is needed by Phase 3. Do it now so the identity check runs once.

```ts
export interface StretchProblem { key:string; counters:Tactic[]; initial:Stretch; fallback:boolean; mutable:number[];
  evaluate:(s:Stretch)=>number|null; propose:(s:Stretch,rng:()=>number,i:number)=>Stretch }
export function stretchProblem(req:PlanRequest):StretchProblem   // lines 389-435 moved verbatim
export function planStretch(req)                                  // = stretchProblem + early finish + anneal, as today
```

Also export `type Stretch`, `finish` and `stretchEnergy`.

**`anneal` time limit.** Add a trailing parameter `ms:number = Infinity`:
- Set `deadline = performance.now() + ms` only if `ms` is finite. Break when `now ≥ deadline`.
- When `steps === Infinity`, the temperature progress is `elapsed/ms`.
- Only call `performance.now()` when `ms` is finite. The v1 behaviour stays identical.

### 2.5 Strip harness and window log

**`src/crawler/strip.ts`:**
- `StripOptions` gains `weapon?:Weapon`.
- `createStrip` sets `build.weapon = options.weapon ?? 'echo'`.
- Add this type:
  ```ts
  export interface WindowLog { index:number; weapon:Weapon; landmark:boolean; target:number; predicted:number;
    observed:number; entryHp:number; ticks:number; endTick:number; died:boolean; features:number[] }
  ```
- Add `StripRun.windows:WindowLog[]`, initialised to `[]`.
- `closeWindows` pushes one log per closed window, before `foldOutcome`. It uses the same `observed` value, `ticks = game.tick − (windows.at(-1)?.endTick ?? 0)`, and `features: plan.features ?? []`.
- The lethal branch pushes a partial window for the current chunk with `died: true`.
- `stripHash`: `const {game,windows,...rest} = run;`. The comment must say why: windows are derived data, and leaving them out keeps stored replays valid.

**`src/crawler/stripPlanning.ts`:** `request()` uses `options.weapon ?? 'echo'` for the pre-run build.

**`src/crawler/bots.ts`:**

```ts
export function stripBot(bot:Bot):Bot
```
- If no enemy with `hp > 0`, `stun < 1000` and `distance ≤ STRIP_SETTINGS.engage` is visible (line of sight), go north:
  - Target `{x:400, y: toWorld(chunkIndexAt(p.y), EXIT).y − 40}`.
  - Steer with `waypoint(p, goal, 11, game.walls)`.
- Otherwise return `bot(game, p)`.
- Move the `Bot` type import, or redeclare it locally, so there is no import cycle with `experiment.ts`.

**`src/crawler/experiment.ts`:**

```ts
export function runStrip(seed:number, weapon:Weapon, bot:Bot, params:BotParams, planner:Planner,
  options:StripOptions={tide:true,living:true,memory:null}, chunks=STRIP_SETTINGS.run.chunks):{windows:WindowLog[]; timedOut:boolean; ms:number}
```
- Build the controller with `createStripController(seed, undefined, planner, {...options, weapon})`.
- Step `stripBot(bot)` until `windowsClosed ≥ chunks`, death, or `maxSeconds/DT` ticks.
- Return non-landmark windows only.

```ts
export const fitPlanner = (base:Planner):Planner =>
  req => base({...req, difficulty:2, experiment:true, adaptiveBudget:false, profile:{...req.profile, skill:1}})
```

### 2.6 Fit script (`scripts/strip-calibrate.ts`, new)

Copy `fit` from `calibrate-predictor.ts`. Clamp the `bias` coefficient to `[0, biasCap]`; the rest is unchanged NNLS.

**Cases:**
- `seeds × 6 weapons`, with the bot as `[mobile,cover,close,dodgy][i%4]` and params `SETTINGS.bots.default`.
- Fit set: `planStretch` and `planRules` both wrapped in `fitPlanner`, for planned-feature variety. 18×6×2 = 216 runs.
- Dev set: `fitPlanner(planStretch)`. 24×6 = 144 runs.

**Flags:**
- `--probe`: 4 runs; print ms per run and ticks per run.
- *(none)*: fit, print the coefficients as JSON, then the fit and dev MAE against the constant guess (mean observed on the fit set). Also print timeouts, deaths and window count.
- `--report`: score the frozen `STRIP_SETTINGS.predictor` on dev.
- `--ablate`: dev MAE of threat-only (bias + threat:*) against the full model.
- `--headroom`: 6 weapons × depths 1, 3, 6.
  - Compare `planStretch` with v2 + experiment against v1 + experiment.
  - Report mean and max room `|predicted − target|`, and the count of rooms over 0.05.
- `--baseline`: dev windows with the v1 strip planner (no `difficulty`) for the `|observed − target|` comparison.
- `--human <file>`:
  - Requires matching `featureNames`.
  - Reports MAE of the stored `predicted` and of the current coefficients, against a leave-one-out constant guess.
- `--final`: held-out seeds 3001-3024. Phase 2 must not run it.
- **Guard:** if `cases()` would include any `heldOut` seed and the flag is not `--final`, throw.

**Procedure (at most 2 rounds):**
1. Run once on the round-0 coefficients.
2. Paste the fitted JSON into `STRIP_SETTINGS.predictor` and bump `version` to `'p2-1'`.
3. Run `--report`, `--ablate`, `--headroom` and `--baseline`.

### 2.7 Switch the strip to v2 and log human windows

**`stripPlanning.ts`, `request()`:** add `difficulty:2`. This is the only shipping behaviour change in Phase 2.

**`StripPlay.tsx`:**
- At the existing finish/death `saved` point, append `run.windows` to localStorage `'btb-strip-windows'` inside try/catch.
- Add a button "Download window log (JSON)". It writes:
  ```
  {version:1, strip:STRIP_CONTENT, predictor:STRIP_SETTINGS.version, featureNames:PREDICTOR2_FEATURES,
   coefficients:STRIP_SETTINGS.predictor, windows:[...stored, ...run.windows]}
  ```
- Copy the download pattern from `Crawler.tsx:40`.

### Phase 2 tests (`tests/predictor2.test.ts`, new)

1. **`v2 empty room predicts bias only, below every target`**: for all 6 weapons, `predictLoss` of a 0-spawn room is ≤ `biasCap` and < `lossTarget(1,0)` (0.112).
2. **`layout, timing and placement move v2 features`**: start from `planRules({...req,difficulty:2}).rooms[0]` and check each change:
   - (a) The same spawns with shell `court` vs `elbow` change `open`, `chokes` or `exposure`.
   - (b) Changing wave 1 `at` from 14 to 6 raises `early`.
   - (c) Moving a spawn behind cover lowers `exposure`.
   - For any feature whose coefficient is > 0, `predictLoss` must also differ.
3. **`flex spend stays within 50-150% and legal; v1 spend is exact`**: 6 weapons × depths 1, 3, 6, `planStretch` with v2 + experiment.
   - Every unfrozen room's budget is within bounds and `legalRoom` holds.
   - Without `difficulty`, `budget === budgetFor`.
4. **`stretchProblem plus anneal reproduces planStretch`**: deepEqual `rooms` and `energy` for 3 requests, v1 and v2.
5. **`strip window log records each forward window and stays out of the hash`**:
   - Use the fixture helpers from `strip-simulation.test.ts`.
   - After crossing chunk 0, `windows[0]` has `index 0` and `observed === damageTaken/entryHp`.
   - Mutating `windows` leaves `stripHash` unchanged.
6. **`weapon option equips the strip and replays to the same hash`**: use `weapon:'reed'`.
7. **`calibration never touches held-out seeds`**: export `cases` from a small module, or assert the guard by calling it with a held-out seed.

**Verify:**
```
node --test tests/predictor2.test.ts tests/strip-compat.test.ts tests/directors.test.ts tests/experiment.test.ts
npm test
npm run lint
node scripts/strip-calibrate.ts --probe
node scripts/strip-calibrate.ts
node scripts/strip-calibrate.ts --report
node scripts/strip-calibrate.ts --ablate
node scripts/strip-calibrate.ts --headroom
node scripts/strip-calibrate.ts --baseline
```

### Phase 2 runtime (estimates; the probe decides)

Per run: 9 chunks ≈ 120-180 s of game time ≈ 7k-11k ticks, plus about 4 planner calls at ~60 ms. That is roughly 1-2 s per run.

| Run | Runs | Estimate |
|---|---|---|
| Fit | 216 | 4-7 min |
| Dev | 144 | 3-5 min |
| `--ablate` | reuses collected samples | — |
| `--headroom` | planner only | < 10 s |

- One full round is under about 15 min. Two rounds are under 30 min.
- **Gate:** if the probe shows more than 4 s per run, cut weapons to echo, reed and fan, or chunks to 6, before the full run.

### Phase 2 acceptance

- `npm test` green, and the strip-compat room hashes are unchanged.
- `--headroom` with v2: mean room `|pred − target|` ≤ 0.03, and at most 2 of the 54 rooms over 0.05.
  - Print the v1 figure next to it. The earlier fixed-spend best-legal-room gap was 0.319, and 0.226 at 50-150% spend.
- Dev MAE (v2) ≤ 0.9 × constant-guess MAE. This is "clearly below".
- `--ablate`: report the full-model MAE minus the threat-only MAE.
  - "Layout moves prediction" is met if at least one of `exposure`, `open` or `chokes` has a coefficient > 0, **and** the full model beats threat-only by ≥ 0.005 on dev.
  - Otherwise record it as a negative result. Do not hand-set coefficients.
- Dev mean `|observed − target|` with v2 is below the `--baseline` v1 strip, with a paired-bootstrap interval by seed (`pairedBootstrap`).
- **Fallback if one weapon's dev observed loss at minimum spend is still above target:** add `targetScale:Record<Weapon,number>` to `STRIP_SETTINGS` and apply it in `stamp` only for v2. Report it. Do not tune it on held-out seeds.

---

## Phase 3

### 3.1 Search module (`src/crawler/search.ts`, new)

Import it only from scripts and tests.

```ts
export type Algorithm = 'rules'|'random'|'hill'|'sa'|'genetic'|'elites';
export interface Budget { evaluations:number; ms:number }   // stop at whichever comes first
export interface SearchResult { best:Stretch; energy:number; evaluations:number; legal:number; ms:number; cells?:number }
export function search(algorithm:Algorithm, problem:StretchProblem, seed:number, budget:Budget):SearchResult
export function plannerFor(algorithm:Algorithm, budget:Budget={evaluations:SETTINGS.proposals,ms:Infinity}):Planner
export function crossover(a:Stretch, b:Stretch, mutable:number[], rng:()=>number):Stretch
export function descriptor(s:Stretch, mutable:number[]):[number,number]
```

**Counting rule.** Every `evaluate` call after the initial one counts as one attempted evaluation. The initial evaluation counts for no algorithm.

**Algorithms:**
- **`rules`:** returns `initial` with 0 evaluations.
- **`random`:** `anneal(..., tStart = tEnd = 1e9)`. This is a random walk that accepts every legal proposal and keeps the best.
- **`hill`:** `anneal(..., tStart = tEnd = 1e-12)`.
- **`sa`:** `anneal(..., SETTINGS.experiment.tStart, tEnd)`.
- All three take the seed `parseInt(key,16)`, so `sa` matches `planStretch`.
- **`genetic`:**
  - Constants: `POP = 20`, tournament of 2, elitism 1, `CROSSOVER_RATE = 0.7`. RNG is `makeRng(seed,'genetic')`.
  - Initial population: `initial` plus 19 propose-chains from `initial`. An illegal member is replaced by `initial`, and the attempt still counts.
  - Each child is `propose(crossover(...) or parent)`, with one evaluate per child.
  - **`crossover`:** pick a seam `c` from the mutable boundaries. `rooms = [...a.rooms.slice(0,c), ...b.rooms.slice(c)]` and `offers = b.offers`, because offer legality depends on room 2. With fewer than 2 mutable rooms, return one parent.
- **`elites` (MAP-Elites):**
  - The descriptor is a 5×5 grid:
    - `mean lanes(walls)` over mutable rooms, as `floor(...)` clamped to 0..4.
    - `mean exposureShare` × 5, clamped to 0..4.
  - Seed the grid with `initial`.
  - Loop: pick a uniform random filled cell, propose, evaluate, and replace the cell if it is empty or the new energy is lower.
  - Return the best over the archive and `cells` = the number filled.

### 3.2 Boss MCTS (`src/crawler/champion.ts`, `bosses.ts`, `simulation.ts`)

**`champion.ts`:**
- `export const ROLLOUTS = {count:0}`, incremented at the top of `rollout()`.
- `export const MCTS = {rollouts:81}`. It is mutable on purpose: champion-check sets it to the measured minimax mean.
- Add:
  ```ts
  export function mctsBossAction(s:BossSnapshot, profile:Profile, budget=MCTS.rollouts):Decision
  ```
  - The tree alternates boss-action (max) and reply (min) layers. Depth matches minimax `plies`, 1 or 2.
  - Expansion state reuses lines 337-341: cooldowns, boss, player, hpFraction, lastActions.
  - Leaf value = `rollout().value`. A ply-2 child adds `0.5 ×` its value.
  - UCB1 with `c = 1.4 × (spread of the values seen)`. Min layers negate.
  - No RNG. Ties break by `ACTION_ORDER` / `REPLY_ORDER` index, so replays stay deterministic.
  - Stop when the rollout count reaches `budget`. Return the most-visited root action.

**`simulation.ts`:** `bossPolicy?:'script'|'mcts'`.

**`bosses.ts:134`:** add an `'mcts'` branch. The default stays minimax in rooms and script in the strip.

**`scripts/champion-check.ts`:**
- Run the policies `['minimax','script','mcts']`.
- After the minimax pass, set `MCTS.rollouts = round(mean minimax rollouts per decision)`.
- Print rollouts per decision (p50 and p95) and latency per policy, next to the existing win rate, HP lost, vulnerability and entropy.
- The script uses 0 rollouts. State in the output that it is a no-search reference.

### 3.3 Bake-off script (`scripts/bakeoff.ts`, new; flags `--quick`, `--played`)

**Problems:**
- `STRIP_SETTINGS.seeds.dev.slice(0,12)` × `['echo','reed','fan']` × depths `[1,3,6]` × unseen `{3, 2}`. That is 216 problems (`--quick`: 2 seeds, 24 problems).
- `req = {seed, runId:1, revision:0, depth, build:starter(weapon), profile:clone(EMPTY_PROFILE), frozen, adaptiveBudget:false, budgetBias:0, experiment:true, difficulty:2}`
- With unseen = 2: `frozen = [planRules(req).rooms[0], null, null]`.
- Every algorithm gets the same `stretchProblem(req)`: same start (the rules seed), same scorer (the experiment energy with v2 and flex).

**Phase A (equal evaluations):** `{evaluations:900, ms:Infinity}`.

**Phase B (equal time):** `{evaluations:Infinity, ms: SA's Phase A ms on that problem}`. Label it non-reproducible.

**Table.** Write `results/bakeoff.md` and `results/bakeoff.json` (mkdir recursive) and print to the console. One row per algorithm per phase:
- mean best energy
- difference from SA with a `pairedBootstrap` interval by seed
- mean room `|pred − target|`
- legal-proposal rate = legal / evaluations
- planner ms p50 and p95
- cells filled (MAP-Elites only)
- evaluations used

**`--played`:**
- Take the top two by Phase A mean energy.
- Run `runStrip` on dev seeds 1001-1024 with echo, rotating bots, and planner = `fitPlanner(plannerFor(algo))`.
- Report window mean `|observed − target|` and `|observed − predicted|`, with paired bootstrap between the two.

### Phase 3 tests (`tests/search.test.ts`, new)

1. **`every algorithm stops at exactly 900 attempted evaluations, rules at 0`**: wrap `evaluate` with a counter.
2. **`every algorithm returns energy at most the initial energy and a stretch the evaluator accepts`**
3. **`eval-bounded search is deterministic per seed`**: deepEqual `best` and `energy` across two runs.
4. **`sa search equals planStretch`**: for a v2 request.
5. **`seam crossover takes rooms only from the parents and never alters frozen slots`**
6. **`MAP-Elites fills at least 2 cells on a 3-unseen problem`**
7. **`mcts respects its rollout budget and is deterministic`**: use `ROLLOUTS.count` and two calls on the same snapshot. Build the snapshot as `champion-check` does.
8. **`shipping code does not import search.ts`**:
   - `readFileSync` every `src/crawler/*.ts(x)`.
   - None contains `'./search.ts'`.
   - The `stripPlanning.ts` default planner is still `planStretch`.

**Verify:**
```
node --test tests/search.test.ts tests/strip-compat.test.ts
npm test
npm run lint
node scripts/bakeoff.ts --quick
node scripts/bakeoff.ts
node scripts/bakeoff.ts --played
node scripts/champion-check.ts --quick
```

### Phase 3 runtime

| Run | Estimate |
|---|---|
| Phase A | 216 × 6 × ~60 ms ≈ 1.5-2 min |
| Phase B | about the same |
| `--played` | 48 runs ≈ 1-2 min |
| `champion-check --quick` | 72 fights per policy; unknown, likely < 5 min. Use the full mode only if quick finishes in under 2 min. |

### Phase 3 acceptance

- Tests 1-8 pass.
- The table file exists with all 6 algorithms × 2 phases.
- `--played` finishes in under 10 min.
- No change to `DIRECTORS`, the room default planner, the strip default planner or the default `bossPolicy`.

---

## Risks

- **Collinearity.** `exposure`, `open`, `chokes` and `noOpening` are threat × something. NNLS may zero them, and then the honest result is "layout does not predict bot loss". Do not force them.
- **Bots are not humans.** Bots wake sleepers instead of sneaking, so the strip's sneak path is unmeasured. Human logs (step 2.7) are the check.
- **`waypoint` cost.** It runs against about 100 strip solids every tick, so the probe may show it dominates. If so, filter `game.walls` to solids within ±1 chunk inside `stripBot`. This is a shortcut and needs the comment.
- **Dropped windows.** Timeouts drop the open window. Report the timeout count; if it is above 10%, the bias goes in the report.
- **Search noise.** Fixed rollouts and a small tree (at most 81 leaves at 1 ply) mean MCTS can at best match minimax at equal budget. Read the result as that, not as a bug.
- **Seam crossover may be nearly free.** Rooms are independently legal, so GA's legal rate may be high. That contradicts PIVOT's guess. Report it.
- **Phase B is machine-dependent.** Never use it for the paper's primary claim.
- **Seed interpretation.** See decision 1.
- **Hidden test fixtures.** A deepEqual on `StripRun` shape, or a fixed-value assertion on strip controller commits, would break when `windows` is added or v2 is switched on. I did not grep for this; check during 2.5 and 2.7.

## Cut list, in order

1. Boss MCTS (keep script vs minimax numbers from champion-check).
2. The Phase B equal-time run.
3. Mortar, chakram and lance in strip fitting (keep echo, reed and fan).
4. The `early` and `noOpening` features.
5. `--played` for the second algorithm.
6. The download button. Keep the localStorage window log.

**Never cut:**
- v1 path identity (strip-compat hashes).
- The held-out guard.
- The exact 900-evaluation counting.
- The constant-guess baseline.
- `windows` out of `stripHash`.

I did not check per-tick strip cost, the `cover`/`close` bots' internal use of `EXIT` (they may need `stripBot` to override more than the idle case), whether the `dodgy` bot in strip-compat touches `predictorFeatures`, or the exact runtime of `champion-check`.
