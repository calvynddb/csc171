import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AFFIXES, ENEMIES, PERKS, WEAPONS } from '../src/crawler/content.ts';
import type { Tool, Weapon } from '../src/crawler/content.ts';
import { roomBudget, scaleFor } from '../src/crawler/difficulty.ts';
import { collides, distance } from '../src/crawler/geometry.ts';
import { anneal, ENTRY, hasOpening, legalRoom, planStretch, requestKey, stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest, RoomPlan, Spawn } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';

const weapons = Object.keys(WEAPONS) as Weapon[];
const slots = [0, 1, 2] as const;

function request(seed = 171, weapon: Weapon = 'echo', depth = 1): PlanRequest {
  return {
    seed, runId: 1, revision: 0, depth,
    build: { weapon, perks: {}, item: null, maxHp: 100 },
    profile: structuredClone(EMPTY_PROFILE),
    frozen: [null, null, null], adaptiveBudget: false, budgetBias: 0,
  };
}

function cost(spawn: Spawn): number {
  return ENEMIES[spawn.kind].cost + (spawn.affix ? AFFIXES[spawn.affix].cost : 0);
}

function counterSpawns(room: RoomPlan): Spawn[] {
  return room.waves.flatMap(wave => wave.spawns).filter(spawn =>
    [...ENEMIES[spawn.kind].counters, ...(spawn.affix ? AFFIXES[spawn.affix].counters : [])]
      .some(tactic => room.counters.includes(tactic)),
  );
}

test('same request has a stable key and identical stretch', () => {
  const req = request();
  const plan = planStretch(req);
  assert.equal(plan.key, requestKey(req));
  assert.deepEqual(planStretch(structuredClone(req)), plan);
  assert.equal(plan.proposals, 900);
  assert.ok(plan.legalProposals > 0 && plan.legalProposals <= plan.proposals);
  const a = { ...req, build: { ...req.build, perks: { wakeStep: 1, quickRecovery: 1 } } };
  const b = { ...req, build: { ...req.build, perks: { quickRecovery: 1, wakeStep: 1 } } };
  assert.equal(requestKey(a), requestKey(b));
  assert.notEqual(requestKey(req), requestKey(a));
});

test('worker returns the request key and the same plan as synchronous planning', async () => {
  const req = request(23, 'reed', 3);
  const expected = planStretch(req);
  const messages: unknown[] = [];
  const worker = {
    onmessage: null as ((message: { data: { req: PlanRequest } }) => void) | null,
    postMessage: (message: unknown) => messages.push(message),
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'self');
  Object.defineProperty(globalThis, 'self', { configurable: true, value: worker });
  try {
    await import('../src/crawler/planning.worker.ts');
    assert.ok(worker.onmessage);
    worker.onmessage({ data: { req } });
    assert.deepEqual(messages, [{ key: requestKey(req), plan: expected }]);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'self', previous);
    else Reflect.deleteProperty(globalThis, 'self');
  }
});

test('20 seeds × six weapons × three depths satisfy room, counter and wave constraints', () => {
  for (const depth of [1, 3, 7]) for (const weapon of weapons) for (let seed = 1; seed <= 20; seed++) {
    const req = request(seed, weapon, depth);
    const plan = planStretch(req);
    for (const slot of slots) {
      const room = plan.rooms[slot];
      const label = `seed ${seed}, depth ${depth}, ${weapon}, room ${slot}`;
      const spawns = room.waves.flatMap(wave => wave.spawns);
      assert.ok(legalRoom(room, req.build), label);
      assert.equal(room.budget, roomBudget(depth, slot), label);
      assert.equal(spawns.reduce((sum, spawn) => sum + cost(spawn), 0), room.budget, label);
      assert.ok(room.waves[0].spawns.reduce((sum, spawn) => sum + cost(spawn), 0) <= 0.55 * room.budget, label);
      const counters = counterSpawns(room);
      assert.ok(counters.reduce((sum, spawn) => sum + cost(spawn), 0) <= 0.6 * room.budget, label);
      const tools = new Set<Tool>([weapon]);
      for (const spawn of counters) {
        const opening = hasOpening(room, weapon);
        assert.ok(opening || ENEMIES[spawn.kind].weakTo.some(tool => tools.has(tool)), label);
        assert.ok(opening || !spawn.affix || AFFIXES[spawn.affix].weakTo.some(tool => tools.has(tool)), label);
      }
      assert.ok(spawns.filter(spawn => spawn.affix !== null).length <= scaleFor(depth).affixShare * spawns.length, label);
      assert.ok(room.waves.length >= 2 && room.waves.length <= 3, label);
      assert.equal(room.waves[0].trigger, 'entry', label);
      for (const [index, wave] of room.waves.entries()) {
        assert.ok(wave.spawns.length > 0 && wave.spawns.length <= 9, label);
        if (index > 0) {
          assert.ok(wave.trigger === 'cleared' || wave.trigger === 'time', label);
          if (wave.trigger === 'time') assert.ok(wave.at >= 6 && wave.at <= 14, label);
          assert.ok(wave.altPads.some(a => wave.altPads.some(b => distance(a, b) >= 360)), label);
        }
        for (const spawn of wave.spawns) {
          assert.ok(distance(spawn, ENTRY) >= 142, label);
          assert.ok(!collides(spawn, ENEMIES[spawn.kind].radius, room.walls), label);
        }
      }
      assert.ok(room.opportunity.length > 0, label);
    }
    assert.equal(new Set(plan.offers.map(offer => JSON.stringify(offer))).size, 3);
  }
});

test('a replan preserves frozen rooms even as the build and budget change', () => {
  const req = request(8, 'fan', 3);
  const before = planStretch(req);
  const snapshot = structuredClone(before.rooms[0]);
  const next = planStretch({
    ...req, revision: 1, frozen: [before.rooms[0], null, null], adaptiveBudget: true, budgetBias: 2,
    build: { ...req.build, perks: { lanternHeart: 1 }, maxHp: 125 },
  });
  assert.deepEqual(next.rooms[0], snapshot);
  assert.deepEqual(before.rooms[0], snapshot);
  assert.equal(next.rooms[1].budget, before.rooms[1].budget + 3);
  for (const offer of next.offers) {
    if (offer.type === 'perk') assert.ok(PERKS[offer.perk].maxStacks >= 1);
  }
});

test('late depths and adaptive bounds retain legal waves', () => {
  for (const [depth, budgetBias, budgets] of [
    [1, -20, [3, 4, 5]],
    [1, 20, [18, 19, 20]],
    [50, 20, [40, 40, 40]],
  ] as const) {
    const req = { ...request(9, 'mortar', depth), adaptiveBudget: true, budgetBias };
    const plan = planStretch(req);
    assert.deepEqual(plan.rooms.map(room => room.budget), [...budgets]);
    assert.ok(plan.rooms.every(room => legalRoom(room, req.build)));
  }
});

test('minimum adaptive budget keeps counters and raises only infeasible rooms minimally', () => {
  for (const difficulty of [undefined, 2] as const) for (const weapon of weapons) {
    const base = request(171, weapon);
    for (const profile of [base.profile, { ...base.profile, rooms: 18, range: { close: 0, mid: 0, far: 1 }, strafeCW: 1 }]) {
      const req: PlanRequest = {
        ...base, profile, adaptiveBudget: true, budgetBias: -3, ...(difficulty ? { difficulty } : {}),
      };
      const plan = planStretch(req);
      const problem = stretchProblem(req);
      const label = `${weapon}, difficulty ${difficulty ?? 1}, observed rooms ${profile.rooms}`;
      const raised = weapon === 'chakram' || (weapon === 'lance' && profile.rooms > 0);
      const repaired = raised || weapon === 'reed';
      assert.deepEqual(problem.initial.rooms.map(room => room.budget), [raised ? 4 : 3, 4, 5], label);
      assert.notEqual(problem.evaluate(problem.initial), null, label);
      for (const room of [...problem.initial.rooms, ...plan.rooms]) {
        assert.deepEqual(room.counters, problem.counters, label);
      }
      if (repaired) {
        assert.equal(plan.rooms[0].budget, raised ? 4 : 3, label);
        assert.ok(counterSpawns(problem.initial.rooms[0]).length > 0, label);
        assert.ok(counterSpawns(plan.rooms[0]).length > 0, label);
      }
      if (raised) {
        // At cost three, the counter cap permits only one cost-one mudskipper.
        // Every remaining enemy costs at least two, forcing separate waves and
        // preventing the same-wave opening that lance and chakram require.
        const lower = structuredClone(problem.initial.rooms[0]);
        lower.budget--;
        lower.waves[0].spawns.pop();
        assert.equal(cost(lower.waves[0].spawns[0]), 1, label);
        assert.ok(counterSpawns(lower).length > 0, label);
        assert.equal(hasOpening(lower, weapon), false, label);
        assert.equal(legalRoom(lower, req.build), false, label);
      }
      assert.ok(plan.rooms.every(room => legalRoom(room, req.build)));
      assert.ok(Number.isFinite(plan.energy));
    }
  }
});

test('tiny-kit annealing reaches the enumerated optimum on at least nine seeds', () => {
  // Each row offers three equal-cost lineups. Repeat the same lineup at
  // most once and minimize deviation from the two distinct loss targets.
  const kit = [0.10, 0.18, 0.26];
  const evaluate = ([first, second]: number[]): number | null =>
    first === second ? null : Math.abs(kit[first] - 0.25) + Math.abs(kit[second] - 0.13);
  const energies = kit.flatMap((_, first) => kit.map((_, second) => evaluate([first, second])))
    .filter(value => value !== null);
  const optimum = Math.min(...energies);
  let found = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const result = anneal([0, 2], evaluate, (current, rng) => {
      const proposal = [...current];
      proposal[Math.floor(rng() * proposal.length)] = Math.floor(rng() * kit.length);
      return proposal;
    }, seed, 900);
    assert.ok(result.energy >= optimum);
    if (Math.abs(result.energy - optimum) < 1e-12) found++;
  }
  assert.ok(found >= 9, `reached optimum on ${found}/10 seeds`);
});

test('changing range habits changes the planned counters on the same seed', () => {
  const base = request(171, 'echo', 3);
  const close = planStretch({ ...base, profile: { ...base.profile, rooms: 18, range: { close: 1, mid: 0, far: 0 } } });
  const far = planStretch({ ...base, profile: { ...base.profile, rooms: 18, range: { close: 0, mid: 0, far: 1 } } });
  const closeKinds = new Set(close.rooms.flatMap(counterSpawns).map(spawn => spawn.kind));
  const farKinds = new Set(far.rooms.flatMap(counterSpawns).map(spawn => spawn.kind));
  assert.ok(closeKinds.has('caster') || closeKinds.has('netWeaver'));
  assert.ok(farKinds.has('lamprey') || farKinds.has('diver'));
  assert.notDeepEqual(closeKinds, farKinds);
});

test('weapon priors distinguish the three original loadouts at depth one', () => {
  const shells = (['echo', 'reed', 'fan'] as const).map(weapon => planStretch(request(171, weapon)).rooms[0].shell);
  assert.equal(new Set(shells).size, 3);
});

test('p95 planning time stays below 400 ms over 50 plans', () => {
  const requests = Array.from({ length: 50 }, (_, index) =>
    request(index + 1, weapons[index % weapons.length], [1, 3, 7, 12, 20][index % 5]),
  );
  const timings = requests.map(req => {
    const start = performance.now();
    planStretch(req);
    return performance.now() - start;
  }).sort((a, b) => a - b);
  const p95 = timings[Math.ceil(timings.length * 0.95) - 1];
  console.log(`P1 p95 planning latency: ${p95.toFixed(1)} ms`);
  assert.ok(p95 < 400, `p95 ${p95.toFixed(1)} ms`);
});
