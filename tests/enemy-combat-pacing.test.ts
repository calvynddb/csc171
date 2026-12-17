import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_AI, attackPressure } from '../src/crawler/enemies.ts';
import { createGame, spawnEnemy, DT } from '../src/crawler/simulation.ts';
import type { Enemy } from '../src/crawler/simulation.ts';
import type { Kind } from '../src/crawler/content.ts';

function arena(paced:boolean) {
  const game=createGame(1001);
  game.room='combat'; game.walls=[]; game.tick=480; game.time=game.tick*DT;
  game.liveKit=game.tacticalKit=game.renewedKit=game.choreographedKit=game.coordinatedKit=true;
  if(paced) game.combatPacingKit=true;
  Object.assign(game.player,{x:400,y:224,angle:0,build:{weapon:'mortar',perks:{},item:null,maxHp:100}});
  return game;
}
function place(game:ReturnType<typeof arena>,kind:Kind,x:number,y:number){
  const e=spawnEnemy(game,{kind,x,y,affix:null});
  e.phase='idle'; e.timer=0; e.scratch=-1;
  return e;
}
function warnings(game:ReturnType<typeof arena>,turns:Enemy[],ticks:number,movePlayer?:(i:number)=>void) {
  const kinds=new Set<string>();
  for(let i=0;i<ticks;i++){
    game.tick++; game.time+=DT; game.events=[];
    movePlayer?.(i);
    for(const e of turns) ENEMY_AI[e.kind].update(game,e);
    for(const e of game.events) if(e.type==='telegraph' && e.tag) kinds.add(e.tag);
  }
  return kinds;
}

test('mixed melee closes out the flank instead of circling the Floodpot player indefinitely',()=>{
  function run(paced:boolean) {
    const g=arena(paced);
    g.player.angle=Math.PI/3;
    const pack=[place(g,'barbel',125,208),place(g,'lamprey',148,224),place(g,'snapjaw',133,262)];
    const alerts=warnings(g,pack,440,i=>{g.player.y=224+36*Math.sin(Math.min(180,i)*.028);});
    return [...alerts].sort();
  }
  assert.deepEqual(run(false),['lamprey'],'reproduces two melee bodies stalling in the old formation');
  assert.deepEqual(run(true),['barbel','lamprey','snapjaw']);
});

test('a shield can screen briefly but commits even when its assigned shooter remains far behind',()=>{
  function run(paced:boolean){
    const g=arena(paced);
    const guard=place(g,'warden',170,224); place(g,'caster',670,224);
    return warnings(g,[guard],180).has('warden');
  }
  assert.equal(run(false),false);
  assert.equal(run(true),true);
});

test('artillery closes the vertical view limit and Bellows attacks without needing player shots',()=>{
  function mortar(paced:boolean){
    const g=arena(paced);
    g.player.y=65;
    return warnings(g,[place(g,'siltMortar',400,335)],145).has('siltMortar');
  }
  function bellows(paced:boolean){
    const g=arena(paced);
    return warnings(g,[place(g,'bellows',504,224)],175).has('bellows');
  }
  assert.equal(mortar(false),false);
  assert.equal(bellows(false),false);
  assert.equal(mortar(true),true);
  assert.equal(bellows(true),true);
});

test('a stale melee waiter outside actual reach does not reserve the ready shooter’s turn',()=>{
  function run(paced:boolean){
    const g=arena(paced);
    const stale=place(g,'barbel',190,224), caster=place(g,'caster',600,224);
    stale.pressureWait=0;
    const cues=warnings(g,[caster],5);
    return {cues,pressure:attackPressure(g).size};
  }
  assert.equal(run(false).cues.has('caster'),false);
  assert.equal(run(true).cues.has('caster'),true);
  assert.equal(run(true).pressure,1);
});


test('a parked frozen telegraph does not lock out enemies in the current room',()=>{
  const g=arena(true);
  const distant=place(g,'barbel',390,180); distant.phase='telegraph';
  g.enemies=[]; g.parked=[distant];
  const caster=place(g,'caster',610,224);
  assert.equal(warnings(g,[caster],6).has('caster'),true);
  assert.equal(attackPressure(g).size,1);
});

test('a ranged flanker gets a clear firing lane and the Acolyte still protects allies',()=>{
  const g=arena(true);
  g.walls=[{x:335,y:185,w:30,h:80}];
  const flanker=place(g,'caster',305,224); flanker.approach='flank';
  assert.ok(warnings(g,[flanker],170).has('caster'));
  const support=arena(true);
  const ally=place(support,'warden',460,224), acolyte=place(support,'acolyte',550,224);
  warnings(support,[acolyte],32);
  assert.ok(Math.abs(acolyte.x-ally.x)<90);
  assert.ok(support.zones.some(zone=>zone.kind==='aura' && zone.x===acolyte.x && zone.y===acolyte.y));
});

