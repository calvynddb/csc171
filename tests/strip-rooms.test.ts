import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, DT, PLAYER_RADIUS } from '../src/crawler/simulation.ts';
import { advanceStraight, floodGeometry, spawnBoss, summonPads, updateBoss } from '../src/crawler/bosses.ts';
import { trapHit, trapState } from '../src/crawler/traps.ts';
import type { Trap } from '../src/crawler/traps.ts';
import type { RoomPlan, StretchPlan } from '../src/crawler/planner.ts';
import { dressRoom } from '../src/crawler/rooms.ts';
import { buildStripArena, commitChunk, createStrip, stepStrip, stepTide, stripHash, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import type { StripCommit, StripOptions } from '../src/crawler/strip.ts';
import { shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

const base:RoomPlan={shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
const fixture=(plan:RoomPlan=base):StretchPlan=>({key:'fixture',depth:1,revision:0,rooms:[plan,plan,plan],offers:[{type:'heart'},{type:'heart'},{type:'heart'}],energy:0,proposals:0,legalProposals:0,fallback:false});
const options:StripOptions={...LEGACY_OPTIONS,gated:true};
const commits=(plan=base):StripCommit[]=>[0,1,2].map(index=>({index,key:'c'+index,plan}));

test('room dressing is seeded, leaves the opening and landmarks bare, and skips experiment plans',()=>{
  const first=dressRoom(base,3,171);
  assert.deepEqual(first,dressRoom(base,3,171));
  assert.equal(dressRoom(base,0,171),base);
  assert.equal(dressRoom(base,1,171),base);
  for(const index of [2,5,9,12,15,19]) assert.equal(dressRoom(base,index,171),base,`landmark ${index}`);
  const request={seed:171,runId:1,revision:3,depth:1,build:{weapon:'echo' as const,perks:{},item:null,maxHp:100},profile:{} as never,
    frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2 as const,experiment:true};
  const experiment=shapeStripCommit(3,fixture(),request,true,null,false).plan;
  assert.equal(experiment.theme,undefined);
  assert.equal(experiment.traps,undefined);
  assert.equal(experiment.quirk,undefined);
  assert.ok(first.theme);
});

function bounds(trap:Trap) {
  if(trap.kind==='jet') { const x=trap.side==='west'?24+PLAYER_RADIUS:trap.x-STRIP_SETTINGS.traps.jet.length;
    const end=trap.side==='west'?trap.x+STRIP_SETTINGS.traps.jet.length+PLAYER_RADIUS:800-24-PLAYER_RADIUS;
    return {x,y:trap.y-STRIP_SETTINGS.traps.jet.width/2-PLAYER_RADIUS,w:end-x,h:STRIP_SETTINGS.traps.jet.width+2*PLAYER_RADIUS}; }
  if(trap.kind==='steam') return {x:trap.x-STRIP_SETTINGS.traps.steam.radius-PLAYER_RADIUS,y:trap.y-STRIP_SETTINGS.traps.steam.radius-PLAYER_RADIUS,w:2*(STRIP_SETTINGS.traps.steam.radius+PLAYER_RADIUS),h:2*(STRIP_SETTINGS.traps.steam.radius+PLAYER_RADIUS)};
  if(trap.kind==='clapper') { const r=STRIP_SETTINGS.traps.clapper.arm+STRIP_SETTINGS.traps.clapper.width/2+PLAYER_RADIUS; return {x:trap.x-r,y:trap.y-r,w:2*r,h:2*r}; }
  const size=(trap.kind==='spikes'?STRIP_SETTINGS.traps.spikes.size:STRIP_SETTINGS.traps.crumble.size)+2*PLAYER_RADIUS;
  return {x:trap.x-size/2,y:trap.y-size/2,w:size,h:size};
}
function pointRectDistance(point:{x:number;y:number},rect:{x:number;y:number;w:number;h:number}) {
  const dx=Math.max(rect.x-point.x,0,point.x-rect.x-rect.w),dy=Math.max(rect.y-point.y,0,point.y-rect.y-rect.h);
  return Math.hypot(dx,dy);
}

test('trap placement stays clear of room routes and each active trap leaves at least half the floor safe',()=>{
  const occupied:RoomPlan={...base,walls:[{x:360,y:210,w:80,h:32}],waves:[{trigger:'entry',at:0,
    spawns:[{x:208,y:180,kind:'siltMortar',affix:null}],altPads:[{x:592,y:180}]}]};
  const reserved=[{x:400,y:386},{x:400,y:42},...[0,448].flatMap(y=>[352,400,448].map(x=>({x,y}))),{x:208,y:180},{x:592,y:180}];
  const jambs=[{x:-40,y:-40,w:64,h:528},{x:776,y:-40,w:64,h:528},{x:-40,y:-40,w:392,h:64},{x:448,y:-40,w:392,h:64},
    {x:-40,y:424,w:392,h:64},{x:448,y:424,w:392,h:64},...occupied.walls];
  for(let seed=0;seed<200;seed++) {
    const room=dressRoom(occupied,3,seed);
    for(const trap of room.traps??[]) {
      const rect=bounds(trap);
      for(const point of reserved) {
        const clearance=trap.kind==='clapper'?Math.hypot(point.x-trap.x,point.y-trap.y)-STRIP_SETTINGS.traps.clapper.arm-STRIP_SETTINGS.traps.clapper.width/2-PLAYER_RADIUS:
          pointRectDistance(point,rect);
        assert.ok(clearance>=80,`seed ${seed} ${trap.kind} route clearance`);
      }
      const overlaps=(wall:{x:number;y:number;w:number;h:number})=>trap.kind==='clapper'?
        pointRectDistance(trap,wall)<STRIP_SETTINGS.traps.clapper.arm+STRIP_SETTINGS.traps.clapper.width/2+PLAYER_RADIUS:
        rect.x<wall.x+wall.w&&rect.x+rect.w>wall.x&&rect.y<wall.y+wall.h&&rect.y+rect.h>wall.y;
      assert.ok(!jambs.some(overlaps),`seed ${seed} solid overlap`);
      const activeTick=trap.kind==='clapper'?0:trap.kind==='crumble'?Math.ceil(STRIP_SETTINGS.traps.crumble.crack/DT)+1:
        Array.from({length:1000},(_,tick)=>tick).find(tick=>trapState(trap,tick)==='active')!;
      let safe=0,total=0;
      for(let y=8;y<448;y+=16) for(let x=8;x<800;x+=16) {
        total++;
        if(!trapHit(trap,{x,y},activeTick,trap.kind==='crumble'?0:undefined)) safe++;
      }
      assert.ok(safe/total>=0.5,`seed ${seed} ${trap.kind}: ${safe}/${total}`);
    }
  }
  const kinds=new Set<string>();
  for(let seed=0;seed<1000&&kinds.size<5;seed++) for(const trap of dressRoom(base,3,seed).traps??[]) kinds.add(trap.kind);
  assert.deepEqual([...kinds].sort(),['clapper','crumble','jet','spikes','steam']);
});

test('live trap hits respect dodge and leave adaptation damage unchanged',()=>{
  const trap:Trap={kind:'spikes',x:400,y:300,phase:49};
  const plan={...base,traps:[trap],waves:[{trigger:'entry' as const,at:0,spawns:[{x:100,y:100,kind:'siltMortar' as const,affix:null}],altPads:[{x:100,y:100}]}]};
  const run=createStrip(171,commits(plan),options);
  Object.assign(run.game.player,{x:400,y:300,invulnerable:0,dodgeTime:0,hp:100});
  const before=run.game.player.hp;
  const healing=run.game.healing;
  const measured=run.game.live.damageTaken;
  stepStrip(run,{});
  assert.equal(run.game.player.hp,before+(run.game.healing-healing)-8);
  assert.equal(run.game.grossDamage,8);
  assert.equal(run.game.live.damageTaken,measured);

  const dodging=createStrip(171,commits(plan),options);
  Object.assign(dodging.game.player,{x:400,y:300,invulnerable:0,dodgeTime:0.2,hp:100});
  const dodgeBefore=dodging.game.player.hp;
  const dodgeHealing=dodging.game.healing;
  stepStrip(dodging,{});
  assert.equal(dodging.game.player.hp,dodgeBefore+dodging.game.healing-dodgeHealing);
  assert.equal(dodging.game.live.damageTaken,0);
});

test('identical dressed live runs keep the same strip hash',()=>{
  const plan=dressRoom(base,3,818);
  const initial=commits(plan),a=createStrip(818,initial,options),b=createStrip(818,initial,options);
  for(let tick=0;tick<120;tick++) {
    const input={moveX:tick%2?1:-1,moveY:tick%3?0:1};
    stepStrip(a,input); stepStrip(b,input);
  }
  assert.equal(stripHash(a),stripHash(b));
});

test('low tide quirk halves only the tide advance rate',()=>{
  const state={y:300,contact:0},input={playerY:0,hp:100,time:10,dt:1,paused:false,startY:300};
  const normal=stepTide(state,input),slow=stepTide(state,input,0.5);
  assert.equal(300-slow.y,(300-normal.y)/2);
  assert.equal(slow.drain,normal.drain);
});

test('high-index matron lanes and summon pads use the boss room world offset',()=>{
  const index=9,offset=448*index,game=createGame(171);
  game.rushOn=true; game.liveKit=true;
  const boss=spawnBoss('matron',2); Object.assign(boss,{y:132-offset});
  Object.assign(game.player,{x:400,y:386-offset});
  const lanes=floodGeometry(boss,game.player,[],offset);
  assert.ok(lanes.every(lane=>lane.y>=-offset&&lane.y+lane.h<=448-offset));
  const pads=summonPads(game,true,offset);
  assert.ok(pads.length>0);
  assert.ok(pads.every(pad=>pad.y>=-offset&&pad.y<448-offset),JSON.stringify(pads));
  assert.ok(floodGeometry(boss,{x:400,y:386}).every(lane=>lane.y>=0&&lane.y+lane.h<=448),
    'omitted strip offset retains room and historical replay geometry');
});

test('live matron flood and summons land in a high-index boss room',()=>{
  const run=createStrip(171,commits(),options),index=9,offset=448*index;
  for(let chunk=3;chunk<=index;chunk++) commitChunk(run,{index:chunk,key:'high-'+chunk,plan:base,...(chunk===index?{landmark:'bell' as const}:{})});
  Object.assign(run.game.player,{x:400,y:386-offset});
  const boss=spawnBoss('matron',2); Object.assign(boss,{x:400,y:132-offset,aimX:400,aimY:386-offset});
  run.game.boss=boss;
  run.game.onBossDecision=(_snapshot,decision)=>{ decision.action='flood'; };
  boss.timer=0; updateBoss(run.game,boss);
  const lanes=run.game.zones.filter(zone=>zone.kind==='flood');
  assert.equal(lanes.length,2);
  assert.ok(lanes.every(zone=>zone.y>-offset&&zone.y<448-offset),JSON.stringify(lanes));

  run.game.zones=[]; boss.phase='recover'; boss.timer=0;
  run.game.onBossDecision=(_snapshot,decision)=>{ decision.action='summon'; };
  updateBoss(run.game,boss);
  const marks=run.game.zones.filter(zone=>zone.kind==='mark');
  assert.ok(marks.length>0);
  assert.ok(marks.every(zone=>zone.y>-offset&&zone.y<448-offset),JSON.stringify(marks));
  boss.phase='telegraph'; boss.timer=0; updateBoss(run.game,boss);
  assert.ok(run.game.enemies.length>0);
  assert.ok(run.game.enemies.every(enemy=>enemy.y>-offset&&enemy.y<448-offset),JSON.stringify(run.game.enemies));
});

test('live boss movement uses the strip perimeter at a high room index',()=>{
  const chunks=Array.from({length:10},(_,index)=>({index,plan:base,entered:false,encounterTicks:0,cursors:[],activated:[],gateOpen:true}));
  const arena=buildStripArena(chunks,true),boss={x:60,y:-9*448+200};
  advanceStraight(boss,Math.PI,1000,arena.solids,arena.perimeter);
  assert.ok(boss.x>=49,`boss crossed the high-index side boundary: ${boss.x}`);
});
