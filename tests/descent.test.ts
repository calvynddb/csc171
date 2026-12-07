import test from 'node:test';
import assert from 'node:assert/strict';
import { HEIGHT, requestKey } from '../src/crawler/planner.ts';
import type { Planner, PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { META_KEY, loadMeta, parseMeta, saveMeta, UPGRADES } from '../src/crawler/meta.ts';
import type { MetaStorage } from '../src/crawler/meta.ts';
import { createDescent, DESCENT_GATE, DESCENT_RACKS, DESCENT_SHOP, interactDescent, purchaseDescent,
  startDescent, stepDescent, bankDescent, stripEarnings } from '../src/crawler/descent.ts';
import { stripHash, TIDE_DELAY } from '../src/crawler/strip.ts';
import { recordStrip, replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';

const options = {tide:true,living:true,memory:null,gated:true};
const plan:RoomPlan = {shell:'court',cover:0,walls:[],waves:[{trigger:'entry',at:0,
  spawns:[{kind:'mudskipper',affix:null,x:120,y:100}],altPads:[{x:120,y:100},{x:680,y:100}]}],
  budget:2,target:0.1,opportunity:'',counters:[],predictedLoss:0.1,score:0,fallback:false};
function planner(requests:PlanRequest[]):Planner {
  return req => {
    requests.push(structuredClone(req));
    return {key:requestKey(req),depth:req.depth,revision:req.revision,rooms:[plan,plan,plan],
      offers:[{type:'heart'},{type:'heart'},{type:'heart'}],energy:0,proposals:0,legalProposals:0,fallback:false};
  };
}
function storage():MetaStorage {
  const values = new Map<string,string>();
  return {getItem:key => values.get(key) ?? null,setItem:(key,value) => { values.set(key,value); }};
}

test('shop purchases persist under the existing key and apply on the next descent', () => {
  const disk = storage(), funded = {...parseMeta(null),shards:100};
  assert.equal(saveMeta(funded,disk),true);
  const descent = createDescent(171,loadMeta(disk));
  Object.assign(descent.game.player,DESCENT_SHOP);
  interactDescent(descent);
  assert.equal(descent.shopOpen,true);
  assert.equal(purchaseDescent(descent,'vigor',disk),true);
  assert.equal(purchaseDescent(descent,'edge',disk),true);
  assert.equal(purchaseDescent(descent,'edge',disk),false);
  assert.equal(descent.meta.shards,50);
  const saved = JSON.parse(disk.getItem(META_KEY)!);
  assert.equal(saved.version,1);
  assert.deepEqual(saved.upgrades,{vigor:1,edge:1,stride:0,mending:0});
  const next = createDescent(171,loadMeta(disk));
  assert.equal(next.meta.shards,50);
  assert.equal(next.game.player.maxHp,110);
  Object.assign(next.game.player,DESCENT_RACKS.find(rack => rack.weapon === 'reed'));
  interactDescent(next);
  assert.equal(next.game.player.build?.power,1.08);
  assert.equal(next.game.player.build?.maxHp,110);
  next.shopOpen = true;
  assert.equal(purchaseDescent(next,'vigor',disk),false,'a remote purchase is refused');
  const capped = createDescent(171,{...funded,upgrades:{...funded.upgrades,stride:UPGRADES.stride.costs.length}});
  Object.assign(capped.game.player,DESCENT_SHOP); interactDescent(capped);
  assert.equal(purchaseDescent(capped,'stride',disk),false);
});

test('lobby stays safe and locked without a weapon and does no planning or combat ticking', () => {
  const descent = createDescent(171,parseMeta(null)), requests:PlanRequest[] = [], search = planner(requests);
  for (let tick=0;tick<300;tick++) {
    stepDescent(descent,{moveY:-1,fire:true});
    assert.equal(startDescent(descent,options,undefined,search),null);
  }
  assert.equal(descent.game.player.build,null);
  assert.equal(descent.gateOpen,false);
  assert.ok(descent.game.player.y >= HEIGHT+24+11);
  assert.equal(descent.game.tick,0);
  assert.equal(descent.game.time,0);
  assert.deepEqual(descent.game.enemies,[]);
  assert.deepEqual(descent.game.projectiles,[]);
  assert.deepEqual(requests,[]);
});

test('every rack reaches the opening planner only after equipping and approaching the gate', () => {
  for (const weapon of Object.keys(WEAPONS) as Weapon[]) {
    const descent = createDescent(171,{...parseMeta(null),upgrades:{vigor:2,edge:1,stride:1,mending:1}});
    const requests:PlanRequest[] = [], search = planner(requests);
    Object.assign(descent.game.player,DESCENT_RACKS.find(rack => rack.weapon === weapon));
    stepDescent(descent,{interact:true});
    assert.equal(descent.game.player.build?.weapon,weapon);
    assert.equal(startDescent(descent,options,undefined,search),null,'a rack does not start the run');
    assert.deepEqual(requests,[]);
    Object.assign(descent.game.player,{x:DESCENT_GATE.x,y:DESCENT_GATE.y+60});
    const controller = startDescent(descent,options,undefined,search)!;
    assert.ok(controller);
    assert.equal(descent.gateOpen,true);
    assert.equal(requests[0].build.weapon,weapon);
    assert.equal(requests[0].build.maxHp,120);
    assert.equal(requests[0].build.power,1.08);
    assert.equal(controller.run.game.player.build?.weapon,weapon);
    assert.equal(controller.run.game.time,0);
    assert.equal(controller.run.chunks[0].entered,false);
    assert.equal(controller.run.game.enemies.length,0);
    assert.equal(startDescent(descent,options,undefined,search),null,'opening is a one-shot handoff');
    for (let tick=0;tick<70;tick++) controller.step({moveY:-1});
    assert.equal(controller.run.descentOpen,false);
    assert.equal(controller.run.chunks[0].entered,true);
    assert.ok(controller.run.game.player.y < HEIGHT);
    for (let tick=0;tick<70;tick++) controller.step({moveY:1});
    assert.ok(controller.run.game.player.y <= HEIGHT-24-11,'the gate closes behind the player');
    controller.dispose();
  }
});

test('a non-Echo descent replay snapshots purchases and reproduces its hash', () => {
  const descent = createDescent(171,{...parseMeta(null),upgrades:{vigor:2,edge:1,stride:1,mending:1}});
  Object.assign(descent.game.player,DESCENT_RACKS.find(rack => rack.weapon === 'chakram'));
  interactDescent(descent);
  Object.assign(descent.game.player,{x:DESCENT_GATE.x,y:DESCENT_GATE.y+60});
  const controller = startDescent(descent,options,undefined,planner([]))!;
  const initialTide = controller.run.tideY;
  for (let tick=0;tick<90;tick++) controller.step({moveY:-1,aimX:120,aimY:100,fire:true,dodge:tick===60});
  assert.equal(controller.run.tideY,initialTide,'the delay starts at opening');
  assert.ok(controller.run.game.time < TIDE_DELAY);
  for (let tick=0;tick<240;tick++) controller.step({aimX:120,aimY:100,fire:true});
  const data = JSON.parse(JSON.stringify(recordStrip(controller)));
  assert.match(STRIP_CONTENT,/^strip-18\+/);
  assert.equal(data.options.weapon,'chakram');
  assert.deepEqual(data.options.upgrades,{vigor:2,edge:1,stride:1,mending:1});
  assert.equal(stripHash(replayStrip(data)),data.hash);
  data.options.upgrades.edge = 2;
  assert.throws(() => replayStrip(data),/hash/);
  controller.dispose();
});

test('the lobby remains safe while the player approaches and retreats through the open seam', () => {
  const descent = createDescent(171,parseMeta(null));
  Object.assign(descent.game.player,DESCENT_RACKS[0]); interactDescent(descent);
  Object.assign(descent.game.player,{x:400,y:DESCENT_GATE.y+60});
  const controller = startDescent(descent,options,undefined,planner([]))!, run = controller.run;
  for (let tick=0;tick<31;tick++) controller.step({moveY:-1});
  assert.ok(run.game.player.y < HEIGHT);
  assert.equal(run.descentOpen,true);
  assert.equal(run.game.enemies.length,0);
  assert.equal(run.chunks[0].entered,false);
  for (let tick=0;tick<31;tick++) controller.step({moveY:1});
  for (let tick=0;tick<1000;tick++) controller.step({});
  assert.ok(run.game.player.y > HEIGHT);
  assert.equal(run.game.player.hp,run.game.player.maxHp);
  assert.equal(run.game.enemies.length,0);
  assert.equal(run.chunks[0].entered,false);
  controller.dispose();
});

test('death and boss banking pay each earned shard once across repeated calls', () => {
  const descent = createDescent(171,parseMeta(null));
  Object.assign(descent.game.player,DESCENT_RACKS[0]); interactDescent(descent);
  Object.assign(descent.game.player,{x:400,y:DESCENT_GATE.y+60});
  const controller = startDescent(descent,options,undefined,planner([]))!, run = controller.run;
  run.game.kills = 2; run.windowsClosed = 10;
  assert.equal(stripEarnings(run),42);
  const banked = bankDescent(descent.meta,run);
  assert.equal(banked.shards,42);
  assert.equal(bankDescent(banked,run).shards,42);
  run.game.kills = 3; run.game.status = 'dead';
  assert.equal(bankDescent(banked,run).shards,43);
  controller.dispose();
});
