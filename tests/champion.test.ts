import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBossAction, minimax } from '../src/crawler/champion.ts';
import type { BossSnapshot } from '../src/crawler/champion.ts';
import { spawnBoss } from '../src/crawler/bosses.ts';
import { dodgy, mobile } from '../src/crawler/bots.ts';
import type { BossId } from '../src/crawler/content.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { CHAMBER_WALLS, createGame, step } from '../src/crawler/simulation.ts';
import type { Game, Input } from '../src/crawler/simulation.ts';

const snapshot:BossSnapshot = {
  id:'keeper',depth:1,phase2:false,boss:{x:400,y:132},bodies:[],hpFraction:1,
  player:{x:400,y:270,hp:100,maxHp:100,dodgeCooldown:0,vx:0,vy:0},walls:CHAMBER_WALLS,
  incoming:1,cooldowns:{},lastActions:[],legal:['pulse','shield','charge','hold'],
};

function chamber(id:BossId, depth:number):Game {
  const game = createGame(171);
  // Start at the chamber with the standard rack build so this test exercises the boss only.
  game.player.build = {weapon:'reed',perks:{},item:null,maxHp:100};
  game.depth = depth;
  game.room = 'boss';
  game.walls = CHAMBER_WALLS;
  game.doorOpen = false;
  game.boss = spawnBoss(id,depth);
  return game;
}

function fight(id:BossId, depth:number, bot:(game:Game)=>Input):Game {
  const game = chamber(id,depth);
  while (game.tick < 9000 && game.status === 'playing' && !game.doorOpen) step(game,bot(game));
  return game;
}

test('classic minimax fixture tests worst replies and fixed tie order', () => {
  const table = {charge:{stand:6,dodge:-4},pulse:{stand:2,dodge:1}};
  assert.equal(minimax(table,['stand','dodge'],['charge','pulse']),'pulse');
  assert.equal(minimax(table,['stand'],['charge','pulse']),'charge');
  assert.equal(minimax({charge:{stand:2},pulse:{stand:2}},['stand'],['charge','pulse']),'charge');
});

test('dodge legality is directional and checks cooldown as well as walls', () => {
  const againstWall = {...snapshot,player:{...snapshot.player,x:38,y:240},boss:{x:38,y:130}};
  const ready = chooseBossAction(againstWall,EMPTY_PROFILE).replies;
  assert.ok(ready.includes('dodgeR'));
  assert.ok(!ready.includes('dodgeL'));
  const cooling = chooseBossAction({...againstWall,player:{...againstWall.player,dodgeCooldown:0.1}},EMPTY_PROFILE);
  assert.ok(cooling.replies.every(reply => !reply.startsWith('dodge')));
});

test('the boss models only observed habits and picks a different attack for each', () => {
  const scene:BossSnapshot = {...snapshot,id:'matron',depth:3,boss:{x:400,y:132},
    player:{...snapshot.player,x:400,y:240},incoming:0,legal:['hold','volley','flood','summon']};
  const habit = (reply:'stand'|'strafeL') => chooseBossAction(scene,{...EMPTY_PROFILE,bossDecisions:8,bossReplies:{[reply]:1}});
  assert.deepEqual(habit('stand').replies,['stand']);
  assert.equal(habit('stand').action,'volley');
  assert.equal(habit('strafeL').action,'flood');
  assert.deepEqual(habit('stand'),habit('stand'));
});

test('culling keeps identical decisions around both endpoints and across distant strip rooms', () => {
  const walls = Array.from({length:32},(_,i) => ({x:24+i%3*240,y:-448*i-125,w:62,h:92}));
  const boss = {x:300,y:-2510};
  const endpoints = [{x:330,y:-2600},{x:600,y:-3730},{x:301,y:-1100}];
  for (const depth of [1,4,40]) for (const position of endpoints) {
    const scene:BossSnapshot = {...snapshot,boss,depth,phase2:depth>=4,player:{...snapshot.player,...position},
      walls:[...walls,{x:280,y:boss.y+18,w:70,h:25},{x:position.x+20,y:position.y-30,w:42,h:72}],
      legal:['hold','pulse','shield','charge',...(depth>=4 ? ['toll','sweep'] as const : [])]};
    assert.deepEqual(chooseBossAction(scene,EMPTY_PROFILE),chooseBossAction(scene,EMPTY_PROFILE,false));
  }
});

test('charge lead commits once and the profile records at one second', () => {
  const game = chamber('keeper',1);
  const boss = game.boss!;
  Object.assign(game.player,{x:400,y:290});
  game.profile.strafeCW = 0.6;
  boss.cooldowns = {pulse:5,shield:5,hold:5};
  boss.timer = 0;
  step(game);
  assert.equal(boss.action,'charge');
  assert.equal(boss.phase,'telegraph');
  assert.ok(Math.abs(boss.angle-(Math.PI/2+0.25)) < 1e-8);
  const commitment = [boss.angle,boss.aimX,boss.aimY];
  for (let i=0; i<59; i++) {
    step(game,{moveX:1});
    if (boss.phase === 'telegraph') assert.deepEqual([boss.angle,boss.aimX,boss.aimY],commitment);
  }
  assert.equal(game.profile.bossDecisions,0);
  step(game,{moveX:1});
  assert.equal(game.profile.bossDecisions,1);
  assert.equal(Object.values(game.profile.bossReplies).reduce((sum,value) => sum+value,0),1);
});

for (const id of ['keeper','matron','choir'] as const) {
  test(`seed 171 ${id} at depth 1 falls to a frozen bot within 9000 ticks`, () => {
    const results = [mobile,dodgy].map(bot => fight(id,1,bot));
    assert.ok(results.some(game => game.doorOpen && game.status === 'playing'),
      results.map(game => `tick ${game.tick}, player ${game.player.hp}, boss ${game.boss!.hp}, damage ${game.grossDamage}`).join(' | '));
  });
  // Starter-only bots die at depth 4 by design; this only checks the fight can end.
  test(`${id} at depth 4 is killable`, () => {
    const game = chamber(id,4);
    game.cheats.invulnerable = true;
    while (game.tick < 20000 && !game.doorOpen) step(game,mobile(game));
    assert.ok(game.doorOpen,`boss ${game.boss!.hp}`);
  });
}
test('a repeated standing reply loses more HP than mixed movement at depth 1', () => {
  const repeat = fight('keeper',1,game => {
    const {x,y} = game.boss!;
    return {aimX:x,aimY:y,fire:true};
  });
  const mixed = fight('keeper',1,game => game.boss!.decisions%3 === 1 ? dodgy(game) : mobile(game));
  assert.ok(mixed.doorOpen && mixed.status === 'playing');
  assert.ok(repeat.grossDamage > mixed.grossDamage,`repeat ${repeat.grossDamage}, mixed ${mixed.grossDamage}`);
});

test('two-ply decision p95 stays under 50 ms', t => {
  const samples = Array.from({length:90},(_,i):BossSnapshot => {
    const id = (['keeper','matron','choir'] as const)[i%3];
    return {...snapshot,id,depth:4,phase2:true,
      player:{...snapshot.player,x:120+(i*113)%550,y:90+(i*41)%285,dodgeCooldown:i%5 === 0 ? 0.5 : 0},
      bodies:id === 'choir' ? [{x:320,y:132},snapshot.boss,{x:480,y:132}] : [],
      legal:id === 'keeper' ? ['hold','pulse','charge','shield','toll','sweep'] : id === 'matron'
        ? ['hold','volley','flood','summon'] : ['hold','volley','pulse','charge','shield'],
    };
  });
  for (const sample of samples) assert.equal(chooseBossAction(sample,EMPTY_PROFILE).plies,2);
  const durations = samples.map(sample => {
    const start = performance.now();
    chooseBossAction(sample,EMPTY_PROFILE);
    return performance.now()-start;
  }).sort((a,b) => a-b);
  const p95 = durations[Math.ceil(durations.length*0.95)-1];
  t.diagnostic(`p95 ${p95.toFixed(2)} ms across ${samples.length} snapshots`);
  assert.ok(p95 < 50,`p95 ${p95.toFixed(2)} ms`);
});
