import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_AI, attackPressure } from '../src/crawler/enemies.ts';
import { shieldPilotHooks } from '../src/crawler/shieldPilotHooks.ts';
import { createStrip } from '../src/crawler/strip.ts';
import { trialOptions } from '../src/crawler/descentTrial.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';

function court() {
  const seed = 1004;
  const plan: RoomPlan = {
    shell: 'court', cover: 0, walls: [], budget: 5, target: 0.1, predictedLoss: 0.1,
    opportunity: '', counters: [], score: 0, fallback: false,
    waves: [{ trigger: 'entry', at: 0, altPads: [], spawns: [
      { kind: 'barbel', x: 295, y: 224, affix: null },
      { kind: 'caster', x: 505, y: 224, affix: null },
    ] }],
  };
  const { game } = createStrip(seed, [{ index: 0, key: 'reserve-slot-fixture', plan }],
    { ...trialOptions('adaptive', { ordinaryLimit: 8 }, seed, 8), weapon: 'reed' });
  const [lead, mate] = game.enemies;
  for (const enemy of [lead, mate]) {
    delete enemy.entry;
    Object.assign(enemy, { phase: 'idle', timer: 0, stun: 0 });
  }
  Object.assign(game.player, { x: 365, y: 224 });
  lead.reinforcementMove = {
    kind: 'baitClose', squad: 'feint', nativeRole: true, reserveCoordinationV6: true,
    stage: 'move', since: 0, readyTick: 80, startedTick: 88, reachedTick: 100, fallbackEnabled: true,
  };
  return { game, lead, mate };
}

test('a legal queued feint waits for a real pressure slot and gives up after its grace', () => {
  for (const freeSlot of [true, false]) {
    const { game, lead, mate } = court();
    mate.phase = 'telegraph';
    game.tick = 126;
    ENEMY_AI.barbel.update(game, lead);
    assert.equal(lead.pressureWait, 126);
    game.tick = 127;
    ENEMY_AI.barbel.update(game, lead);
    assert.equal(lead.reinforcementMove?.windupTick, undefined);
    assert.equal(lead.reinforcementMove?.stage, 'move');
    assert.deepEqual([...attackPressure(game).keys()], [mate.id]);

    game.tick = freeSlot ? 128 : 151;
    if (freeSlot) mate.phase = 'recover';
    ENEMY_AI.barbel.update(game, lead);
    assert.equal(lead.reinforcementMove?.stage, freeSlot ? 'windup' : 'aborted');
    assert.equal(lead.reinforcementMove?.windupTick, freeSlot ? 128 : undefined);
    assert.equal(lead.reinforcementMove?.reason, freeSlot ? undefined : 'expired');
  }
});

test('a native partner falls back when its feint lead is killed before the handoff', () => {
  const { game, lead, mate } = court();
  mate.reinforcementMove = {
    kind: 'flankFar', squad: 'native', nativeRole: true, reserveCoordinationV6: true,
    stage: 'pending', since: 0, fallbackEnabled: true, waitForId: lead.id,
  };
  game.tick = 120;
  ENEMY_AI.caster.update(game, mate);
  assert.equal(mate.reinforcementMove?.windupTick, undefined);

  game.tick = 121;
  lead.hp = 0;
  ENEMY_AI.barbel.onDeath?.(game, lead);
  ENEMY_AI.caster.update(game, mate);
  assert.equal(mate.reinforcementMove?.stage, 'aborted');
  assert.equal(mate.reinforcementMove?.reason, 'interrupted');
  assert.equal(mate.reinforcementMove?.windupTick, undefined);
  assert.equal(mate.phase, 'telegraph', 'any subsequent warning belongs to ordinary fallback');
});

test('committed feint gets one bounded handoff, with no grace for death or an idle lead', () => {
  for (const outcome of ['recover', 'killed', 'stuck', 'idle', 'legacy']) {
    const { game, lead, mate } = court();
    const events: string[] = [];
    shieldPilotHooks.set(game, { select: () => undefined, reserveCoordinationV7: outcome !== 'legacy',
      roleEvent: (_, actor, reason) => { if (actor === mate) events.push(reason); } });
    mate.reinforcementMove = {
      kind: 'flankFar', squad: 'native', nativeRole: true, reserveCoordinationV6: true,
      stage: 'pending', since: 0, fallbackEnabled: true, waitForId: lead.id,
    };
    if (outcome !== 'idle') {
      lead.phase = 'active';
      Object.assign(lead.reinforcementMove!, { stage: 'released', windupTick: 196, releaseTick: 230 });
    }
    game.tick = 240;
    ENEMY_AI.caster.update(game, mate);
    if (outcome === 'idle' || outcome === 'legacy') {
      assert.ok(events.includes('handoff-timeout'));
      continue;
    }
    assert.ok(events.includes('committed-handoff'));
    assert.equal(mate.reinforcementMove.windupTick, undefined);
    game.tick = outcome === 'stuck' ? 256 : 243;
    if (outcome === 'killed') lead.hp = 0;
    if (outcome === 'recover') lead.phase = 'recover';
    ENEMY_AI.caster.update(game, mate);
    if (outcome === 'recover') assert.equal(mate.reinforcementMove.windupTick, 243);
    else assert.ok(events.includes(outcome === 'killed' ? 'lead-lost' : 'handoff-timeout'));
  }
});
