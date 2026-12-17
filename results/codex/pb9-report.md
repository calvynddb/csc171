Implemented the live strip difficulty retune and adaptation readout. Room mode and experiment behavior remain on their legacy tuning paths. No commit was made.

**Bot sweep** — 24 dev seeds, echo/reed/fan, mobile/close bots; means per completed fight room:

| Measure | Before | After |
|---|---:|---:|
| Clear time | 8.15 s | 9.69 s |
| Loss fraction | 11.34% | 18.36% |
| Fight 4 clear time | 8.75 s | 12.22 s |
| Fight 4 loss fraction | 15.44% | 38.64% |

The sweep counted 534 fights before and 458 after; deaths rose from 14 to 63. Bots still cleared faster than the 18–30 second target. Human-play results remain unverified.

Gated depth advances every ten chunks for combat scaling. The tuning ramp instead counts fight rooms, skipping shrines and bosses. The readout card, persistent habit chip, and offer explanations use the committed plan; study sessions show them only for the adaptive director.

**Checks:** full suite passed (319 tests), lint passed, and build passed. No browser was available for visual verification.

**Test updates:** the cold-start lantern budget expectation changed from 8 to 9, and its scale expectation now includes the per-fight ramp. The replay compatibility test now includes strip-7 to cover retained playback support.