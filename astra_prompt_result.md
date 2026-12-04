# High Ground — Phase 1 audit

**Same Rain, Different Damage: Using Particle Swarm Optimization to Discover Flood Vulnerabilities in Simulated Settlements**

**Verdict.** Keep the project and PSO. Correct the simulation and experimental design before conducting the final research runs.

I reviewed the engine, optimizer, experiments, game and tests. I reproduced the pilot advantage over the fixed storm library and checked its sensitivity to numerical settings. Several errors could undermine the equal-rainfall premise and the interpretation of the results. The audit stopped at the owner's approval checkpoint before implementation.

## 1. Ranked findings

| Priority | Finding | Severity |
|---|---|---|
| 1 | Adaptive time steps can introduce additional rainfall | Critical |
| 2 | PSO can select substantially more extreme storms than the library contains | Critical |
| 3 | Rainfall constraints lack local calibration | Critical |
| 4 | Free-outflow boundary slope appears reversed | High |
| 5 | Initial infiltration loss can prevent standing water from infiltrating | High |
| 6 | Simulation duration affects Riverside results | High |
| 7 | Experimental layouts provide weak evidence of design influence | High |
| 8 | Several automated tests provide misleading assurance | High |
| 9 | Replay damage disagrees with the research engine | Medium |
| 10 | Saved layouts can bypass game restrictions | Medium |

### 1.1 Equal rainfall is occasionally violated

The simulator chooses the rainfall block at the beginning of a time step. When an adaptive step crosses a five-minute boundary, the old intensity applies for the entire step. I reproduced this on Slope with the late-peak storm.

| Measurement | Expected | Actual |
|---|---:|---:|
| Rainfall volume | 60,000 m³ | 60,062.09 m³ |
| Additional water | 0 m³ | 62.09 m³ |
| Water balance test | Pass | Pass |

The balance test passes because the engine accounts for all the water it introduced. The same timing issue affects moving-average samples and replay timestamps. In a single-cell test, a 1.9-second cap delivered 9.38125 m³ against an analytical target of 9.375 m³.

End each step at the next rainfall transition, sampling event or simulation endpoint, whichever comes first. Independently compare integrated rainfall against prescribed volume.

### 1.2 Search-space differences

| Property | Fixed library | PSO |
|---|---:|---:|
| Total rainfall target | 60 mm | 60 mm |
| Maximum areal intensity | 120 mm/h | 180 mm/h |
| Maximum observed cell intensity | 196.95 mm/h | 360 mm/h |
| Spatial centres | 5 | Continuous |
| Temporal patterns | 7 | Continuous |
| Search evaluations per comparison | 140 | 140 |

Of the 20 saved pilot winners, 18 exceeded the library's maximum areal intensity, 18 placed the rainfall centre outside the library's coordinate range on at least one axis, and 10 reached the maximum spatial concentration ratio.

The library combines seven four-block heavy windows, five centres and four widths. PSO can change all twelve block weights and continuously vary the centre and width. The footprint cap blends the field toward uniform rainfall while preserving its mean. Many winners land on this constraint.

The comparison answers whether PSO can find damage missed by these particular presets. Differences in storm coverage could explain some of the advantage. Add an equal-budget, independently sampled storm set from the same domain as a diagnostic control while retaining PSO as the sole optimizer. Keep the original library as a separate benchmark. The CLI accepts other PSO budgets while the library stays fixed at 140, so verify equality before reporting comparisons.

### 1.3 Rainfall realism

I selected **Cagayan de Oro Synoptic Station 748 and a 10-year return period** as a regional reference near Iligan. The historical DPWH–JICA table gives the short-duration Type 1 equation R = 10706.45 / (50.07 + T)^1.12, with T in minutes and R in mm/h. [DPWH–JICA, Appendix 277](https://openjicareport.jica.go.jp/pdf/12382552.pdf#page=391)

| Duration | Historical 10-year reference | Current simulation |
|---|---:|---:|
| 5 minutes | 120.18 mm/h | Up to 180 mm/h areal |
| 60 minutes | 55.33 mm | 60 mm |
| Maximum local 5-minute intensity | — | 360 mm/h |

The hourly total is reasonably close to this historical reference. The short-duration extremes need stronger justification. Current PAGASA-issued RIDF data and the conversion from station rainfall to distributed rainfall remain unverified. Treat these storms as synthetic.

## 2. Does the PSO advantage survive numerical scrutiny?

Yes, for the saved pilot winners. I re-evaluated all 20 saved PSO winners and the four corresponding library winners. Values below are median PSO advantages in percentage points of total settlement value.

| Experiment | Riverside A | Riverside B | Flat A | Flat B |
|---|---:|---:|---:|---:|
| Original | 0.2119 | 0.2485 | 0.0521 | 0.0729 |
| 0.5-second time step | 0.2115 | 0.2484 | 0.0529 | 0.0737 |
| 3-hour simulation | 0.2524 | 0.2767 | 0.0521 | 0.0729 |
| 90° grid rotation | 0.2119 | 0.2485 | 0.0521 | 0.0729 |
| 2-second depth sampling | 0.2119 | 0.2485 | 0.0521 | 0.0729 |
| Outflow slope floor reduced from 0.001 to 0.0001 | 0.2119 | 0.2483 | 0.0607 | 0.0830 |

The advantage survived fourfold time-step refinement. Rotating the environment and storms together reproduced results to six decimal places. Increasing depth sampling frequency had negligible effects. Riverside was sensitive to the drainage window and Flat to the outflow assumption. Closing all outlets as an extreme stress test raised Riverside A's library winner from 4.2148% to 14.0729% loss. On Flat A, two saved PSO winners fell below the original library winner when all three were re-evaluated with closed outlets.

These checks hold the selected storms fixed. Repeating the full search and all 140 library evaluations under each setting remains outstanding.

### Previously overlooked vulnerable houses

A house counted as affected when its loss exceeded 5% of its value. I checked the pilot records for houses crossing that threshold under a PSO winner but under none of the 140 library storms.

| Settlement | Runs finding additional vulnerable houses |
|---|---:|
| Riverside A | 4/5 |
| Riverside B | 1/5 |
| Flat A | 3/5 |
| Flat B | 3/5 |
| **Total** | **11/20** |

This outcome gives the paper a practical measure alongside the small aggregate damage increase. Report house identities and threshold sensitivity in the final analysis. The 11 runs can include repeated discoveries of the same houses.

## 3. Flood simulator audit

| Component | Assessment |
|---|---|
| Local-inertial formulation | Defensible simplified model |
| Interior friction | Consistent with the selected formulation |
| Flux limiter | Conservative donor-based implementation |
| Free outflow | Slope direction appears reversed |
| Initial infiltration | Requires correction |
| Continuing infiltration | Requires clearer physical assumptions |
| Drains | Capacity logic works in controlled cases |
| Retention ponds | Storage and overflow work in controlled cases |
| River inflow | Fixed across storms, integration needs improvement |
| Water balance | Strong conservation, incomplete forcing verification |
| Moving-average depth | Correct under aligned sampling |
| Damage interpolation | Curve points verified against JRC |

The local-inertial approach is defensible for a simplified flood simulator. Low-friction surfaces such as roads and roofs deserve additional scrutiny. [Bates, Horritt and Fewtrell (2010)](https://www.catalytics.asia/wp-content/themes/catalytics/flood/Bates%20et%20al%202010%20new%20lisflood.pdf) · [de Almeida et al. (2012)](https://doi.org/10.1029/2011WR011570)

### Free-outflow boundary

I constructed two equivalent edge-cell tests with opposite slopes.

| Terrain direction toward outlet | Water discharged in one second |
|---|---:|
| Downhill, 1% | 0.568 m³ |
| Uphill, 1% | 1.795 m³ |

The uphill case discharged roughly three times as much water. Check the elevation subtraction order in highground/engine/sim.py. The edge elevation currently has the interior elevation subtracted from it.

### Infiltration

I placed 100 mm of standing water on grass with 5 mm initial loss and 10 mm/h continuing loss. After one hour without direct rainfall, 100 mm remained. Direct rainfall must exhaust initial loss before continuing infiltration starts. Water arriving from neighbouring cells can remain indefinitely under these conditions. Specify how initial abstraction and infiltration of ponded water interact before correcting this behaviour.

### Analytical benchmark

I compared a single draining cell against the analytical solution of its Manning-based storage equation. For initial depth h₀, slope S, roughness n and cell width Δx, the solution is h(t) = [h₀^(-2/3) + 2√S t/(3nΔx)]^(-3/2).

| Configuration | Remaining depth after 300 seconds |
|---|---:|
| Analytical solution | 21.153 mm |
| Engine, 2-second step | 20.976 mm |
| Engine, 0.5-second step | 21.109 mm |

Error decreased from approximately 0.84% to 0.21% with refinement. Full two-dimensional benchmark validation remains outstanding.

### River inflow

Riverside received approximately 326,278 m³ of simulated river inflow over two hours, over five times the 60,000 m³ rainfall volume. Exact piecewise-linear integration of the supplied hydrograph gives 326,314.5 m³. The engine samples discharge at the beginning of each step. The configured 50 m³/s peak is an increment over the 5 m³/s base flow, giving an actual peak of 55 m³/s. Explain the river's contribution in the methodology.

## 4. Automated test audit

I ran the complete suite with the project's virtual environment. **87 passed and 8 failed in 49.03 seconds.** All failures came from test_8_time_step_convergence_alpha_half.

### Convergence verification

Relative damage changes when refining the time-step cap from 2 seconds to 0.5 seconds:

| Map | Uniform | Late peak |
|---|---:|---:|
| Riverside | 0.0323% | 0.0699% |
| Basin | 0.0296% | 0.0634% |
| Flat | 0.0395% | 0.0678% |
| Slope | 0.1480% | 0.1299% |

The reruns support the reported maximum change of approximately 0.15%. Halving alpha sometimes increased step counts slightly and sometimes left them identical. Riverside uniform went from 3,600 to 3,677 steps. The test requires at least 7,200.

Retain the quarter-cap test. With owner approval, exercise alpha refinement on a constructed case where the adaptive stability condition controls the time step. Preserve the 2% damage tolerance and confirm genuine refinement. The Slope rainfall discrepancy also needs correction before interpreting convergence.

### What each test protects

| Test | Bug it catches | Assessment |
|---|---|---|
| Export depths and losses | Binary serialization and loss mismatch | Useful |
| Decode invariants | Invalid rainfall volume, dimensions and caps | Severely duplicated |
| River series identical | Replacement of the grid object | Insufficient |
| Rain statistics | Incorrect decoded depth and peak | Useful |
| Storm record round-trip | Serialization and incompatible versions | Useful |
| Uniform rain | Nonuniform intensity | Useful |
| Exact budget | Incorrect evaluation count or best value | Useful |
| Below-swarm budget | Invalid search budget | Useful |
| Best-score re-evaluation | Best genes paired with wrong fitness | Strong |
| Best-so-far monotonicity | Decreasing progress reports | Potentially vacuous |
| Worker reproducibility | Parallel evaluation inconsistencies | Strong |
| Stop event | Ignored cancellation | Useful |
| Library uniqueness | Duplicate gene vectors | Incomplete |
| Scoring subset | Scoring storms outside library | Useful |
| Tilted plane | Incorrect steady-state discharge | Incomplete |
| Closed depression | Incorrect equilibrium and negative depths | Useful |
| Lake at rest | Artificial flow over uneven terrain | Strong |
| Barrier overtopping | Leakage or failure to overtop | Strong |
| Drain capacity | Excessive or insufficient removal | Useful |
| Pond storage | Premature spill and incorrect storage | Useful |
| Mass balance | Unaccounted water creation or loss | Incomplete |
| Determinism | Inconsistent simulation and map generation | Strong |
| Quarter-cap convergence | Damage sensitivity to genuine refinement | Strong |
| Alpha-half convergence | Failure to achieve required refinement | Misconfigured |
| Layout round-trip | Loss of saved defence information | Useful |
| Overlapping occupancy | Multiple structures on one cell | Useful |
| Incorrect map layout | Loading an incompatible layout | Useful |

In tests/test_rain.py, the generator is recreated with seed 3 on every iteration. **Fifty randomized cases evaluate one genome 50 times.** Seed once and verify diversity. The river test checks object identity, so in-place hydrograph mutation could pass. Snapshot and compare the arrays. Progress monotonicity passes for an empty callback history. Check callback count and the final budget. Compare decoded library fields for uniqueness, test outlet direction directly and independently assert the prescribed input volume.

## 5. Experimental design and statistics

Both layouts on each map have two barriers, one drain and one pond. Random placement costs 120,000 of 500,000, or 24% of the budget. The buildings match the base maps. This provides limited evidence about deliberate design strategies.

| Proposed layout | Strategy | Budget | Purpose |
|---|---|---:|---|
| A | Concentrated protection | 500,000 | Protect high-value clusters |
| B | Distributed drainage | 500,000 | Reduce widespread accumulation |
| C | Mixed intervention | 500,000 | Held-out final evaluation |

Commit placements, search constraints, evaluation rules and practical effect criteria before final testing. Keep the held-out layout out of tuning. A null result is acceptable.

The one-sample Wilcoxon signed-rank comparison is conditional on a fixed library maximum, independent seed differences within each condition and a symmetric difference distribution under the null. Each five-seed condition yielded a two-sided p-value of **0.0625**. Keep the four conditions separate. Reusing seeds across layouts supports paired comparisons. [SciPy Wilcoxon documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.wilcoxon.html)

For final runs, use 30 independent PSO seeds per condition. Report median advantage, interquartile range, confidence intervals for effect magnitude, fraction exceeding the library, additional vulnerable houses and improvement from evaluation 20 to 140. Include a sign test as a robustness check, paired layout comparisons and multiple-comparison correction. Seed variation describes search reliability on the chosen settlements. Generalization to other settlements requires additional independent layouts.

## 6. Parameter and citation verification

| Parameter group | Status |
|---|---|
| Gravity, 9.81 m/s² | Rounded standard gravity |
| Alpha, 0.7 | Supported by Bates et al. |
| Alpha refinement, 0.35 | Numerical design choice |
| JRC residential damage curve | All nine points verified |
| PSO inertia and acceleration | Consistent with constriction formulation |
| PSO velocity clamp and swarm size | Algorithm design choices |
| Grid size and resolution | Synthetic design choices |
| Sampling and replay intervals | Numerical design choices |
| Wet-depth threshold | Requires sensitivity justification |
| Outflow slope floor | Requires sensitivity justification |
| Rainfall depth and peak | Historical regional comparison obtained |
| Spatial footprint and concentration cap | Unverified |
| Manning roughness values | Require surface-specific justification |
| Initial and continuing losses | Require calibration |
| Barrier, drain and pond dimensions | Unverified engineering assumptions |
| River hydrograph | Synthetic |
| Building values and construction costs | Synthetic economic assumptions |
| Star thresholds and flood threshold | Gameplay assumptions |

JRC Table 3-2 matches all nine Asian residential damage fractions. The five-minute averaging convention and local applicability remain project assumptions. The PSO coefficients agree with conventional constriction using combined acceleration 4.1. [Huizinga, de Moel and Szewczyk (2017)](https://publications.jrc.ec.europa.eu/repository/bitstream/JRC105688/global_flood_depth-damage_functions__10042017.pdf) · [Clerc and Kennedy (2002)](https://doi.org/10.1109/4235.985692) · [NIST standard gravity](https://www.physics.nist.gov/cuu/pdf/adopted_1998.pdf)

Other research located during the audit:

- [Felder and Weingartner — worst-case precipitation input](https://doi.org/10.1080/02626667.2016.1151980)
- [Ochoa-Rodriguez et al. — urban rainfall resolution](https://www.sciencedirect.com/science/article/pii/S0022169415003856)
- [Jamali et al. — rapid urban flood inundation and damage assessment](https://www.sciencedirect.com/science/article/pii/S002216941830578X)
- [Lee et al. — adaptive stress testing](https://arxiv.org/abs/1811.02188)
- [Arcuri and Briand — evaluating randomized algorithms](https://doi.org/10.1002/stvr.1486)

Full-text verification of every historical citation in the older GA plans remains incomplete. Local hydraulic calibration and current PAGASA data also remain outstanding.

## 7. Game implementation findings

The engine scores maximum five-minute moving-average depth. Replay computes running damage from instantaneous frame maxima. On Slope late peak, the engine's final damage was **187,762** and the replay's running damage at completion was **190,809**. A player can see accumulated damage exceed final damage.

Additional findings from source review:

- Loading a sandbox layout during scored play can replace the locked settlement.
- Constructing the game world removes the Basin map's existing pond.
- Editing defences during simulation jobs can produce a mismatch between the displayed layout and the simulated one.
- Storm-library losses can become stale after redesign.
- Only the first 20 stored storms receive interactive rows.
- The debrief can describe an ordinary-rain preview as the worst storm found.
- The game distinguishes flooding above 0.02 m from losses above 5% of house value without adequately explaining the difference.

Human playtesting and the complete screenshot review at 1280 × 800 remain pending.

## 8. Recommended development sequence

1. Back up the entire project before editing.
2. Correct rainfall integration and sampling alignment.
3. Correct boundary direction and infiltration.
4. Repair misleading tests and add regression tests that fail before each fix.
5. Strengthen rainfall constraints and experimental controls.
6. Construct deliberate equal-budget layouts and reserve a held-out design.
7. Conduct and analyze the 30-seed experiments.
8. Improve gameplay and replay consistency. Verify a model-driven trade-off and inspect every scene.
9. Verify actual before-and-after exports, document the binary schema and prepare the Google AI Studio handoff. Keep Python as the sole simulator.

## Overall assessment and approval checkpoint

**High Ground is worth continuing.** The optimizer works independently, numerical refinement is encouraging, and previously overlooked vulnerable houses provide a practical research outcome. The central unresolved question is whether PSO's advantage survives a more representative comparison under physically justified rainfall constraints.

Phase 2 is recommended, including correcting the eight misconfigured convergence cases while preserving numerical tolerance and validation intent. The Phase 1 audit ended before changes to source code, tests, parameters or the archived GA version. Implementation and the remaining phases await owner approval.
