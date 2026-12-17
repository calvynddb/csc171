import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, equipWeapon, step, stateHash } from '../src/crawler/simulation.ts';
import { dodgy } from '../src/crawler/bots.ts';

// Captured from the room implementation before the strip changes. Recaptured once when the live planner moved from annealing to hill climbing (the plans, hence the trace, depend on the search path).
const HASHES = ['a85b6b79','7f6f9505','bc86347a'];
const ROOMS = [
  {depth:1,slot:0,target:0.11200000000000002,predicted:0.2862103,observed:0.14,cleared:true,time:4.683333333333322,fallback:false,counters:['sustain','far'],weapon:'reed',features:[0.69,0,1,0,0,0,0]},
  {depth:1,slot:1,target:0.14,predicted:0.20358890487254233,observed:0.15217391304347827,cleared:true,time:6.083333333333317,fallback:false,counters:['sustain','strafe'],weapon:'reed',features:[0.8201826027560226,0,1,0,0,0,0]},
];

test('room fixed-input trace retains its pre-strip hashes and log', () => {
  const game = createGame(171);
  equipWeapon(game,'reed');
  const hashes:string[] = [];
  let tick = 0;
  while (tick < 20000 && game.rooms.filter(room => room.cleared).length < 2 && game.status !== 'dead') {
    step(game,dodgy(game));
    if (++tick % 300 === 0) hashes.push(stateHash(game));
  }
  hashes.push(stateHash(game));
  assert.equal(tick,781);
  assert.deepEqual(hashes,HASHES);
  assert.deepEqual(game.rooms,ROOMS);
  assert.deepEqual([game.grossDamage,game.healing,game.kills],[28,12,9]);
});
