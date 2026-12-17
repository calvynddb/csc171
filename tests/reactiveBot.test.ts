import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEIGHT } from '../src/crawler/planner.ts';
import { makeReactive } from '../src/crawler/bots.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { runStrip } from '../src/crawler/experiment.ts';
import { planRules } from '../src/crawler/planner.ts';
import type { Game, Input } from '../src/crawler/simulation.ts';

const stub = (n: number) => (() => ({ moveX: n, moveY: 0 }) as Input);
const at = (room: number, hp: number) => ({ player: { y: HEIGHT * 0.5 - HEIGHT * room, hp, maxHp: 100 } }) as unknown as Game;
/** Feeds one room: hp falls from 100 to `end`; then moves to the next room. */
const play = (bot: ReturnType<typeof makeReactive>, room: number, end: number) => { bot(at(room, 100)); bot(at(room, end)); };

test('switches habit after a heavy-damage room', () => {
  const bot = makeReactive([stub(0), stub(1), stub(2)]);
  assert.equal(bot.habit, 1);
  play(bot, 0, 50);
  assert.equal(bot.habit, 1, 'switch only applies from the next room');
  assert.equal(bot(at(1, 100)).moveX, 2);
  assert.equal(bot.habit, 2);
});

test('does not switch below the threshold', () => {
  const bot = makeReactive([stub(0), stub(1), stub(2)]);
  play(bot, 0, 66); play(bot, 1, 66); bot(at(2, 100));
  assert.equal(bot.habit, 1);
});

test('cooldown ignores two rooms after a switch', () => {
  const bot = makeReactive([stub(0), stub(1), stub(2)]);
  play(bot, 0, 50); play(bot, 1, 50); // switch, then heavy damage in cooldown room 1
  play(bot, 2, 50);                   // heavy damage in cooldown room 2
  bot(at(3, 100));
  assert.equal(bot.habit, 2);
  play(bot, 3, 50); bot(at(4, 100));  // cooldown over
  assert.equal(bot.habit, 0);
});

test('deterministic across two runs on one seed', () => {
  const once = () => {
    const bot = makeReactive();
    const r = runStrip(1001, 'echo', bot, SETTINGS.bots.default, planRules, { gated: true, tide: true, living: true, memory: null }, 4);
    return { habit: bot.habit, ticks: r.ticks, died: r.died, loss: r.windows.map(w => w.observed) };
  };
  assert.deepEqual(once(), once());
});
