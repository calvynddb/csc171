# Story 006: Adaptation study (search versus rules is secondary)

> **Epic**: Below the Bell
> **Status**: Ready
> **Layer**: Core
> **Type**: Logic
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**:

## Context

**GDD**: `design/game-brief.md`
**Requirement**: `Brief MVP feature 9`
**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)
**Engine**: Web 6.4.6 | **Risk**: HIGH
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)
**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [ ] Arms static, learn, full (hill climbing), fullNoMoves and mismatch run on the habit bots and the switch bot, paired by weapon, bot and seed (design/research/adaptation-study.md)
- [ ] Measures M0 to M4 and the bars are exactly those in the plan, fixed before the run
- [ ] Pilot on dev seeds 1001-1024; held-out strip seeds 3001-3024 run once, after the code is frozen
- [ ] results/adaptation-study.md reports each bar met or missed per arm, with paired bootstrap intervals
- [ ] The earlier search-versus-rules result (results/strip-directors.md) is kept as a secondary finding

## Implementation Notes

- design/research/adaptation-study.md is the plan; scripts/strip-directors.ts and scripts/strip-merge.ts are the earlier study and are kept.

## Out of Scope

- Human playtests

## Files

- `scripts/adaptation-study.ts`
- `scripts/adaptation-merge.ts`
- `results/adaptation-study.md`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

## Test Evidence

**Story Type**: Logic
**Required evidence**: waived at `qa.level: minimal`
**Status**: [ ] Not yet created

## Dependencies

- Depends on: `production/epics/below-the-bell/story-001-planner-minimum-budget.md`
- Unlocks: None
