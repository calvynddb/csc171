# Adaptation study: learn the habit, punish the habit

Seeds: 1001-1024 (development).
Shards read (12): full-echo-switch.json, full-fan-switch.json, full-reed-switch.json, fullNoMoves-echo-switch.json, fullNoMoves-fan-switch.json, fullNoMoves-reed-switch.json, learn-echo-switch.json, learn-fan-switch.json, learn-reed-switch.json, static-echo-switch.json, static-fan-switch.json, static-reed-switch.json

## M0 detection

Rate that detectedHabits (top two tactics after room 3) includes trueHabit, among runs that reached room 3 (reachedRoom3), habit bots (close, mobile, dodgy); switch excluded. Runs that did not reach room 3 are excluded from the rate; their share is shown as reach. No reached rows is a miss. Bar: >= 0.8. Static has no live profile and is not scored.

| arm | close | mobile | dodgy | overall | n reached |
|---|---|---|---|---|---|
| learn | n/a | n/a | n/a | n/a | 0 |
| full | n/a | n/a | n/a | n/a | 0 |
| fullNoMoves | n/a | n/a | n/a | n/a | 0 |
| mismatch | n/a | n/a | n/a | n/a | 0 |

Share of runs that reached room 3 (reach):

| arm | close | mobile | dodgy | overall |
|---|---|---|---|---|
| learn | n/a | n/a | n/a | n/a |
| full | n/a | n/a | n/a | n/a |
| fullNoMoves | n/a | n/a | n/a | n/a |
| mismatch | n/a | n/a | n/a | n/a |

## M1 punishment: arm minus static

Mean loss fraction over fight rooms 4-8, paired by weapon|bot|seed. Positive means the habit costs more. Bar: mean >= +0.03 and whole 95% CI above 0.

| arm | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|
| learn | 0 | n/a | [n/a, n/a] | 0 |
| full | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | 0 | n/a | [n/a, n/a] | 0 |

## M2 specificity: arm minus mismatch

Same rooms. Bar: mean >= +0.03 and whole 95% CI above 0.

| arm | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|
| learn | 0 | n/a | [n/a, n/a] | 0 |
| full | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | 0 | n/a | [n/a, n/a] | 0 |

## Extra comparisons (informational, no bar)

| comparison | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|
| what search adds: full - learn | 0 | n/a | [n/a, n/a] | 0 |
| what movement adds: full - fullNoMoves | 0 | n/a | [n/a, n/a] | 0 |

## Per-bot breakdown

### M1 (arm - static)

| arm | bot | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|---|
| learn | close | 0 | n/a | [n/a, n/a] | 0 |
| learn | mobile | 0 | n/a | [n/a, n/a] | 0 |
| learn | dodgy | 0 | n/a | [n/a, n/a] | 0 |
| learn | switch | 0 | n/a | [n/a, n/a] | 0 |
| full | close | 0 | n/a | [n/a, n/a] | 0 |
| full | mobile | 0 | n/a | [n/a, n/a] | 0 |
| full | dodgy | 0 | n/a | [n/a, n/a] | 0 |
| full | switch | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | close | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | mobile | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | dodgy | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | switch | 0 | n/a | [n/a, n/a] | 0 |

### M2 (arm - mismatch)

| arm | bot | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|---|
| learn | close | 0 | n/a | [n/a, n/a] | 0 |
| learn | mobile | 0 | n/a | [n/a, n/a] | 0 |
| learn | dodgy | 0 | n/a | [n/a, n/a] | 0 |
| learn | switch | 0 | n/a | [n/a, n/a] | 0 |
| full | close | 0 | n/a | [n/a, n/a] | 0 |
| full | mobile | 0 | n/a | [n/a, n/a] | 0 |
| full | dodgy | 0 | n/a | [n/a, n/a] | 0 |
| full | switch | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | close | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | mobile | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | dodgy | 0 | n/a | [n/a, n/a] | 0 |
| fullNoMoves | switch | 0 | n/a | [n/a, n/a] | 0 |

## M3 adaptation speed (switch bot: mobile/sustain for fight rooms 1-4, then dodgy/dodge)

adaptRooms = rooms after the switch until counter share >= 0.5 and stays. Median counts never-adapted runs as infinite; mean is over adapted runs only. Bar: median <= 2.

| arm | n runs | median adaptRooms | mean adaptRooms (adapted only) | share never adapted |
|---|---|---|---|---|
| static | 12 | never | n/a | 1.0000 |
| learn | 12 | never | n/a | 1.0000 |
| full | 12 | never | n/a | 1.0000 |
| fullNoMoves | 12 | never | n/a | 1.0000 |
| mismatch | 0 | n/a | n/a | n/a |

## M4 fairness guard

Death-rate difference is arm minus static over all rows of each arm (null-loss rows included). Bars: <= +0.1 and allOpenings in 100% of runs.

| arm | n runs | death rate | death diff vs static | allOpenings share |
|---|---|---|---|---|
| static | 12 | 1.0000 | 0.0000 | 1.0000 |
| learn | 12 | 1.0000 | 0.0000 | 1.0000 |
| full | 12 | 0.9167 | -0.0833 | 1.0000 |
| fullNoMoves | 12 | 0.9167 | -0.0833 | 1.0000 |
| mismatch | 0 | n/a | n/a | n/a |

## Secondary

| arm | planner p95 mean ms | planner p95 max ms | mean roomsClosed |
|---|---|---|---|
| static | 8.5547 | 33.1462 | 1.2500 |
| learn | 31.5307 | 136.4922 | 1.2500 |
| full | 193.9822 | 291.8817 | 1.2500 |
| fullNoMoves | 172.0509 | 315.0135 | 1.3333 |
| mismatch | n/a | n/a | n/a |

Mean counterShare per fight-room index (1-based), switch bot (sustain then dodge), runs that reached the room.

| arm | room 1 | room 2 |
|---|---|---|
| static | 0.4000 | 0.0000 |
| learn | 0.2667 | 0.0000 |
| full | 0.1500 | 0.1333 |
| fullNoMoves | 0.1583 | 0.1000 |
| mismatch | n/a | n/a |

## Verdict

Bars: M0 >= 0.8; M1 >= +0.03 with whole CI above 0; M2 >= +0.03 with whole CI above 0; M3 median <= 2; M4 death diff <= +0.1 and allOpenings 100%. Missing data is a miss. Each arm is judged separately.

### learn

| bar | value | result |
|---|---|---|
| M0 | n/a | MISSED |
| M1 | n/a [n/a, n/a] | MISSED |
| M2 | n/a [n/a, n/a] | MISSED |
| M3 | never | MISSED |
| M4 | death diff 0.0000, allOpenings 1.0000 | met |

- learn: met M4; missed M0, M1, M2, M3.

### full

| bar | value | result |
|---|---|---|
| M0 | n/a | MISSED |
| M1 | n/a [n/a, n/a] | MISSED |
| M2 | n/a [n/a, n/a] | MISSED |
| M3 | never | MISSED |
| M4 | death diff -0.0833, allOpenings 1.0000 | met |

- full: met M4; missed M0, M1, M2, M3.

### fullNoMoves

| bar | value | result |
|---|---|---|
| M0 | n/a | MISSED |
| M1 | n/a [n/a, n/a] | MISSED |
| M2 | n/a [n/a, n/a] | MISSED |
| M3 | never | MISSED |
| M4 | death diff -0.0833, allOpenings 1.0000 | met |

- fullNoMoves: met M4; missed M0, M1, M2, M3.

Claim NOT supported for the full arm: at least one bar missed or unmeasured.

## Missing shards

- static / echo / close
- static / echo / mobile
- static / echo / dodgy
- static / fan / close
- static / fan / mobile
- static / fan / dodgy
- static / reed / close
- static / reed / mobile
- static / reed / dodgy
- learn / echo / close
- learn / echo / mobile
- learn / echo / dodgy
- learn / fan / close
- learn / fan / mobile
- learn / fan / dodgy
- learn / reed / close
- learn / reed / mobile
- learn / reed / dodgy
- full / echo / close
- full / echo / mobile
- full / echo / dodgy
- full / fan / close
- full / fan / mobile
- full / fan / dodgy
- full / reed / close
- full / reed / mobile
- full / reed / dodgy
- fullNoMoves / echo / close
- fullNoMoves / echo / mobile
- fullNoMoves / echo / dodgy
- fullNoMoves / fan / close
- fullNoMoves / fan / mobile
- fullNoMoves / fan / dodgy
- fullNoMoves / reed / close
- fullNoMoves / reed / mobile
- fullNoMoves / reed / dodgy
- mismatch / echo / close
- mismatch / echo / mobile
- mismatch / echo / dodgy
- mismatch / echo / switch
- mismatch / fan / close
- mismatch / fan / mobile
- mismatch / fan / dodgy
- mismatch / fan / switch
- mismatch / reed / close
- mismatch / reed / mobile
- mismatch / reed / dodgy
- mismatch / reed / switch

## Limitations

- Bots, not people. A small blind human test is the follow-up.
- Bots have fixed habits, so a bot that is easy to detect may flatter the learner.
- Development seeds for tuning; held-out seeds once for confirmation.
- Loss fraction is a health-loss measure, not a measure of fun.
- Runs with no closed fight in rooms 4-8 (loss4to8 null) drop out of the loss pairs but count in death rate. The "unpaired rows" columns show how many rows each comparison lost.
- Missing pairs shrink n; with few pairs the bootstrap interval is unreliable.
