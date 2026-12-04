# High Ground: status (2026-12-04, after audit fixes)

**Title:** Same Rain, Different Damage: Using Particle Swarm Optimization to Discover Flood Vulnerabilities in Simulated Settlements

**Question:** with equal rainfall and equal simulation counts, can PSO find damage that a fixed library of storms misses, and does that change with the defence layout?

`prompt.md` and `PLAN.md` describe the earlier Genetic Algorithm design. `PLAN_v3.md` is the PSO plan, `astra_prompt_result.md` the audit. The GA version is in `archive/v2_ga/`. A copy of the project before the audit fixes is in `..\CSC171_backup_pre_fix`.

## Fixed after the audit
- Time steps no longer cross a rainfall change, a depth sample or the end, so delivered rain equals prescribed rain.
- River inflow is integrated at the step midpoint.
- Free-outflow slope direction was reversed.
- Standing water now fills the initial loss and then infiltrates (a modelling choice: any water on a cell counts).
- `alpha` lowered from 0.7 to 0.35: at 0.7 depths oscillated spuriously when the stability limit set the step.
- The failing `alpha/2` tests were replaced by one case where `alpha` does set the step (same 2% limit; step ratio at least 1.9).
- Replay "loss to date" no longer exceeds the final loss; loading a sandbox save no longer replaces the town in scored play.
- The randomized storm test now checks 50 different storms.

## Tests
`pytest -q`: 91 passed. Headless game run on all four maps passed.

## Pilot (`results/pilot_after_fix/`, 5 seeds, 140 simulations)
Loss as percentage of total house value. Results in `results/pilot_pso_5seeds/` predate the fixes and must not be cited.

| Map, layout | Best of library | PSO median | Median difference (points) |
|---|---:|---:|---:|
| Riverside A | 4.21 | 4.42 | 0.22 |
| Riverside B | 4.46 | 4.71 | 0.25 |
| Flat A | 3.73 | 3.78 | 0.05 |
| Flat B | 3.76 | 3.82 | 0.06 |

PSO beat the library in 20 of 20 runs, by small margins. In 13 of 20 runs it damaged at least one house that no library storm damaged. Five seeds cannot give p below 0.0625.

## Open before final research results
1. **The comparison is not yet fair.** PSO can reach more intense storms than the library contains (up to 180 mm/h map average, against 120 mm/h). Add an equal-budget random sample from the same storm space as a control, or constrain both alike.
2. Rainfall limits, hydraulic parameters, costs and house values are unverified. The audit's regional reference (a historical 10-year storm) suggests the hourly total is reasonable but the short bursts need justification.
3. Layouts A and B place defences at random and spend 120,000 of 500,000. Design deliberate equal-spend layouts and hold one out.
4. The 30-seed experiment has not been run.
5. Other audit findings not addressed: Basin's built-in pond is dropped in the game, edits during a running job can mismatch the display, saved-storm losses can go stale, only 20 saved storms are listed, and the debrief can label a preview as the worst storm.
6. No full two-dimensional benchmark or field validation. No human playtest.

## Google AI Studio handoff
`handoff/AISTUDIO_BRIEF.md`, `handoff/EXPORT_SCHEMA.md` and `handoff/sample/` (riverside, one storm, layouts A and B). The storm is the strongest riverside pilot result.
