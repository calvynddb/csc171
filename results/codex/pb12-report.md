Implemented per-room session logging and the live two-parameter fit. No existing test expectations were changed, and nothing was committed.

**Verification**

- New session-log and online-fit tests pass.
- Full suite: **299/301 pass**. The remaining failures are `tests/strip-adaptation.test.ts` (“annealing improves the offering”) and `tests/strip-compat.test.ts` (fixed trace expected `781`, got `659`); neither test was changed for this task.
- `npm run lint` and `npm run build` pass.

The work adds `sessionLog.ts` and `onlineFit.ts`, their tests, and live-strip, planner, profile, persistence, and runner integration. I did not verify the browser flow for localStorage persistence or log download.