# Story 005: Lance, Mortar and Chakram near difficulty targets

> **Epic**: Below the Bell
> **Status**: Ready
> **Layer**: Core
> **Type**: Logic
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**:

## Context

**GDD**: `design/game-brief.md`
**Requirement**: `Brief MVP feature 8`
**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)
**Engine**: Web 6.4.6 | **Risk**: HIGH
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)
**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [ ] The cause of the over-prediction is established before any tuning
- [ ] The adjustment rule is approved by the author before it is applied
- [ ] `--headroom` mean |predicted - target| is at most 0.03 for each of the three weapons, or the shortfall is reported
- [ ] Dev-seed observed loss is reported per weapon, before and after
- [ ] Echo, Reed and Fan results are unchanged
- [ ] Held-out seeds 3001-3024 are not run

## Implementation Notes

- `docs/archive/PHASE_RESULTS.md` Phase 2 findings; `targetScale` fallback in `docs/archive/PHASE23_SPEC.md`.

## Out of Scope

- Story 006: algorithm comparison

## Files

- `src/crawler/difficulty.ts`
- `src/crawler/planner.ts`
- `tests/predictor2.test.ts`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

## Test Evidence

**Story Type**: Logic
**Required evidence**: waived at `qa.level: minimal`
**Status**: [ ] Not yet created

## Dependencies

- Depends on: `production/epics/below-the-bell/story-004-strip-weapon-choice.md`
- Unlocks: None
