# Development benchmark revision 2

Revision 2 tests placement stability during the existing 36-tick reserve warning. Revision 1 can choose the first currently legal set of pads even if continued player motion would put those pads inside the minimum separation or invalidate the required firing lanes at admission. The scheduler correctly rejects stale pads and can revert to the default roster. That failure happens after selection and before the specialist formation is born.

The reserve search projects current player velocity to the warning midpoint and end, respecting walls and the player body radius. When a role pair has a currently legal placement, the search prefers another placement from the same authored pads if the pair still has legal geometry, attack reach and an escape at both predicted positions. The forecast also checks the existing minimum spawn clearance. A stable option breaks ties between otherwise equal candidates. If none exists, the original legal candidate remains available. Forecasting adds no candidate evaluations to the roster traversal. It does not move pads after a warning or bypass admission checks for the actual world state.

Both arms use the same candidate traversal and preference. Seeds, scripts, timing, actual eligibility and outcome definitions, acceptance criteria, rosters, costs and native safety checks remain those in `counter-benchmark.md`. This revision affects only the offline research hook. It does not change the default or formal director.

```powershell
node --test tests/counter-benchmark.test.mjs
node scripts/counter-benchmark.mjs --lock design/research/counter-benchmark-dev-v2
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v2 0/4
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v2 1/4
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v2 2/4
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v2 3/4
node scripts/counter-benchmark.mjs --verify design/research/counter-benchmark-dev-v2
```

The baseline raw pair files, manifest and verification output remain in `counter-benchmark-dev-v1`. Its exact runner, search, test and protocol sources are archived under `counter-benchmark-dev-v1/source`. To reproduce revision 1 in a separate copy, place the two archived `.mjs` runner files under `scripts`, the archived `.test.mjs` under `tests`, and the archived `.md` protocol under `design/research`. Use the engine and remaining source hashes in its original manifest. The archived raw files are kept as evidence rather than overwritten.
