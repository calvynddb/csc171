import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetFor, counterShare, hasOpening, legalRoom, planRules, planStretch, stageStripWaves } from '../src/crawler/planner.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { ENEMIES, WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { STRIP_SETTINGS, stripFightDepth } from '../src/crawler/difficulty.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import { createStrip, stepStrip } from '../src/crawler/strip.ts';

const request=(seed=1001,weapon:Weapon='echo',revision=0,depth=1):PlanRequest=>({seed,runId:1,revision,depth,
  build:{weapon,perks:{},item:null,maxHp:100},profile:structuredClone(EMPTY_PROFILE),
  frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true});
const squad=(room:RoomPlan)=>room.waves.flatMap(wave=>wave.spawns).map(({kind,affix,approach})=>JSON.stringify({kind,affix,approach})).sort();

test('live fights begin with one wave and use two cleared waves from the configured fight onward',()=>{
  for(const weapon of Object.keys(WEAPONS) as Weapon[]) for(let seed=1001;seed<=1012;seed++) for(const index of [0,1,3,4,6,10]) {
    const req=request(seed,weapon,index),base=planRules(req).rooms[index%3],fight=stripFightDepth(index);
    const room=stageStripWaves(base,req.build,fight),second=fight>=STRIP_SETTINGS.director.secondWave.fromFight;
    const label=`${weapon} seed ${seed} fight ${fight}`;
    assert.equal(room.waves.length,second?2:1,label);
    assert.equal(room.waves[0].trigger,'entry',label);
    assert.ok(legalRoom(room,req.build,true),label);
    assert.ok(hasOpening(room,weapon),label);
    assert.deepEqual(squad(room),squad(base),label);
    assert.equal(room.budget,base.budget,label);
    assert.deepEqual(room.counters,base.counters,label);
    assert.equal(counterShare(room),counterShare(base),label);
    assert.deepEqual(stageStripWaves(base,req.build,fight),room,label);
    if(second) {
      // At the budget cap a layered squad may have no legal 60/40 split; it then keeps its authored waves.
      if(room.waves.length===2) assert.equal(room.waves[1].trigger,'cleared',label);
      assert.notEqual(room.waves[0].side,room.waves[1].side,label);
      const cost=room.waves[1].spawns.reduce((sum,spawn)=>sum+ENEMIES[spawn.kind].cost+(spawn.affix?1:0),0);
      const unit=Math.max(...room.waves.flatMap(wave=>wave.spawns).map(spawn=>ENEMIES[spawn.kind].cost+(spawn.affix?1:0)));
      assert.ok(Math.abs(cost-room.budget*STRIP_SETTINGS.director.secondWave.share)<=unit,label);
    }
  }
});

test('live wave staging applies only at gated commit boundaries',()=>{
  const req=request(),result=planRules(req),before=structuredClone(result);
  const live=shapeStripCommit(0,result,req,true,null,false);
  assert.equal(live.plan.waves.length,1);
  assert.deepEqual(shapeStripCommit(0,result,req,false,null,false).plan,result.rooms[0]);
  assert.deepEqual(shapeStripCommit(0,result,{...req,experiment:true},true,null,false).plan,result.rooms[0]);
  assert.deepEqual(result,before);
});

test('production squads remain stageable when the requested budget reaches the cap',()=>{
  for(const weapon of Object.keys(WEAPONS) as Weapon[]) for(const seed of [1001,1024]) {
    const req={...request(seed,weapon,40,5),budgetBias:24};
    assert.equal(budgetFor(req,1),40);
    for(const planner of [planRules,planStretch]) {
      const base=planner(req).rooms[1];
      assert.ok(base.budget>=Math.ceil(STRIP_SETTINGS.spend.low*40) && base.budget<=40);
      const room=stageStripWaves(base,req.build,stripFightDepth(req.revision));
      const label=`${weapon} seed ${seed}`;
      assert.ok(room.waves.length>=2 && room.waves.length<=3,label);
      // At the budget cap a layered squad may have no legal 60/40 split; it then keeps its authored waves.
      if(room.waves.length===2) assert.equal(room.waves[1].trigger,'cleared',label);
      assert.ok(room.waves.every(wave=>wave.spawns.length<=9),label);
      assert.ok(legalRoom(room,req.build,true),label);
      assert.ok(hasOpening(room,weapon),label);
      assert.deepEqual(squad(room),squad(base),label);
      assert.equal(room.budget,base.budget,label);
      assert.deepEqual(room.counters,base.counters,label);
      assert.equal(counterShare(room),counterShare(base),label);
    }
  }
});

test('cleared reinforcements wait for the final home enemy and keep the gate locked until both waves die',()=>{
  const req=request(1001,'reed',3),plan=stageStripWaves(planRules(req).rooms[0],req.build,3);
  const run=createStrip(1001,[{index:0,key:'test',plan}],{gated:true,tide:false,living:false,memory:null});
  assert.equal(run.chunks[0].activated[1],undefined);
  const survivors=run.game.enemies.filter(enemy=>enemy.hp>0);
  for(const enemy of survivors.slice(1)) enemy.hp=0;
  stepStrip(run,{});
  assert.equal(run.chunks[0].activated[1],undefined);
  assert.equal(run.chunks[0].gateOpen,false);
  survivors[0].hp=0;
  stepStrip(run,{});
  assert.equal(run.chunks[0].activated[1],true);
  assert.equal(run.chunks[0].gateOpen,false);
  assert.equal(run.notice!.text,'Reinforcements');
  assert.ok(run.game.enemies.filter(enemy=>enemy.hp>0).every(enemy=>enemy.entry?.side===plan.waves[1].side));
  run.game.enemies.forEach(enemy=>{enemy.hp=0;});
  stepStrip(run,{});
  assert.equal(run.chunks[0].gateOpen,true);
});
