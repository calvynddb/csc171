# Story 003: Pixel-art frontend with animations

> **Epic**: Below the Bell
> **Status**: Ready
> **Layer**: Presentation
> **Type**: Visual/Feel
> **Estimate**: L
> **Manifest Version**: N/A (minimal — no control manifest)
> **Last Updated**:

## Context

**GDD**: `design/game-brief.md`
**Requirement**: `Brief MVP feature 6`
**ADR Governing Implementation**: N/A (minimal — no ADRs)
**ADR Decision Summary**: N/A (minimal — no ADRs)
**ADR Version**: N/A (minimal — no ADRs)
**Engine**: Web 6.4.6 | **Risk**: HIGH
**Engine Notes**: none (no ADR engine-compatibility analysis at minimal)
**Control Manifest Rules (this layer)**: N/A (minimal — no control manifest)

## Acceptance Criteria

- [ ] Full-window game canvas with in-game HUD, title, pause and death screens
- [ ] Pixel art from CC0 packs and code-drawn sprites, scaled nearest-neighbour
- [ ] Frame-by-frame animation for player, enemies, bosses, projectiles, water and shrine
- [ ] Every asset pack is listed with author, URL and licence in `public/assets/CREDITS.md`
- [ ] Telegraphs stay readable and `prefers-reduced-motion` is honoured
- [ ] Room and seamless mode both work
- [ ] Simulation, planner, predictor, combat, enemy files and test hashes are unchanged
- [ ] Screenshots of title, play, telegraph, shrine, boss and death are retained

## Implementation Notes

- `docs/archive/CODEX_TASKS.md` Task 2.

## Out of Scope

- Story 004: weapon choice logic

## Files

- `src/crawler/render.ts`
- `src/crawler/art.ts`
- `src/crawler/Crawler.tsx`
- `src/crawler/StripPlay.tsx`
- `src/crawler/crawler.css`
- `index.html`
- `public/assets/`

## QA Test Cases

*N/A — no qa-lead specs at this tier; implement against the Acceptance Criteria above*

## Test Evidence

**Story Type**: Visual/Feel
**Required evidence**: retained screenshots and sign-off in `production/qa/evidence/`
**Status**: [ ] Not yet created

## Dependencies

- Depends on: `production/epics/below-the-bell/story-002-playtest-seamless.md`
- Unlocks: `production/epics/below-the-bell/story-004-strip-weapon-choice.md`
