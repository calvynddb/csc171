# Story 004: Weapon choice in seamless mode

> **Epic**: Below the Bell
> **Status**: Ready
> **Layer**: Feature
> **Type**: UI
> **Estimate**: M
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**:

## Context

**GDD**: `design/game-brief.md`
**Requirement**: `Brief MVP feature 7`
**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)
**Engine**: Web 6.4.6 | **Risk**: HIGH
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)
**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [ ] The player picks any of the six weapons before a seamless run starts
- [ ] The chosen weapon is equipped and the planner plans against it from the first chunk
- [ ] Choosing works with keyboard and mouse
- [ ] A replay of a non-Echo run reaches the same hash
- [ ] Default Echo runs keep their current replay hashes

## Implementation Notes

- `StripOptions.weapon` already exists (`docs/archive/PHASE23_SPEC.md` 2.5).

## Out of Scope

- Story 005: difficulty targets

## Files

- `src/crawler/StripPlay.tsx`
- `tests/strip-replay.test.ts`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

## Test Evidence

**Story Type**: UI
**Required evidence**: retained screenshot of the weapon choice screen
**Status**: [ ] Not yet created

## Dependencies

- Depends on: `production/epics/below-the-bell/story-003-pixel-art-frontend.md`
- Unlocks: `production/epics/below-the-bell/story-005-heavy-weapon-targets.md`
