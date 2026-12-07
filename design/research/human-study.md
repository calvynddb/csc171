# Human study: pre-registered plan

Fixed 2026-12-06, before any session. Analysis: `scripts/human-merge.ts`. Do not weaken these bars after seeing data; report every result, including misses.

## Design

Each player plays one session per director (neutral, performance, adaptive), random blind order. Each session writes a version-1 session log (`src/crawler/sessionLog.ts`) with an optional survey (felt adapted, felt fair, 1-5). Only players with all three directors are paired; the rest are listed and excluded. A repeated (playerId, director) or a malformed log stops the analysis.

## Primary measure

Closeness = per session, the mean over fight rooms 4 and later of |observedLoss - targetLoss|, with targetLoss = `lossTarget(room, 1)` from `src/crawler/difficulty.ts` (room number is the depth). Lower is closer.

Comparisons, paired within player: adaptive minus performance (the bar) and adaptive minus neutral (informational). Interval: paired percentile bootstrap, 10000 resamples, same generator as `scripts/adaptation-merge.ts`.

**Bar:** adaptive is closer than performance by at least 0.02 (mean difference <= -0.02) and the whole 95% CI of the difference is below 0. Applied literally; a missing pair set is a miss.

## Secondary (no bar)

- Death rate per director (a session counts as dead if any room has died = true).
- SD of observedLoss within session (room-to-room variation).
- Mean survey adapted and fair per director, and paired differences (adaptive minus each other director).
- Habit shift: top-two tactics (close, far, cover, dodge, fire from profileBefore; dodge = min(1, dodgesPerMin/6)) averaged over rooms 1-3 versus the last 3 rooms; share of sessions whose top-two set, and whose top tactic, changed, per director. Sessions under 6 rooms are skipped.

## Limitations (stated up front)

Small n; learning and order effects; no bots in this study; loss closeness is not fun.
