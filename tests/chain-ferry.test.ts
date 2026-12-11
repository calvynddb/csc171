import test from 'node:test';
import assert from 'node:assert/strict';
import { cancelChainFerry, createChainFerry, paintChainFerryCrest, paintChainFerryGround, stepChainFerry } from '../src/crawler/chainFerry.ts';
import { distance, collides } from '../src/crawler/geometry.ts';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';

function fixture(){
  const game=createGame(1001);
  game.room='combat';game.tick=480;game.walls=[];
  Object.assign(game.player,{x:400,y:320,maxHp:100,hp:100});
  const made=createChainFerry(game,{x:145,y:140});
  assert(made,'open room should produce a rail');
  const enemy=spawnEnemy(game,{kind:'lamprey',x:145,y:140,affix:null});
  enemy.phase='idle';enemy.timer=0;enemy.chainFerry=made;
  const step=(allow=true)=>{
    game.tick++;game.events=[];
    return stepChainFerry(game,enemy,()=>allow);
  };
  return {game,enemy,rail:made,step};
}

test('Chain Ferry takes a shared turn, rings, follows a fixed rail and docks without damage',()=>{
  const {game,enemy,rail,step}=fixture();
  const from={...rail.from},to={...rail.to};
  for(let i=0;i<10;i++)step(false);
  assert.equal(rail.warnTick,undefined);
  step();
  assert(game.events.some(e=>e.type==='telegraph'&&e.tag==='chainFerry'));
  assert.equal(rail.stage,'windup');
  for(let i=0;i<39;i++)step();
  assert.equal(distance(enemy,from),0);
  step();
  assert.equal(rail.stage,'crossing');assert.equal(enemy.phase,'active');
  let old={x:enemy.x,y:enemy.y};
  for(let i=0;i<60;i++){
    step();
    assert(distance(old,enemy)<5);
    assert(!collides(enemy,14,game.walls,game.arena));
    old={x:enemy.x,y:enemy.y};
  }
  assert(distance(enemy,to)<.01);
  assert.equal(enemy.phase,'recover');assert.equal(rail.landedTick,rail.recoverTick);
  assert.equal(game.player.hp,100);assert.equal(game.projectiles.length,0);
  for(let i=0;i<38;i++)step();
  assert.equal(rail.stage,'done');assert.equal(enemy.phase,'idle');
  assert.equal(step(),false);
});

test('added cover, a landing occupant, and a windup hit cancel the landing without a teleport',()=>{
  for(const mode of ['wall','occupant','hit','stun']){
    const {game,enemy,rail,step}=fixture(),from={...rail.from};
    step();
    if(mode==='wall')game.walls=[{x:rail.to.x-7,y:rail.to.y-7,w:14,h:14}];
    else if(mode==='occupant')Object.assign(game.player,rail.to);
    else if(mode==='hit')enemy.hp--;
    else cancelChainFerry(game,enemy);
    for(let i=0;i<40;i++)step();
    assert.notEqual(rail.interruptedTick,undefined,mode);
    assert.equal(rail.releaseTick,undefined,mode);
    assert.equal(distance(enemy,from),0,mode);
  }
});

test('an obstructed original bank has no safe rail',()=>{
  const {game}=fixture();
  game.walls=[{x:190,y:20,w:45,h:400}];
  assert.equal(createChainFerry(game,{x:145,y:140}),undefined);
});

test('the pixel-art cues paint the ground rail and carriage only for a variant',()=>{
  const {game,enemy,step}=fixture();
  let rects=0;
  const c={save(){},restore(){},fillRect(){rects++},fillStyle:''} as unknown as CanvasRenderingContext2D;
  paintChainFerryGround(c,enemy,game.tick);
  assert.equal(rects,0);
  step();
  paintChainFerryGround(c,enemy,game.tick);
  assert(rects>30);
  const ground=rects;
  paintChainFerryCrest(c,enemy,enemy.x,enemy.y,game.tick);
  assert(rects>ground+5);
});
