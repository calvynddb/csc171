# HIGH GROUND: Research and Implementation Plan

## Context

`C:\Users\Calvyn\Desktop\CSC171\prompt.md` asks for a critical evaluation and a full plan, with no code yet, for **High Ground**. High Ground is a tile-based flood game where a Genetic Algorithm (GA) searches for the most damaging *plausible* rainfall scenario against a settlement the player designed. The folder holds only `prompt.md`, so this is a greenfield project. The user's priorities, in order: a defensible CS research problem, a realistic and consistent simulation, a reusable algorithm, fun gameplay, polish, and finishing in about one month.

After the plan is approved, the first action is to copy this plan into `C:\Users\Calvyn\Desktop\CSC171\PLAN.md` so it lives with the project.

---

## 1. Critical evaluation (questions 1, 3 and 12 in the prompt)

### 1.1 Is the problem meaningful enough for a GA? Yes, with one change to the storm model.

- **Why the problem is valid:** It is black-box worst-case search over an expensive, non-differentiable simulator with constraints. The literature calls this *falsification*, *search-based critical-scenario generation* or *stress testing* (Corso et al., 2021 survey; Ben Abdessalem et al., 2016; Lee et al., AST). Flood hydrology has the same question under the name "worst-case precipitation input" (Felder & Weingartner, 2016). The problem framing is sound.
- **Problem with the proposed chromosome: scale.** A 30×30 map at a typical 10 m cell is 300 m wide. Convective storm cells are kilometres across and move at metres per second. At that scale "storm start X/Y, movement direction, speed" is physically meaningless: the whole map gets the same rain, and a moving storm crosses it in about a minute. Ochoa-Rodriguez et al. (2015) found that, for urban catchments, **temporal rainfall resolution affects outputs more than spatial resolution**, and that the effect of spatial resolution **drops quickly as catchment area grows**. de Lima & Singh (2002) show that storm movement matters mainly when the storm moves at a speed comparable to the runoff, on catchments big enough for that to happen.
- **Recommendation:**
  - Use **40×40 cells at 25 m**, a 1 km × 1 km small urban catchment. This is the scale of the cited urban pluvial studies.
  - Make the **temporal hyetograph shape the main search dimension**.
  - Add a **coarse, bounded spatial footprint** (static, with a minimum size).
  - Add **upstream river-inflow timing** relative to the rain peak. This is compound pluvial plus fluvial flooding, and it is what produces the "water trapped behind barriers" story in the prompt.
  - **Drop storm movement** from the MVP. Keep it as an optional ablation on a larger map (for example 64×64 at 50 m).
- **Would a simple search suffice?** It might. With about 16 genes and a fairly smooth landscape, random search or hill climbing could match the GA. The study is designed so that this outcome is still a valid result: it reports *when* the GA helps, measured by landscape analysis and evaluations-to-threshold, rather than assuming that it does.

### 1.2 Defensible research gap (no manufactured novelty)

Each of these pieces exists already:

- GA or NSGA-II optimisation of flood *defences* under **fixed** design storms (e.g., Rehman et al., 2025, J. Flood Risk Mgmt).
- Worst-case spatio-temporal rainfall found by **random sampling** of about 10⁴ patterns (Felder & Weingartner, 2016).
- Search-based critical-scenario testing in **software and cyber-physical systems** (Ben Abdessalem et al., 2016; Corso et al., 2021).

**The gap is narrower:** no study found so far makes a controlled, equal-budget, statistically tested comparison of evolutionary search against random and uniform rainfall for finding **equal-volume, plausibility-constrained** rainfall scenarios that maximise **building damage** in a **given settlement layout**. None also examines how the layout changes which scenarios are worst.

The contribution is an *empirical methodology study* plus an *open, reproducible testbed*. It is not a new algorithm or hydraulic model. Wording for the paper: "applies established search-based stress-testing methodology to pluvial flood scenarios in a simplified grid model."

### 1.3 Worst-case versus found-a-bad-case

The GA returns a **lower bound** on the worst-case damage, not the maximum. The report must say this. To estimate the gap, compute a "best-known" reference per map and layout from very long runs (about 20k evaluations, several GA and hill-climbing restarts). Report each method's distance from that reference. Do not claim optimality.

---

## 2. Literature base (question 2), each item checked for relevance

| Area | Source | What it supports |
|---|---|---|
| CA flood models | Ghimire et al. 2013, *J. Hydroinformatics* 15(3):676–686 (CADDIES); Guidolin et al. 2016, *Env. Modelling & Software* 84:378–394 (WCA2D) | Grid-based rule models give acceptable depths far faster than full shallow-water solvers |
| Local-inertial (chosen) | Bates, Horritt & Fewtrell 2010, *J. Hydrology* 387:33–45; de Almeida et al. 2012 (stability) | Simple explicit flux scheme, mass-conservative by construction, used in LISFLOOD-FP |
| Virtual pipes (graphics lineage) | Mei, Decaudin & Hu 2007, Pacific Graphics, after O'Brien & Hodgins 1995 | Same flux-on-faces idea as local-inertial; supports the visual and GPU angle |
| Rapid urban damage models | Jamali et al. 2018, *J. Hydrology* 564:1085–1098 (RUFIDAM); Jamali et al. 2019 (CA-ffé) | Simplified models work for damage screening; reported weaker where velocities are high |
| Rainfall resolution vs. scale | Ochoa-Rodriguez et al. 2015, *J. Hydrology* 531:389–407 | Basis for prioritising temporal over spatial genes |
| Storm movement | de Lima & Singh 2002, *Adv. Water Resources* 25:817–828 | Movement matters mainly at larger scales; justifies dropping it from the MVP |
| Temporal storm patterns | Huff 1967, *Water Resources Research* 3(4) (quartile curves) | Plausible hyetograph shapes; used to bound and validate temporal genes |
| Worst-case precipitation | Felder & Weingartner 2016, *Hydrol. Sci. J.* 61(14):2600–2609 | Closest prior work (random sampling); the main baseline in related work |
| Storm transposition | Wright, Yu & England 2020, *J. Hydrology* (SST review; RainyDay) | Plausibility: realistic scenarios come from moving real storm *shapes*, not arbitrary fields |
| Depth-damage | Huizinga, de Moel & Szewczyk 2017, JRC105688 | Standard, citable damage curves (use the Asia residential curve) |
| Search-based critical scenarios | Ben Abdessalem et al. 2016 (ASE); Corso et al. 2021 (JAIR survey); Lee et al. (AST) | The CS framing: falsification and stress testing of black-box simulators |
| Statistics for randomised algorithms | Arcuri & Briand 2011 (ICSE); 2014 (*STVR* 24(3)) | 30+ runs, Mann-Whitney U, Vargha-Delaney Â12, multiple-comparison correction |
| GA design under fixed storms | Rehman et al. 2025, *J. Flood Risk Mgmt* | Shows the inverse problem (design optimisation) is common; ours is the adversarial counterpart |

Two items are cited from abstracts only so far: Arcuri & Briand's specific Â12 recommendation and de Lima & Singh's numbers. Read the full texts during Week 1 before citing them. Local parameters (rain depth, peak intensity) should come from the **PAGASA RIDF tables** for the chosen station. Fixed values below are placeholders until then.

---

## 3. Flood simulation (questions 4 and 11)

### 3.1 Choice: local-inertial on a uniform grid (Bates et al. 2010)

- **Why not pure CA (WCA2D)?** WCA2D is faster per step, but its weights are harder to defend parameter by parameter.
- **Why not full SWE?** Too much work and too slow for the time available.
- **Why local-inertial?** It uses a physical equation (momentum without advection, Manning friction), has one stability rule (CFL), and computes face fluxes, so mass is conserved exactly. It looks the same as virtual-pipe water in the game.

**Units:** metres, seconds, cubic metres. Rainfall is entered in mm and mm/h and converted.

**Per cell:**

- `z` ground elevation (m)
- `h` water depth (m)
- surface class
- infiltration state
- `n` Manning coefficient
- occupancy (building, barrier, drain, pond)

**Per step `dt`:**

1. **Rain:** `h += r(x,y,t)·dt`.
2. **Infiltration:** *initial-and-continuing loss* model. Each surface has an initial loss IL (mm) and a continuing loss CL (mm/h), capped by available water. This is a standard, simple lumped method. Use Green-Ampt only if time permits.
3. **Face flux** (local-inertial):

   `q ← (q − g·h_f·dt·∂η/∂x) / (1 + g·dt·n²·|q| / h_f^{7/3})`

   where `η = z + h` is the water surface and `h_f = max(η_i, η_j) − max(z_i, z_j)` is the flow depth at the face.
4. **Flux limiter:** scale a cell's total outflow so that it never exceeds the water in the cell. This keeps depths non-negative without clipping, so no water is created.
5. **Update depth:** `h += dt·(Σq_in − Σq_out)/Δx`.
6. **Drains:** remove `min(h·A, Q_cap·dt)` from drain cells and add it to the `V_drained` counter.
7. **Boundaries:** downstream edge and river outlet use free outflow (normal depth). Add the removed water to `V_out`. The upstream river edge receives the inflow hydrograph.
8. **Time step:** `dt = α·Δx/√(g·h_max)`, with α ≈ 0.7.

**Infrastructure emerges from the same rules, with no special-case scripting:**

| Item | Physical rule | Limit that emerges |
|---|---|---|
| Barrier (berm) | Cell crest raised by `H` (for example 0.5 m or 1.0 m) | Overtopped when `η > z+H`; traps water behind it |
| Drain | Cell sink at capacity `Q_cap` (m³/s) | Saturates in intense bursts |
| Retention pond | Cell excavated by depth `d`, storage `A·d` | Full ponds spill like any other cell |

**Water balance, checked every run:**

`V_rain + V_inflow = ΔV_surface + V_infiltrated + V_drained + V_out`

Accumulate all terms in float64. Fail the evaluation if `|error|/V_in > 1e-9`.

**Building exposure:** a building cell's exposure is the **maximum of its 5-minute moving-average depth**. This filters out single-step numerical spikes that the GA could otherwise exploit. Duration above 0.3 m is recorded as a secondary metric.

### 3.2 Validation suite (Week 1, before any GA work), as automated tests

1. Tilted plane: water moves downhill, and the steady-state outflow equals the rain input.
2. Closed depression: fills to the volume rained in, with a flat final surface (lake-at-rest stays at rest, no spurious flow).
3. Barrier: zero flux while `η < crest`; flow starts once overtopped.
4. Drain: removal rate equals `Q_cap` when ponded and equals the inflow when there is less water.
5. Pond: stores exactly `A·d`, then spills.
6. Mass balance within 1e-9 for all of the above and for every map under a uniform storm.
7. Determinism: the same seed and inputs give bit-identical results.
8. Grid and time-step convergence: halving `dt` (α 0.7 → 0.35) changes building damage by less than 2%. The same check runs on the **GA's best storm for every experiment**, which is the main defence against numerical exploits.
9. Optional sanity check: dam-break or flat-plane analytical case against Bates et al. (2010), if time permits.

### 3.3 Stated limitations (for the report)

- No sewer network hydraulics (drains are point sinks).
- No velocity-dependent damage.
- Synthetic terrain.
- Lumped infiltration.
- 25 m cells cannot resolve streets or buildings.
- No calibration against observed floods.

**Required before any engineering use:** calibration and validation against a benchmark model (LISFLOOD-FP or HEC-RAS 2D) and observed events, LiDAR terrain, and coupling to a sewer network (SWMM).

---

## 4. Genetic algorithm design (questions 5 and 11)

### 4.1 Chromosome: 16 real genes in [0, 1]

| Genes | Meaning | Decoding / constraint |
|---|---|---|
| `w1..w12` | Temporal weights for twelve 5-minute blocks of a 60-minute storm | Normalised to sum 1, giving the hyetograph |
| `cx, cy` | Centre of the storm footprint; may lie up to 0.5 map widths off the map | Isotropic Gaussian footprint |
| `σ` | Footprint width | Lower bound σ ≥ 0.6 km. This enforces minimum coverage and rules out "rain on one house" |
| `τ` | River inflow peak lag relative to the rain peak | ±60 min; inflow volume is fixed |

**Repair operator, shared by every method so the comparison is fair:**

1. Spatial field `S`: normalise to mean 1 over the map. Clip so that max/mean ≤ 2.0 (a plausibility bound on point/areal ratio, set from areal-reduction-factor literature). Renormalise.
2. Temporal profile `P`: scale to the total depth `D`. Clip each block to the peak-intensity cap `I_max` (taken from local RIDF). Redistribute the excess to the other blocks, repeating until no block exceeds the cap.
3. Result: `r(x,y,t) = D·P(t)·S(x,y)`. Total map volume = `D·A_map`, **identical for every individual**. This is asserted in code.

**Why this representation:**

- It is low-dimensional and physically interpretable ("front-loaded storm centred on the hills, coinciding with the river peak").
- The constraints hold by construction, not through penalties, so the GA cannot win on volume.
- Temporal genes can be compared with Huff quartile curves to show that discovered storms are realistic.

### 4.2 Fitness

`F = Σ_buildings value_i · d(h_i)`

- `d` is the JRC Asia residential depth-damage curve, interpolated.
- `h_i` is the filtered maximum depth from §3.1.
- Use a **single objective**, and justify it: the depth-damage function is the published, standard way to turn hazard into consequence. Weighted sums of ad-hoc metrics (flooded area, duration) are arbitrary and reward "dramatic but harmless" floods.
- Buildings affected, duration and flooded fraction are **reported, not optimised**.
- Optional extension: a two-objective analysis (damage vs. buildings affected) with NSGA-II.

### 4.3 Operators (standard and citable)

- Population 40. Elitism 2. Tournament selection with k = 3.
- **SBX crossover** (Deb & Agrawal, 1995), p = 0.9, η_c = 15.
- **Polynomial mutation**, p = 1/16 per gene, η_m = 20.
- Repair runs after crossover and mutation.
- **Termination:** a fixed evaluation budget, the only fair criterion for experiments (for example 2,000 evaluations, which is 50 generations). The game also uses stagnation: stop after 8 generations with less than 1% improvement.
- Record best, mean and diversity per generation, plus every evaluated genome and its fitness. Random search and hill climbing write the same log format.

### 4.4 Baselines (same sampler, same repair, same budget)

1. **Uniform:** flat hyetograph at `D/60min`, uniform space, τ = 0. Deterministic, 1 evaluation.
2. **Design storm:** Huff 2nd-quartile median curve, uniform space. This is what a practitioner would actually test. 1 evaluation.
3. **Random search:** N samples from the GA's initialisation distribution.
4. **Hill climbing:** Gaussian perturbation (σ = 0.1) with random restart after 50 evaluations without improvement.
5. Optional, recommended: **CMA-ES** via the `cma` package. It is a strong modern optimiser and an honest test of "is a GA the right tool?"

---

## 5. Computational performance (question 6)

**Cost per simulation:**

- 1,600 cells. Storm 60 min plus 120 min drainage, so about 10,800 s simulated.
- `dt` ≈ 0.7·25/√(9.81·1 m) ≈ 5.6 s at 1 m depth; budget 2–3 s at worst. That gives about 4,000–5,000 steps.

**Engine:** NumPy arrays with **Numba `@njit` kernels**. Estimated **10–30 ms per simulation** on one core; to be measured in Week 1.

**Parallelism:** across individuals with `multiprocessing.Pool`. Each worker loads the world once; the kernel stays single-threaded so results stay deterministic.

**Throughput:**

- Game challenge of 1,500 evaluations on 8 cores: about 3–6 s.
- Full experiment of 5 methods × 4 maps × 2 layouts × 30 seeds × 2,000 evaluations ≈ 2.4M simulations: about 2–5 h on 8 cores.

**Fallbacks, in order:**

1. Shorter drain-out tail.
2. 32×32 grid.
3. Early stop once all buildings are dry.
4. Surrogate pre-screening (Ben Abdessalem-style). This is out of scope unless needed.

The game never renders during search. Replay re-runs the best genome with `record=True` and stores a depth frame every 30 simulated seconds. Results are deterministic, so the replay is exact.

---

## 6. Game design (question 7)

**Loop (as specified):**

1. Pick a map.
2. Place N houses within budget, then lock them.
3. Build barriers, drains and ponds.
4. Press **Challenge**.
5. Watch the progress panel (generation, evaluations, best damage, sparkline).
6. Watch the replay of the worst storm.
7. Read the debrief.
8. Redesign.
9. Challenge again.

**Mechanics that keep it engaging with few systems:**

- **Storm Library:** every storm the GA has found is saved. A redesign is tested against **all past storms plus a new GA run**. The player cannot overfit to one storm, the "adapting opponent" feels real, and this directly operationalises secondary research question 4.
- **Resilience score:** `1 − damage_GA(layout)/damage_GA(undefended)` per map, shown as 1–3 stars. Undefended is a fixed reference run.
- **Difficulty = storm intelligence:** the GA evaluation budget (300, 1,000 or 3,000). It is honest and easy to explain.
- **Debrief:**
  - Damage map, with the worst-hit houses outlined.
  - The storm's hyetograph and footprint, with the river-lag marker.
  - A comparison line: "Uniform rain would have caused X; this storm caused Y."
  - This makes the discovery explicit.
- **Inspection:** click a tile for elevation, depth, maximum depth and damage. Replay controls: pause, 0.5×, 1×, 4×, restart, rain overlay toggle.

---

## 7. Architecture (question 8)

```
CSC171/
  highground/
    engine/      world.py (JSON map load/validate), sim.py (Numba kernel + water balance),
                 rain.py (genome→repair→r(x,y,t)), damage.py (JRC curve, exposure filter)
    search/      common.py (sampler, repair hook, budget counter, logger), ga.py,
                 random_search.py, hill_climb.py, baselines.py (uniform, Huff)
    experiments/ run.py (CLI: config → CSV/JSONL), analyze.py (stats + plots)
    game/        main.py (pygame-ce), scenes/{build,challenge,replay,debrief}.py, assets/
  maps/          riverside.json, basin.json, flat.json, slope.json (+ layouts per map)
  tests/         test_validation.py (§3.2), test_repair.py (volume/cap invariants), test_ga.py
  PLAN.md
```

- **Dependency rule:** `game → search → engine`. The engine and search never import pygame.
- **Single public entry:** `evaluate(world, genome, params) -> Result(damage, per_building, balance, frames?)`.
- **CLI for independent use:** `python -m highground.experiments.run --map maps/riverside.json --method ga --budget 2000 --seed 7 --out results/`
- **Outputs:** best genome (JSON), depth and damage maps (CSV/PNG), generation log (CSV).
- **Map JSON:** `cell_size_m`, an elevation grid, a surface grid, river inflow hydrograph, houses with values, infrastructure, and a budget.
- **Four predefined maps:** riverside, basin ringed by hills, flat urban, slope. They are generated once by a seeded script and checked in, so experiments use fixed files.

---

## 8. Technology stack (question 9)

| Need | Choice | Reason |
|---|---|---|
| Engine | Python 3.12 + NumPy + Numba | One language; near-C speed for the kernel; easy to test |
| Search | Own GA, about 150 lines | Transparent and teachable; needed in a CS course. `cma` for the CMA-ES baseline |
| Experiments | pandas, SciPy (`mannwhitneyu`, `kruskal`), matplotlib | Standard tools |
| Game | **pygame-ce** | Same process and language as the engine; enough for 16-px pixel art on a 40×40 grid (640 px) |
| Tests | pytest | Standard |

**Rejected:**

- **Godot or Unity:** better tooling, but two languages and an engine port double the work in one month.
- **Web (TypeScript):** shareable, but the engine would have to be ported, or written twice.

The engine and the game would then each need checks to show they give the same results.

---

## 9. Experimental methodology

**Independent variables:**

- Method (uniform, Huff, random, hill climbing, GA, optional CMA-ES)
- Map (4)
- Layout (per map: *baseline* plus *redesigned*, fixed JSON files, so there is no human in the loop)
- Budget (250, 500, 1,000, 2,000 evaluations, read from the anytime curve)

**Dependent variables:**

- Best damage found
- Evaluations to reach 95% of best-known
- Buildings affected
- Runtime
- Spread across seeds (IQR)

**Protocol:**

- 30 independent seeds per cell.
- Identical initial conditions, sampler and repair.
- Per-evaluation logging to CSV.

**Statistics (Arcuri & Briand):**

- Kruskal-Wallis across methods, then pairwise Mann-Whitney U with Holm correction.
- **Vargha-Delaney Â12** effect sizes.
- Median and IQR anytime curves.

**Research question mapping:**

- **Primary RQ:** GA vs. random vs. hill climbing at equal budgets. Report Â12 and evaluations-to-threshold.
- **SRQ1 (hidden vulnerabilities):** the GA-best versus the uniform storm. Compare damage ratio and the Jaccard overlap of damaged-building sets. Low overlap means different vulnerabilities, not just more of the same.
- **SRQ2 (evaluations needed):** evaluations-to-95%-of-best-known, per method.
- **SRQ3 (design influence):** how the worst storm's parameters (τ, footprint location, temporal quartile) shift between layouts and maps.
- **SRQ4 (redesign robustness):**
  - Redesigned layout vs. (a) the old worst storm, (b) a new GA search, (c) 1,000 random storms, giving the damage distribution, 90th percentile and maximum.
  - The redesign rule is fixed in advance, for example "replace barriers that trap water with a pond plus drain".

**Landscape analysis:** random-walk autocorrelation and the number of distinct local optima found by hill climbing. Use these to *explain* the outcome whichever way it goes. If hill climbing ties with the GA, the finding is "the landscape is near-unimodal, and simple stress testing suffices". That is still a publishable, honest answer.

**Anti-exploit checks on every best-found storm:**

1. Mass-balance pass.
2. Half-`dt` re-run within 2%.
3. Constraint assertion: volume, cap, coverage.
4. Visual inspection of the 3 top storms per map.
5. Compare the temporal shape against the range of Huff curves. Flag storms outside the 10–90% envelope as "plausible within the stated constraints, but atypical".

---

## 10. Minimum viable product

**Included:**

- 4 fixed maps.
- House placement and lock.
- Barrier, drain and pond.
- Validated local-inertial engine.
- 16-gene GA, random search, hill climbing, uniform and Huff baselines.
- Background challenge with a progress sparkline.
- Replay with pause and speed controls.
- Debrief with damage map and hyetograph.
- CLI experiment runner with CSV output and analysis script.
- Validation test suite.

**Not in the MVP:**

- Moving storms
- Procedural maps
- Terrain editor
- Sound
- Difficulty levels beyond the evaluation budget
- Simulated-annealing defence optimiser
- Storm Library beyond "last 5 storms"

---

## 11. Timeline (4 weeks, intermittent)

| Week | Milestone | Done when |
|---|---|---|
| 1 | Engine, maps, validation | Tests §3.2 pass; 4 map JSON files; simulation time measured; Week-1 reading (verify citations, PAGASA RIDF values) |
| 2 | Rain decoding and repair, damage, all search methods, experiment CLI | Repair invariants tested; pilot run (1 map × 5 seeds) gives anytime curves; anti-exploit checks automated |
| 3 | pygame-ce game: build, challenge (worker pool and progress queue), replay, debrief | Full loop playable on 1 map, then all 4 |
| 4 | Full experiment batch (runs overnight), statistics, figures, write-up, visual polish | Results tables and plots; report draft; packaged build |

Buffer: Week 4 polish is the first thing to give way.

---

## 12. Major risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| GA exploits numerical artefacts (spikes, edge effects) | Invalid findings | Flux limiter; 5-minute exposure filter; half-`dt` re-check; mass balance per evaluation; footprint allowed off-map so map edges aren't special |
| Spatial genes don't matter at 1 km | Weak SRQ1 | Expected, and reported. The main signal comes from temporal genes and inflow lag. Movement and larger-map ablation are optional |
| GA ≈ random or hill climbing | "Negative" result | Designed for this (landscape analysis, Â12, evaluations-to-threshold); still answers the primary RQ |
| Simulation too slow | Experiments don't finish | Numba first; fallbacks in §5; reduce seeds to 20 before reducing maps |
| Instability at wet/dry fronts | NaN, mass error | `h_f` threshold of 1e-4 m; de Almeida et al. (2012) θ-weighting if needed |
| Game work crowds out research | Priority inversion | Weeks 1–2 are engine and research only; the game consumes the engine API |
| Parameter values look arbitrary | Credibility | Every constant in one `params.json` with a source column (Chow Manning table, ARR losses, JRC curve, PAGASA RIDF) |

---

## 13. Scope-reduction ladder (cut in this order)

1. CMA-ES baseline
2. Huff design-storm baseline (keep uniform)
3. Pond (keep barrier and drain)
4. Landscape analysis (keep anytime curves)
5. Maps 4 → 2
6. Grid 40 → 32
7. Game debrief graphics → text summary
8. Game entirely → CLI with matplotlib replay (the research is still complete)

---

## 14. Verification (end-to-end, once implemented)

- `pytest tests/`: the validation suite (§3.2) and the repair invariants pass.
- `python -m highground.experiments.run --map maps/riverside.json --method ga --budget 500 --seed 1` writes CSV files. Running it twice gives byte-identical CSVs.
- The anti-exploit report for the best storm passes mass balance, the half-`dt` check (under 2%) and the constraint checks.
- `python -m highground.game.main`: play one full loop on riverside (build, challenge, replay, redesign, challenge) and confirm the debrief comparison against uniform rain.
- `analyze.py` produces anytime curves, Â12 tables and Mann-Whitney p-values for the pilot data.

---

## 15. Decisions for you to confirm at review

1. Python + Numba + pygame-ce, rather than a web or Godot stack.
2. Switch to a temporal + footprint + river-lag chromosome, dropping storm movement from the MVP.
3. 1 km catchment (40×40 at 25 m), with PAGASA RIDF parameters (which station?).
4. Single-objective JRC depth-damage fitness.
