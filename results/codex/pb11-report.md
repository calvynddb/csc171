Implemented Habit Hunters with a gated planner promotion pass, fixed-tick combat behavior, named visuals, and a table-driven readout. The changes are in `content.ts`, `planner.ts`, `stripPlanning.ts`, `simulation.ts`, `enemies.ts`, `combat.ts`, `strip.ts`, `art.ts`, `render.ts`, `readout.ts`, `StripPlay.tsx`, and `stripReplay.ts`; added `tests/elites.test.ts`.

**Checks:** focused elite tests passed (9/9); full suite passed (337/337); lint and build passed.

**Changed test expectations:** the two strip-version regex assertions now expect `strip-10+`, matching the replay content bump. The all-weapons elite test fixture now explicitly sets close as the top habit; mortar’s unobserved cover prior had otherwise ranked higher.

**Limits:** no browser play-test was available. The timing, damage, and radius values are untuned estimates. If the planner cannot fit a paid Hunter while preserving budget and room legality, its fallback can leave that room without an elite; that edge case remains unverified.