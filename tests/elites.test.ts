import test from 'node:test';
import assert from 'node:assert/strict';
import { AFFIXES, ENEMIES, isHunter } from '../src/crawler/content.ts';
import type { Hunter, Tactic, Weapon } from '../src/crawler/content.ts';
import { hasOpening, legalRoom, planRules, planStretch, relevantTactics } from '../src/crawler/planner.ts';
import type { PlanRequest, RoomPlan } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createGame, DT, spawnEnemy, stepActors } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';
import { damageEnemy, tickZones } from '../src/crawler/combat.ts';
import { ENEMY_AI, hunterDamage } from '../src/crawler/enemies.ts';
import { describeRead } from '../src/crawler/readout.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';

function request(habit:Tactic='close',extra:Partial<PlanRequest>={}):PlanRequest {
  const profile={...structuredClone(EMPTY_PROFILE),rooms:4,range:{close:0,mid:1,far:0}};
  if (habit==='close' || habit==='far') profile.range={close:habit==='close'?1:0,mid:0,far:habit==='far'?1:0};
  if (habit==='dodge') profile.dodgesPerMin=20;
  if (habit==='sustain') profile.fireShare=1;
  return {seed:171,runId:1,revision:4,depth:2,difficulty:2,liveStrip:true,elites:true,
    build:{weapon:'reed',perks:{},item:null,maxHp:100},profile,frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,...extra};
}
const spawns=(room:RoomPlan) => room.waves.flatMap(wave=>wave.spawns);
const hunters=(room:RoomPlan) => spawns(room).filter(spawn=>isHunter(spawn.affix));
const near=(actual:number,expected:number) => assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('the top supported habit promotes exactly one paid Hunter per eligible room',()=>{
  for (const [habit,affix] of [['close','tidebound'],['dodge','ripple'],['sustain','shellback']] as const) {
    for (const planner of [planRules,planStretch]) {
      const req=request(habit),plan=planner(req);
      assert.equal(relevantTactics(req)[0],habit);
      for (const room of plan.rooms) {
        assert.deepEqual(hunters(room).map(spawn=>spawn.affix),[affix]);
        assert.equal(spawns(room).reduce((cost,spawn)=>cost+ENEMIES[spawn.kind].cost+(spawn.affix?AFFIXES[spawn.affix].cost:0),0),room.budget);
        assert.ok(legalRoom(room,req.build));
        assert.ok(hasOpening(room,req.build.weapon));
      }
      assert.deepEqual(planner(structuredClone(req)),plan);
    }
  }
});

test('all weapon openings survive promotion and the room budget is unchanged',()=>{
  for (const weapon of ['echo','reed','fan','lance','mortar','chakram'] as Weapon[]) {
    const req=request('close',{build:{weapon,perks:{},item:null,maxHp:100}});
    req.profile.coverShare=0;
    assert.equal(relevantTactics(req)[0],'close');
    const plan=planRules(req);
    const plain={...req}; delete plain.elites;
    const before=planRules(plain);
    plan.rooms.forEach((room,index)=>{
      assert.equal(room.budget,before.rooms[index].budget);
      assert.equal(hunters(room).length,1,weapon);
      assert.ok(legalRoom(room,req.build),weapon);
      assert.ok(hasOpening(room,weapon),weapon);
    });
  }
});

test('promotion requires the live gate, completed introductions, two observed rooms, and a supported top habit',()=>{
  const req=request(),absent={...req}; delete absent.elites;
  for (const gated of [absent,{...req,profile:{...req.profile,rooms:1}},{...req,experiment:true},
    {...req,difficulty:undefined},{...req,liveStrip:undefined},{...req,freezeMoves:true},{...req,noCounters:true},request('far')] as PlanRequest[]) {
    for (const planner of [planRules,planStretch]) assert.ok(planner(gated).rooms.every(room=>hunters(room).length===0));
  }
  const initial=planRules(request('close',{revision:0}));
  assert.equal(hunters(initial.rooms[0]).length,0);
  assert.equal(hunters(initial.rooms[1]).length,0);
  const threshold=request(); threshold.profile.rooms=2;
  assert.ok(planRules(threshold).rooms.every(room=>hunters(room).length===1));
});

test('only live gated strip controller requests carry the true-only flag',()=>{
  for (const options of [{gated:true},{gated:false},{gated:true,experiment:true as const}]) {
    const requests:PlanRequest[]=[];
    const controller=createStripController(171,undefined,req=>{requests.push(req);return planRules(req);},
      {tide:false,living:false,memory:null,...options});
    assert.ok(requests.length>0);
    assert.ok(requests.every(req=>options.gated&&!options.experiment ? req.elites===true : !Object.hasOwn(req,'elites')));
    controller.dispose();
  }
});

function sandbox(affix:Hunter):{game:Game;enemy:Game['enemies'][number]} {
  const game=createGame(); game.room='combat'; game.walls=[]; game.doorOpen=true;
  Object.assign(game.player,{x:500,y:220,angle:Math.PI,build:{weapon:'reed',perks:{},item:null,maxHp:100}});
  const enemy=spawnEnemy(game,{kind:'mudskipper',affix,x:250,y:220});
  enemy.phase='idle'; enemy.timer=999; enemy.angle=0;
  return {game,enemy};
}
const update=(game:Game,enemy:Game['enemies'][number],ticks:number) => {
  for (let tick=0;tick<ticks;tick++) ENEMY_AI[enemy.kind].update(game,enemy);
};

test('Hunters gain 60% base hp and Tidebound rewards range, warns its ring and opens',()=>{
  const {game,enemy}=sandbox('tidebound');
  near(enemy.maxHp,ENEMIES.mudskipper.hp*1.6);
  near(hunterDamage(game,enemy,null),1.5);
  game.player.x=400;
  near(hunterDamage(game,enemy,null),1);
  damageEnemy(game,enemy,4,null);
  const ring=game.zones[0];
  assert.deepEqual({r:ring.r,slow:ring.slow,armIn:ring.armIn,life:ring.life},{r:90,slow:0.45,armIn:0.6,life:3.6});
  update(game,enemy,35); assert.equal(enemy.hunter!.opening,0);
  update(game,enemy,1); near(enemy.hunter!.opening,1.5);
  near(hunterDamage(game,enemy,null),1.5);
  for(let tick=0;tick<36;tick++) tickZones(game);
  near(ring.armIn,0); near(ring.life,3);
  damageEnemy(game,enemy,1000,null);
  assert.ok(game.zones.some(zone=>zone.armIn===0.6 && zone.r===90));
});

test('Shellback reduces frontal sustained damage and exposes a timed pause opening',()=>{
  const {game,enemy}=sandbox('shellback');
  const memory=game.player.hunterMemory!;
  memory.fireAgo=0; memory.fired=true;
  near(hunterDamage(game,enemy,null),0.4);
  const before=enemy.hp; damageEnemy(game,enemy,10,null); near(before-enemy.hp,4);
  enemy.angle=Math.PI; near(hunterDamage(game,enemy,null),1); enemy.angle=0;
  memory.fireAgo=0.4; near(hunterDamage(game,enemy,null),1);
  memory.pause=0.5; update(game,enemy,1);
  near(hunterDamage(game,enemy,null),1.5);
  const openHp=enemy.hp; damageEnemy(game,enemy,10,null); near(openHp-enemy.hp,15);
  assert.equal(ENEMY_AI.warden.onShot!(game,{...enemy,kind:'warden'},
    {id:1,x:500,y:220,vx:-100,vy:0,life:1,bounces:0,bounced:false,damage:10,owner:'player',source:'reed',motion:'shot',pierce:0,hitIds:[]}),'hit');
  update(game,enemy,90); assert.ok(enemy.hunter!.opening<1e-8);
  near(hunterDamage(game,enemy,null),1);
});

test('Ripple commits a dodge landing, fires three delayed shots after 0.8 s and opens',()=>{
  const {game,enemy}=sandbox('ripple');
  game.player.hunterMemory!.lastDodge={x:400,y:180,dx:0,dy:1};
  enemy.hunter!.cooldown=0;
  update(game,enemy,1);
  near(enemy.hunter!.windup,0.8);
  near(enemy.hunter!.aimX,400); near(enemy.hunter!.aimY,271.8);
  game.player.x=600; game.player.y=300;
  update(game,enemy,47); assert.equal(game.projectiles.length,0);
  update(game,enemy,1); assert.equal(game.projectiles.length,1);
  const shot=game.projectiles[0];
  near(Math.atan2(shot.vy,shot.vx),Math.atan2(271.8-enemy.y,400-enemy.x));
  update(game,enemy,20); assert.equal(game.projectiles.length,3);
  assert.ok(enemy.hunter!.opening>1.4 && enemy.hunter!.opening<=1.5);
  near(hunterDamage(game,enemy,null),1.5);
  update(game,enemy,90); near(hunterDamage(game,enemy,null),1);
  const fallback=sandbox('ripple'); fallback.game.player.vx=100; fallback.enemy.hunter!.cooldown=0;
  update(fallback.game,fallback.enemy,1); near(fallback.enemy.hunter!.aimX,591.8);
});

test('Hunter fire history and dodge memory advance with fixed simulation ticks',()=>{
  const {game,enemy}=sandbox('shellback'); enemy.hunter!.cooldown=999;
  stepActors(game,{fire:true,dodge:true,moveX:0,moveY:-1});
  near(game.player.hunterMemory!.fireAgo,0);
  assert.equal(game.player.hunterMemory!.lastDodge!.dy,-1);
  for(let tick=0;tick<30;tick++) stepActors(game,{});
  near(game.player.hunterMemory!.pause,0.5);
  assert.ok(enemy.hunter!.opening>0);
  near(DT,1/60);
});

test('room readout names only the committed Hunter using its response table',()=>{
  const req=request('sustain'),room=planRules(req).rooms[0];
  assert.equal(describeRead(req.profile,req.build,room).hunter,'HUNTER: Shellback - it shrugs off sustained fire; pause to hurt it');
  const plain=structuredClone(room); plain.waves.forEach(wave=>wave.spawns.forEach(spawn=>{spawn.affix=null;}));
  assert.equal(describeRead(req.profile,req.build,plain).hunter,undefined);
});
