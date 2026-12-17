# Reed cadence proxy development report

The fitted controller reproduced the firing share of one personal Reed pair more closely and cleared more ordinary rooms in four matched development comparisons. It fit the separate personal Descent run worse and did not meet the planned transfer criterion. Keep the generic controller as the reference. The fitted controller is available as a separate style probe.

## Input and scope

- The local inventory found 12 paired export filenames, 17 session export filenames and one strip replay. The fit used only two pinned, known personal Reed exports. Both halves of seed 1002 were kept together as one calibration group. The two halves differed substantially in target-present firing share, 46.3% and 81.1%. Their pooled share was 63.6% over 16 ordinary clears, with 281 triggers and 1,367 recorded ready ticks.
- Seed 171 was a separate personal Reed Descent session. Its eight completed ordinary rooms had 78.0% firing share and 93.2 triggers per minute. The unfinished room and incompatible fields were excluded from the firing-share reference. The build and run context differ from the pair. The export lacks the comparable ready-opportunity series. This is a limited cross-build check. Neither source gives an independent same-build validation group.
- Target-present firing share includes held input during cooldown. Pilot snapshots can describe sampled distance bands, but room aggregates and periodic samples cannot establish exact approach or retreat inputs, target persistence, a dodge response to a particular warning, or when the player changed tactics. The rich input replay used Lance. No Fan, Lance or unattributed export was used for calibration. The only artifacts derived from personal exports are aggregates and input hashes in the lock.

## Matched development comparisons

The environment was Trial 10 (`strip-64+btb-trial-10`) in fixed depth-only mode. Both controllers received the same Reed starts and used the same native input interface, movement, targeting, defense and reward-skip policy. The fitted variant limits post-shot held input to 26 ticks, including the accepted shot frame, while retaining ready shots. The alternative added one ready-frame pause. No director outcomes were used in selection. Runs retained every assigned result through the eight-clear cap, time cap or defeat.

The calibration tiebreak and selection rules were locked before simulation. On seeds 1003 and 1004, mean absolute firing-share error against the personal pair was 16.53 percentage points for the generic driver, 1.07 for cooldown-only and 4.26 for cooldown plus pause. Clears were 16, 15 and 15 of 16 respectively. Cooldown-only was locked for validation.

| Validation metric | Generic | Cooldown-only |
| --- | ---: | ---: |
| Assigned runs | 4 | 4 |
| Ordinary clears | 26/32 | 31/32 |
| Reached six clears | 2/4 | 4/4 |
| Reached eight clears | 2/4 | 3/4 |
| Defeats | 2/4 | 1/4 |
| Time or technical exits | 0/4 | 0/4 |
| Pooled target-present firing share | 76.1% | 61.6% |
| Mean absolute error vs personal pair | 12.71 pp | 3.35 pp |
| Mean absolute error vs personal Descent | 3.27 pp | 16.34 pp |
| Accepted triggers per combat minute | 88.7 | 90.2 |
| Recorded ready ticks per accepted trigger | 2.86 | 2.71 |

On seeds 1006, 1009, 1012 and 1019, generic versus fitted clears were 8/8, 5/8, 5/7 and 8/8 respectively. Both controllers died on seed 1012. The generic controller also died on seed 1009. Neither the controller nor the source records identify the cause of every defeat in this analysis. The contrast held when restricted to the first five clears reached by every run, with mean per-run firing share of 76.1% and 59.9%. Firing distance bands were 33.0% close, 51.4% mid and 15.6% far for the generic bot (10,257 samples), and 35.9%, 48.5% and 15.6% for the fitted bot (10,172 samples). These distances describe where fire was held, so the cadence change can affect them even without changing movement logic. The near-constant trigger rate and ready-tick ratio show that the main effect was shorter holds during recovery. Cadence timing, spacing, dodge strategy and skill fidelity remain unvalidated.

The candidate met the reach and technical checks. The increased error against the separate Descent reference failed the transfer check. Use the proxy to represent a lower-hold Reed profile in a future development sensitivity comparison alongside the generic bot. Four seed pairs cannot establish a general traversal advantage, player experience or whole-director efficacy.

## Reproduction

Run from the game checkout with Node v24.16.0 and the two original files in their authorized local folder. The script requires matching source and input fingerprints before executing its fixed development seed sets. It resumes saved runs and independently regenerated both validation policies on seed 1006, matching every saved record field, including input and final state digests. There were six calibration assignments, eight validation assignments, and two repeat checks. Validation reached native clear and defeat endpoints in the headless game controller. This was not a browser playtest or human study.

```powershell
node --test scripts/personal-reed-proxy.test.mjs
node scripts/personal-reed-proxy.mjs lock "$env:USERPROFILE\Downloads"
node scripts/personal-reed-proxy.mjs calibrate "$env:USERPROFILE\Downloads"
node scripts/personal-reed-proxy.mjs validate "$env:USERPROFILE\Downloads"
```

[Locked plan](plan.md) · [Source and profile lock](../../../production/qa/evidence/personal-reed-proxy-v1/lock.json) · [Calibration selection](../../../production/qa/evidence/personal-reed-proxy-v1/selection.json) · [Validation totals](../../../production/qa/evidence/personal-reed-proxy-v1/validation.json). Per-run records are beside the validation totals.
