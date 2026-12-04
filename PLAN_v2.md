# High Ground v2: Fuller Backend and Frontend (Haiku-built)

## Context

The working prototype is `highground/play.py`, a single file built on the validated engine in `highground/engine/sim.py` and `highground/engine/world.py`. Its tests pass: `tests/test_validation.py`, 9 tests.

The user wants two things fleshed out:

- **Backend:** a reusable engine, every search method, experiment CLI with CSV output and statistics, and faster simulations.
- **Frontend:** a fuller pygame game covering the full gameplay loop in the prompt.

Haiku `builder` agents do the building. Their work is reviewed between stages.

The original `PLAN.md` (research design) still applies. This plan replaces only its week schedule.

**Execution order:**

1. Stage B (backend): one agent.
2. Stage F1 (game core): one agent.
3. Stage F2 (game meta and polish): one agent.

The stages run in sequence. Each stage depends on the API of the one before it. I review and run the tests after each stage.

---

## Shared rules for every builder (paste into each prompt)

- Project root: `C:\Users\Calvyn\Desktop\CSC171`. Use `.venv\Scripts\python`. Windows, Python 3.13.
- Do minimal code. Do not refactor files outside your stage.
- Never loosen a test tolerance or delete a test to make it pass. If you cannot fix something, leave it failing and report it.
- Every physical or game constant goes in `highground/engine/params.json` with a `"source"` field. Unverified values get `"placeholder - verify"`. Never invent a citation.
- Code that starts a process pool must sit behind `if __name__ == "__main__":` or inside functions (Windows uses spawn).
- Results must be identical for the same seed, whatever the worker count.
- Final report: files changed, exact `pytest` summary, timings, deviations, unfinished items.

---

## Stage B: backend

### B1. Kernel speed (`highground/engine/sim.py`)

Measured: about 1.45 s per 3 h simulated run.

**Target:** at most 0.35 s per 2 h run (`t_end=7200`) on `maps/riverside.json` with 50 mm/h uniform rain, single thread, after JIT warmup.

Allowed changes:

- Replace `hf ** (7.0/3.0)` with `hf*hf*math.pow(hf, 1/3)` or an equivalent cheaper form.
- Fuse the per-step loops.
- Compute the 5-minute moving average only for a `track` mask. Add a new boolean `(ny,nx)` argument to `simulate`; the default is all cells. Callers pass the building mask.
- Sample the moving average every `ma_sample_s` seconds, set in params (for example 10 s), instead of every 1 s. Then wire `moving_average_window_s` from params, which removes the hard-coded 300 shortcut.

Not allowed:

- `fastmath`
- Changes to the physics equations
- Changes to tolerances in tests

All 9 existing tests must still pass. Report before and after timings. If the target is missed, report what was achieved.

### B2. New engine modules (move logic out of `play.py`; leave `play.py` itself untouched)

- **`params.json` additions**, each with a source:
  - `storm_depth_mm` 60, `storm_peak_mmh` 180, `sigma_min_m` 600, `sigma_range_m` 900, `point_areal_max` 2.0, `river_lag_max_s` 3600: placeholders.
  - `challenge_sim_s` 7200, with the source "shortcut: 1 h drain-out, upgrade to 10800 for final experiments".
  - `damage_curve`: `{"depth_m": [0,0.5,1,1.5,2,3,4,5,6], "fraction": [0,0.33,0.49,0.62,0.72,0.87,0.93,0.98,1.0], "source": "Huizinga et al. 2017 JRC105688, Asia residential - verify values against report"}`
  - `game_house_count` 20, `game_house_value` 100000, `costs` {barrier 10000, drain 40000, pond 60000}, `ga_pop` 28, `hc_batch` 8, `hc_step` 0.1, `hc_restart_after` 50.
- **`engine/world.py`:**
  - Add `from_dict(m)`. `load(path)` calls it.
  - Add `load(map_path, layout_path=None)`. A layout JSON has the keys `{"map", "buildings", "barriers", "drains", "ponds"}`, which override the map's own.
  - Add `save_layout(world_or_dict, path)`.
  - Add these fields to `World`: `surface` (np str array), `terrain_z` (elevation without defences), `defences` (dict `(i,j) -> "barrier"|"drain"|"pond"`), `raw` (source dict).
  - Keep the existing validation.
- **`engine/rain.py`:**
  - `N_GENES = 16`
  - `decode(genes, grid) -> (rain[12,ny,nx] mm/h, grid_with_lagged_river)`, moved from `play.py`.
  - `uniform(grid) -> (rain, grid)`
  - Invariants, asserted inside: map-mean depth equals `storm_depth_mm`, block mean ≤ peak, river volume in the window unchanged.
- **`engine/damage.py`:** `evaluate(world, genes=None, record=False, alpha=None, t_end=None) -> Evaluation(damage, per_building, depth, affected, result, rain)`.
  - `genes=None` means uniform rain.
  - `affected` = houses with a loss above 5% of their value.
  - It passes the building `track` mask. Remove the `np.array_equal(genes, UNIFORM)` hack in `play.py`'s logic; do not copy it.

### B3. Search package `highground/search/`

**`search/core.py`:**

```python
@dataclass
class SearchResult:
    method: str
    best_genes: np.ndarray
    best_damage: float
    damages: np.ndarray      # per evaluation, in order
    genes: np.ndarray        # (n_evals, 16)
    runtime_s: float

def run(world, method, budget, seed, pool=None, progress=None, stop=None) -> SearchResult
```

- `method` is one of `random`, `hillclimb` or `ga`.
- `progress(evals_done, best_damage, best_so_far_list)` is called after each batch.
- `stop` is a `threading.Event`. When set, return the results so far.
- With `pool=None`, evaluate serially.
- Use exactly `budget` evaluations.

**Methods:**

- **`search/ga.py`:** the GA from `play.py` (`breed`): pop `ga_pop`, elitism 2, tournament 3, SBX η=15, polynomial mutation η=20, p=1/16. Generations = `budget // pop`; the remainder evaluates a partial last generation. Elites are re-used, not re-evaluated, but each one counts toward the budget only once.
- **`search/random_search.py`:** `rng.random((budget,16))`, evaluated in batches.
- **`search/hill_climb.py`:**
  - Batch steepest ascent: draw `hc_batch` Gaussian neighbours (σ=`hc_step`, clipped to [0,1]) and evaluate them in parallel. Move if the best neighbour improves.
  - Restart at a random point after `hc_restart_after` evaluations without improvement.
  - The batch size is fixed, so results do not depend on the worker count.

### B4. Experiments `highground/experiments/`

**`run.py` CLI:**

```
python -m highground.experiments.run --maps riverside basin --layout PATH? --methods random hillclimb ga --seeds 10 --budget 300 --workers N --out results/NAME
```

Per map, also run uniform once. It writes three files:

- `evals.csv`: map, method, seed, eval, damage, best_so_far
- `summary.csv`: map, method, seed, best_damage, uniform_damage, affected, runtime_s, mass_balance_rel_error, alpha_half_rel_diff
  - The last column comes from re-running the best storm with `alpha=0.35`. Flag rows over 0.02.
- `best_<map>_<method>_<seed>.json`: genes, damage

**`analyze.py`:**

```
python -m highground.experiments.analyze results/NAME
```

- Per map:
  - median and IQR of best damage per method
  - pairwise Mann-Whitney U (`scipy.stats.mannwhitneyu`, two-sided) with Holm correction
  - Vargha-Delaney Â12, written by hand: `(rank-sum based)`
- Writes `stats.csv` and `anytime_<map>.png`: median best-so-far against evaluations, IQR band, one line per method, with a uniform reference line.
- Use the csv module and numpy. No pandas.

Add `scipy`, `matplotlib` and `pygame-ce` to `requirements.txt` with the versions installed.

### B5. Tests

**`tests/test_rain.py`:**

- volume, peak and river invariants over 50 random genomes plus the edge genomes (all 0, all 1, a one-hot)
- `uniform` gives a flat field

**`tests/test_search.py`, on a small 12×12 synthetic world so it runs fast:**

- each method uses exactly `budget` evaluations
- GA best-so-far never decreases
- same seed gives an identical `SearchResult.damages` with `pool=None` and with a 4-worker pool
- `stop` event honoured

**`tests/test_world.py`:**

- layout override round trip with `save_layout` and `load`
- overlapping occupancy rejected

Smoke: `run.py` with 1 map, 2 seeds, budget 30 finishes, then `analyze.py` produces `stats.csv` and a PNG.

---

## Stage F1: game core (`highground/game/`)

Entry point: `python -m highground.game` (`__main__.py`). Window 1280×800, 30 FPS. Map at (16, 56), 18 px per cell (720×720). Sidebar from x=752 to 1264. Top bar 40 px.

**Files:**

- **`app.py`:** main loop, scene manager (`set_scene(scene)`), shared `Session`.
- **`state.py`:**
  - `Session`: current `World` (from `world.from_dict`), `phase`, `buildings`, `defences`, undo stack, `attempts` list, `storm_library` list of `{id, genes, found_damage, attempt}`.
  - Helpers: `spent()`, `can_place(kind, cell) -> (bool, reason)`, `to_world()`.
- **`render.py`, procedural art, no external assets:**
  - **Base terrain surface, built once per map with numpy and cached:**
    - per-pixel noise speckle on surface colours (grass, bare, road, water)
    - hillshade from the elevation gradient (light from the north-west)
    - contour lines every 0.5 m where the elevation band changes between neighbours
  - **Water:**
    - each frame, take the depth grid, lerped between two replay frames for smooth motion
    - map depth to an RGBA ramp: shallow cyan with alpha 0.4, deep navy with alpha 0.9 at ≥1.5 m
    - draw at 40×40, then `smoothscale` to 720
    - subtle time-based shimmer on the river and on deep water
  - **Rain particles:** count and density proportional to local intensity per cell, slanted streaks plus splash dots, shown only during storm time.
  - **Sprites drawn with `pg.draw` at 18 px:**
    - House: walls plus roof. Damage tint: the roof goes red as the loss fraction rises, a water-line strip shows current depth, and the roof is cracked above 60%.
    - Barrier: stone wall autotiled to connect to adjacent barriers.
    - Drain: grate.
    - Pond: dark basin with a rim.
- **`ui.py`:**
  - `Button` (rect, label, hotkey, enabled, on_click)
  - `Panel`, `text()`
  - `sparkline(surface, rect, values)`, `bars(surface, rect, values, highlight)`
  - `Toast` messages (2 s)
  - `Tooltip` showing tile info: elevation, surface, water depth, max depth, house value and loss
- **`worker.py`:**
  - `ChallengeWorker(world, budget, seed)` runs `search.core.run(..., method="ga", pool, progress, stop)` in a daemon thread. It exposes `evals`, `best`, `history`, `done`, `error` and `result`, and has `cancel()`.
  - One `ProcessPoolExecutor(max(1, cpu-2, capped at ga_pop))` is created at app start and shut down on quit.

**Scenes (`scenes/*.py`), each with `handle(event)`, `update(dt)`, `draw(screen)`:**

1. **`settle.py`:**
   - Place `game_house_count` houses by clicking; right-click removes. Not allowed on water, road or occupied tiles.
   - Button "Use preset settlement" loads the map's own buildings.
   - "Lock settlement" is enabled only when the house count is reached (or the preset is used). It moves to Defend. Houses are locked after this.
2. **`defend.py`:**
   - Tool palette (barrier, drain, pond, erase; hotkeys 1–4) with costs and a budget bar.
   - Drag-paint. Ctrl+Z undo. "Clear defences".
   - Toasts explain refusals ("Over budget", "Can't build on water", "House here").
   - Buttons:
     - "Preview ordinary rain": a uniform-storm replay.
     - "Challenge settlement": choose storm intelligence (Quick 140, Normal 420, Thorough 1120 evaluations), then go to Challenge.
3. **`challenge.py`:**
   - Panel showing generation, storms tried / budget, worst damage so far (% of settlement value), progress bar and a live sparkline.
   - Cancel goes back to Defend.
   - On completion, evaluate the best storm with `record=True` (in the worker thread) and go to Replay.
4. **`replay.py`:**
   - Play/pause (Space), speed 0.25–8× (Up/Down), a timeline scrubber bar that can be clicked or dragged, R restart.
   - Layer toggles: `D` depth, `M` max depth so far, `F` rain footprint heat overlay.
   - Sidebar: clock, current rain intensity, hyetograph bars with the current block highlighted, running loss total.
   - Clicking a house pins its tooltip.
   - "Debrief" button, or the end of playback, goes to Debrief (Debrief is a stub in F1: a text total plus "Back to defend").

Delete nothing. `play.py` stays until F2.

---

## Stage F2: game meta and polish

1. **`scenes/title.py` + `scenes/map_select.py`:**
   - Title with the tagline "You build a settlement. The algorithm finds its weakness."
   - Four map cards with a thumbnail (the cached base terrain scaled down), a one-line description and the best stars earned this session.
2. **`scenes/debrief.py` (full):**
   - Total loss and % of value.
   - Houses affected.
   - **Comparison line:** "Ordinary rain: X, worst storm found: Y". Uniform is evaluated once per layout and cached.
   - Resilience stars by worst-storm loss share: <5% ★★★, <15% ★★, <30% ★, else none.
   - Mini damage map with the 5 worst houses outlined.
   - Storm card: hyetograph, footprint and river-lag text.
   - Attempts table: attempt number, spent, defences, worst loss, ordinary loss.
   - Buttons: Replay, Redesign defences, Storm library, Map select.
3. **`scenes/library.py`:**
   - Lists stored storms.
   - "Test all against current defences" evaluates each storm on the pool and shows a new loss next to the loss when found.
   - Click a storm to replay it on the current layout.
4. **Save/load:** F5 saves a layout to `layouts/<map>_player.json` through `world.save_layout`; F9 loads it. This works with `experiments/run.py --layout`.
5. **Polish:**
   - Scene fade transitions (150 ms).
   - Hover highlight on cells and buttons.
   - A consistent palette defined once in `render.py`.
   - Help overlay (H) listing the controls for the current scene.
6. **Clean-up:** delete `highground/play.py`. Point the README run instructions at `python -m highground.game`. Write a short `README.md` covering run, experiment and analyze commands.

---

## Verification (done by me after each stage)

**After B:**

- `pytest -q` passes in full.
- Run the timing script and compare it with the 0.35 s target.
- `python -m highground.experiments.run --maps riverside --methods random hillclimb ga --seeds 3 --budget 112 --out results/smoke`, then `analyze.py`. Check that the CSV files and the PNG exist and that the `alpha_half_rel_diff` column is below 0.02.
- Run it again and check that `summary.csv` is identical apart from `runtime_s`.

**After F1 and F2:**

- Headless pygame smoke test (SDL dummy driver, scripted events, as in this session) drives: settle preset → defend (place barrier, drain, pond) → Quick challenge → replay → debrief → library "test all".
- Screenshot each scene and inspect it.
- No exceptions.

**Final:** `pytest -q` passes in full, and I report what still needs a real play-test with mouse and keyboard.

## Risks

| Risk | Handling |
|---|---|
| Haiku breaks physics while optimising | The 9 validation tests guard it. I review the `sim.py` diff before F1 |
| The 0.35 s target is missed | The game still works at the current speed. Quick/Normal budgets keep waits under about 30 s on 26 workers |
| Placeholder damage curve or rainfall values | Labelled in `params.json`. Not used for final claims until verified |
| Stage F is large for one Haiku run | Split into F1 and F2. F1 ends with a playable loop |
