# Scheduled Reed batches

From the game root run:

    node scripts/adaptive-difficulty-scheduled-pilot.mjs batch --percent 90

Use an integer from 50 through 100. Each percentage has a separate production/qa/evidence/reed-scheduled-v2-PERCENT folder. First invocation checks the archived baseline, runs two smoke layouts, locks the sources and runs eight four-arm blocks. The worker limit is six with a 2 GiB free-memory reserve. Repeat the same command to resume verified complete blocks. Active leases prevent concurrent writes. After a crash, verify that the owning PID has stopped before manually moving any stale lease or orphan checksum aside. Never replace completed evidence.

    node scripts/adaptive-difficulty-scheduled-pilot.mjs report --percent 90

Report checks lock, hashes, jobs, geometry and previous summary. results.json includes paired changes in seed order, action totals and rates per active minute, common cleared-room time and ordinal outcomes. Signed loss uses the scoring horizon and defeat convention. Positive means above target. Pinned terrain, scheduled reserves, no live roster replacements. Original.txt preserves the exact pre-extension runner for comparison with the archived source fingerprint. No network or model calls.
