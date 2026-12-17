# Experiment: build-aware annealing against two rules directors

Describes the code as built. Where it differs from `BELOW_THE_BELL_PLAN.md`, the code is what was run.

## Question and conditions

At an equal threat budget, does annealing (C) track the intended loss rhythm better than rules directors?

- **A, performance rules.** A local adaptation of the rules approach in Bacallado, *Design and Evaluation of a Dynamic Difficulty Adjustment System in a High-Intensity Arcade Game* (CEV 2026, p. 119). It picks an easy, medium or hard band from recent loss and clear time, then the first legal catalog room. It ignores tactics. **Known limit:** bands change only the squad mix, never the budget, so A is a weak baseline.
- **B, build-aware rules.** Same traits, habits, targets, budgets and three-room horizon as C. No search.
- **C, annealing.** Starts from B's plan and searches 900 proposals.

## Experiment mode versus the live game

| Setting | Experiment | Live game |
|---|---|---|
| Room budget | `roomBudget(depth,slot)`, no adaptive bias | plus adaptive bias |
| Predictor skill multiplier | fixed at 1 | updated after every room |
| Upgrades and carried habits | none | yes |
| Energy | mean error + 0.5 worst + 0.15 repetition + 0.15 missing opening | also counter-share and habit-coverage terms |
| Counter spend | hard cap at 0.6 of a room (or B's own share if higher) | soft penalty |

The two live-only terms are not in the plan document and pull the search away from loss targeting. Counter share is reported as a secondary outcome.

`--adapt` keeps the skill correction on and gives B and C budgets divided by skill. It is a separate, labelled comparison.

- `roomBudget = min(40, 6 + floor(2.2 (depth-1)) + slot)`
- `lossTarget = min(0.45, 0.14 + 0.025 (depth-1)) * [0.8, 1.0, 1.3][slot]`

The plan document's 12-point budget and 0.10/0.20/0.30 targets were pilot values and are not used.

## Predictor

`loss = threat coefficient * threat + weapon baseline`, clamped to 0..1. `threat` is enemy cost, scaled by depth damage and observed-habit weights.

Non-negative least squares on fit seeds. Backward elimination on dev seeds (tolerance 0.002) removed toughness, ranged threat, simultaneity, flank share, cover, opening, perk openings and health margin. Dev MAE was 0.2354 with all features and 0.2327 without them.

**Consequence:** annealing can lower predicted error only through enemy composition. Layout, wave timing and perks do not change the prediction. This limits what C can gain over B.

The predictor is fitted on scripted bots, not people. Score human play with `node scripts/calibrate-predictor.ts --human <room log>`; download the log from the death screen.

## Design

- Held-out seeds 1001-1024, weapons echo, reed and fan, tactics mobile, cover and close, depths 1, 3 and 6. Fit seeds 1-12, dev seeds 13-18.
- Held-out runs use two bot parameter variants that fitting never saw.
- **Entry state:** habits come from rooms 1-2 of a depth-1 floor planned by B, shared by all directors. Every controlled room starts at full health with the starter weapon.
- **Controlled test (primary):** each of the three slots is played from that entry state. Observed loss is damage over entry health; death is 1.
- **Continuous floor:** three rooms in sequence, always shrine offer 0, stopping before the boss.
- A room unfinished after 90 s is flagged and its matched group is dropped.
- A plan slower than 400 ms is replaced by B and logged. This makes that rate depend on the machine.
- Primary measure: mean absolute error between observed loss and target. Paired C-B and C-A differences with a 95% bootstrap over whole seeds.
- **Decision threshold: 5 percentage points. Proposed, not yet approved by the author.**

## Champion check

`npm run champion` plays the same chamber states with minimax and with an authored phase script. Actions, cooldowns and telegraphs are identical.

## First held-out run (2026-12-05, bots only)

Kept in `results/full/` (not committed). 1,887 matched rooms; 57 of 1,944 groups dropped for timeouts.

| | A | B | C |
|---|---|---|---|
| Target error (points) | 42.47 | 39.83 | 38.99 |
| Mean observed loss (target 20.59) | 58.75 | 54.23 | 54.74 |
| Floor completion (%) | 31.64 | 43.06 | 43.98 |
| Counter share | 0.000 | 0.518 | 0.171 |
| Planner p95 (ms) | 2 | 2 | 77 |

- C - B: -0.84 points, 95% CI -1.61 to -0.08. Below the 5-point threshold.
- C - A: -3.47 points, 95% CI -5.26 to -1.70. Below the threshold.
- C - B by weapon: echo -4.88, reed -0.20, fan +2.39 (C worse).
- All directors overshoot the targets by a wide margin: the fixed budgets are far too hard for these bots.

Champion check: player win rate 22/35/66% (echo/reed/fan) against minimax and 17/33/52% against the script. The script was the stronger champion.

## Not covered

Human playtests and questionnaires. Forked paths.

## Commands

```
npm test
npm run calibrate -- --diagnose
npm run calibrate -- --report
npm run experiment -- --quick
npm run experiment
npm run champion
```

## Frozen settings

<!-- SETTINGS -->
```json
{
  "contentVersion": "btb-1",
  "proposals": 900,
  "live": {
    "tStart": 0.08,
    "tEnd": 0.001,
    "weights": {
      "mean": 1,
      "worst": 0.5,
      "repetition": 0.15,
      "noOpening": 0.15,
      "counterShare": 0.2,
      "habit": 0.6
    }
  },
  "experiment": {
    "tStart": 0.03416,
    "tEnd": 0.000427,
    "weights": {
      "mean": 1,
      "worst": 0.5,
      "repetition": 0.15,
      "noOpening": 0.15
    },
    "counterCap": 0.6,
    "latencyMs": 400,
    "maxRoomSeconds": 90,
    "depths": [
      1,
      3,
      6
    ],
    "weapons": [
      "echo",
      "reed",
      "fan"
    ],
    "tactics": [
      "mobile",
      "cover",
      "close"
    ],
    "bootstrap": 2000,
    "threshold": 0.05
  },
  "budget": {
    "base": 6,
    "perDepth": 2.2,
    "cap": 40
  },
  "target": {
    "base": 0.14,
    "perDepth": 0.025,
    "cap": 0.45,
    "slot": [
      0.8,
      1,
      1.3
    ]
  },
  "performance": {
    "lossHigh": 1.5,
    "lossLow": 0.5,
    "slowClear": 12.7,
    "fastClear": 8
  },
  "seeds": {
    "fit": [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      11,
      12
    ],
    "dev": [
      13,
      14,
      15,
      16,
      17,
      18
    ],
    "heldOut": [
      1001,
      1002,
      1003,
      1004,
      1005,
      1006,
      1007,
      1008,
      1009,
      1010,
      1011,
      1012,
      1013,
      1014,
      1015,
      1016,
      1017,
      1018,
      1019,
      1020,
      1021,
      1022,
      1023,
      1024
    ]
  },
  "bots": {
    "default": {
      "reach": 80,
      "closeRange": 135,
      "coverCycle": 9,
      "coverOut": 3
    },
    "heldOut": [
      {
        "reach": 60,
        "closeRange": 110,
        "coverCycle": 7,
        "coverOut": 2
      },
      {
        "reach": 105,
        "closeRange": 165,
        "coverCycle": 11,
        "coverOut": 4
      }
    ]
  },
  "predictor": [
    0.23587,
    0.18163,
    0.12346,
    0,
    0.08568,
    0.62837,
    0.46038
  ]
}
```
