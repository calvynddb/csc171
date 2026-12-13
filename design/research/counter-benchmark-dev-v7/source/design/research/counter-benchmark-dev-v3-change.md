# Development benchmark revision 3

Revision 3 attempts one fresh placement for the already selected roster if its original pads fail the live admission check. The observed failure is between selection and birth. The existing warning shown in `StripPlay.tsx` announces a reinforcement for the room and does not mark individual pads. The prototype retains that warning, the countdown, the roster, role identities and resource limits.

At the normal admission tick, if the original placement fails, use the same authored pads and the native placement search once. Require fresh pressure to permit the attempt. The proposed substitute must satisfy the same actor clearance, body cap, player clearance, separation, roles, attack access and escape checks. It cannot change the selection or trigger another search later. If no placement exists, retain the existing wait and ordinary fallback. Log the old and replacement pads or the failure reason. Only the offline development hook enables this behavior.

Both study arms use the same rule. The acceptance thresholds, selector and forecast, tactic policies, seed matrix, fit and execution definitions, reward inputs, and endpoints remain fixed. No experimental runner changes the default game or the formal study.

```powershell
node --test tests/counter-benchmark.test.mjs
npm.cmd run lint
node scripts/counter-benchmark.mjs --lock design/research/counter-benchmark-dev-v3
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v3 0/4
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v3 1/4
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v3 2/4
node scripts/counter-benchmark.mjs --run design/research/counter-benchmark-dev-v3 3/4
node scripts/counter-benchmark.mjs --verify design/research/counter-benchmark-dev-v3
```

Restore the changed files from `counter-benchmark-dev-v2/source` in a separate checkout to reproduce v2. Use its manifest to confirm the remaining source and engine hashes. Findings from each version are engineering feedback on reused development seeds.
