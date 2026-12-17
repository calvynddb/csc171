import test from 'node:test';
import assert from 'node:assert/strict';
import { rushDuration, rushMultiplier, rushOutcome } from '../src/crawler/rush.ts';
import type { Rush } from '../src/crawler/rush.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { createGame } from '../src/crawler/simulation.ts';
import { createStrip } from '../src/crawler/strip.ts';

const holder = (n:number):{rush:Rush} => ({rush:{n,casts:0,scored:-1}});

test('each miss adds 25% cast speed, capped at +50%', () => {
  assert.equal(rushMultiplier({}),1);
  assert.equal(rushMultiplier(holder(1)),1.25);
  assert.equal(rushMultiplier(holder(3)),1.5);
  assert.equal(rushMultiplier(holder(9)),1.5);
});

test('a miss counts once per cast; a hit resets the rush', () => {
  const h = holder(0);
  rushOutcome(h,1,false); rushOutcome(h,1,false); rushOutcome(h,1,false);
  assert.equal(h.rush.n,1);
  rushOutcome(h,2,false);
  assert.equal(h.rush.n,2);
  rushOutcome(h,3,true);
  assert.equal(h.rush.n,0);
  assert.doesNotThrow(() => rushOutcome(undefined,1,false));
});

test('cast time shortens with the rush and about 1 in instantOneIn casts is quick, deterministically', () => {
  const game = createGame(171), h = holder(4);
  const durations = Array.from({length:400},() => rushDuration(game,h,7,1));
  const quick = durations.filter(d => d === 0.4).length;
  assert.ok(quick > 400/STRIP_SETTINGS.rush.instantOneIn*0.5 && quick < 400/STRIP_SETTINGS.rush.instantOneIn*1.6,String(quick));
  assert.ok(durations.filter(d => d !== 0.4).every(d => Math.abs(d-1/1.5) < 1e-9));
  assert.equal(STRIP_SETTINGS.live.lock,0.35);
  assert.ok(STRIP_SETTINGS.live.telegraphFloor>=STRIP_SETTINGS.live.lock+0.2);
  assert.ok(durations.every(d => d>=STRIP_SETTINGS.live.lock));
  assert.ok(Array.from({length:400},() => rushDuration(game,h,7,0.1)).every(d => d>=0.35));
  const again = holder(4);
  assert.deepEqual(Array.from({length:400},() => rushDuration(game,again,7,1)),durations);
});

test('rush is on only in gated live strips, never in rooms or experiments', () => {
  const plan = {index:0,key:'k',plan:{shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false}};
  assert.equal(createStrip(171,[plan as never],{tide:false,living:true,memory:null,gated:true}).game.rushOn,true);
  assert.equal(createStrip(171,[plan as never],{tide:false,living:true,memory:null,gated:true,experiment:true}).game.rushOn,undefined);
  assert.equal(createStrip(171,[plan as never],{tide:false,living:false,memory:null}).game.rushOn,undefined);
  assert.equal(createGame(171).rushOn,undefined);
});

test('a strip-19 mudskipper that whiffs its lunge casts faster next time', async () => {
  const { stepStrip } = await import('../src/crawler/strip.ts');
  const wave = {trigger:'entry' as const,at:0,spawns:[{x:120,y:100,kind:'mudskipper' as const,affix:null}],altPads:[{x:680,y:100}]};
  const room = {shell:'court',cover:1,walls:[],waves:[wave],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
  const run = createStrip(171,[0,1,2,3].map(index => ({index,key:'k'+index,plan:index ? {...room,waves:[]} : room})) as never,{tide:false,living:false,memory:null,gated:true},true);
  run.game.cheats.invulnerable = true; // an unhurt player makes every lunge a miss
  const enemy = run.game.enemies[0];
  for (let tick=0;tick<1500 && (enemy.rush?.n ?? 0) < 2;tick++) stepStrip(run,{});
  assert.ok((enemy.rush?.n ?? 0) >= 2,'two whiffed lunges build the rush: '+JSON.stringify(enemy.rush));
});
