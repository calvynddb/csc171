# V7 development check · equal-cost reserve consolidation

The [locked design](../counter-benchmark.md) and [revision](../counter-benchmark-dev-v7-change.md) used the same 96 pairs as V6. All 192 runs completed. The aware arm produced at least one verified fitting response in 19/96 runs versus 0/96 masked. The paired difference was +19.79 percentage points (whole-seed bootstrap 95% interval +12.50 to +27.08). Switches reached 10/48 versus 0/48, +20.83 points (+10.42 to +31.25).

Verified events per eligible decision were 2/23 Bait and 18/100 Crossfire, versus 0/21 and 0/95 masked. Both Bait events came from seed 1014. No eligible opportunity occurred in 35 aware and 34 masked runs. All 1,412 clone controls passed. Reach at six was 91/96 versus 92/96, reach at eight 50/96 versus 45/96, early defeats 5 versus 4. Zero budget or cap violations. V7 passed the engineering gates on reused development seeds.

One recoverable timing failure remained. In [1005 sustain-close](1005-sustain-close.json) the living partner timed out at 7642 after the lead released at 7632, three ticks before recovery. [V8](../counter-benchmark-dev-v8/report.md) tests a bounded handoff only for an existing warning.

Manifest SHA-256 `aba125535d427db055961924eee87d4bc5fa6697f5a55e00bc2557493b2ba8b8`. See [verification](verification.json), [admission audit](stages.json), [budget comparison](budgets.json), [diff](algorithm.diff) and [source](source/). From source run `node scripts/counter-benchmark.mjs --verify ..` to reconstruct the saved outcomes without playing new runs.
