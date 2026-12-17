# Reed decision diagnostic

Run from the checkout with Node 24.16.0. The first two commands create a new lock and run only absent blocks. The existing lock is exclusive. For archived verification use the last command alone.

    node scripts/scheduled/adaptive-difficulty-scheduled-pilot.mjs lock
    node scripts/scheduled/adaptive-difficulty-scheduled-pilot.mjs run
    node scripts/scheduled/decision-audit.mjs

Add --save only on the first audit. The compressed blocks contain the winning slot, committed waves, native admissions, attacks, controller and entry hashes, and outcomes. audit.json contains block hashes, case-level metrics and summaries. The launcher uses the scheduled pilot filename to activate the existing process-local hooks. No game source changes.

The close and sustain policies on calibration layout 1002 fired for 86.7% and 78.4% of observed time. Their close shares were 51.2% and 47.2%. This did not provide a clean natural contrast. The locked test instead injected synthetic 80% versus 20% close shares and 78% versus 87% firing. Other profile fields remained fixed. These are sensitivity probes. Actual detection and natural tactic switching remain unverified.

Four layouts, two injected profiles, two reactive Reed probes and two algorithms gave 32 native fights. Identical sustain prefixes reached the decision after two ordinary rooms. The changed slot went live in ordinary room four, chunk 4. Opposite probes repeated each same-profile decision exactly in 16/16 checks before switching controller at entry. Entry player, inputs, combat RNG draw digest (no draws before entry), seed, rewards, terrain and search seed matched. Each optimizer used 901 calls and the same initialization for a given profile. Profiles can change initialization. Live roster swaps stayed off. The 80% flexible allowance applies before staging. Staging and dominance can change spend.

| Optimizer | Changed winner / commit / births | Extra matching specialist at winner / commit / births | Mean absolute error stale / updated | Better / tied / worse |
|---|---|---|---|---|
| Hill | 8 / 8 / 8 | 0 / 0 / 0 | .12625 / .118125 | 3 / 0 / 5 |
| Best-of walk | 8 / 8 / 8 | 1 / 1 / 1 | .239375 / .20375 | 4 / 2 / 2 |

Each column uses eight paired contrasts per optimizer across four shared layouts. All fights cleared. Error measures gross damage as a fraction of entry HP against 24.5% at 1,200 ticks or earlier termination. Hill improved on three sustained probes and worsened on all four close probes. Walk improved on three sustained and one close probe. Hill had lower updated mean error, but walk gained more from updating. Four blocks cannot establish superiority.

On 1001 close, walk selected an additional Barbel but committed none. The opposite profile gained a Bellows at commit, so the single selection and admission gains were different cases. Hill admitted two Barbels under stale and one under updated evidence. Damage fell from 20% to 17.5%, farther from target. The specialist test covers only LIVE_COUNTER_KINDS. It cannot establish role execution or rule out other appropriate counters.

First inspect scoring and finalization. Hill selected Bellows in all four close-profile winners and none of the sustain winners. The close profile still ranks sustain above close. Log per-slot marginal habit credit before and after finish, then compare legal equal-cost specialist substitutions under the unchanged score. Check whether aggregate three-slot coverage saturates before changing weights. Compare finish, stageStripWaves and stageSingleReinforcement separately. Extra search calls or larger allowances lack support here.
