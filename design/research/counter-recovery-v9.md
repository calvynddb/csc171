# What happened after a coordinated action broke down?

Exploratory secondary analysis of the archived V9 development benchmark. No new runs. The original assigned-run execution endpoint remains unchanged. Only the reserve decision varied between arms.

## Partner loss

Among 100 tactic-matched formations bound in the aware arm, 21 met the joint execution rule, eight released without the required separation and 71 were interrupted. Of those 71, 55 recorded at least one death during a coordinated role. They came from 44 runs across 20 development seeds. The remaining 16 interruptions are outside this death-specific analysis.

For each such formation, start at the first recorded role death. Follow the other actor by ID within the same room and wave. Require a new warning strictly after that tick and a release associated with that warning. Exclude attacks already winding up. Count each formation once, even if both actors later died. The second actor can continue its original task or fall back to ordinary attacks.

| Family | Interrupted | With role death | New warning after death | Subsequent release |
|---|---:|---:|---:|---:|
| Bait | 16 | 14 | 14 | 11 |
| Crossfire | 55 | 41 | 35 | 16 |
| Combined | 71 | 55 | 49 | 27 |

The remaining actor began another attack in 49/55 cases (89.1%). Among these 49, the median delay to a warning was 49 simulation ticks (0.82 seconds at 60 Hz). In 27/55 cases (49.1%) a newly warned attack reached release. Another 22 had an interruption recorded before release. Six had no further warning observed. These logs cannot establish whether those six had time or space to act.

## Bait dependency

This overlapping check asks whether a supporting actor stopped waiting when its lead failed. Include an aborted feint whose assigned partner still had positive HP at its own role end on or after the lead abort. Identify the dependency from the actor IDs before checking the cancellation reason. Eleven leads died and two went out of range. In 13/13 cases across 12 runs and eight seeds, the partner logged `lead-lost` on the same tick (one) or the next tick (12). All 13 issued a fresh warning after the lead abort. Twelve released and one was interrupted. Eleven cases overlap the death table. Do not add the two samples.

## Interpretation and reproduction

These counts describe continued action and cancellation of an obsolete dependency. They cannot identify deliberate flanking, prove a hit or a new plan, or establish a recovery advantage. The masked arm had no matching interrupted formations, so its conditional recovery rate is undefined. Events share runs and seeds. The original benchmark used development bots and repeated seeds. A future comparison should log both actors through death or room exit, distinguish an available attack from time spent stunned or blocked, and specify recovery criteria before collection.

Run `node scripts/counter-recovery-v9.mjs` from the game root for counts. Add `--events` for room, actor and tick records. The script checks every raw pair against the archived SHA-256 list and rejects omitted attack records in the analyzed waves. See the [original V9 report](counter-benchmark-dev-v9/report.md) for the locked outcome.
