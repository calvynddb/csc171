import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,spawnEnemy,stepActors} from '../src/crawler/simulation.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,ROSTER_CONTENT,DESCENT_CONTENT} from '../src/crawler/stripReplay.ts';

function arena(kind,x=495){
  const game=createGame(1001);
  game.room='combat';game.walls=[];
  game.liveKit=game.tacticalKit=game.renewedKit=game.choreographedKit=game.simpleKit=game.combatPacingKit=true;
  game.rosterRooms={0:{unsafeTurns:{},swarmChildren:0}};
  Object.assign(game.player,{x:365,y:224,build:upgradedBuild('reed')});
  const s={kind,x,y:224,affix:null};
  const e=spawnEnemy(game,s,s,0);
  Object.assign(e,{phase:'idle',timer:0,angle:Math.PI});
  return {game,e};
}

test('Shell Drake honors the first ring then tracks two more releases; Silt Mortar lands one salvo',()=>{
  for(const kind of ['shellDrake','siltMortar']){
    const {game,e}=arena(kind,550);
    const shots=new Map();
    let lock;
    for(let t=0;t<106;t++){
      if(e.phase==='telegraph'&&e.lock<=0)lock??=e.aimY;
      stepActors(game,lock===undefined?{}:{moveY:1});
      for(const p of game.projectiles)if(p.source===kind&&!shots.has(p.id))shots.set(p.id,[t,p.ty]);
    }
    const list=[...shots.values()];
    assert.equal(list.length,3,JSON.stringify(list));
    assert.equal(list[0][1],lock);
    if(kind==='shellDrake'){
      assert.ok(list[1][1]>lock);
      for(let i=1;i<3;i++)assert.ok([15,16].includes(list[i][0]-list[i-1][0]));
    }else assert.equal(new Set(list.map(s=>s[0])).size,1);
  }
});

test('Bellows discharges once with room to exit, then enters recovery; enclosed lanes wait',()=>{
  const {game,e}=arena('bellows',475);
  e.charge=6;
  game.walls=[{x:315,y:174,w:100,h:10},{x:315,y:264,w:100,h:10},{x:315,y:174,w:10,h:100},{x:405,y:174,w:10,h:46},{x:405,y:228,w:10,h:46}];
  stepActors(game);
  assert.equal(e.phase,'idle');
  assert.equal(game.rosterRooms[0].unsafeTurns.bellows,1);
  game.walls=[];
  stepActors(game);
  assert.equal(e.phase,'telegraph');
  let max=0;
  for(let i=0;i<72;i++){stepActors(game,{moveY:i>=35?1:0});max=Math.max(max,game.projectiles.length);}
  assert.equal(max,8);assert.equal(e.charge,0);assert.equal(e.phase,'recover');
});

test('only a ready Snapjaw reacts to an inward dodge, preserving recovery',()=>{
  for(const [moveX,phase,warn] of [[1,'idle',true],[-1,'idle',false],[1,'recover',false]]){
    const {game,e}=arena('snapjaw');
    e.phase=phase;e.timer=phase==='recover'?.5:0;
    stepActors(game,{moveX,dodge:true});
    assert.equal(e.phase==='telegraph',warn);
    if(phase==='recover')assert.equal(e.phase,phase);
  }
});

test('two adjacent swarm parents cannot exceed two live children even with spare slots',()=>{
  const {game,e}=arena('swarmling',520);
  game.tacticalKit=false;
  const s={kind:'swarmling',x:165,y:220,affix:null};
  spawnEnemy(game,s,s,e.homeChunk);
  for(let i=0;i<5;i++)stepActors(game);
  assert.equal(game.enemies.filter(a=>a.scratch<0).length,2);
  assert.equal(game.rosterRooms[0].swarmChildren,2);
});

test('strip-53 and strip-52 reject cross-labeled records and replay independently',()=>{
  for(const safety of [true,false]){
    const c=createStripController(1001,undefined,undefined,{gated:true,living:true,weapon:'reed',nativeRoles:true,plantedScreen:true,...(safety?{rosterSafety:true}:{})});
    for(let i=0;i<50;i++)c.step({moveY:-1});
    const r=JSON.parse(JSON.stringify(recordStrip(c)));
    assert.equal(r.contentVersion,safety?ROSTER_CONTENT:DESCENT_CONTENT);
    assert.equal(!!r.rosterRooms,safety);
    assert.deepEqual(replayStrip(r).game.rosterRooms,r.rosterRooms);
    assert.throws(()=>replayStrip({...r,contentVersion:safety?DESCENT_CONTENT:ROSTER_CONTENT}),/roster replay/);
  }
});

test('flank and re-angle defer against overlapping landings, then use normal attack turns',()=>{
  for(const kind of ['lamprey','harrier']){
    const {game,e}=arena(kind,kind==='lamprey'?430:535);
    e.reinforcementMove={kind:'shiftAngle',nativeRole:true,squad:'native',stage:'move',since:0};
    game.projectiles.push({id:99,owner:'enemy',motion:'lob',source:'siltMortar',x:365,y:224,tx:365,ty:224,
      damage:1,flight:.4,life:.5,radius:80,vx:0,vy:0,hitIds:[]});
    stepActors(game);
    assert.ok(game.rosterRooms[0].unsafeTurns[kind],kind);
    assert.equal(e.phase,'idle');
    game.projectiles=[];
    for(let i=0;i<30&&e.phase==='idle';i++)stepActors(game);
    assert.equal(e.phase,'telegraph',kind);
  }
});
