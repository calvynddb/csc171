import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, PLAYER_SPRINT_SPEED, PLAYER_WALK_SPEED, stepActors, stateHash } from '../src/crawler/simulation.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { stripHash } from '../src/crawler/strip.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';

const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected);

test('sprint is normalized locomotion; it cannot start a dodge or become invulnerability',()=>{
  const walking=createGame(), sprinting=createGame(), stationary=createGame();
  stepActors(walking,{moveX:1,moveY:1});
  stepActors(sprinting,{moveX:1,moveY:1,sprint:true},true);
  stepActors(stationary,{sprint:true},true);
  near(Math.hypot(walking.player.vx,walking.player.vy),PLAYER_WALK_SPEED);
  near(Math.hypot(sprinting.player.vx,sprinting.player.vy),PLAYER_SPRINT_SPEED);
  near(Math.hypot(stationary.player.vx,stationary.player.vy),0);
  assert.equal(sprinting.player.invulnerable,0);
  assert.equal(sprinting.player.dodgeCooldown,0);
  const dodging=createGame(), sprintDodging=createGame();
  stepActors(dodging,{dodge:true,moveX:1},true);
  stepActors(sprintDodging,{dodge:true,moveX:1,sprint:true},true);
  assert.equal(stateHash(sprintDodging),stateHash(dodging));
});

test('sprint stays out of experiment and legacy inputs; new recordings replay it exactly',()=>{
  const options={tide:false,living:false,memory:null,gated:true,mods:true} as const;
  const make=(experiment?:true)=>createStripController(1001,undefined,undefined,{...options,experiment});
  const live=make(), experiment=make(true), unsprinted=make();
  for(let i=0;i<12;i++) {
    live.step({moveY:-1,sprint:true,fire:true});
    experiment.step({moveY:-1,sprint:true,fire:true});
    unsprinted.step({moveY:-1,fire:true});
  }
  const plain=createGame(), room=createGame();
  stepActors(plain,{moveX:1}); stepActors(room,{moveX:1,sprint:true});
  assert.equal(stateHash(room),stateHash(plain));
  near(-experiment.run.game.player.vy,PLAYER_WALK_SPEED);
  assert.equal(live.run.game.player.shots,unsprinted.run.game.player.shots);
  assert.equal(live.run.game.player.shotCooldown,unsprinted.run.game.player.shotCooldown);
  assert.ok(live.run.game.player.y<unsprinted.run.game.player.y);
  const current=JSON.parse(JSON.stringify(recordStrip(live)));
  assert.equal(current.contentVersion,STRIP_CONTENT);
  assert.equal(current.inputs[0].sprint,true);
  assert.equal(stripHash(replayStrip(current)),stripHash(live.run));
  const legacy=recordStrip(unsprinted);
  legacy.contentVersion='strip-26+'+SETTINGS.contentVersion;
  legacy.inputs=legacy.inputs.map(input=>({...input,sprint:true}));
  assert.equal(stripHash(replayStrip(legacy)),stripHash(unsprinted.run));
});

