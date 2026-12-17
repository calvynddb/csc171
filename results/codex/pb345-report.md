Implemented Tasks 3–5; **no commit made**.

- Added deterministic director ordering, blind study setup via the menu or URL, director selection in live strip planning, and an eight fight room limit or death before the survey and final log export.
- Added cold start budget scaling only for live strip requests. `targetScale` is set to `1.0` and remains unused.
- Added optional survey ratings to version-one logs, including validation, local storage persistence, and export.
- Added four test files covering study order, directors, cold start, and survey round trips. No existing test expectations changed.

**Checks:** all 310 tests pass; `npm run lint` and `npm run build` pass.

**Screenshots:** not captured. Vite could not start because the sandbox denied access while resolving its config, and the browser access host was unavailable.

The worktree contains other pre-existing changes; I left them untouched.