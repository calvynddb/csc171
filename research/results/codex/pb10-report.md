Implemented the live gated tide changes and second-wave staging. Room and experiment compatibility tests passed.

**Verification:** Full suite **328/328 passed**; `npm run lint` and `npm run build` passed. No browser verification was performed.

Changed test expectations:

- `descent` and `strip-entry`: replay prefix updated to `strip-9+`.
- `strip-gates` and `strip-entry`: tide now stays still during a locked fight.
- `strip-adaptation`: expects the staged live room commit.
- `strip-layouts`: validates staged live waves and their legality.

Added tide-step and wave-staging tests in [strip-tide.test.ts](../../../tests/strip-tide.test.ts) and [strip-waves.test.ts](../../../tests/strip-waves.test.ts).

**Dev sweep:** Seeds 1001–1024, echo/mobile, six-room limit. Values are mean clear time and health lost for completed fight rooms; sample counts are in parentheses.

| Fight | Before | After |
|---|---:|---:|
| 1 | 7.79 s · 10.1% (23) | 6.80 s · 9.5% (20) |
| 2 | 9.24 s · 14.4% (23) | 8.88 s · 4.4% (16) |
| 3 | 8.74 s · 19.5% (12) | 15.31 s · 37.3% (13) |
| 4 | 11.84 s · 37.6% (10) | 19.05 s · 40.3% (8) |
| 5–6 | No completed samples | No completed samples |

After the change, 16 runs ended in death versus 14 before; none stalled. The task’s temporary baseline file was removed. No commit was made.