import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrip, roomPoint, stepStrip, stripHash } from '../src/crawler/strip.ts';
import type { StripCommit, StripOptions } from '../src/crawler/strip.ts';
import type { RoomPlan, Spawn } from '../src/crawler/planner.ts';
import { attackPressure, screenAssignments } from '../src/crawler/enemies.ts';
import { replayStrip, STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { SETTINGS, STRIP_SETTINGS, stripFightDepth } from '../src/crawler/difficulty.ts';
import { spawnEnemy } from '../src/crawler/simulation.ts';
import { counterShare, hasOpening, hillClimb, legalRoom, planRules, planStretch, stageStripWaves, stretchEnergy, stretchProblem } from '../src/crawler/planner.ts';
import type { PlanRequest } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { createStripController, shapeStripCommit } from '../src/crawler/stripPlanning.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { validateStripLayout } from '../src/crawler/stripLayouts.ts';

const options:StripOptions={gated:true,tide:false,living:false,memory:null,weapon:'reed'};
function commits(spawns:Spawn[]):StripCommit[] {
  const room:RoomPlan={shell:'court',cover:0,walls:[],waves:[{trigger:'entry',at:0,spawns,altPads:[{x:100,y:100},{x:700,y:100}]}],
    budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.1,score:0,fallback:false};
  return [0,1,2].map(index=>({index,key:'test',plan:index===0?room:{...room,waves:[]}}));
}
function arena(spawns:Spawn[]) {
  const run=createStrip(1001,commits(spawns),options);
  run.game.cheats.invulnerable=true;
  Object.assign(run.game.player,{x:400,y:260});
  for (const [index,enemy] of run.game.enemies.entries()) {
    delete enemy.entry;
    Object.assign(enemy,spawns[index],{phase:'idle',timer:0,hp:1e6,maxHp:1e6});
  }
  return run;
}

test('shields take distinct visible firing lanes and skip shooters in other rooms',()=>{
  const run=arena([
    {x:300,y:172,kind:'warden',affix:null},{x:500,y:172,kind:'mirrorCrab',affix:null},
    {x:150,y:110,kind:'caster',affix:null},{x:650,y:110,kind:'harrier',affix:null},
  ]);
  const {game}=run, [left,right,,far]=game.enemies;
  const targets=screenAssignments(game);
  assert.equal(targets.size,2);
  assert.ok(targets.get(left.id)!.x<game.player.x);
  assert.ok(targets.get(right.id)!.x>game.player.x);
  game.enemies.reverse();
  assert.deepEqual(screenAssignments(game),targets);
  game.walls.push({x:230,y:166,w:40,h:40});
  assert.equal(screenAssignments(game).size,1);
  far.homeChunk=1;
  assert.equal(screenAssignments(game).size,0);
});

test('optional peak relief delays one opening admission for five seconds after a hard room',()=>{
  const spawns=[140,260,540,660,400].map(x=>({x,y:104,kind:'caster',affix:null} as const));
  const drive=(peakRelief?:true,experiment?:true)=>{
    const initial=commits(spawns);
    initial[1].plan=structuredClone(initial[0].plan);
    const run=createStrip(1001,initial,{...options,peakRelief,experiment});
    run.game.cheats.invulnerable=true;
    run.game.live.damageTaken=run.game.entryHp*0.19;
    run.chunks[0].cursors[0]=spawns.length;
    run.game.enemies.forEach(enemy=>{enemy.hp=0;});
    stepStrip(run,{});
    Object.assign(run.game.player,roomPoint(run.chunks[1],{x:400,y:380}));
    stepStrip(run,{});
    return run;
  };
  const baseline=drive(), relief=drive(true);
  const cap=STRIP_SETTINGS.tactical.bodies[Math.min(2,stripFightDepth(1)-1)];
  assert.equal(baseline.chunks[1].cursors[0],cap);
  assert.equal(relief.chunks[1].cursors[0],cap-1);
  relief.chunks[1].encounterTicks=300;
  stepStrip(relief,{});
  assert.equal(relief.chunks[1].cursors[0],cap);
  assert.deepEqual(drive(true,true).chunks[1].cursors,drive(undefined,true).chunks[1].cursors);
});

for (const [version,coordinated] of [[24,false],[25,true]] as const) test(`strip-${version} recordings preserve their shield behavior`,()=>{
  const initial=commits([{x:300,y:110,kind:'warden',affix:null},{x:550,y:110,kind:'caster',affix:null}]);
  const old=createStrip(1001,initial,options,false,true,true,true,coordinated);
  const inputs=Array.from({length:500},()=>({}));
  for (const input of inputs) stepStrip(old,input);
  const record={version:1,mode:'strip',contentVersion:`strip-${version}+${SETTINGS.contentVersion}`,seed:1001,initial,options,
    inputs,commits:[],hash:stripHash(old)} as const;
  const run=replayStrip({...record,commits:[]});
  assert.equal(run.game.coordinatedKit,coordinated || undefined);
  assert.equal(run.game.adaptiveBossKit,true);
  assert.equal(stripHash(run),record.hash);
});

test('opening attackers take deterministic turns while warnings and shots keep the pressure slot',()=>{
  const spawns:Spawn[]=[250,400,550].map(x=>({x,y:120,kind:'caster',affix:null}));
  const drive=()=>{
    const run=arena(spawns),casters=new Set<number>();
    for (let tick=0;tick<900;tick++) {
      stepStrip(run,{});
      const pressure=[...attackPressure(run.game).values()].reduce((sum,value)=>sum+value,0);
      assert.ok(pressure<=1,`tick ${tick}: pressure ${pressure}`);
      for (const enemy of run.game.enemies) if(enemy.castAt!==undefined) casters.add(enemy.id);
    }
    assert.equal(casters.size,3,'every waiting attacker eventually gets a turn');
    return stripHash(run);
  };
  assert.equal(drive(),drive());
});

test('a dead shooter retains its slot until its shots expire, then pending attackers resume',()=>{
  const run=arena([{x:400,y:120,kind:'caster',affix:null}]),source=run.game.enemies[0];
  for (let tick=0;tick<180 && !run.game.projectiles.length;tick++) stepStrip(run,{});
  assert.ok(run.game.projectiles.length>0);
  source.hp=0;
  const next=spawnEnemy(run.game,{x:550,y:140,kind:'caster',affix:null},undefined,0);
  Object.assign(next,{phase:'idle',timer:0});
  stepStrip(run,{});
  assert.equal(next.phase,'idle');
  assert.ok(attackPressure(run.game).has(source.id));
  for (let tick=0;tick<240 && next.castAt===undefined;tick++) stepStrip(run,{});
  assert.ok(next.castAt!==undefined,'finite projectile lifetimes release the slot');
});

test('a blocked earlier waiter yields to an attacker with a visible firing lane',()=>{
  const run=arena([{x:250,y:180,kind:'caster',affix:null},{x:530,y:180,kind:'caster',affix:null}]);
  run.game.walls=[...run.game.walls,{x:350,y:130,w:20,h:140}];
  run.game.enemies[0].pressureWait=0;
  stepStrip(run,{});
  assert.equal(run.game.enemies[1].phase,'telegraph');
});

test('development openings teach distinct specialists alongside two or three weak enemies for every weapon',()=>{
  for(const seed of [1001,1009,1024]) for(const weapon of Object.keys(WEAPONS) as Weapon[]) {
    const controller=createStripController(seed,undefined,undefined,{...options,weapon});
    const specialists=[];
    for(const index of [0,1]) {
      const room=controller.initial[index].plan,spawns=room.waves.flatMap(wave=>wave.spawns),label=`${weapon} ${seed} fight ${index+1}`;
      assert.ok(spawns.length>=3 && spawns.length<=4,label);
      const specialist=spawns.filter(spawn=>spawn.kind==='warden' || spawn.kind==='harrier');
      assert.equal(specialist.length,1,label);
      specialists.push(specialist[0].kind);
      assert.ok(spawns.filter(spawn=>spawn.kind==='mudskipper').length>=2,label);
      assert.ok(spawns.every(spawn=>spawn.affix===null),label);
      assert.ok(hasOpening(room,weapon),label);
      assert.equal(room.traps,undefined,label);
      assert.equal(room.quirk,undefined,label);
    }
    assert.notEqual(specialists[0],specialists[1]);
    controller.dispose();
  }
});

test('the first three live fight rooms keep environmental hazards outside the teaching ramp',()=>{
  const req:PlanRequest={seed:1001,runId:1,revision:3,depth:1,build:{weapon:'echo',perks:{},item:null,maxHp:100},
    profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,liveStrip:true};
  const plan=planRules(req);
  for(const index of [0,1,3]) {
    const room=shapeStripCommit(index,plan,req,true,null,true).plan;
    assert.equal(room.traps,undefined);
    assert.equal(room.quirk,undefined);
  }
});

test('the director adapts the third roster within the opening pressure budget',()=>{
  const rosters=new Set<string>();
  for(const seed of [1001,1014,1024]) for(const weapon of Object.keys(WEAPONS) as Weapon[]) {
    const req:PlanRequest={seed,runId:1,revision:3,depth:1,build:{weapon,perks:{},item:null,maxHp:100},
      profile:{...structuredClone(EMPTY_PROFILE),rooms:2},frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,elites:true};
    const plan=planStretch(req),room=shapeStripCommit(3,plan,req,true,null,true).plan;
    const spawns=room.waves.flatMap(wave=>wave.spawns),label=`${weapon} ${seed}`;
    assert.ok(room.budget>=6 && room.budget<=7,label);
    rosters.add(spawns.map(spawn=>spawn.kind).sort().join(','));
    assert.ok(spawns.every(spawn=>spawn.affix===null),label);
    const authored=stageStripWaves(plan.rooms[0],req.build,3);
    assert.ok(legalRoom(authored,req.build,true),label);
    if (hasOpening(plan.rooms[0],weapon)) assert.ok(hasOpening(authored,weapon),label);
    assert.ok(validateStripLayout(room),label);
  }
  assert.ok(rosters.size>1);
});

test('upgraded Bamboo lookahead counts combat intent against the counter ceiling',()=>{
  const req:PlanRequest={seed:171,runId:1,revision:6,depth:1,
    build:{weapon:'reed',perks:{stillWater:1},item:null,maxHp:100,renewed:true,mods:['featherFletch']},
    profile:{...structuredClone(EMPTY_PROFILE),rooms:2,skill:0.246,fit:{scale:0.246,bias:-0.001},
      fireShare:0.587,range:{close:0.133,mid:0.517,far:0},meanRange:106,accuracy:0.143,
      stillFiring:0.580,clearTime:2.678,lossFraction:0.104},
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,elites:true};
  const problem=stretchProblem(req);
  assert.notEqual(problem.evaluate(problem.initial),null);
  const plan=planStretch(req);
  assert.ok(plan.rooms.every(room=>legalRoom(room,req.build) && counterShare(room)<=0.6));
});

test('paired introduction proposals preserve either frozen slot and keep a legal search fallback',()=>{
  const req:PlanRequest={seed:1001,runId:1,revision:0,depth:1,build:{weapon:'echo',perks:{},item:null,maxHp:100},
    profile:{...structuredClone(EMPTY_PROFILE),rooms:2},frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,liveStrip:true};
  const original=planStretch(req);
  for(const frozenSlot of [0,1] as const) {
    const frozen=structuredClone(original.rooms[frozenSlot]),before=JSON.stringify(frozen);
    const fixed={...req,frozen:req.frozen.map((_room,index)=>index===frozenSlot?frozen:null)};
    const problem=stretchProblem(fixed);
    assert.notEqual(problem.evaluate(problem.initial),null);
    const plan=planStretch(fixed);
    assert.equal(JSON.stringify(frozen),before);
    assert.deepEqual(plan.rooms[frozenSlot],frozen);
    const kits=plan.rooms.slice(0,2).map(room=>room.waves.flatMap(wave=>wave.spawns).find(spawn=>spawn.kind==='warden' || spawn.kind==='harrier')!.kind);
    assert.notEqual(kits[0],kits[1]);
  }
});

test('Warden commits to a short shove or a longer charge and exposes recovery after both',()=>{
  for (const [range,intent,action] of [[60,'close','shove'],[140,'sustain','charge']] as const) {
    const run=arena([{x:400-range,y:260,kind:'warden',affix:null,intent}]),enemy=run.game.enemies[0];
    stepStrip(run,{});
    assert.equal(enemy.action,action);
    assert.equal(enemy.phase,'telegraph');
    assert.ok(enemy.timer>=0.65);
    for(let tick=0;tick<100 && enemy.phase!=='recover';tick++) stepStrip(run,{});
    assert.equal(enemy.phase,'recover');
    assert.ok(enemy.timer>=1);
  }
});

test('Harrier intent changes its committed shot pattern at identical body and pressure limits',()=>{
  for(const [intent,action,count] of [['static','aimed',1],['strafe','spread',3]] as const) {
    const run=arena([{x:400,y:90,kind:'harrier',affix:null,intent}]),enemy=run.game.enemies[0];
    stepStrip(run,{});
    assert.equal(enemy.action,action);
    for(let tick=0;tick<100 && enemy.phase!=='active';tick++) stepStrip(run,{});
    assert.equal(enemy.phase,'active');
    assert.equal(run.game.projectiles.filter(shot=>shot.owner==='enemy').length,count);
    assert.equal([...attackPressure(run.game).values()].reduce((sum,value)=>sum+value,0),1);
  }
});

test('hill climbing selects different Harrier intent for a changed habit at the same seed, roster and budget',()=>{
  const request:PlanRequest={seed:1001,runId:1,revision:3,depth:1,build:{weapon:'reed',perks:{},item:null,maxHp:100},
    profile:{...EMPTY_PROFILE,rooms:4,fireShare:1},frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,liveStrip:true};
  const template=planRules(request),budgets=template.rooms.map(room=>room.budget);
  const selected=[];
  for(const habit of ['strafe','static'] as const) {
    const req={...request,profile:{...request.profile,strafeCW:habit==='strafe'?1:0,stillFiring:habit==='static'?1:0}};
    const candidate=(intent:'strafe'|'static')=>{
      const plan=structuredClone(template);
      const harrier=plan.rooms.flatMap(room=>room.waves.flatMap(wave=>wave.spawns)).find(spawn=>spawn.kind==='harrier')!;
      harrier.intent=intent;
      assert.deepEqual(plan.rooms.map(room=>room.budget),budgets);
      return plan;
    };
    const result=hillClimb('static' as 'strafe'|'static',intent=>stretchEnergy(candidate(intent),req,[habit]),
      intent=>intent==='static'?'strafe':'static',request.seed,4);
    assert.equal(result.best,habit);
    selected.push(result.best);
  }
  assert.notEqual(selected[0],selected[1]);
});

test('strip-19 playback keeps legacy combat state and reproduces recorded hashes',()=>{
  const initial=commits([{x:400,y:100,kind:'warden',affix:null}]);
  const run=createStrip(1001,initial,options,true),inputs=Array.from({length:180},()=>({}));
  for(const input of inputs) stepStrip(run,input);
  // Generated independently from the pre-change HEAD sources in a temporary checkout.
  assert.equal(stripHash(run),'7128bc63');
  const record={version:1 as const,mode:'strip' as const,contentVersion:'strip-19+'+SETTINGS.contentVersion,
    seed:1001,initial,options,inputs,commits:[],hash:stripHash(run)};
  const played=replayStrip(record);
  assert.equal(played.game.tacticalKit,undefined);
  assert.equal(stripHash(played),record.hash);
  assert.throws(()=>replayStrip({...record,contentVersion:STRIP_CONTENT}),/hash/);
});
