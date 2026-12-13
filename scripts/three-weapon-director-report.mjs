import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2] ?? 'production/qa/evidence/three-weapon-director-dev-v1';
const read = name => JSON.parse(readFileSync(join(folder, name), 'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const { fingerprint, config } = read('lock.json');
assert.equal(hash(JSON.stringify(config)), fingerprint);
const jobs = config.jobs;
const expected = new Set(jobs.map(job => job.id + '.json'));
assert.equal(expected.size, jobs.length);
for (const name of readdirSync(folder)) {
  if (/^\d.*\.json$/.test(name)) assert.ok(expected.has(name), name);
}

const directors = ['adaptive', 'depth'];
assert.equal(jobs.length, 144);
const rows = jobs.map(job => {
  const filename = job.id + '.json';
  if (!existsSync(join(folder, filename))) return { job, arms: {}, native: {} };
  const bytes = readFileSync(join(folder, filename));
  const record = JSON.parse(bytes);
  assert.equal(record.fingerprint, fingerprint, filename);
  assert.deepEqual(record.job, job, filename);
  const summaries = record.arms.map(arm => arm.summary);
  const first = job.ordinal % 2 === 0 ? 'depth' : 'adaptive';
  assert.deepEqual(summaries.map(arm => arm.arm), [first, directors.find(arm => arm !== first)].slice(0, summaries.length));
  assert.ok(summaries.length === 2 || summaries[0]?.reason === 'technical', filename);
  assert.equal(!!record.raw, summaries.every(arm => arm.reason !== 'technical'), filename);
  if (record.raw) {
    const { pair, contentVersion, version } = record.raw;
    assert.equal(contentVersion, config.content, filename);
    assert.equal(version, config.version, filename);
    assert.equal(pair.seed, job.seed, filename);
    assert.equal(pair.weapon, job.weapon, filename);
    assert.equal(pair.ordinal, job.ordinal, filename);
    assert.deepEqual(summaries[0].startBuild, summaries[1].startBuild, filename);
    assert.deepEqual(pair.stages.map(stage => stage.director), summaries.map(arm => arm.arm), filename);
  }
  return {
    job, recorded: true, recordHash: hash(bytes),
    arms: Object.fromEntries(summaries.map(summary => [summary.arm, summary])),
    native: Object.fromEntries((record.native?.assigned ?? []).map(arm => [arm.director, arm])),
  };
});

function increment(counts, key) {
  counts[key] = (counts[key] ?? 0) + 1;
}

function summarizeArm(group, director, family) {
  const outcomes = {}, stops = {}, missing = {}, nativeEffects = {};
  const stage = {}, vetoes = {}, reserveOutcomes = {}, rewards = {};
  const rooms = Array.from({ length: config.cap }, (_, ordinal) => ({
    ordinal: ordinal + 1, reached: 0, cleared: 0, unknownReach: 0,
    planned: { sum: 0, n: 0 }, staged: { sum: 0, n: 0 },
    opener: { sum: 0, n: 0 }, reserve: { sum: 0, n: 0 }, realized: { sum: 0, n: 0 },
  }));
  for (const row of group) {
    const arm = row.arms[director];
    if (!arm) {
      increment(missing, row.recorded ? 'after-technical-first-arm' : 'pending');
      for (const room of rooms) room.unknownReach++;
      continue;
    }
    increment(stops, arm.reason);
    assert.ok(Number.isInteger(arm.clears) && arm.clears >= 0 && arm.clears <= config.cap);
    if (arm.reason === 'limit') assert.equal(arm.clears, config.cap);
    if (arm.reason === 'timeLimit') assert.equal(arm.tick, config.activeCap);
    if (arm.rewardLedger.unmatchedFrom) increment(rewards, 'armsWithUnmatchedMilestone');
    if (arm.rewardLedger.notReached.length) increment(rewards, 'armsWithUnreachedMilestone');
    for (const entry of arm.rewardLedger.entries) {
      assert.equal(entry.picks.length, 0);
      increment(rewards, entry.status);
    }
    increment(outcomes, arm.outcome === null ? 'undefined' : arm.outcome);
    if (arm.outcome === null) increment(missing, arm.reason === 'technical' ? 'technical' : 'event-evidence');
    const ordered = [...arm.rooms].sort((a, b) => a.entered - b.entered || a.room - b.room);
    assert.ok(ordered.length <= config.cap, row.job.id);
    for (const [index, room] of ordered.entries()) {
      const stats = rooms[index];
      stats.reached++;
      stats.cleared += Number(Number.isInteger(room.cleared));
      for (const key of ['planned', 'staged', 'opener', 'reserve', 'realized']) {
        const value = key === 'reserve' ? room.realized - room.opener : room[key];
        if (Number.isFinite(value)) {
          stats[key].sum += value;
          stats[key].n++;
        }
      }
      increment(stage, 'ordinaryRoomsObserved');
      for (const veto of room.vetoes ?? []) increment(vetoes, veto.reason);
      if (room.status !== 'decision') {
        increment(reserveOutcomes, room.status);
        continue;
      }
      const target = family ?? room.family;
      const fit = room.fit?.[target] === true;
      increment(stage, 'decisions');
      if (room.fit?.adequate) increment(stage, 'adequatelySampled');
      if (fit) increment(stage, 'measuredTacticFit');
      if (fit && room.pressure) increment(stage, 'highPressureAtFit');
      if (fit && room.reportedLegal?.includes(target)) increment(stage, 'fittingAlternativeLogged');
      if (room.selected === target) increment(stage, 'matchingSelectionTag');
      if (fit && room.selected === target) {
        increment(stage, 'matchingSelectionOnFit');
        if (Number.isInteger(room.warning)) increment(stage, 'matchingWarningOnFit');
        if (Number.isInteger(room.admitted)) increment(stage, 'matchingAdmissionOnFit');
        if (room.births.length) increment(stage, 'matchingTagWithNativeBirthsOnFit');
      }
      if (fit) increment(reserveOutcomes, room.event.status);
      if (room.event.status === 'verified') increment(stage, 'verifiedExecutionsAnyTactic');
      if (room.fitExecution) increment(stage, 'verifiedFittingExecutions');
    }
    if (arm.reason === 'technical') for (const rest of rooms.slice(ordered.length)) rest.unknownReach++;
    if (!ordered.some(room => room.fit?.[family ?? room.family] === true)) {
      increment(stage, arm.reason === 'technical' ? 'noOpportunityObservedBeforeTechnicalStop' : 'noObservedOpportunity');
    }
    const nativeRooms = row.native[director]?.rooms ?? [];
    for (const room of nativeRooms) {
      if (room.effect) increment(nativeEffects, room.effect.type);
    }
    if (nativeRooms.some(room => room.effect)) increment(stage, 'armsWithNativeEffect');
    if (ordered.some(room => room.event?.status === 'verified')) increment(stage, 'armsWithVerifiedExecutionAnyTactic');
    if (!row.native[director]) increment(nativeEffects, 'nativeAuditUnavailable');
  }
  for (const room of rooms) {
    for (const key of ['planned', 'staged', 'opener', 'reserve', 'realized']) {
      const stat = room[key];
      stat.mean = stat.n ? stat.sum / stat.n : null;
    }
  }
  return { assigned: group.length, outcomes, stops, missing, stage, vetoes, reserveOutcomes, nativeEffects, rewards, rooms };
}

function interval(group) {
  const blocks = new Map();
  for (const row of group) {
    if (!blocks.has(row.job.seed)) blocks.set(row.job.seed, []);
    if (directors.every(arm => Number.isInteger(row.arms[arm]?.outcome))) {
      blocks.get(row.job.seed).push(row.arms.adaptive.outcome - row.arms.depth.outcome);
    }
  }
  const seedBlocks = [...blocks.values()];
  if (seedBlocks.filter(block => block.length).length < 2) return null;
  let state = 20261214;
  const results = [];
  for (let draw = 0; draw < 10000; draw++) {
    let sum = 0, n = 0;
    for (let i = 0; i < seedBlocks.length; i++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const block = seedBlocks[Math.floor(state * seedBlocks.length / 2 ** 32)];
      for (const value of block) sum += value;
      n += block.length;
    }
    if (n) results.push(sum / n);
  }
  results.sort((a, b) => a - b);
  return {
    draws: 10000, definedDraws: results.length,
    low: results[Math.floor((results.length - 1) * .025)],
    high: results[Math.floor((results.length - 1) * .975)],
  };
}

function summarize(group, family) {
  let n = 0, positive = 0, negative = 0, both = 0, neither = 0, low = 0, high = 0;
  for (const row of group) {
    const a = row.arms.adaptive?.outcome, d = row.arms.depth?.outcome;
    low += (a ?? 0) - (d ?? 1);
    high += (a ?? 1) - (d ?? 0);
    if (!Number.isInteger(a) || !Number.isInteger(d)) continue;
    n++;
    if (a === 1 && d === 0) positive++;
    else if (a === 0 && d === 1) negative++;
    else if (a === 1) both++;
    else neither++;
  }
  return {
    assigned: group.length, recorded: group.filter(row => row.recorded).length,
    binaryPairs: n, positive, negative, both, neither, effect: n ? (positive - negative) / n : null,
    allAssignedBounds: [low / group.length, high / group.length],
    seedBlockPercentile95: group.every(row => row.recorded) ? interval(group) : null,
    arms: Object.fromEntries(directors.map(arm => [arm, summarizeArm(group, arm, family)])),
  };
}

const cells = {};
for (const { weapon, style } of jobs) {
  const key = weapon + '/' + style;
  if (!Object.hasOwn(cells, key)) {
    cells[key] = summarize(rows.filter(row => row.job.weapon === weapon && row.job.style === style),
      style === 'close-stay' ? 'bait' : 'crossfire');
    assert.equal(cells[key].assigned, 24);
    assert.equal(jobs.filter(job => job.weapon === weapon && job.style === style && job.ordinal % 2 === 0).length, 12);
  }
}
console.log(JSON.stringify({
  fingerprint, content: config.content, scope: 'development full Adaptive vs Depth-only, steady tactics only',
  status: rows.every(row => row.recorded) ? 'all-records-present' : 'in-progress',
  overall: summarize(rows), cells,
  records: Object.fromEntries(rows.filter(row => row.recorded).map(row => [row.job.id, row.recordHash])),
}, null, 2));

