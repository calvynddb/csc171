# Story 002: Playtest accepts seamless mode

> **Epic**: Below the Bell
> **Status**: Ready
> **Layer**: Feature
> **Type**: Visual/Feel
> **Estimate**: S
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**:

## Context

**GDD**: `design/game-brief.md`
**Requirement**: `Brief MVP feature 4`
**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)
**Engine**: Web 6.4.6 | **Risk**: HIGH
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)
**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [ ] The author plays room mode, `?mode=strip`, `tide=0` and `memory=0`
- [ ] A seamless descent of 3 to 5 minutes is playable with no doors
- [ ] Sneaking past a sleeper, the water HP floor of 1, a shrine offer and killing the keeper are checked by hand
- [ ] A second run after favouring one side shows the "dungeon remembers" line
- [ ] The window log and replay download and save
- [ ] The author records whether seamless is preferred to rooms, and why

## Implementation Notes

- Human task. `STATUS.md` Step B (in the `csc171` folder).

## Out of Scope

- Story 003: visual changes

## Files

- `production/qa/evidence/playtest-seamless-evidence.md`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

## Test Evidence

**Story Type**: Visual/Feel
**Required evidence**: retained screenshot and sign-off in `production/qa/evidence/`
**Status**: [ ] Not yet created

## Dependencies

- Depends on: `production/epics/below-the-bell/story-001-planner-minimum-budget.md`
- Unlocks: `production/epics/below-the-bell/story-003-pixel-art-frontend.md`
