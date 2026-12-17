import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRY, EXIT, requestKey } from '../src/crawler/planner.ts';
import type { Planner, Point, RoomPlan, StretchPlan } from '../src/crawler/planner.ts';
import { commitChunk, createStrip, stepStrip, toWorld, BELL_ORIGIN, LEGACY_OPTIONS, TIDE_FLOOR } from '../src/crawler/strip.ts';
import type { StripCommit, StripOptions, StripRun } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { CHAMBER_WALLS, SHRINE_POINTS } from '../src/crawler/simulation.ts';

const plan = ():RoomPlan =>
  ({shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const commit = (index:number, extra:Partial<StripCommit>={}):StripCommit => ({index,key:'k'+index,plan:plan(),...extra});
const OFFERS:StripCommit['offers'] = [{type:'heart'},{type:'perk',perk:'undertow'},{type:'heart'}];
/** All 24 chunks, with the bell chamber last. */
function belled(options:StripOptions=LEGACY_OPTIONS): StripRun {
  const run = createStrip(171,[commit(0),commit(1),commit(2)],options);
  for (let index=3; index<23; index++) commitChunk(run,commit(index));
  commitChunk(run,commit(23,{landmark:'bell'}));
  run.game.cheats.invulnerable = true;
  return run;
}
function at(run:StripRun, point:Point, ticks=1): void {
  Object.assign(run.game.player,point);
  for (let i=0; i<ticks; i++) stepStrip(run,{});
}

test('controller commits chunk 12 as an empty shrine with the stretch offers and chunk 23 as the bell chamber', () => {
  const fake:Planner = req => ({key:requestKey(req),depth:1,revision:req.revision,rooms:[0,1,2].map(() => plan()) as StretchPlan['rooms'],
    offers:OFFERS!,energy:0,proposals:0,legalProposals:0,fallback:false});
  const controller = createStripController(171,undefined,fake);
  controller.run.game.cheats.invulnerable = true;
  for (let index=0; index<24; index++) {
    Object.assign(controller.run.game.player,toWorld(index,{x:400,y:300}));
    controller.step({});
  }
  const {chunks} = controller.run;
  assert.deepEqual(chunks.filter(chunk => chunk.landmark).map(chunk => [chunk.index,chunk.landmark]),[[12,'shrine'],[23,'bell']]);
  assert.deepEqual([chunks[12].plan.walls,chunks[12].plan.waves,chunks[12].offers],[[],[],OFFERS]);
  assert.deepEqual([chunks[23].plan.walls,chunks[23].plan.waves],[CHAMBER_WALLS,[]]);
  assert.ok(!('landmark' in chunks[11]) && !('offers' in chunks[23]));
});

test('interact at a pedestal applies the reward once and heals a quarter; walking past changes nothing', () => {
  const run = createStrip(171,[commit(0,{landmark:'shrine',offers:OFFERS})]), {player} = run.game;
  player.hp = 40;
  at(run,SHRINE_POINTS[0],3);
  assert.deepEqual([player.hp,player.maxHp,run.chunks[0].used],[40,100,undefined]);
  stepStrip(run,{interact:true});
  assert.deepEqual([player.hp,player.maxHp,run.chunks[0].used,run.game.message],[71.25,125,true,'Lantern Heart received.']);
  stepStrip(run,{});
  Object.assign(player,SHRINE_POINTS[1]);
  stepStrip(run,{interact:true});
  assert.deepEqual([player.hp,player.build!.perks],[71.25,{}]);
});

test('the keeper wakes at the translated origin on first entry and the run finishes only when it falls', () => {
  const run = belled();
  assert.equal(run.game.boss,null);
  at(run,toWorld(23,{x:400,y:300}));
  const boss = run.game.boss!;
  assert.deepEqual([boss.id,boss.x,boss.y,boss.aimY],['keeper',...Object.values(toWorld(23,BELL_ORIGIN)),toWorld(23,ENTRY).y]);
  at(run,toWorld(23,EXIT));
  assert.deepEqual([run.finished,run.game.boss === boss],[false,true]);
  assert.equal(run.game.bossPolicy,'script');
  boss.hp = 0;
  stepStrip(run,{});
  assert.equal(run.finished,true);
});

test('landmark windows neither fold the profile nor move budget bias', () => {
  const run = createStrip(171,[commit(0,{landmark:'shrine',offers:OFFERS}),commit(1),commit(2)]), {game} = run;
  game.player.hp = 50; game.live.damageTaken = 20;
  const profile = JSON.stringify(game.profile);
  at(run,{x:400,y:ENTRY.y-448});
  assert.deepEqual([run.windowsClosed,game.player.hp,game.entryHp,game.live.damageTaken,game.roomState.budgetBias],[1,50,50,0,0]);
  assert.equal(JSON.stringify(game.profile),profile);
});

test('water never enters the bell chamber', () => {
  const run = belled({...LEGACY_OPTIONS,tide:true});
  run.tideY = TIDE_FLOOR+100;
  at(run,toWorld(23,{x:400,y:100}),3000);
  assert.equal(TIDE_FLOOR,-9832);
  assert.equal(run.tideY,TIDE_FLOOR);
});
