# Development run logs · 5–17 December 2026

The table covers 173 files. The agent audit records development activity with pseudonymous session labels. The other 172 files preserve worker output, failures and line-delimited simulation records. Each NDJSON line represents a record. A record can describe a checkpoint or an arm within a run. Use the [experimental results](experimental-results.md) for the comparison units and denominators.

The 19:30 Manila snapshot captures work in progress on December 14. Its rows overlap the worker files. Do not pool them. Keep the two checkpoint batch versions separate. The full-descent workers measure continuous play. They answer a different question from the matched opening checks.

| Location | Log files | Parsed NDJSON records |
| --- | ---: | ---: |
| [design/research/counter-benchmark-dev-v10](../../design/research/counter-benchmark-dev-v10/) | 10 | — |
| [design/research/counter-benchmark-dev-v9-weapons](../../design/research/counter-benchmark-dev-v9-weapons/) | 76 | — |
| [encounter-diagnostic](../../research/encounter-diagnostic/) | 2 | — |
| [production/qa/evidence](../../production/qa/evidence/) | 1 | — |
| [production/qa/evidence/checkpoints-batch-5000-dev-v1](../../production/qa/evidence/checkpoints-batch-5000-dev-v1/) | 1 | 6 |
| [production/qa/evidence/checkpoints-batch-5000-dev-v2](../../production/qa/evidence/checkpoints-batch-5000-dev-v2/) | 12 | 10,012 |
| [production/qa/evidence/csc171-snapshot-2026-12-14-1930-manila/checkpoints](../../production/qa/evidence/csc171-snapshot-2026-12-14-1930-manila/checkpoints/) | 10 | 5,352 |
| [production/qa/evidence/csc171-snapshot-2026-12-14-1930-manila/descents](../../production/qa/evidence/csc171-snapshot-2026-12-14-1930-manila/descents/) | 7 | 1,305 |
| [production/qa/evidence/full-descents-5000-dev-v1](../../production/qa/evidence/full-descents-5000-dev-v1/) | 11 | 5,001 |
| [production/qa/evidence/three-weapon-common-coverage-v1](../../production/qa/evidence/three-weapon-common-coverage-v1/) | 5 | — |
| [production/qa/evidence/three-weapon-common-prefix-v1](../../production/qa/evidence/three-weapon-common-prefix-v1/) | 9 | — |
| [production/qa/evidence/three-weapon-director-dev-v1](../../production/qa/evidence/three-weapon-director-dev-v1/) | 4 | — |
| [production/qa/evidence/three-weapon-director-upgraded-dev-v1](../../production/qa/evidence/three-weapon-director-upgraded-dev-v1/) | 6 | — |
| [production/qa/evidence/three-weapon-tactic-rules-v1](../../production/qa/evidence/three-weapon-tactic-rules-v1/) | 18 | — |
| [production/session-logs](../../production/session-logs/) | 1 | — |

The repository retains summaries, run settings and logs. Per-seed replay dumps, temporary workspaces, empty streams and manuscript drafts stay local. Some reproduction scripts require those additional inputs. Published logs replace local account names in paths. Treat archived hashes as references to original files.

## Earlier records

The [results archive](../../research/results/) contains earlier reports, worker logs, room tables and planner traces. The [session log](../../production/session-logs/session-log.md) and [checkpoint](../../production/session-state/active.md) preserve the development timeline. Their commands, file paths and test counts describe earlier checkouts. See the [archive guide](archive-guide.md) for context.
