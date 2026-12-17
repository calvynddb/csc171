# Below the Bell: study and reproduction

[Player guide](README.md) · [Game systems](systems.md) · [Encounter director](encounter-director.md)

## Pick the right mode

| Surface | How to reach it | What it is for |
| --- | --- | --- |
| Free play | [Plain localhost](http://localhost:3000/) after `npm run dev` | Current adaptive rules, presentation, and Forge/shrine behavior; no pursuing tide. Optional saved director memory is on by default. |
| Development rehearsal | [Trial 10](http://localhost:3000/?pairedRehearsal=1) in the Vite development server | Practice the paired flow with development assignments. Keep rehearsal exports separate from participant records. |
| Formal paired launcher | Run `launchers/Play Paired Study.cmd` and use [the paired route](http://127.0.0.1:5197/paired-study). | Use the assigned schedule and preserve the exported pair. |
| Current paired pilot | Plain localhost:3000, Descend, Pause, Study session | Full adaptive versus depth-only with a matched starting weapon and seed. New pairs use `strip-51+btb-pair-director-20`. Saved pairs retain their protocol. |
| Archived three-arm study UI | [Explicit archived test link](http://localhost:3000/?study=1&player=pilot-01&session=1) | Controlled study UI and options. The same pseudonymous ID maps to a stable order across session numbers 1–3. Do not use a game developer's test log as participant evidence. |
| Scripted experiments | The targeted Node scripts below | Bot comparisons and ablations. An experiment flag and capture settings are not interchangeable with the browser's study menu or free play. |
| Archived room/replay controls | [Room implementation](../../src/crawler/Crawler.tsx), [strip replay codec](../../src/crawler/stripReplay.ts), and [replay tests](../../tests/strip-replay.test.ts) | Kept for older experiments and compatibility checks. The default browser route does not launch the old discrete Room mode. A replay JSON is not a session log. |

The archived three-arm study conditions are **neutral** (rules, no individualized history or budget adjustment; weapon prior remains), **performance** (loss and clear-time bands select encounter pressure), and **adaptive** (habit profile and hill-climb encounter planning). Assignment comes from the participant ID, not the seed. Record the chosen seed and weapon; the study UI does not enforce a standardized weapon. Study does not use saved free-play director memory.

## Session exports

A new paired pilot uses an assigned code and allocation slot. Each run ends after eight ordinary combat rooms, twelve active minutes, defeat, or manual stop. Run 2 repeats compatible shrine and Forge choices from run 1, including skips. The current paired export includes decision traces. Apply the paired analysis protocol to these exports. [Paired study codec](../../src/crawler/pairedStudy.ts) · [Decision trace codec](../../src/crawler/decisionTrace.ts)

### Archived three-arm exports

For an authorized study session, keep the same pseudonymous ID across its three session numbers. The run stops after eight logged fights or death, then presents two questions about perceived adaptation and fairness. Use **Export log** to download the versioned session JSON; the browser also saves the log locally. Keep participant exports private: the file identifies the study arm even though normal gameplay does not label it. Do not confuse the session log with the separate window-data export or recorded replay.

Session schema: [sessionLog.ts](../../src/crawler/sessionLog.ts). Analysis protocol and decision bar: [human-study.md](../../design/research/human-study.md). The primary human comparison uses the fixed `lossTarget(fightRoom, 1)` benchmark, not the live planner's steeper runtime target. Treat missing matched observations, early deaths, and a small paired sample as limitations.

The registered three-arm check pairs players across all directors and compares adaptive minus performance using the mean absolute gross-loss error over fights 4 onward. Its bar is at least 0.02 lower mean error with the entire paired 95% percentile-bootstrap interval below zero, using 10,000 resamples. Adaptive versus neutral and fairness ratings are secondary. Preserve that protocol separately from any proposed test of the hill-climbing toggle.

## Development-only checks

Run from the repository root with Node.js 24. These first examples use **only development seed 1001** and place shards in a new folder; they do not reproduce the full reported dataset.

```sh
node scripts/adaptation-study.ts --arm full --weapon echo --bot close --seeds 1001 --out research/results/dev-check/adaptation/full-echo-close.json
node scripts/strip-directors.ts --algorithm hill --weapon echo --bot mobile --seeds 1001 --out research/results/dev-check/directors/hill-echo-mobile.json
node --test --test-concurrency=1 tests/sessionLog.test.ts tests/strip-replay.test.ts
```

After assembling complete sets of inputs, use dedicated inputs/outputs and do not overwrite the existing reports:

```sh
node scripts/adaptation-merge.ts --in research/results/dev-check/adaptation --out research/results/dev-check/adaptation-report.md
node scripts/strip-merge.ts --in research/results/dev-check/directors --out research/results/dev-check/directors-report.md
node scripts/human-merge.ts --in path/to/approved-session-logs --out path/to/private-human-report.md
```

## Evidence and guardrails

- [Adaptation protocol](../../design/research/adaptation-study.md) and [development report](../../research/results/adaptation-study.md): habit detection and the operational fairness guard met their bars for the full arm; increased punishment, specificity, and adaptation speed did not.
- [Director benchmark report](../../research/results/strip-directors.md): the tested search methods did not clearly beat the rules planner on the primary weapons. Bot results on development seeds do not establish human benefit, fun, or held-out generalization.
- Tune on development strip seeds **1001–1024**. **Do not run held-out seeds 3001–3024** during development. Only the separately authorized confirmation after protocol and code freeze may use them. Keep evaluation bars fixed and obtain approval before recalibrating the predictor.
- Preserve room mode, experiment mode, and supported old replays when changing free play. Gate gameplay changes to current live options and version the replay envelope per [AGENTS.md](../../AGENTS.md). Store the code revision, mode, content version, settings, seed, weapon, and artifact type with any evidence.

Start with [the experimental results guide](experimental-results.md) for historical sample sizes, exclusions, and thresholds. Use [the archive guide](archive-guide.md) to locate original reports and distinguish earlier modes.

## Reproduce the frozen Fan diagnostic

Run from the repository root with Node.js 24:

```powershell
node scripts/fan-cover-diagnostic.mjs
node scripts/fan-cover-diagnostic.mjs --long-burst
```

Each command emits 36 matched room pairs for one policy using development seeds 1001-1012. Only teammate cover is toggled. The [archived JSON](../../research/results/fan-cover-diagnostic.json) labels compact rows with `rowColumns`; its two policies are sensitivity checks on the same rooms rather than independent replications. The comparison is descriptive and does not test the full director. No held-out seeds or additional human runs are needed to reproduce this diagnostic.

## Before a future confirmatory comparison

The current paired mode has been implemented and used for single-player development pilots. A recruited same-build participant comparison has not been conducted. See the [exploratory findings](../../research/results/two-timescale-exploratory.md). The protocol below describes a separate prospective component comparison, not the completed pilot. The implemented three-arm study screen described above uses a different comparison. For the proposed study, vary only whether the same starting plan goes through encounter search. Keep starting conditions, feedback, profiling, progression, budget relief, and content settings identical as policies. Before recruiting participants, confirm that both configurations log the mode, build, seed, committed target, entry health, gross damage, healing, and termination reason in the same units. The current session export records a loss prediction. The committed target needs its own record. The older preregistered target-reconstruction rule applies to its own study. [Director modes and metrics](encounter-director.md)
