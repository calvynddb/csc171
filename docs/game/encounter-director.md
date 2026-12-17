# Encounter director

[Game documentation](README.md) · [Game systems](systems.md) · [Research and reproduction](research-reproduction.md)

The director turns a snapshot of the build and recent play into a three-room planning result. Strip play consumes the corresponding slot as each chunk is committed. The plan can change the squad, entry patterns, geometry and reinforcements ahead. A committed chunk and its live actors retain their plan. The prediction is a planning estimate in fractions of entry HP. [Planner](../../src/crawler/planner.ts) · [Strip controller](../../src/crawler/stripPlanning.ts)

## Which director runs?

| Entry point | Selection and pressure policy |
| --- | --- |
| Plain `http://localhost:3000/` | Adaptive `planStretch`, gated strip, current kit and dry run. Default-on saved director memory can carry a profile and side history across attempts. Same-run counter outcome evidence is enabled. The optional `peakRelief=1` query is an additional experimental switch in free play. |
| Browser study | **Study session** from the Descent pause menu, or `?study=1&player=pilot-01&session=1`. Hashing the participant ID selects one of six orders for the three session numbers. Saved director memory, same-run counter outcome evidence, and the free-play-only options are absent. Gated study uses the selected arm below. |
| Paired rehearsal and formal paired | Vite’s title button opens the Descent Trial 10 rehearsal. The formal production build opens its authorized schedule and runs the matched-decision protocol. Both compare adaptive play against a depth-only arm. |
| Scripted strip experiments | Harnesses select their planner, algorithm, flags and seeds explicitly. An experiment request selects legacy pressure/fit behavior, the documented four-term objective and experiment caps, and skips live-only enrichment. The algorithm benchmark uses the shared search problem. The standard comparison uses 900 attempted evaluations with no wall-clock cutoff and records overruns at 400 ms. |
| Archived discrete Room and recorded Strip | Room retains its own game/planning path and supports the older predictor. Strip replay uses its versioned options, opening commitments, and recorded inputs; deferred worker runs also retain the commit schedule. |

The browser study arms are **neutral**, which calls `planRules` with the empty profile, zero budget bias and adaptive budgeting off (weapon priors remain); **performance**, which uses a seeded shell catalog and easier/medium/harder pressure based on loss and clear time; and **adaptive**, which passes the planning snapshot to `planStretch`. Performance starts medium. After a clear it chooses easy if smoothed loss exceeds 1.5× the slot-1 target or smoothed clear time exceeds 12.7 s, hard if loss is below half that target and time is below 8 s, and medium otherwise. The archival A/B/C mapping is performance/rules/search, respectively. The matched two-arm rules-versus-hill-climb human study is proposed and has neither been implemented nor conducted. The available experimental findings are scripted development evidence. [Browser routing and flags](../../src/crawler/StripPlay.tsx) · [Study order](../../src/crawler/studyOrder.ts) · [Scripted search](../../src/crawler/search.ts) · [Archived Room](../../src/crawler/Crawler.tsx) · [Replay codec](../../src/crawler/stripReplay.ts) · [Development results](../../research/results/adaptation-study.md)

## Modular reinforcement squads

Default Descent uses `strip-64+btb-1`. Alongside the squad system below, it enables native opening roles, roster safety, planned execution, pressure pacing, and reserve coordination and priority. The development rehearsal uses Descent Trial 10. The formal paired launcher uses `strip-51+btb-pair-director-20` for its current matched-decision protocol. The [frozen exploratory results](../../research/results/two-timescale-exploratory.md) describe the older `strip-47` diagnostic and paired pilot. [Live and paired options](../../src/crawler/StripPlay.tsx) · [Trial versions](../../src/crawler/trialVersion.ts) · [Replay versions](../../src/crawler/stripReplay.ts)

A regular fight can have one opening group and at most one reinforcement wave. The four streak tiers can raise the next room's encounter budget by 25%, 50%, 100%, or 150%. Most bonus points go into the single reserve. The director uses recent fight behavior to draft Bait, Crossfire, Screen, Sweep or Split, or chooses the lower-pressure Open Gate lineup. Forge or shrine ownership alone never qualifies a matchup. Deep rooms can use Sluice Procession, where the Warden screens a ranged lead and a flanker waits until the lead threat resolves. Any squad must fit the current room and active limits. Deep boosted reserves leave some capacity for cheaper specialists; unmet budget is recorded rather than spent on extra bodies.

Barbel can feint and punish a chase. Harrier can re-angle and then use its normal aimed warning. Both fall back to ordinary attacks when the play breaks down. In eligible Sweep layouts, a Silt Mortar slot can become the Sluice Tender variant. It sets a breakable valve before a short slowing current. The current does no damage, affects walking and sprinting rather than dodging, and cancels if the safe path disappears. Neither the valve nor the current changes the underlying depth-only roster.

Three further specialists can replace a same-cost body without adding a spawn. **Chain Ferry** warns and crosses a fixed, checked rail before it can attack again. **Wickkeeper** signals a real same-wave follow-up to take a marked route; the signal does not grant damage, healing, or another attack slot. **Silt Mason** warns before raising a low, temporary berm that blocks or banks shots but leaves walking routes open; players can break it or lob over it. The planner avoids these options at critical HP, rejects incompatible layouts, and tracks who actually completed a special action.

Study export distinguishes the chosen play, actual landing, roles and attack milestones. Later behavior samples and damage are distinct from a planned or released attack. A neutral fallback or an unsafe landing is not credited as adaptation. Ordinary enemies also look for a nearby ally with a different clear attack angle. A ready ally can cover the approach before a scripted opener finishes, or take the next legal attack after the opener falls. This uses native tells and attack slots, not extra health or damage. The room log records cover warnings, handoffs, and whether the first enemy died before a surviving teammate warned. [Drafting](../../src/crawler/squadPlanner.ts) · [Runtime and admission](../../src/crawler/strip.ts) · [Sluice Tender](../../src/crawler/sluiceTender.ts) · [Paired export](../../src/crawler/pairedStudy.ts)

## Paired attack evidence

The formal matched-decision protocol enables attack evidence and decision tracing in both arms. Attack evidence first appeared in `strip-48+btb-pair-director-16`. Both arms record attack evidence in ordinary rooms. Open-room evidence is included when a stage ends mid-fight. The adaptive arm can use burst for the next eligible reinforcement and in the cross-room plan. Split uses recent multi-target contacts.

Fresh pairs offer Echo, Reed, Fan, Lance, Mortar, and Chakram. Each arm ends after six completed ordinary combat rooms, twelve active minutes, defeat, or an early end from the pause menu. Bosses, safe stops, and traversal do not count toward the six clears. Older paired checkpoints retain their versioned reward rules and eight-fight limit.

Reward ledger version 1 records stable offer and pick IDs, skips, the build before and after each stop, and the build at fight entry. Shrine draws use the seed and milestone in their own RNG stream. Forge fittings use the current weapon and Forge rank. Run 2 reapplies a compatible run 1 choice only when the player enters the same stop. Unmatched or incompatible stops are skipped and recorded. A run that ends early lists any expected stops it never reached. Both arms acknowledge the result before combat resumes, and reward menus use zero active simulation ticks. Reloading restarts the unfinished arm with the same assignment. Saved run 1 reward choices replay at their stops. Only reward IDs cross into run 2.

An episode begins with a real weapon release while an eligible target is in reach. A pause counts when a target is available and the weapon can fire, accounting for cooldown, windup, dodge and a disc in flight. Episode boundaries require at least 10 ready ticks or one third of the observed cooldown, whichever is longer. Two recent completed episodes qualify if each contains at most three releases and lasts at most 30 ticks or twice its observed cooldown, whichever is longer. Sustained firing interrupts the pattern. The live lookback is 300 ticks at 60 Hz. The cross-room planner reads the latest cleared ordinary room using a 540-tick lookback at the w+3 request. It skips landmarks and drops the pattern after an ordinary clear without qualifying evidence.

One attack ID covers the volley, bounce or pierce, disc outbound and return, Mortar splash and its pool or mines, and direct chains such as Toll Wave and Shock Clamp. An attack counts each same-room enemy once after positive applied damage. Independent item, dodge and relic damage, bosses, and destructible props are outside this measure. Release-time opportunities use range and direct clearance, with a lob envelope for Mortar. They estimate which enemies are individually reachable. Contact data confirms whether a single attack reached multiple enemies.

Split requires two recent attacks that each had at least two reachable enemies and damaged at least two distinct enemies. The draft still needs an affordable roster, legal spaced pads and safe pressure. The player can focus one flank or reposition to line up both threats. Exports keep total eligible and ready ticks, counts of multi-target opportunities, and up to 128 rows each for attacks and episodes. The thresholds are development settings. [Recorder](../../src/crawler/attackEvidence.ts) · [Live detector](../../src/crawler/researchReinforcement.ts) · [Cross-room request](../../src/crawler/stripPlanning.ts)

## From rules candidate to committed room

1. **Snapshot.** A request carries the seed and revision, boss-epoch depth, build, profile, budget bias, and feature flags. The opening prepares chunks 0–2 together. Closing gated window `w` folds the eligible outcome, then requests chunk `w+3`; shrines and bosses occupy indices but do not advance the ordinary-fight ordinal. The selected result slot is `chunkIndex % 3`. Later requests use the current build, so already committed rooms can reflect earlier equipment or habits.
2. **Seed the stretch.** `planRules` and `stretchProblem` share the rules seed. The weapon gives a preferred layout shell and a way to exploit it. Rules allocate the budget using enemy costs, counter kinds, low-pressure options, legal sockets and wave templates, then choose three offers. An illegal seed triggers a lower-pressure retry. If a room remains illegal, repair can try alternate sockets or higher integer budgets up to 40. The recorded fallback flag exposes that the retry path was entered.
3. **Filter and score neighbors.** `planStretch` uses seeded hill climbing. A proposal can change shell, cover, sockets, equal-cost enemies or affixes, wave timing or membership, roster spend, and offers. Experienced profiles can also enable approach/entry-side proposals using a separate RNG stream. Reject an illegal or non-finite score. Accept a legal equal or lower energy and continue from it, with 900 attempted proposals for the normal mutable stretch. Frozen slots are excluded from layout mutation. The reported benchmark tested rules, the performance catalog, hill climbing, simulated annealing, genetic search, and MAP-Elites. The generic search module also implements random search, which was not an arm of that report.
4. **Shape and commit.** Adaptive planning can add legal hunters and swap in live counter kinds after the search. The strip shaper can fortify a learned side, generate a layout, stage waves, fit a Mender at equal cost and restamp modified plans. It then stretches and dresses the room. Boss/shrine indices receive landmark plans. A worker reply is cached against the request key and matching revision. The controller commits in index order between simulation steps. A late worker leaves a solid cap at the end of the committed prefix. An unavailable or failed live worker uses synchronous encounter planning for later rooms. With a browser worker configured but unavailable, optional layout search is off; an eligible theme can still generate legal geometry. The shaped live room can differ from the candidate evaluated inside hill climbing. [Seed, scoring and post-processing](../../src/crawler/planner.ts) · [Controller and room shaping](../../src/crawler/stripPlanning.ts) · [Worker entry point](../../src/crawler/planning.worker.ts) · [Search alternatives](../../src/crawler/search.ts)

### Legality and cost

- The entry must reach the exit. Each spawn must be reachable, clear of walls, at least 142 px from entry and at least 48 px from another spawn in the same wave. A wave has 1–9 spawns and at least four valid alternate pads. A spawn's approach must be supported by its kind.
- The integer room budget is 1–40 and equals the total spawn and affix cost. Counter-tagged cost is capped at 60%. A tagged enemy and its affix need a compatible tool or a room opening for the weapon. An opening can be a paired piercing line for the Sluice Pike or a bankable wall-and-target arrangement for the Bell Sling.
- Search candidates use two or three waves, an entry wave costing at most 55% of the budget and later waves timed or clear-triggered at 6–14 s. Gated runtime staging tries one entry wave for fight 1 and two waves from fight 2 onward, with a second wave triggered on clear. The staging target is roughly 60/40 by cost, subject to legal sockets and indivisible spawn costs. Staging keeps the original plan if a legal split is unavailable.
- Candidate energy starts with mean and worst absolute prediction error across the stretch, then penalties for repeated shell/roster signatures and missing weapon openings. The live terms value habit coverage, account for counter share and movement, and optionally score offers and observed outcomes. Legality is checked separately. In experiment mode the energy retains the four base terms.
- Base spend is `6 + floor(2.2 × (depth − 1)) + slot`, capped at 40. Request budget adds the clamped adaptive bias, Lantern Heart levels and one point per live weapon mod, then applies a live multiplier of `1 + 0.09 × (fightDepth − 1)` and rounds. On live fights 1–2 the searched spend is 4–6 with one distinct teaching specialist (Warden or Harrier), Mudskippers and a weapon opening. Fight 3 targets 6–7 spend. Thereafter ordinary live proposals must spend between `ceil(0.8 × requestedBudget)` and `min(40, floor(1.5 × requestedBudget))`. The repair path has its own bounds. [Legality, seeds and proposal checks](../../src/crawler/planner.ts) · [Budget constants](../../src/crawler/difficulty.ts)

## What the profile learns

`recordTick` samples active combat and boss ticks. While the player fires at a room with a living target, the closest target supplies range (close <140 px, mid 140–300 px, far >300 px). Cover samples distinguish opportunities within 80 px of interior cover from blocked shots within 60 px. The profile also measures bounce damage share, accuracy, dodge frequency and direction, reaction to telegraphs, orbit direction, still firing, damage sources, kill order, item use, clear time and loss.

From an empty profile the first eligible clear replaces the available measurements. Later clears blend 65% previous with 35% new. A missing optional sample such as bounce share on a room with no outgoing damage keeps the previous reading. A cleared landmark does not fold into the ordinary fight profile. An entered combat room ended by death is logged and can update the gated loss fit, with unfinished ticks eligible for the carried profile when saving memory.

Planning blends each observed habit weight with two rooms' worth of build prior: `(2 × prior + rooms × observed) ÷ (2 + rooms)`. Missing optional evidence uses the prior. Dodge strength saturates at 20 dodges per minute; the burst and sustained-fire weights split around a firing share of 0.5. Live selection keeps up to four strongest weights strictly above 0.05; other requests keep up to two. For example, Snapjaw needs more than 40% of dodges toward the target to enter the live search roster. Live kind swaps can start after two profiled rooms and are limited to one swap per room until four, with the first three fights excluded from this enrichment.

Same-run evidence inspects the last six cleared non-landmark windows, then filters to the same weapon and windows with combat telemetry. A kind needs at least two rooms and three warnings. Loss is direct sourced damage divided by each window's entry HP; a miss or an interruption can still contribute a warning. Acolyte is excluded, and the data cannot attribute a healer's indirect contribution. Evidence changes candidate scoring and request identity while keeping proposal and layout seeds stable. A sampled kind with zero direct loss receives a value of −1. With positive loss its value is the mean entry-HP fraction per warning divided by 0.05, capped at 1. Search credits a favorable kind once per room and penalizes every occurrence of a sampled kind with zero direct loss.

Saved memory caps the carried room count at six, halves accumulated side ticks at each saved run, and can add 600 ticks of weight to the last death side. With at least 600 weighted ticks and a 60% side share, fortification can mirror countered spawns to legal opposite sockets. The free-play story cue is a separate interpretation of a real committed opening. It requires at least three profiled rooms and a changed first-wave counter; habit-specific wording requires observed strength of at least 0.39. It can show generic wording when the plan reflects a prior and has a cooldown for repeat cues. [Telemetry and profile](../../src/crawler/profile.ts) · [Cross-attempt memory](../../src/crawler/stripMemory.ts) · [Carry profile](../../src/crawler/meta.ts) · [Outcome evidence](../../src/crawler/stripPlanning.ts) · [Cue thresholds](../../src/crawler/adaptationCue.ts)

## Three HP-loss quantities

| Quantity | Definition |
| --- | --- |
| Target | Desired gross fraction of entry HP lost. Gated non-experiment target is `min(0.45, 0.14 + 0.035 × (fightDepth − 1)) × slotMultiplier`; multipliers are 0.8, 1 and 1.3. The legacy target uses 0.025 per depth instead of 0.035. The cap applies before the multiplier. |
| Predicted | Candidate estimate, clamped to [0, 1] after applying profile scale and bias to the coefficient dot product. The strip model uses an intercept, one weapon-specific threat feature, exposure, early reinforcement pressure, open route share, choke lanes, and absence of a weapon opening. Some fitted coefficients are zero. |
| Actual | Gross applied damage divided by `max(1, entryHp)` for the closed window, including an entered final fight ended by death. Healing can make gross loss exceed 100% and can make ending HP differ from entry HP minus gross damage. Clear healing occurs after the close is logged. |

A closed non-landmark fight updates two independent controls. The online loss fit smooths the observed/base ratio in log space and the remaining additive error. Current gated non-experiment tuning uses scale bounds [0.2, 3], log gain 0.5, ratio floor 0.05 and additive bias bounded by ±0.1. Invalid or missing observations leave the fit alone. Budget bias separately uses relative error `(target − actual) / target` clamped to [−1.5, 1], rounded gain 4, and a small depth bonus when damage was below target. Its first-room step is doubled and the total stays in [−4, 24]. Legacy fit and budget updates have different gains, bounds and thresholds.

The feature coefficients were fitted against scripted bots before later content changes. Discrete room mode uses an older threat-plus-weapon baseline. Runtime fit adjusts scale and bias while keeping those coefficients fixed. Geometry snapshots and aggregate threat omit many fight events, including live player execution, healing support and later progression interactions. The 900-proposal hill climb is a bounded local search, and its score is an estimate over three candidate rooms. Read gross damage and termination separately when evaluating balance, and use the committed runtime target when comparing live target error. The existing human session export includes the committed prediction but omits the committed target; the versioned research analysis has its own target rule. [Damage accounting](../../src/crawler/combat.ts) · [Window log](../../src/crawler/strip.ts) · [Outcome updates](../../src/crawler/simulation.ts) · [Online fit](../../src/crawler/onlineFit.ts) · [Model and targets](../../src/crawler/difficulty.ts) · [Session schema](../../src/crawler/sessionLog.ts)

An exported prediction, a committed target, and observed gross damage answer different questions. The [archived results](experimental-results.md) identify which runs logged or reconstructed each quantity and which comparisons used fixed rather than adaptive budget policies.

## Reproduce one planning request

Run this from the project root in PowerShell with Node.js 24. It uses development seed 1001 and a synthetic Echo profile with three prior clears. It invokes the two planner functions directly, before strip layout/staging and without simulating a player.

```powershell
@'
import { EMPTY_PROFILE } from './src/crawler/profile.ts';
import { planRules, planStretch } from './src/crawler/planner.ts';
import { upgradedBuild } from './src/crawler/meta.ts';

const req = {
  seed: 1001, runId: 1, revision: 3, depth: 1,
  build: { ...upgradedBuild('echo'), renewed: true },
  profile: {
    ...structuredClone(EMPTY_PROFILE), rooms: 3,
    range: { close: 0.8, mid: 0.2, far: 0 },
  },
  frozen: [null, null, null], adaptiveBudget: true, budgetBias: 0,
  difficulty: 2, liveStrip: true, elites: true, simpleKit: true,
};

for (const plan of [planRules, planStretch]) {
  const result = plan(req);
  const room = result.rooms[0];
  console.log(plan.name, result.key, result.proposals, result.legalProposals,
    room.counters, room.shell, room.budget, room.target.toFixed(6),
    room.predictedLoss.toFixed(6));
}
'@ | node --input-type=module -
```

| Planner | Request key | Attempts / legal | Selected tactics | Slot 0 shell / spend | Target | Prediction |
| --- | --- | --- | --- | --- | --- | --- |
| Rules | `4dbf6944` | 0 / 0 | bank, cover, close, far | elbow / 7 | .168000 | .170449 |
| Hill climb | `4dbf6944` | 900 / 655 | bank, cover, close, far | elbow / 7 | .168000 | .168097 |

Chunk 3 maps to slot 0 and ordinary fight depth 3, so the target is `(0.14 + 0.035 × 2) × 0.8 = 0.168`. With an illustrative 100 entry HP, 20 applied damage and 6 healing before clear, the actual is 0.20 and HP at close is 86. Relative budget error is about −0.1905, giving a rounded bias step of −1 on an established profile. The hill-climb row's pre-shaping prediction minus that illustrative actual would be approximately −0.031903. The HP arithmetic is an example, and the table records planner output only. For actual closed-window or benchmark evidence use the [development reproduction commands](research-reproduction.md).
