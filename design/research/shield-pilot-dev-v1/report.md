# Shield interception pilot, development v1

## Result

The cloned selector passed the controlled tactic swap. The six live arms produced no legal Warden Screen opportunity. This pilot qualifies the selector and projectile verifier in controlled cases. It leaves live delivery unqualified.

Both arms used the same neutral between-room planner, reserve point cap, native safety and placement checks, and full first hill-climb neighborhood. The live difference was access to observed tactic evidence. The experiment uses an offline selector built on the existing reserve search and does not compare production directors or difficulty budgets.

## Cloned decisions

The snapshot precedes reinforcement selection. Swapping sustain and close evidence preserves the actors, placement pads, wall geometry, pressure, seed, reserve cost and stable tie order. A single full neighborhood pass keeps the number of evaluations fixed within each request. Screen legality is measured independently of search score. It requires a native Warden and Caster or Harrier, a plausible interception corridor and a traversable flank, in addition to native admission checks.

In the legal controlled fixture, sustain selects Screen and close selects Bait. With both vectors masked, the selector retains the same starting formation. In the saved live data, all 17 distinct paired contexts had equal snapshots for those comparisons and identical masked choices, across 34 reserve decisions. Each context used 1–25 evaluations depending on the legal neighborhood. Injecting sustain selected Screen in 0/17 contexts. Injecting close selected Bait in 2/17, at ordinary rooms 6 and 7 in seed 1003. These are offline interventions on saved decisions.

## Live pilot

| Seed | Reactive Lance policy | First arm | Result in both arms |
| --- | --- | --- | --- |
| 1001 | Sustain | Tactic-aware | 8 ordinary clears, 15.9 HP, 10,271 active ticks |
| 1002 | Controlled bursts | Tactic-blind | Defeated in first ordinary room, 0 clears, 2,858 active ticks |
| 1003 | Survival | Tactic-aware | 8 ordinary clears, 43.16 HP, 9,945 active ticks |

The four runs that reached the cap matched three reward milestones per pair. The first arm sent a separate Continue input for each skipped reward. The second arm replayed each skip at the milestone, which explains the different input digests despite equal active ticks and reward application ticks. Seed and policy varied together across pairs.

- Runs with at least one verified interception were 0/3 aware and 0/3 blind. There were two early defeats and six runs without an eligible Screen opportunity.
- Screen selections, compatible reinforcement births, binds, engagements, shield contacts and verified interceptions were all zero. Executed eligible opportunities per eligible opportunity are undefined in both arms because the denominator is zero.
- Sustain reached the configured cutoff in 16/17 distinct contexts, including 15 without a pressure veto. The first failed Screen requirement was reserve below five points in 8/17, no legal role roster reachable in the fixed neighborhood in 6/17, no straight corridor even before native placement checks in 2/17, and pressure in 1/17.

## Verification and scope

The passive recorder captures the original shot's motion and stop. The verifier starts at the same contact state, suppresses only shield collision, and retains normal Warden body collision, walls, other actors and shot lifetime. Credit requires that this same stopped shot would have hit the protected ally. Fixtures cover a prevented piercing hit, misses, a prior wall or actor, continued shots that still hit, moving targets, expiry and incomplete evidence. The verifier uses a short recorded-world replay. It cannot infer later world changes following hypothetical damage. The live sample contains no contacts on which to validate this reconstruction.

The first failure is usually reserve feasibility. A bounded follow-up would check equal-cost Warden and ranged-partner enumeration on saved requests with at least five reserve points, and test whether the guard can legally reach the lane before binding. This pilot supplies neither a live delivery estimate conditional on eligibility nor human evidence. Keep the formal workflow locked.

## Reproduce

Run from the literal game checkout. The original pilot command requires a new output directory. Use the read-only commands to inspect this saved sample.

```powershell
node scripts/shield-pilot.mjs design/research/shield-pilot-dev-v1
node scripts/shield-pilot-audit.mjs design/research/shield-pilot-dev-v1
node scripts/shield-pilot-verify.mjs design/research/shield-pilot-dev-v1
node --test tests/shield-pilot.test.mjs tests/reinforcement-screen.test.ts tests/single-reinforcement.test.ts tests/paired-research-reinforcement.test.ts
npm.cmd run lint
git diff --check
```

The manifest records the locked conditions and source hashes. Each seed-arm JSON holds the raw decisions, birth and collision records where present, and run and input digests. `summary.json` records reach and totals. `clone-audit.json` and `verified.json` hold the saved-data checks. The 27 focused tests passed, along with lint and diff checks.
