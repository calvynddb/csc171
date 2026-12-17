# V10 development comparison

In V9 the lead began closer than its partner on the chosen pads for 18/18 bound Bait and 71/82 bound Crossfire opportunities. This imbalance may expose one actor early. It does not establish why either died.

For each fully ready V9 placement, keep it if the difference in distances to the player is at most the sum of the two actor radii. Otherwise try one bounded search for an equally ready placement within that difference. Recheck after filling other slots. Keep the original if no such placement survives. Preserve the roster, cost, score, forecast, legal gates, action rules and candidate evaluation count. Each arm uses this tie-break before applying its own evidence mask.

Use counter-benchmark.md unchanged, including the 24 development seeds, four Reed scripts, 96 assignments per arm, qualifying events, switch checkpoint, safety gates and whole-seed uncertainty. Apply the same comparison to V9 and V10 aware runs. Prefer V10 only if the original gates pass, more aware assignments achieve a verified response, switch successes and each family's verified event count hold or improve, and the masked trajectories match V9. Report post-interruption warnings and releases separately. Reusing these seeds makes this exploratory. The intervention concerns the reserve decision only.
