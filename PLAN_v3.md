# High Ground v3: act on verdict.md (PSO, fixed river, honest scoring, replay export)

## Context

`C:\Users\Calvyn\Documents\Codex\2026-11-24\new-chat-4\verdict.md` is an external review of the project. The user decided:

- **PSO is the sole optimizer**, as the verdict says.
- **Web work is an export file only.** No React or Three.js code in this build.

## Assessment of the verdict (claims checked against the code)

| Claim | Check | Result |
|---|---|---|
| Halving `alpha` may leave the 2 s `dt` cap in control | `sim.py:110-112`; a 3 h run took exactly 5400 steps = 10800 s / 2 s | **Confirmed, and serious.** `test_8` and the `alpha_half_rel_diff` column compared near-identical runs. My earlier convergence claims are not valid evidence |
| River shifting changes peak discharge | `rain.py` shifts even at the midpoint gene (it aligns the river with the rain peak) and rescales | Confirmed |
| Stars are awarded on previews and single replays | `debrief.py:29` runs on every entry | Confirmed |
| Placing a house changes neither surface nor flow | `world.from_dict` takes surface only from the map | Confirmed |
| The comparison is PSO against a fixed library only | Design choice | Accepted. It shows whether PSO adds value over those presets, **not** that PSO is the best optimizer. The write-up must say so |

One consequence of dropping the GA: `prompt.md`'s title and questions name it. The docs are retitled to "Same Rain, Different Damage: Using Particle Swarm Optimization to Discover Flood Vulnerabilities in Simulated Settlements".

**Not in this build:** the web viewer, FastAPI, a Philippine art restyle, local rainfall data, and the human playtest (which only the user can do).

## Step 0 (me)

- Snapshot `highground/`, `maps/`, `tests/`, `scripts/` and `requirements.txt` to `archive/v2_ga/`, so the GA pilot stays reproducible with its own decoder.
- Copy this plan to `PLAN_v3.md`.

## Shared builder rules

- Project root: `C:\Users\Calvyn\Desktop\CSC171`. Use `.venv\Scripts\python`. Do not touch `archive/`.
- Never loosen a tolerance or delete a failing check to make it pass. Report failures.
- Constants go in `params.json` with a `"source"`. Unverified values get `"placeholder - verify"`.
- Process pools are capped at `min(8, cpu-2)`.
- The same seed must give the same result with any worker count.

## Stage R1: engine, search, experiments, export (Haiku `builder`)

### Time step

- `sim.simulate(..., dt_cap=None)` overrides `dt_cap_s`.
- Report `steps` and `max_dt`.
- `test_8` compares default against `dt_cap/4` **and** `alpha/2`. It asserts that the step count at least doubles, then applies the same 2% limit to building damage on all 4 maps, using the uniform storm and one late-peak storm. If it fails, report it and lower the default `dt_cap_s` only if that fixes convergence.

### Storm model (`engine/rain.py`)

- `N_GENES = 15` (12 weights, cx, cy, width).
- Delete the shift-and-rescale block and the `river_lag_max_s` param. The grid is returned unchanged.
- `stats(rain)` returns the delivered volume depth, maximum cell intensity and maximum map-average intensity.
- Assert the cell maximum is at most `storm_peak_mmh * point_areal_max`.
- `GENOME_VERSION = 2` is written into every saved storm. Loading a 16-value storm raises a clear error.

### PSO (`search/pso.py`)

- 20 particles. Inertia 0.7298, c1 = c2 = 1.49618 (Clerc and Kennedy constriction; mark "verify").
- Velocity clamp 0.2. Positions clip to [0,1], with that velocity component zeroed.
- Synchronous updates. Personal and global bests always stay paired with their genes.
- Use the existing `Recorder` in `search/core.py`, with exactly `budget` evaluations (140 = 20 initial + 6 updates).
- `core.run(world, budget, seed, pool, progress, stop)` replaces the `method` argument.
- Delete `ga.py`, `hill_climb.py` and `random_search.py`.

### Fixed library (`search/library.py`)

- 140 deterministic storms: 7 peak windows (4 heavy blocks starting at 0,1,3,4,5,7,8; weight 1 against 0.25 elsewhere) × 5 footprint centres (gene pairs (.5,.5), (.25,.5), (.75,.5), (.5,.25), (.5,.75)) × 4 widths (0, .33, .67, 1).
- `SCORING_SET`: a fixed, documented subset of 8 of those storms, covering early, middle and late peaks and the different positions.

### Experiments

- Two maps (riverside, flat), with two committed layouts each (`layouts/exp/<map>_A.json` and `_B.json`): same buildings, same spend, different defence placement. A seeded script generates them.
- `run.py --maps --layouts --seeds --budget 140`:
  - Evaluates the library once per layout.
  - Runs PSO per seed.
  - Records best at evaluation 20 and at the final evaluation, loss as % of total house value, affected count, houses affected by the PSO best that **no** library storm affects, rain stats, runtime, step count, balance error, and the refined-time-step relative difference.
- `analyze.py`, per layout: library maximum, PSO median and IQR, median difference in percentage points, fraction of runs beating the library, improvement from evaluation 20 to the end, one-sample Wilcoxon against the library value, and an anytime plot with a library line.

### Export (`experiments/export.py`)

```
python -m highground.experiments.export --map M --layout A [--layout B] --storm FILE --out DIR
```

- `replay.json`: schema version, engine settings, params snapshot, seed, grid size, metres per tile, row order, units, terrain elevations, surface classes, buildings with ids, each layout with its id and defences, storm genes and rain blocks, frame time stamps, per-house loss and total score.
- `depth_<layout>.bin`: little-endian float32, `[frames, ny, nx]`.
- A test reads the files back and checks that depths and losses equal the engine's.

### Tests

Update `test_rain.py` and `test_search.py` for 15 genes and PSO. Cover:

- fixed volume
- river series identical for every genome
- exact evaluation count
- best score equals a re-evaluation
- repeatability across worker counts
- library has 140 unique valid storms

## Stage R2: game loop (Haiku `builder`)

- **Worker:** uses PSO. The challenge screen shows simulations done, swarm updates and best loss. Buttons are labelled "search effort" 140 / 420 / 1120.
- **Start of a map:** preset town with a short undefended replay (skippable) that lists the first houses to flood. Free house placement becomes a "Sandbox" button. Sandbox earns no stars, and the UI says houses only mark where damage is measured.
- **Retry:** "Retry same storm" is the main button on the defend screen. It replays the last storm on the current layout and shows houses newly saved or newly flooded against the previous run.
- **Saved storms:** after each PSO challenge, all saved storms are re-run on the current layout. The reported worst is the maximum over saved and new.
- **Scored round:**
  - A "Score my town" button runs `SCORING_SET` on the current layout and on the undefended layout.
  - Score = worst loss in the set. Show damage avoided.
  - Stars come from the avoided fraction (5% / 15% / 30%, placeholders). If the undefended loss is zero, a zero defended loss earns 3.
  - **Only this button awards stars.** Remove the award from `debrief.py`.
- **Debrief:** remove the river-lag text.
- **Tooltips:** always show elevation and remaining funds while building.
- `README.md` documents the new commands.
- Headless smoke test across all 4 maps with screenshots, all viewed.

## Verification (me, after each stage)

- Full `pytest -q`.
- **R1:**
  - Read the diffs of `sim.py`, `rain.py` and `pso.py`.
  - Confirm the step counts really differ in the convergence check.
  - Run a pilot (2 maps × 2 layouts × 5 seeds × 140), then `analyze`, and report the numbers as they are.
  - Check how achievable the star thresholds are by scoring layouts A and B against undefended.
- **R2:** run the headless smoke test and inspect screenshots, including checking that previews award no stars.
- Update `STATUS.md`: what changed, the pilot figures, that earlier convergence evidence was invalid, and what is still unverified.

## Risks

| Risk | Handling |
|---|---|
| A real convergence check fails | Report it. Lower the `dt` cap and accept slower runs. Do not widen the 2% limit |
| PSO does not beat the library | A valid result. Report it |
| Defences within budget barely reduce damage, so no stars are reachable | Measure in R1 verification and report before tuning thresholds |
