import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnBoss, updateBoss } from '../src/crawler/bosses.ts';
import { procession, takeSteps } from '../src/crawler/bossFootwork.ts';
import { CHAMBER_WALLS, createGame, DT } from '../src/crawler/simulation.ts';
import { forgePathChoices, forgeUltimate, installForgePicks } from '../src/crawler/forgePath.ts';
import { forgeForms, forgeTunes } from '../src/crawler/relicCatalog.ts';
import type { Build } from '../src/crawler/content.ts';

for(const weapon of ['echo','reed','fan','lance','mortar','chakram'] as const) {
  for(const branch of [0,1] as const) test(weapon+' three visits, branch '+branch,()=>{
    const build:Build={weapon,perks:{},item:null,maxHp:100};
    const choices=()=>forgePathChoices(weapon,build,true,true);
    const pick=(a:number,b:number)=>installForgePicks(weapon,build,[choices()[a].id,choices()[b].id],true,true);
    assert.equal(choices()[0].name,'Hunter Hook');
    assert.ok(pick(0,2));
    assert.equal(forgePathChoices(weapon,build,true).length,0);
    assert.equal(pick(0,4),undefined);
    assert.ok(pick(branch*4,branch*4+1));
    assert.equal(build.forgeForm,forgeForms(weapon)[branch].id);
    assert.equal(build.forgeTune,undefined);
    assert.ok(pick(1,2));
    assert.equal(build.forgeTune,forgeTunes(weapon)[branch].id);
    assert.equal(build.forgePath?.effects?.length,6);
    assert.ok(forgeUltimate(build));
    assert.equal(choices().length,0);
  });
}

test('wounded bosses cover ground faster and finish their steps sooner',()=>{
  const travel=(fraction:number)=>{
    const g=createGame(1002);
    g.walls=[];
    Object.assign(g.player,{x:400,y:380});
    const b=spawnBoss('keeper',1,1);
    b.hp=b.maxHp*fraction;
    const feet={top:0,ticks:0,walking:false};
    const {x,y}=b;
    takeSteps(g,b,feet,DT);
    const step=Math.hypot(b.x-x,b.y-y);
    while(feet.ticks<100&&!takeSteps(g,b,feet,DT)){}
    return {step,ticks:feet.ticks};
  };
  const full=travel(1),half=travel(.5),low=travel(.1);
  assert.ok(Math.abs(half.step/full.step-1.25)<1e-6);
  assert.ok(Math.abs(low.step/full.step-1.45)<1e-6);
  assert.ok(low.ticks<half.ticks&&half.ticks<full.ticks);
});

const signatures={keeper:['pulse','toll','quake'],sluiceRegent:['sweep','ringIn','charge'],
  floodSmith:['flood','slam','volley'],matron:['summon','spit','riptide'],choir:['canon','chord']};
for(const key of procession) test(key+' walks between commitments and uses its own attacks',()=>{
  const game=createGame(1002);
  game.rushOn=true;
  game.keeperNavigation=true;
  game.keeperEscape=true;
  game.keeperAreas=true;
  game.keeperToll=true;
  game.walls=CHAMBER_WALLS;
  Object.assign(game.player,{x:400,y:330,hp:999,invulnerable:0});
  const variant=key==='sluiceRegent'||key==='floodSmith'?key:undefined;
  const b=game.boss=spawnBoss(key==='choir'?'choir':key==='matron'||key==='floodSmith'?'matron':'keeper',1,1,variant);
  b.feet={top:0,ticks:0,walking:false};
  const actions=new Set<string>();
  let walks=0;
  for(let tick=1;tick<=1800;tick++) {
    game.tick=tick;
    game.time+=DT;
    const decisions=b.decisions;
    if(tick===850)b.hp=b.maxHp*.34;
    updateBoss(game,b);
    if(b.feet.walking)walks++;
    if(b.decisions!==decisions) {
      assert.ok(walks>20,key+' walked '+walks);
      assert.ok(signatures[key].includes(b.action));
      actions.add(b.action);
      walks=0;
    }
  }
  assert.ok(b.decisions>=4&&actions.size>=2,key+' '+b.decisions+' '+[...actions]);
});
