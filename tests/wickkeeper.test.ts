import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, spawnEnemy } from '../src/crawler/simulation.ts';
import { cancelWickkeeper, createWickkeeper, paintWickkeeper, stepWickkeeper } from '../src/crawler/wickkeeper.ts';
import { addZone } from '../src/crawler/combat.ts';

function fixture(){
  const game=createGame(1001);
  game.liveKit=true;game.walls=[];
  Object.assign(game.player,{x:585,y:210});
  const keeper=spawnEnemy(game,{kind:'caster',x:210,y:188,affix:null});
  const ally=spawnEnemy(game,{kind:'lamprey',x:380,y:220,affix:null});
  for(const e of [keeper,ally]){e.phase='idle';e.timer=0;e.homeChunk=3;}
  ally.reinforcementMove={kind:'flankFar',stage:'pending',since:game.tick,targetX:485,targetY:245};
  const state=keeper.wickkeeper=createWickkeeper(game,keeper,ally.id)!;
  assert.ok(state);
  return {game,keeper,ally,state};
}

test('Wickkeeper marks the real partner route without using a slot, buffing the partner, or dealing damage',()=>{
  const {game,keeper,ally,state}=fixture();
  const before=structuredClone(ally);
  let slots=0;
  const gate=()=>{slots++;return false;};
  assert.equal(stepWickkeeper(game,keeper,gate),true);
  assert.equal(keeper.phase,'idle');
  assert.equal(state.stage,'windup');
  assert.equal(slots,0);
  assert.deepEqual(state.signalAt,{x:485,y:245});
  assert.equal(game.events.at(-1)?.tag,'wickkeeper');
  const hp=game.player.hp;
  game.tick=state.until;
  assert.equal(stepWickkeeper(game,keeper,gate),true);
  assert.equal(state.signalTick,game.tick);
  assert.equal(keeper.phase,'recover');
  assert.equal(game.zones.length,0);
  assert.equal(game.projectiles.length,0);
  assert.equal(game.player.hp,hp);
  assert.equal(slots,0);
  assert.deepEqual(ally,before);
  game.tick=state.until;
  assert.equal(stepWickkeeper(game,keeper,gate),true);
  assert.equal(state.stage,'done');
  assert.equal(stepWickkeeper(game,keeper,gate),false);
});

test('interrupting the raised lantern yields recovery and no release',()=>{
  const {game,keeper,state}=fixture();
  stepWickkeeper(game,keeper,()=>true);
  game.tick++;
  keeper.hp--;
  assert.equal(stepWickkeeper(game,keeper,()=>true),true);
  assert.equal(state.abortTick,game.tick);
  assert.equal(state.reason,'interrupted');
  assert.equal(state.signalTick,undefined);
  assert.equal(keeper.phase,'recover');
  assert.equal(state.signalAt,undefined);
  game.tick=state.until;
  stepWickkeeper(game,keeper,()=>true);
  assert.equal(state.stage,'cancelled');
});

test('ally loss, lethal interruption, or the depth deadline cannot give a false signal',()=>{
  {
    const {game,keeper,ally,state}=fixture();
    ally.hp=0;
    assert.equal(stepWickkeeper(game,keeper,()=>true),false);
    assert.equal(state.reason,'allyLost');
    assert.equal(state.signalTick,undefined);
  }
  {
    const {game,keeper,state}=fixture();
    stepWickkeeper(game,keeper,()=>true);
    keeper.hp=0;
    cancelWickkeeper(game,keeper);
    assert.equal(state.stage,'cancelled');
    assert.equal(state.abortTick,game.tick);
  }
  {
    const {game,keeper,state}=fixture();
    game.tick=state.deadline;
    assert.equal(stepWickkeeper(game,keeper,()=>true),false);
    assert.equal(state.reason,'expired');
  }
});

test('blocked, distant, or cross-room allies are rejected, and a new hazard cancels a locked route',()=>{
  const {game,keeper,ally,state}=fixture();
  assert.equal(createWickkeeper(game,keeper,123456),undefined);
  assert.equal(createWickkeeper(game,{x:80,y:100},ally.id),undefined);
  assert.equal(createWickkeeper(game,{x:360,y:-25},ally.id),undefined);
  game.walls=[{x:295,y:120,w:24,h:180}];
  assert.equal(createWickkeeper(game,keeper,ally.id),undefined);
  game.walls=[];
  stepWickkeeper(game,keeper,()=>true);
  addZone(game,{kind:'flood',owner:'enemy',x:430,y:235,r:26,life:2,maxLife:2,armIn:0,dps:1,slow:0,blocksSight:false});
  game.tick=state.until;
  stepWickkeeper(game,keeper,()=>true);
  assert.equal(state.reason,'blocked');
  assert.equal(state.signalTick,undefined);
});

test('the sprite overlay draws a coherent lantern and route without mutating gameplay',()=>{
  const {game,keeper}=fixture();
  stepWickkeeper(game,keeper,()=>true);
  const before=JSON.stringify(keeper);
  const draw:Array<{color:string;x:number;y:number;w:number;h:number}>=[];
  const ctx={fillStyle:'',save(){},restore(){},fillRect(x:number,y:number,w:number,h:number){draw.push({color:this.fillStyle,x,y,w,h});}};
  paintWickkeeper(ctx as unknown as CanvasRenderingContext2D,game,keeper,true);
  assert.ok(draw.some(p=>p.x<250&&p.color==='#fff5ad'));
  assert.ok(draw.some(p=>p.x>=440&&p.color==='#f7d790'));
  assert.equal(JSON.stringify(keeper),before);
});
