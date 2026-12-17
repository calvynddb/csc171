import test from 'node:test';
import assert from 'node:assert/strict';
import { EXIT, planStretch } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { ENEMIES } from '../src/crawler/content.ts';
import { createGame, equipWeapon, planRequest, step } from '../src/crawler/simulation.ts';
import { EMPTY_PROFILE, tacticWeights } from '../src/crawler/profile.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { mobile } from '../src/crawler/bots.ts';

const build = {weapon:'reed' as const,perks:{},item:null,maxHp:100};
const habit = (over:Partial<Profile>):Profile => ({...structuredClone(EMPTY_PROFILE),rooms:6,...over});
const request = (seed:number, profile:Profile):PlanRequest =>
  ({seed,runId:1,revision:0,depth:4,build,profile,frozen:[null,null,null],adaptiveBudget:false,budgetBias:0});

test('profile separates habits instead of rating every moving player as sustained fire', () => {
  assert.ok(tacticWeights(habit({fireShare:0.2}),build).sustain < 0.4);
  assert.ok(tacticWeights(habit({fireShare:0.95}),build).sustain > 0.7);
});

test('annealing spends more on the counter of the observed habit', () => {
  const close = habit({range:{close:1,mid:0,far:0}}), far = habit({range:{close:0,mid:0,far:1}});
  function share(profile:Profile, tactic:'close'|'far') {
    let cost = 0;
    for (let seed=1; seed<=8; seed++) for (const room of planStretch(request(seed,profile)).rooms)
      for (const wave of room.waves) for (const spawn of wave.spawns) if (ENEMIES[spawn.kind].counters.includes(tactic)) cost += ENEMIES[spawn.kind].cost;
    return cost;
  }
  assert.ok(share(close,'close') > share(far,'close'),`close counters ${share(close,'close')} vs ${share(far,'close')}`);
  assert.ok(share(far,'far') > share(close,'far'),`far counters ${share(far,'far')} vs ${share(close,'far')}`);
});

test('an untouched player gets bigger rooms and a lower loss estimate', () => {
  const game = createGame(171,planStretch,{invulnerable:true});
  equipWeapon(game,'reed'); Object.assign(game.player,EXIT); step(game);
  for (let i=0; i<30000 && game.rooms.length < 2; i++) step(game,mobile(game));
  assert.equal(game.rooms.length,2);
  assert.ok(game.profile.skill < 0.7,`skill ${game.profile.skill}`);
  assert.ok(planRequest(game)!.budgetBias >= 2,`bias ${planRequest(game)!.budgetBias}`);
});

test('a hurt first room moves the next plan harder than an untouched one', () => {
  const run = (hurt:boolean) => {
    const game = createGame(171,planStretch,{invulnerable:true});
    equipWeapon(game,'reed'); Object.assign(game.player,EXIT); step(game);
    for (let i=0; i<30000 && game.rooms.length < 1; i++) {
      if (hurt && game.room === 'combat' && game.rooms.length === 0) game.live.damageTaken = Math.max(game.live.damageTaken,60);
      step(game,mobile(game));
    }
    assert.equal(game.rooms.length,1);
    return game;
  };
  const untouched = run(false), hurt = run(true);
  assert.ok(untouched.stretch!.rooms[1].budget - hurt.stretch!.rooms[1].budget >= 5,
    `budgets ${untouched.stretch!.rooms[1].budget} vs ${hurt.stretch!.rooms[1].budget}`);
  assert.ok(hurt.profile.skill/untouched.profile.skill >= 4,`skill ${hurt.profile.skill} vs ${untouched.profile.skill}`);
  assert.notEqual(untouched.stretch!.rooms[1].predictedLoss,hurt.stretch!.rooms[1].predictedLoss);
});
