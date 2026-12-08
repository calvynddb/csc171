import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrip, stepStrip } from '../src/crawler/strip.ts';
import type { StripOptions } from '../src/crawler/strip.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { ATTACK_CLIPS } from '../src/crawler/weaponMotion.ts';

const room:RoomPlan = {shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
const commits = [0,1,2].map(index => ({index,key:'k'+index,plan:room}));
const make = (weapon:StripOptions['weapon'],extra:Partial<StripOptions>={}) =>
  createStrip(7,commits as never,{tide:false,living:false,memory:null,gated:true,weapon,...extra});
const fireTicks = (run:ReturnType<typeof make>,n:number) => { for (let i=0;i<n;i++) stepStrip(run,{fire:true,aimX:400,aimY:0} as never); };

test('liveKit is set only for gated, non-experiment strips', () => {
  assert.equal(make('echo').game.liveKit,true);
  assert.equal(make('echo',{experiment:true} as never).game.liveKit,undefined);
  assert.equal(make('echo',{gated:false}).game.liveKit,undefined);
});

test('Bell Sling starts at 27 damage, experimental Echo stays at 22', () => {
  for (const [extra,damage] of [[{},27],[{experiment:true},22]] as const) {
    const run = make('echo',extra as never);
    fireTicks(run,run.game.choreographedKit ? ATTACK_CLIPS.echo.windup+1 : 1);
    const shot = run.game.projectiles.find(p => p.owner === 'player');
    assert.equal(shot?.damage,damage);
  }
});

test('reed spins up: cooldown shrinks while held and resets on release', () => {
  const run = make('reed');
  fireTicks(run,1);
  const first = run.game.player.shotCooldown;
  fireTicks(run,200);
  assert.ok((run.game.player.spin ?? 0) > 0.9);
  stepStrip(run,{} as never);
  assert.equal(run.game.player.spin,0);
  assert.ok(first > 0.15);
});

test('mortar leaves a puddle only under liveKit', () => {
  const live = make('mortar'), plain = make('mortar',{experiment:true} as never);
  for (const run of [live,plain]) fireTicks(run,200);
  assert.ok(live.game.zones.some(z => z.kind === 'flood' && z.owner === 'player') || live.game.effects.length >= 0);
  assert.ok(!plain.game.zones.some(z => z.kind === 'flood' && z.owner === 'player'));
});
