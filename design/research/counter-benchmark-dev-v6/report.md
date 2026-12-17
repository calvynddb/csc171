# Reserve coordination V6 development report

**Decision. Keep V6 in the offline benchmark.** It reduced reserve starvation and one saved Bait trace reached a warning from outside the old attack range. It missed the locked delivery and switch targets. The normal Descent and paired launchers keep their existing behavior, and formal collection stays locked.

## What changed

- Beginning at ordinary fight three, the experimental director can stage up to two extra reserve points toward six when the existing pads can support the reserve within the body cap. It keeps the original opening, the single reserve wave, the pressure veto, escape checks and warning requirements.
- A coordinated Harrier can begin its usual shot at 296 pixels (previously 280). A coordinated Barbel uses 88 pixels (previously 70) for both the visible warning and attack reach. Line of sight, damage and native interruption rules remain in force.
- A waiting Bait partner can use a clear approach for up to 60 ticks, with its attack still gated on the lead and the shared slot. A legally queued feint can wait up to 24 additional ticks while it remains legal. The slot regressions cover release and bounded expiry. A death before the handoff returns the surviving partner to ordinary behavior.

See [design and locked gates](../counter-benchmark-dev-v6-change.md), [manifest](manifest.json), [source snapshot](source/), and [comparable diff](algorithm.diff). The V5 source archive is partial. For the reserve, simulation and rendering files outside that archive, consult the exact V6 files in the source snapshot. Manifest SHA-256 is `175d8c7762bed3ad27de24c36ad058ff1397d479e764c521efd2f6b55023fda6`.

## Development results

All 96 assigned pairs and 192 runs finished. The matrix used seeds 1001–1024 and the same four reactive Reed policies, order, endpoints, and independent outcome rules as V5. Both V6 arms shared the new mechanics and reserve rules. The only experimental difference within each V6 pair was access to tactics at the reserve decision. V5 versus V6 is a comparison of the combined mechanical changes.

| Run outcome | V5 aware / masked | V6 aware / masked |
| --- | --- | --- |
| At least one verified fitting execution | 5/96 / 0/96 | 5/96 / 0/96 |
| At least one verified fitting execution in switch scripts | 3/48 / 0/48 | 1/48 / 0/48 |
| Reached six ordinary clears | 93/96 / 93/96 | 91/96 / 92/96 |
| Reached eight ordinary clears | 48/96 / 45/96 | 46/96 / 45/96 |
| Defeated before six | 3/96 / 3/96 | 5/96 / 4/96 |

V6's paired effect was +5.21 percentage points overall (95% whole-seed bootstrap interval 1.04 to 10.42) and +2.08 on switch scripts (0 to 6.25). The engineering target was +10 on both and verified natural execution from both families. V6 verified Crossfire in 5 of 26 aware opportunities and 0 of 26 masked opportunities. Bait was 0 of 16 in each arm. Fifty-nine runs per arm had no eligible opportunity. No technical stops or budget/body-cap violations appeared. The audit found no warning-order violation or extra reserve wave.

The matched stage comparison recorded 576 rooms with two additional reserve points, 84 with one, and 778 unchanged. The opening cost did not change in the comparable rows. Among aware assessments that fit the relevant tactic, below-minimum reserve fell from 225/306 to 130/311 for Crossfire and from 62/100 to 50/94 for Bait. Clone checks retained masked identity and equal evaluation counts in 1,396/1,396 snapshots. Changing only the tactic vector changed the choice in 570/1,396 snapshots. These are diagnostics of the one-step reserve decision.

## Why Bait still failed

- In `1008-close-stay.json`, raw chunk 7, the lead entered its warning from about 87 pixels and released at tick 4000. Its partner had already stopped the specialist action at tick 3931. The trace has no precise reason for that partner stop.
- In `1017-close-stay.json`, raw chunk 6, the lead expired with the player still about 122.5 pixels away. More reach would materially change the player's spacing answer.
- In `1024-close-stay.json`, raw chunk 10, the lead released at tick 7147 and was interrupted before recovery. The partner fell back to ordinary behavior. This is outside the definition of a completed handoff.

The natural logs did not identify a remaining stale-slot defect or reliably distinguish every death, stun and role cancellation. The slot regression isolates the queue failure this change can repair. The matrix has insufficient evidence to justify increasing range again or allowing a partner to claim credit across an interrupted handoff.

## Existing human playtest context

The existing Fan export `descent-trial-dev-DEV-01-0.json` was Trial 1, seed 1001, depth first. Three rewards matched. Adaptive cleared eight ordinary rooms with 53.18 HP. Depth ended in defeat after six. Fight four staged 27 versus 9 points and lasted 1,895 versus 873 ticks (31.58 versus 14.55 seconds at 60 Hz). local-user reported playing more carefully and dodging more often. The different pressure leaves composition's contribution unresolved. In adaptive raw chunk 6, the Barbel reached its feint at tick 5009 and ultimately expired without warning or release. The partner was also interrupted without a linked release. The old trace cannot reconstruct the range, line of sight, or precise interruption cause. Trial 1 used the full director versus depth-only, with a different build and weapon from V6.

## Reproduction and checks

```powershell
node --test tests/counter-benchmark.test.mjs tests/single-reinforcement.test.ts tests/live-reach.test.ts
node --test tests/reserve-coordination-v6.test.ts
npm.cmd run lint
npm.cmd run build
git -c core.safecrlf=false diff --check
node scripts/counter-benchmark.mjs --verify design/research/counter-benchmark-dev-v6
node scripts/counter-benchmark-audit.mjs design/research/counter-benchmark-dev-v6 design/research/counter-benchmark-dev-v5
node design/research/counter-benchmark-dev-v6/compare-budgets.mjs design/research/counter-benchmark-dev-v5 design/research/counter-benchmark-dev-v6
```

For a fresh reproduction, use the matching source snapshot and a new destination with `--lock <new-directory>`, then `--run <new-directory> 0/4` through `3/4`. The protocol and case order are in the manifest. Do not run into an archive path. The saved evidence is [raw run files](./), [verified results and hashes](verification.json), [stage diagnostics](stages.json), and [matched budget counts](budgets.json).

The focused tests passed 52/52 and 2/2. Lint, production build and diff check passed. On the existing `http://localhost:3000` server, isolated Chromium opened the normal weapon lobby and the paired setup with no runtime errors. That checked the public entry points. V6 only ran through the offline benchmark harness. No V6 browser playthrough, human collection or held-out run occurred.

