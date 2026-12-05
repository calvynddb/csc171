import test from 'node:test';
import assert from 'node:assert/strict';
import { mobile } from '../src/crawler/bots.ts';
import { record, replay } from '../src/crawler/experiment.ts';
import type { Replay } from '../src/crawler/experiment.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { stateHash } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';

const start = (seed:number) => ({seed,weapon:'reed' as const,depth:1,slot:0 as const,profile:EMPTY_PROFILE});

function same(game:Game, rec:Replay):void {
  // The replay goes through JSON, as a saved file would.
  const again = replay(JSON.parse(JSON.stringify(rec)));
  assert.equal(stateHash(again),rec.hash);
  assert.deepEqual(again.rooms,game.rooms);
}

function search(want:(game:Game)=>boolean, depth=1) {
  for (let seed=1; seed<=30; seed++) {
    const run = record({...start(seed),depth},'C',mobile);
    if (want(run.game)) return run;
  }
  throw new Error('no matching run in 30 seeds');
}

test('a recorded loss replays', () => {
  const {game,replay:rec} = search(g => (g.rooms[0]?.observed ?? 0) > 0,3);
  same(game,rec);
});

test('a cleared room replays', () => {
  const {game,replay:rec} = search(g => !!g.rooms[0]?.cleared);
  same(game,rec);
});

test('a forced planner fallback replays', () => {
  const {game,replay:rec} = record(start(171),'C',mobile,{budgetMs:0});
  assert.ok(rec.forced.length > 0 && game.rooms[0].fallback);
  same(game,rec);
});
