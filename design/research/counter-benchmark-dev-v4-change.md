# Development benchmark revision 4

The earlier revisions addressed placement. Retained v3 traces also show a separate failure after binding: Barbel starts its retreat near the edge of its 70-pixel attack range, completes the retreat outside that range, then stands until the feint expires. Its ranged partner remains gated on the absent release. In seed 1005 this repeated in both close scripts, with retreat ending at about 91 pixels.

Test one symmetric, offline-only change to native Bait. After completing the existing retreat, Barbel holds for 12 ticks, then may walk back toward ordinary range within the original 27-tick post-retreat window. Check the available movement time, collision and player clearance. The movement ends at the same deadline if no legal return exists. Keep the original warning, reach, shared attack slot, pressure and damage rules. A player who opens the gap can still deny the attack. The partner still waits for a real release.

The variant keeps the v3 selection and placement rules. The same native routine applies to selected and incidental Bait in the experimental arms. The locked seeds, bots, budgets, fit and execution definitions, and endpoints are unchanged. The game and formal paired modes never install the offline hook.
