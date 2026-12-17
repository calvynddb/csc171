import { readFileSync } from 'node:fs';

const [baselineDir, revisedDir] = process.argv.slice(2);
if (!baselineDir || !revisedDir) throw new Error('Provide verified baseline and revised benchmark directories.');
const read = (directory, file) => JSON.parse(readFileSync(`${directory}/${file}.json`, 'utf8'));
const baselineHashes = read(baselineDir, 'verification').rawHashes;
const revisedHashes = read(revisedDir, 'verification').rawHashes;
const jobs = Object.keys(revisedHashes);
if (jobs.length !== 96 || jobs.length !== Object.keys(baselineHashes).length || jobs.some(job => !baselineHashes[job])) {
  throw new Error('Benchmark assignments differ.');
}

const increment = (counts, key) => { counts[key] = (counts[key] ?? 0) + 1; };
const summary = { pairs: jobs.length, versions: {}, matchedRooms: {}, timingViolations: [] };
for (const job of jobs) {
  const baseline = read(baselineDir, job);
  const revised = read(revisedDir, job);
  for (const row of revised.rows) {
    const prior = baseline.rows.find(run => run.arm === row.arm);
    for (const [version, run] of [['baseline', prior], ['revised', row]]) {
      const bucket = summary.versions[version] ??= { stagedMinusPlanned: {}, reserve: {}, launched: {}, maxWaves: 0 };
      for (const room of run.trace.rooms) {
        if (!Number.isFinite(room.plannedBudget) || !Number.isFinite(room.stagedBudget)) continue;
        increment(bucket.stagedMinusPlanned, room.stagedBudget - room.plannedBudget);
        bucket.maxWaves = Math.max(bucket.maxWaves, room.waves.length);
      }
      for (const wave of run.classified) {
        if (!wave.cost) continue;
        increment(bucket.reserve, wave.cost.reserve);
        increment(bucket.launched, wave.cost.launched);
        if (wave.spawnTick !== undefined && !(wave.warningTick < wave.spawnTick)) {
          summary.timingViolations.push({ version, job, arm: run.arm, room: wave.room, wave: wave.wave });
        }
      }
    }
    for (const current of row.records) {
      const old = prior.records.find(record => record.chunk === current.chunk && record.wave === current.wave);
      if (!old?.budgetSplit || !current.budgetSplit) continue;
      const key = `${old.budgetSplit.opening}/${old.budgetSplit.reserve} to ${current.budgetSplit.opening}/${current.budgetSplit.reserve}`;
      increment(summary.matchedRooms, key);
    }
  }
}
console.log(JSON.stringify(summary, null, 2));
