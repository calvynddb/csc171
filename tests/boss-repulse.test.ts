import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSS_REPULSE_RADIUS, repulseDamageScale, spawnBoss, updateBoss } from '../src/crawler/bosses.ts';
import { damageEnemy } from '../src/crawler/combat.ts';
import { createGame, DT } from '../src/crawler/simulation.ts';
import { LEGACY_OPTIONS, stripHash } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';

function setup(x=475) {
  const game=createGame(1002);
  game.combatPacingKit=game.liveKit=game.renewedKit=true;
  game.walls=[];
  Object.assign(game.player,{x,y:200,invulnerable:0,hp:100});
  const boss=spawnBoss('keeper',1,2.5);
  Object.assign(boss,{x:400,y:200,phase:'recover',timer:.18});
  game.boss=boss;
  return {game,boss};
}
function advance(g:ReturnType<typeof setup>['game'],n:number) {
  for(let i=0;i<n;i++) {g.tick++; g.time+=DT; updateBoss(g,g.boss!);}
}

test('point-blank burst triggers a 43-tick tell and braces without becoming invulnerable',()=>{
  const {game,boss}=setup();
  damageEnemy(game,boss,boss.maxHp*.12,null);
  advance(game,1);
  const r=boss.repulse!;
  assert.equal(r.phase,'brace');
  assert.equal(r.until-r.since,43);
  assert.equal(game.events.filter(e=>e.type==='bossBrace').length,1);
  assert.equal(repulseDamageScale(game,boss),.65);
  const hp=boss.hp;
  damageEnemy(game,boss,20,null);
  assert.equal(hp-boss.hp,13);
  advance(game,42);
  assert.equal(game.player.hp,100);
  advance(game,1);
  assert.equal(boss.repulse?.phase,'release');
  assert.equal(game.player.hp,85);
  assert.ok(game.player.x>400+BOSS_REPULSE_RADIUS,'pushes away when hit');
  assert.equal(repulseDamageScale(game,boss),1);
  advance(game,54);
  assert.equal(boss.repulse,undefined);
  assert.equal(game.events.filter(e=>e.type==='bossRepulse').length,1);
});

test('backing out, dodging or taking cover before release avoids the shove and damage',()=>{
  for(const escape of ['range','dodge','cover'] as const){
    const {game,boss}=setup();
    damageEnemy(game,boss,boss.maxHp*.12,null); advance(game,1);
    if(escape==='range') game.player.x=535;
    if(escape==='dodge') game.player.dodgeTime=.1;
    if(escape==='cover') game.walls=[{x:430,y:156,w:17,h:88}];
    const at=game.player.x;
    advance(game,43);
    assert.equal(game.player.hp,100,escape);
    assert.equal(game.player.x,at,escape);
    assert.equal(game.events.filter(e=>e.type==='bossRepulse').length,1,escape);
  }
});

test('lingering close triggers without friendly fire and the same boss cannot immediately repeat it',()=>{
  const {game,boss}=setup();
  boss.timer=1.2;
  advance(game,60);
  assert.equal(boss.repulse,undefined);
  advance(game,1);
  assert.equal(boss.repulse?.phase,'brace');
  assert.equal(game.events.filter(e=>e.type==='bossBrace').length,1);
  // Evade without losing proximity for the next attempt.
  game.player.dodgeTime=.1;
  advance(game,97);
  game.player.dodgeTime=0;
  boss.phase='recover'; boss.timer=1.2;
  damageEnemy(game,boss,boss.maxHp*.12,null);
  advance(game,62);
  assert.equal(game.events.filter(e=>e.type==='bossBrace').length,1);
});

test('a long-range burst and legacy play never start the anti-crowding move',()=>{
  for(const old of [false,true]) {
    const {game,boss}=setup(old?475:560);
    if(old) delete game.combatPacingKit;
    damageEnemy(game,boss,boss.maxHp*.20,null); advance(game,1);
    assert.equal(boss.repulse,undefined);
    assert.equal(repulseDamageScale(game,boss),1);
  }
});

test('point-blank burst is not allowed to erase an attack already in progress',()=>{
  const {game,boss}=setup();
  boss.phase='active'; boss.action='hold'; boss.timer=.5;
  damageEnemy(game,boss,boss.maxHp*.12,null); advance(game,1);
  assert.equal(boss.phase,'active');
  assert.equal(boss.repulse,undefined);
});

test('strip-29 opts into pacing, while study and older recordings retain their behavior',()=>{
  const options={...LEGACY_OPTIONS,gated:true,mods:true as const,hookDisk:true as const};
  const live=createStripController(1002,undefined,undefined,{...options,combatPacing:true});
  assert.equal(live.run.game.combatPacingKit,true);
  const fresh=JSON.parse(JSON.stringify(recordStrip(live)));
  assert.equal(stripHash(replayStrip(fresh)),fresh.hash);
  const previous='strip-28+'+SETTINGS.contentVersion;
  assert.throws(()=>replayStrip({...fresh,contentVersion:previous}),/Incompatible combat pacing replay/);
  const old=createStripController(1002,undefined,undefined,options);
  const prev={...recordStrip(old),contentVersion:previous};
  assert.equal(stripHash(replayStrip(prev)),prev.hash);
  const experiment=createStripController(1002,undefined,undefined,{...options,combatPacing:true,experiment:true});
  assert.equal(experiment.run.game.combatPacingKit,undefined);
});

