# Adaptation study: learn the habit, punish the habit

Seeds: 1001-1024 (development).
Shards read (60): full-echo-close.json, full-echo-dodgy.json, full-echo-mobile.json, full-echo-switch.json, full-fan-close.json, full-fan-dodgy.json, full-fan-mobile.json, full-fan-switch.json, full-reed-close.json, full-reed-dodgy.json, full-reed-mobile.json, full-reed-switch.json, fullNoMoves-echo-close.json, fullNoMoves-echo-dodgy.json, fullNoMoves-echo-mobile.json, fullNoMoves-echo-switch.json, fullNoMoves-fan-close.json, fullNoMoves-fan-dodgy.json, fullNoMoves-fan-mobile.json, fullNoMoves-fan-switch.json, fullNoMoves-reed-close.json, fullNoMoves-reed-dodgy.json, fullNoMoves-reed-mobile.json, fullNoMoves-reed-switch.json, learn-echo-close.json, learn-echo-dodgy.json, learn-echo-mobile.json, learn-echo-switch.json, learn-fan-close.json, learn-fan-dodgy.json, learn-fan-mobile.json, learn-fan-switch.json, learn-reed-close.json, learn-reed-dodgy.json, learn-reed-mobile.json, learn-reed-switch.json, mismatch-echo-close.json, mismatch-echo-dodgy.json, mismatch-echo-mobile.json, mismatch-echo-switch.json, mismatch-fan-close.json, mismatch-fan-dodgy.json, mismatch-fan-mobile.json, mismatch-fan-switch.json, mismatch-reed-close.json, mismatch-reed-dodgy.json, mismatch-reed-mobile.json, mismatch-reed-switch.json, static-echo-close.json, static-echo-dodgy.json, static-echo-mobile.json, static-echo-switch.json, static-fan-close.json, static-fan-dodgy.json, static-fan-mobile.json, static-fan-switch.json, static-reed-close.json, static-reed-dodgy.json, static-reed-mobile.json, static-reed-switch.json

## M0 detection

Rate that detectedHabits (top two tactics after room 3) includes trueHabit, among runs that reached room 3 (reachedRoom3), habit bots (close, mobile, dodgy); switch excluded. Runs that did not reach room 3 are excluded from the rate; their share is shown as reach. No reached rows is a miss. Bar: >= 0.8. Static has no live profile and is not scored.

| arm | close | mobile | dodgy | overall | n reached |
|---|---|---|---|---|---|
| learn | 1.0000 | 1.0000 | 1.0000 | 1.0000 | 202 |
| full | 1.0000 | 1.0000 | 0.9859 | 0.9951 | 203 |
| fullNoMoves | 1.0000 | 1.0000 | 1.0000 | 1.0000 | 204 |
| mismatch | 1.0000 | 1.0000 | 1.0000 | 1.0000 | 201 |

Share of runs that reached room 3 (reach):

| arm | close | mobile | dodgy | overall |
|---|---|---|---|---|
| learn | 0.8889 | 0.9583 | 0.9583 | 0.9352 |
| full | 0.9306 | 0.9028 | 0.9861 | 0.9398 |
| fullNoMoves | 0.9306 | 0.9028 | 1.0000 | 0.9444 |
| mismatch | 0.8889 | 0.9167 | 0.9861 | 0.9306 |

## M1 punishment: arm minus static

Mean loss fraction over fight rooms 4-8, paired by weapon|bot|seed. Positive means the habit costs more. Bar: mean >= +0.03 and whole 95% CI above 0.

| arm | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|
| learn | 234 | -0.0415 | [-0.0582, -0.0253] | 35 |
| full | 226 | -0.0088 | [-0.0274, 0.0088] | 33 |
| fullNoMoves | 227 | -0.0103 | [-0.0280, 0.0070] | 34 |

## M2 specificity: arm minus mismatch

Same rooms. Bar: mean >= +0.03 and whole 95% CI above 0.

| arm | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|
| learn | 234 | -0.0280 | [-0.0427, -0.0137] | 35 |
| full | 230 | 0.0109 | [-0.0076, 0.0286] | 29 |
| fullNoMoves | 229 | 0.0064 | [-0.0092, 0.0215] | 32 |

## Extra comparisons (informational, no bar)

| comparison | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|
| what search adds: full - learn | 241 | 0.0254 | [0.0116, 0.0391] | 18 |
| what movement adds: full - fullNoMoves | 238 | -0.0014 | [-0.0153, 0.0127] | 21 |

## Per-bot breakdown

### M1 (arm - static)

| arm | bot | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|---|
| learn | close | 49 | -0.0511 | [-0.1019, -0.0021] | 15 |
| learn | mobile | 58 | -0.0281 | [-0.0558, -0.0006] | 10 |
| learn | dodgy | 69 | -0.0423 | [-0.0662, -0.0211] | 0 |
| learn | switch | 58 | -0.0458 | [-0.0819, -0.0164] | 10 |
| full | close | 50 | -0.0089 | [-0.0699, 0.0474] | 15 |
| full | mobile | 53 | 0.0013 | [-0.0272, 0.0293] | 9 |
| full | dodgy | 70 | -0.0207 | [-0.0484, 0.0068] | 0 |
| full | switch | 53 | -0.0031 | [-0.0313, 0.0218] | 9 |
| fullNoMoves | close | 48 | -0.0302 | [-0.0820, 0.0194] | 14 |
| fullNoMoves | mobile | 55 | 0.0015 | [-0.0291, 0.0341] | 10 |
| fullNoMoves | dodgy | 69 | -0.0111 | [-0.0365, 0.0143] | 0 |
| fullNoMoves | switch | 55 | -0.0038 | [-0.0413, 0.0264] | 10 |

### M2 (arm - mismatch)

| arm | bot | n pairs | mean diff | 95% CI | unpaired rows |
|---|---|---|---|---|---|
| learn | close | 45 | -0.0149 | [-0.0686, 0.0318] | 19 |
| learn | mobile | 61 | -0.0290 | [-0.0535, -0.0038] | 7 |
| learn | dodgy | 67 | -0.0327 | [-0.0573, -0.0104] | 2 |
| learn | switch | 61 | -0.0314 | [-0.0519, -0.0101] | 7 |
| full | close | 48 | 0.0325 | [-0.0332, 0.0906] | 17 |
| full | mobile | 57 | 0.0086 | [-0.0229, 0.0415] | 5 |
| full | dodgy | 68 | -0.0127 | [-0.0411, 0.0132] | 2 |
| full | switch | 57 | 0.0231 | [0.0013, 0.0463] | 5 |
| fullNoMoves | close | 44 | 0.0075 | [-0.0502, 0.0563] | 18 |
| fullNoMoves | mobile | 59 | 0.0111 | [-0.0191, 0.0413] | 6 |
| fullNoMoves | dodgy | 67 | -0.0002 | [-0.0242, 0.0227] | 2 |
| fullNoMoves | switch | 59 | 0.0083 | [-0.0113, 0.0283] | 6 |

## M3 adaptation speed (switch bot: mobile/sustain for fight rooms 1-4, then dodgy/dodge)

adaptRooms = rooms after the switch until counter share >= 0.5 and stays. Median counts never-adapted runs as infinite; mean is over adapted runs only. Bar: median <= 2.

| arm | n runs | median adaptRooms | mean adaptRooms (adapted only) | share never adapted |
|---|---|---|---|---|
| static | 72 | never | n/a | 1.0000 |
| learn | 72 | never | 4.8966 | 0.5972 |
| full | 72 | never | 4.6667 | 0.9167 |
| fullNoMoves | 72 | never | 5.0000 | 0.8472 |
| mismatch | 72 | never | n/a | 1.0000 |

## M4 fairness guard

Death-rate difference is arm minus static over all rows of each arm (null-loss rows included). Bars: <= +0.1 and allOpenings in 100% of runs.

| arm | n runs | death rate | death diff vs static | allOpenings share |
|---|---|---|---|---|
| static | 288 | 0.4271 | 0.0000 | 1.0000 |
| learn | 288 | 0.1944 | -0.2326 | 1.0000 |
| full | 288 | 0.2361 | -0.1910 | 1.0000 |
| fullNoMoves | 288 | 0.2153 | -0.2118 | 1.0000 |
| mismatch | 288 | 0.2882 | -0.1389 | 1.0000 |

## Secondary

| arm | planner p95 mean ms | planner p95 max ms | mean roomsClosed |
|---|---|---|---|
| static | 1.0953 | 14.2712 | 6.9896 |
| learn | 1.1985 | 13.9817 | 7.6840 |
| full | 54.1107 | 111.4563 | 7.5313 |
| fullNoMoves | 40.6216 | 109.4467 | 7.5174 |
| mismatch | 1.2174 | 15.1226 | 7.3750 |

Mean counterShare per fight-room index (1-based), switch bot (sustain then dodge), runs that reached the room.

| arm | room 1 | room 2 | room 3 | room 4 | room 5 | room 6 | room 7 | room 8 | room 9 | room 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| static | 0.6667 | 0.2857 | 0.6667 | 0.2857 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |
| learn | 0.1714 | 0.2857 | 0.0290 | 0.3340 | 0.0000 | 0.0042 | 0.3720 | 0.0062 | 0.3460 | 0.2643 |
| full | 0.1859 | 0.4067 | 0.0369 | 0.2719 | 0.0065 | 0.0387 | 0.1720 | 0.0031 | 0.2536 | 0.0661 |
| fullNoMoves | 0.1652 | 0.3674 | 0.0897 | 0.2766 | 0.0034 | 0.0291 | 0.0819 | 0.0030 | 0.1141 | 0.1174 |
| mismatch | 0.2222 | 0.1891 | 0.2424 | 0.1846 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0000 |

## Verdict

Bars: M0 >= 0.8; M1 >= +0.03 with whole CI above 0; M2 >= +0.03 with whole CI above 0; M3 median <= 2; M4 death diff <= +0.1 and allOpenings 100%. Missing data is a miss. Each arm is judged separately.

### learn

| bar | value | result |
|---|---|---|
| M0 | 1.0000 | met |
| M1 | -0.0415 [-0.0582, -0.0253] | MISSED |
| M2 | -0.0280 [-0.0427, -0.0137] | MISSED |
| M3 | never | MISSED |
| M4 | death diff -0.2326, allOpenings 1.0000 | met |

- learn: met M0, M4; missed M1, M2, M3.

### full

| bar | value | result |
|---|---|---|
| M0 | 0.9951 | met |
| M1 | -0.0088 [-0.0274, 0.0088] | MISSED |
| M2 | 0.0109 [-0.0076, 0.0286] | MISSED |
| M3 | never | MISSED |
| M4 | death diff -0.1910, allOpenings 1.0000 | met |

- full: met M0, M4; missed M1, M2, M3.

### fullNoMoves

| bar | value | result |
|---|---|---|
| M0 | 1.0000 | met |
| M1 | -0.0103 [-0.0280, 0.0070] | MISSED |
| M2 | 0.0064 [-0.0092, 0.0215] | MISSED |
| M3 | never | MISSED |
| M4 | death diff -0.2118, allOpenings 1.0000 | met |

- fullNoMoves: met M0, M4; missed M1, M2, M3.

Claim NOT supported for the full arm: at least one bar missed or unmeasured.

## Missing shards

None (every arm has rows for every weapon and bot).

## Limitations

- Bots, not people. A small blind human test is the follow-up.
- Bots have fixed habits, so a bot that is easy to detect may flatter the learner.
- Development seeds for tuning; held-out seeds once for confirmation.
- Loss fraction is a health-loss measure, not a measure of fun.
- Runs with no closed fight in rooms 4-8 (loss4to8 null) drop out of the loss pairs but count in death rate. The "unpaired rows" columns show how many rows each comparison lost.
- Missing pairs shrink n; with few pairs the bootstrap interval is unreliable.
