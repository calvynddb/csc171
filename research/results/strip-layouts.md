# R4 strip cover layouts

## Method

`node scripts/strip-layouts.ts` compares the fixed shells and searched cover for the same gated strip encounters on dev seeds 1001–1024. Each seed contributes the first ten rooms up to and including the first boss. Weapons rotate through the six starters, four seeds per weapon. Requests use a fresh profile and build with zero budget bias. Each pair shares its encounter plan, including waves, enemy pads and alternate landing pads. The script warms up on strip fit seed 1 before timing. The weights and targets were chosen as design constants before the comparison. Strip held-out seeds 3001–3024 and the room-mode calibration set were reserved.

The search starts from the fixed shell and uses 24 seeded proposals to move, resize, add or remove cover. The plan request key and absolute room index seed the planner's existing search helper. The geometry check floods a four-neighbor 16 px grid with conservative clearance and uses swept-disk checks to connect the exact anchors. The north and south gate centers in their open state, player entry and exit, every enemy spawn, and every alternate landing pad must share a component with clearance for the largest enemy radius (17 px). The authored boss and shrine layouts are used directly. The comparison checks their gate routes, boss origin and shrine pedestals too.

The minimized score is **`0.50(E − 0.55)² + 0.30(A − 0.60)² + 0.20D`**. The weights and targets live in `STRIP_SETTINGS.layout` in `src/crawler/difficulty.ts`.

| Term | Measure |
| --- | --- |
| `E` | Fraction of clear sightlines between distinct authored spawn positions and reachable samples at x = 200, 400, 600 and y = 100, 180, 260, 340. |
| `A` | Fraction of five north–south sightlines from y = 48 to 400 at x = 80, 240, 400, 560, 720 that are clear. |
| `D` | Mean straight-line distance from reachable samples to the nearest cover edge, capped at 128 px and divided by 128. |

## Results

| Measure across 144 combat rooms | Fixed shell | Searched cover |
| --- | ---: | ---: |
| Mean score | 0.15192 | 0.10089 |
| Mean exposure `E` | 63.18% | 53.86% |
| Mean attack lanes `A` | 62.36% | 58.19% |
| Mean normalized cover distance `D` | 0.64135 | 0.47290 |
| Passed geometry checks | 144/144 | 144/144 |

The paired mean score fell by 33.6%. Cover changed and the score fell in 142 rooms. The other two retained their fixed shells. All 72 shrines and 24 boss rooms passed the landmark checks.

| Planning phase across 192 requests | p50 | p95 | Max |
| --- | ---: | ---: | ---: |
| Fixed-shell stretch planning | 31.25 ms | 40.28 ms | 56.89 ms |
| Added layout preparation | 8.19 ms | 18.50 ms | 23.64 ms |
| Total with layout preparation | 37.87 ms | 52.78 ms | 72.52 ms |

All measured requests finished within the existing 400 ms planning budget on Node 24.16.0. The opening prepares two combat layouts before the simulation starts. Once play begins, the worker prepares layouts during lookahead and the controller commits the finished geometry between steps. If the live worker fails, the existing synchronous encounter planner supplies the fixed-shell fallback.

## Limitations

- The score measures geometry and is also the search objective. Exposure uses authored spawn positions, while some waves use alternate pads in play. Five straight sightlines are a coarse proxy for attack opportunities, and straight-line cover distance omits travel around obstacles.
- These are development seeds and first-cycle rooms with fresh builds and profiles. Later-depth rooms, adaptive profiles, live tide pressure, and human play outcomes are outside this comparison.
- The timings measure local planner CPU time and include the shared opening request. Browser startup, worker messages, scheduling delay, frame timing, and slower hardware would need separate measurements.
