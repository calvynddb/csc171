import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnBoss,updateBoss } from '../src/crawler/bosses.ts';
import { collides } from '../src/crawler/geometry.ts';
import { CHAMBER_WALLS,createGame,DT } from '../src/crawler/simulation.ts';

function setup(x:number,enabled=true) {
  const game=createGame(1002);
  game.rushOn=true;
  if(enabled) game.keeperNavigation=true;
  game.walls=CHAMBER_WALLS;
  game.bossPolicy='script';
  Object.assign(game.player,{x,y:330,hp:100,invulnerable:0});
  const boss=spawnBoss('keeper',1);
  Object.assign(boss,{x,y:132,timer:.8,cooldowns:{pulse:20,shield:20}});
  game.boss=boss;
  return {game,boss};
}

test('the Keeper finds a charge lane around either real Bell Chamber pillar without clipping it',()=>{
  for(const x of [272,528]) {
    const {game,boss}=setup(x);
    let dash=false, lateral=0;
    for(let i=0;i<540;i++) {
      game.tick++;game.time+=DT;updateBoss(game,boss);
      assert.equal(collides(boss,25,game.walls),false,'never enter a chamber pillar');
      lateral=Math.max(lateral,Math.abs(boss.x-x));
      if(boss.phase==='active'&&boss.action==='charge')dash=true;
      if(dash&&game.player.hp<100)break;
    }
    assert.ok(lateral>40,'steps around the pillar rather than charging into it');
    assert.ok(dash,'resumes dashing through a clear lane');
    assert.ok(game.player.hp<100,'dash can reach a stationary player');
  }
});

test('an already-committed Keeper charge stays straight and the pillar shields the player',()=>{
  const {game,boss}=setup(400);
  boss.timer=0;
  game.player.y=275;
  game.tick++;updateBoss(game,boss);
  assert.equal(boss.action,'charge');
  // The target ducks behind the right pillar during the windup.
  Object.assign(game.player,{x:528,y:245});
  for(let i=0;i<85;i++) {
    game.tick++;updateBoss(game,boss);
    if(boss.phase==='recover')break;
  }
  assert.equal(boss.phase,'recover');
  assert.equal(boss.x,400,'the committed warning cannot bend through cover');
  assert.equal(game.player.hp,100);
});

test('legacy Keeper stays on its original movement path',()=>{
  const {game,boss}=setup(528,false);
  for(let i=0;i<180;i++){game.tick++;updateBoss(game,boss);}
  assert.equal(boss.x,528);
  assert.ok(boss.y<=133.001);
});
