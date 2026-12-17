# Story 001: Planner never crashes at minimum budget

> **Epic**: Below the Bell
> **Status**: Complete
> **Layer**: Core
> **Type**: Logic
> **Estimate**: S
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**:2026-12-06

## Context

**GDD**: `design/game-brief.md`
**Requirement**: `Brief MVP feature 5`
**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)
**Engine**: Web 6.4.6 | **Risk**: HIGH
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)
**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [ ] A request with `adaptiveBudget` true, `budgetBias` -3, depth 1, slot 0 returns a legal plan for all six weapons
- [ ] A test reproduces the crash before the fix and passes after it
- [ ] The fix is in the shared planner, so room and seamless mode both get it
- [ ] Plans that succeeded before, and recorded hashes, are unchanged
- [ ] `node scripts/strip-calibrate.ts --baseline` reports no crashed runs
- [ ] `npm test`, `npm run lint` and `npm run build` pass

## Implementation Notes

- `docs/archive/CODEX_TASKS.md` Task 1.

## Out of Scope

- Story 005: difficulty targets for heavy weapons

## Files

- `src/crawler/planner.ts`
- `tests/planner.test.ts`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

## Test Evidence

**Story Type**: Logic
**Required evidence**: waived at `qa.level: minimal`
**Status**: [ ] Not yet created

## Dependencies

- Depends on: None
- Unlocks: `production/epics/below-the-bell/story-002-playtest-seamless.md`

## Completion Notes
**Completed**: 2026-12-06
**Criteria**: 6/6 passing (none deferred)
**Deviations**: "Test reproduces the crash before the fix" and "successful plans unchanged" rest on Codex's report, accepted by the author, not independently verified (hash tests did pass in the reviewer's run).
**Test Evidence**: waived at qa.level minimal (`tests/planner.test.ts` present)
**Reviewed by**: self, no independent review

## Calls beyond the design
- Before raising a budget, a second-wave enemy is moved to another spawn point so the counter fits (`src/crawler/planner.ts`, `seedStretch`) · kept 2026-12-06
- A repaired room keeps its budget fixed during search and is exempt from the 50-150% spend limit (`src/crawler/planner.ts`, `stretchProblem`) · kept 2026-12-06
