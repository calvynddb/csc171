import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, equipWeapon, step, stateHash } from '../src/crawler/simulation.ts';
import { dodgy } from '../src/crawler/bots.ts';

// Captured from the room implementation before the strip changes. Never regenerate from edited code.
const HASHES = ['44f81601','f18a520b','565865d2'];
const ROOMS = [
  {depth:1,slot:0,target:0.11200000000000002,predicted:0.2862103,observed:0.14,cleared:true,time:3.983333333333324,fallback:false,counters:['sustain','far'],weapon:'reed',features:[0.69,0,1,0,0,0,0]},
  {depth:1,slot:1,target:0.14,predicted:0.20104204955505686,observed:0,cleared:true,time:6.949999999999981,fallback:false,counters:['sustain','strafe'],weapon:'reed',features:[0.8033743615646898,0,1,0,0,0,0]},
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
  assert.equal(tick,776);
  assert.deepEqual(hashes,HASHES);
  assert.deepEqual(game.rooms,ROOMS);
  assert.deepEqual([game.grossDamage,game.healing,game.kills],[14,12,9]);
});
