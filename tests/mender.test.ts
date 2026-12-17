import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceProjectiles } from '../src/crawler/combat.ts';
import { ENEMY_AI, MENDER_HEAL_RADIUS } from '../src/crawler/enemies.ts';
import { createGame, spawnEnemy, DT } from '../src/crawler/simulation.ts';
import type { Affix, Kind } from '../src/crawler/content.ts';

function arena(enabled=true){
  const g=createGame(1001); g.room='combat'; g.walls=[]; g.cheats.invulnerable=true;
  g.liveKit=g.renewedKit=g.tacticalKit=g.choreographedKit=true;
  if(enabled) g.simpleKit=true;
  Object.assign(g.player,{x:375,y:220});
  return g;
}
function at(g:ReturnType<typeof arena>,kind:Kind,x:number,y:number,chunk=0){
  const actor=spawnEnemy(g,{kind,affix:null as Affix|null,x,y},{x,y},chunk);
  actor.phase='idle'; actor.timer=0;
  return actor;
}
const run=(g:ReturnType<typeof arena>,mender:ReturnType<typeof at>,ticks=1)=>{
  const effects:typeof g.events=[];
  for(let i=0;i<ticks;i++){
    g.tick++;g.time+=DT;g.events=[];
    ENEMY_AI.mender.update(g,mender);
    advanceProjectiles(g);
    effects.push(...g.events);
  }
  return effects;
};

test('Mender telegraphs a fixed local ring, heals an injured ally only on release, and does not heal itself',()=>{
  const g=arena(), mender=at(g,'mender',540,220);
  const friend=at(g,'warden',500,245), second=at(g,'snapjaw',533,277);
  const distant=at(g,'warden',540+MENDER_HEAL_RADIUS+5,220);
  const nextRoom=at(g,'warden',508,193,1), otherMender=at(g,'mender',559,237);
  for(const e of [friend,second,distant,nextRoom,otherMender,mender]) e.hp-=9;
  const cues=run(g,mender);
  assert.equal(mender.phase,'telegraph'); assert.equal(mender.action,'mend');
  assert.equal(mender.aimX,540); assert.equal(mender.aimY,220);
  assert.equal(friend.hp,friend.maxHp-9);
  assert.ok(cues.some(e=>e.type==='telegraph'&&e.tag==='mender'));
  const heals=run(g,mender,70).filter(e=>e.type==='menderHeal');
  assert.equal(friend.hp,friend.maxHp); assert.equal(second.hp,second.maxHp);
  assert.equal(mender.hp,mender.maxHp-9); assert.equal(otherMender.hp,otherMender.maxHp-9);
  assert.equal(distant.hp,distant.maxHp-9); assert.equal(nextRoom.hp,nextRoom.maxHp-9);
  assert.deepEqual(heals.map(e=>[e.x,e.y,e.fromX,e.fromY,e.amount]),[[533,277,540,220,9],[500,245,540,220,9]]);
});
test('Mender follows injured allies into range, then stops after two casts and returns to attacking',()=>{
  const g=arena(), mender=at(g,'mender',610,220);
  const friend=at(g,'warden',475,220); friend.maxHp=200; friend.hp=40;
  const first=run(g,mender,135);
  assert.ok(mender.x<610); assert.ok(first.some(e=>e.type==='menderHeal'));
  const later=run(g,mender,900);
  assert.equal(mender.scratch,2);
  assert.equal(later.filter(e=>e.type==='menderHeal').length,1);
  assert.equal(friend.hp,80);
  assert.ok(later.some(e=>e.type==='shot'&&e.tag==='enemy'));
});
test('player can interrupt by moving an ally outside the announced ring or putting cover in the pulse path',()=>{
  for(const cover of [false,true]) {
    const g=arena(), mender=at(g,'mender',530,220), friend=at(g,'warden',580,220);
    friend.hp-=30;
    run(g,mender);
    assert.equal(mender.action,'mend');
    if(cover) g.walls.push({x:547,y:195,w:14,h:50});
    else friend.x=720;
    const before=friend.hp;
    const events=run(g,mender,70);
    assert.equal(friend.hp,before); assert.equal(events.some(e=>e.type==='menderHeal'),false);
  }
});
test('an isolated Mender has a visible backup attack and previous mode offers no Mender behavior',()=>{
  const g=arena(), mender=at(g,'mender',535,220);
  const cues=run(g,mender,75);
  assert.ok(cues.some(e=>e.type==='telegraph'&&e.tag==='mender'));
  assert.ok(cues.some(e=>e.type==='shot'&&e.tag==='enemy'));
  assert.ok(!cues.some(e=>e.type==='menderHeal'));
  const old=arena(false), inert=at(old,'mender',535,220);
  assert.equal(run(old,inert,75).length,0);
});

