# Adaptability development recheck

Source checkout: crawler-pivot at c203133 plus existing working-tree changes. Node v24.16.0. No held-out seeds or human participants. See ../../docs/game/director-evaluation-methods.md for interpretation.

To reproduce the combat panel, repeat this for static, learn, full, and fullNoMoves with each of echo, reed and fan, writing each to its own fresh JSON shard folder:
node scripts/adaptation-study.ts --arm learn --weapon echo --bot switch --seeds 1001,1006,1012,1024 --out research/results/NEW/learn-echo-switch.json

The first fresh mismatch shard aborted with: mismatch forging failed: wanted strafe,dodge,close, got close,dodge,strafe,bank. No rows from that arm are reported. This is a switch-only subset; the canonical renderer also prints the other measures but does not re-evaluate the whole study.

node scripts/adaptation-deadline.ts research/results/archive/adaptation research/results/adaptation-metric-recheck-2026-12-09
node scripts/director-profile-swap.ts research/results/NEW/snapshots
node scripts/director-profile-swap.ts research/results/NEW/snapshots --flex

Snapshot runs and played combat are separate. The fixed-budget snapshot is in snapshots/profile-swap-fixed.json; the exploratory variable-budget version is in snapshots/profile-swap.json.
