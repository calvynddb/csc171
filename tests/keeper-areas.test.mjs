import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stepActors} from '../src/crawler/simulation.ts';
import {spawnBoss,bossLegalActions} from '../src/crawler/bosses.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,AREA_CONTENT,TOLL_CONTENT} from '../src/crawler/stripReplay.ts';
import {trialOptions,AREA_TRIAL_CONTENT,BIRTH_TRIAL_CONTENT,saveTrial,loadTrial,exportTrial,readTrial} from '../src/crawler/descentTrial.ts';
import {startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {auditTrial} from '../scripts/descent-trial.mjs';

function start(action,d,weapon='reed',walls=[],extra={}){
 const g=extra.game??createGame(1001);
 Object.assign(g,{room:'boss',bossPolicy:'script',walls});
 if(!extra.game)Object.assign(g,{liveKit:true,rushOn:true,keeperToll:true,keeperAreas:true,combatPacingKit:true,hookDiskKit:true,renewedKit:true,tacticalKit:true,choreographedKit:true,...extra});
 Object.assign(g.player,{x:400,y:132+d,build:upgradedBuild(weapon),invulnerable:0});
 const b=g.boss=spawnBoss('keeper',1);
 Object.assign(b,{timer:0,phase2:true,rush:{n:2,casts:4,scored:0}});
 if(action==='repulse')Object.assign(b,{crowd:{nearSince:-80,coolUntil:0,damage:0}});
 else {
   if(action==='slam')b.pressure={casts:[],misses:2};
   for(const move of bossLegalActions(b,true))if(move!==action)b.cooldowns[move]=3;
 }
 stepActors(g,{});
 return g;
}
function walk(g,action){
 const b=g.boss,p=g.player,q=b.escape,hp=p.hp;
 if(!q)throw Error(action+' no exit '+b.action+' '+p.y);
 const angle=b.angle,tx=b.aimX,ty=b.aimY,start=structuredClone(q);
 const available=b.repulse?b.repulse.until-g.tick:b.timer*60;
 const margin=available-Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)*60/166);
 if(margin<19)throw Error('margin '+margin);
 for(let i=0;i<180;i++){
  const move=i>=18&&Math.hypot(q.x-p.x,q.y-p.y)>1.5;
  stepActors(g,move?{moveX:q.x-p.x,moveY:q.y-p.y}:{});
  if(p.hp!==hp)throw Error(action+' hurt at '+i+' '+JSON.stringify({q,x:p.x,y:p.y}));
  if(b.angle!==angle||tx!==b.aimX||ty!==b.aimY||start.x!==q.x||start.y!==q.y)throw Error('moved');
  if(b.repulse?b.repulse.phase==='recover':b.phase==='recover')return margin;
 }
 throw Error('never recovered');
}
const moves=['pulse','ringIn','toll','repulse','quake','sweep','slam'];
for(const action of moves)test(action+' stays locked through a delayed walk at base speed',()=>{
 for(const weapon of ['echo','reed','fan','lance','mortar','chakram']){
  for(const d of action==='repulse'?[0,32,90]:[0,32,95,155,235]){
   const g=start(action,d,weapon);
   if(action!=='repulse')assert.equal(g.boss.action,action);
   walk(g,action);assert.equal(g.player.dodgeCooldown,0);
  }
 }
});
test('one side obstructed, corridor, and nearby damaging zone',()=>{
 const left={x:349,y:164,w:32,h:132},right={...left,x:419};
 for(const action of moves){
  for(const walls of [[left],[left,right]])walk(start(action,75,'reed',walls),action);
 }
 const z={x:351,y:227,life:3,owner:'enemy',dps:20,r:27,armIn:0};
 walk(start('quake',95,'reed',[],{zones:[z]}),'quake');
});
test('same keeper for both orders and free play, isolated playback and saves',()=>{
 for(const arm of ['depth','adaptive'])for(const free of [false,true]){
  const options={...trialOptions(arm,{ordinaryLimit:8},1001,4),weapon:'reed'};
  const c=createStripController(1001,undefined,undefined,free?{...options,descentTrial:undefined,birthBinding:undefined,pairedResearch:undefined,matchedRewards:undefined}:options);
  try{
   assert.ok(c.run.game.keeperAreas);c.step({});
   const r=recordStrip(c);assert.equal(r.contentVersion,free?AREA_CONTENT:AREA_TRIAL_CONTENT);
   replayStrip(JSON.parse(JSON.stringify(r)));
   assert.throws(()=>replayStrip({...r,contentVersion:free?TOLL_CONTENT:BIRTH_TRIAL_CONTENT}),/area/);
   const template=c.run.game;
   assert.ok(template.combatPacingKit&&template.keeperToll&&template.rushOn);
   for(const action of moves)for(const weapon of ['echo','reed','fan','lance','mortar','chakram']){
    const game={...template,...createGame(1001),arena:undefined,enemies:[],zones:[],projectiles:[]};
    walk(start(action,75,weapon,[],{game}),action);
   }
  }finally{c.dispose();}
 }
 const pair=startPairedStudy('DEV-01','reed',0),map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.ok(saveTrial(storage,pair,4).ok);assert.equal(loadTrial(storage,3).value,null);
 assert.throws(()=>readTrial(exportTrial(pair,4),3));
 assert.equal(auditTrial(exportTrial(pair,4)).contentVersion,AREA_TRIAL_CONTENT);
});

test('arena solids constrain exits even without local walls',()=>{
 const perimeter=[{x:250,y:40,w:132,h:325},{x:382,y:247,w:340,h:28}];
 const arena={solids:perimeter,perimeter,bounds:{x:0,y:0,w:800,h:600}};
 for(const action of moves)walk(start(action,95,'reed',[],{arena}),action);
});
test('standing in each attack still takes its original first impact',()=>{
 for(const [action,damage] of Object.entries({pulse:20,ringIn:16,toll:16,quake:18,repulse:15,sweep:22,slam:25})){
  const g=start(action,80),p=g.player,hp=p.hp;
  for(let i=0;i<170&&p.hp===hp;i++)stepActors(g,{});
  assert.equal(hp-p.hp,damage,action);
 }
});
