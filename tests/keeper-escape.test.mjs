import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stepActors,DT,PLAYER_WALK_SPEED} from '../src/crawler/simulation.ts';
import {spawnBoss,bossLegalActions} from '../src/crawler/bosses.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,ESCAPE_CONTENT,AREA_CONTENT} from '../src/crawler/stripReplay.ts';
import {trialOptions,ESCAPE_TRIAL_CONTENT,saveTrial,loadTrial,exportTrial} from '../src/crawler/descentTrial.ts';
import {startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {auditTrial} from '../scripts/descent-trial.mjs';

const weapons=['echo','reed','fan','lance','mortar','chakram'];
const actions=['pulse','ringIn','toll','quake','sweep','slam','repulse'];
const step=DT*PLAYER_WALK_SPEED;
function cast(action,p,weapon='reed',options={}){
 const g=createGame(1001);
 Object.assign(g,{room:'boss',walls:[],bossPolicy:'script',liveKit:true,rushOn:true,
  keeperToll:true,keeperAreas:true,keeperEscape:true,combatPacingKit:true,...options});
 Object.assign(g.player,{...p,build:upgradedBuild(weapon),invulnerable:0});
 const b=g.boss=spawnBoss('keeper',1);
 Object.assign(b,{timer:0,phase2:true,rush:{n:2,casts:4,scored:0}});
 if(action==='repulse')b.crowd={nearSince:-80,coolUntil:0,damage:0};
 else {
  if(action==='slam')b.pressure={casts:[],misses:2};
  for(const move of bossLegalActions(b,true))if(move!==action)b.cooldowns[move]=3;
 }
 stepActors(g,{});
 return g;
}
function walk(g,action){
 const b=g.boss,p=g.player,route=b.escapeRoute,hp=p.hp;
 assert.ok(route,action+' has a route');
 const original=structuredClone(route);
 const deadline=b.repulse?b.repulse.until-g.tick:Math.round(b.timer/DT);
 assert.ok(deadline>=42+route.walkTicks+12,action+' reaction and steering margin');
 let segment=0;
 for(let i=0;i<240;i++){
  const target=route.stops[segment];
  const input=target&&i>=42?{moveX:Math.sign(Math.abs(target.x-p.x)<.001?0:target.x-p.x),
   moveY:Math.sign(Math.abs(target.y-p.y)<.001?0:target.y-p.y)}:{};
  stepActors(g,input);
  if(target&&Math.hypot(target.x-p.x,target.y-p.y)<step/2)segment++;
  assert.equal(p.hp,hp,action+' route took damage');
  if(b.repulse?b.repulse.phase==='recover':b.phase==='recover'){
   assert.equal(b.escapeRoute,undefined);
   assert.equal(segment,route.stops.length);
   assert.equal(p.dodgeCooldown,0);
   return;
  }
  assert.deepEqual(b.escapeRoute,original,action+' stable cue until recovery');
 }
 assert.fail(action+' did not finish');
}

for(const action of actions)test(action+' gives time for an ordinary keyboard walk or hold on all six starters',()=>{
 for(const weapon of weapons)for(const p of (action==='repulse'?[{x:400,y:161},{x:445,y:208}]:
   [{x:400,y:160},{x:455,y:210},{x:400,y:287},{x:725,y:389}])){
  const g=cast(action,p,weapon);
  if(action==='repulse')assert.ok(g.boss.repulse);
  else assert.equal(g.boss.action,action);
  walk(g,action);
 }
});

test('Trial 4 can release without an exit, Trial 5 defers an occupied DPS or slow hazard',()=>{
 const p={x:400,y:210};
 const zone=(dps,slow)=>({...p,r:30,life:3,owner:'enemy',dps,slow,armIn:0});
 const old=cast('pulse',p,'reed',{keeperEscape:undefined,zones:[zone(1,0)]});
 assert.equal(old.boss.escape,undefined);
 for(let i=0;i<61;i++)stepActors(old,{});
 assert.equal(old.boss.phase,'active');
 for(const [dps,slow] of [[1,0],[0,.3]]){
  const g=cast('pulse',p,'reed',{zones:[zone(dps,slow)]});
  assert.equal(g.boss.action,'hold');
  assert.equal(g.boss.escapeRoute,undefined);
  assert.ok(g.events.some(e=>e.tag==='keeper-deferred:pulse'));
 }
});

test('clear corridor holds, an occupied enclosed pocket defers, and walls can require a turn',()=>{
 const p={x:400,y:211};
 const corridor=[{x:356,y:140,w:28,h:150},{x:416,y:140,w:28,h:150}];
 const ring=cast('ringIn',p,'reed',{walls:corridor});
 assert.equal(ring.boss.escapeRoute.walkTicks,0);
 walk(ring,'ringIn');
 const pocket=[...corridor,{x:384,y:175,w:32,h:20},{x:384,y:227,w:32,h:20}];
 const trapped=cast('quake',p,'reed',{walls:pocket});
 assert.equal(trapped.boss.action,'hold');
 const elbow=[{x:355,y:163,w:29,h:99},{x:417,y:155,w:26,h:107},{x:380,y:163,w:37,h:30},
  {x:376,y:303,w:58,h:20}];
 const quake=cast('quake',p,'reed',{walls:elbow});
 assert.equal(quake.boss.escapeRoute?.stops.length,2);
 walk(quake,'quake');
});

test('a newly blocked route cancels before impact and loses its safe label after release',()=>{
 const p={x:400,y:211};
 for(const action of ['quake','repulse']){
  const g=cast(action,p),b=g.boss,dest=b.escapeRoute.stops.at(-1);
  g.zones.push({...dest,r:22,owner:'enemy',life:3,armIn:.2,dps:10,slow:0});
  stepActors(g,{});
  assert.equal(b.escapeRoute,undefined);
  assert.equal(b.repulse,undefined);
  assert.ok(g.events.some(e=>e.tag==='keeper-deferred:'+action));
 }
 for(const action of ['quake','repulse']){
  const g=cast(action,p),b=g.boss;
  const active=()=>action==='repulse'?b.repulse?.phase==='release':b.phase==='active';
  for(let i=0;i<180&&!active();i++)stepActors(g,{});
  assert.ok(active());
  const end=b.escapeRoute.stops.at(-1);
  g.zones.push({...end,r:22,owner:'enemy',life:3,armIn:.2,dps:10,slow:0});
  stepActors(g,{});
  assert.equal(b.escapeRoute.blocked,true);
 }
});

test('the original damage still applies inside each danger footprint',()=>{
 for(const [action,damage] of Object.entries({pulse:20,ringIn:16,toll:16,quake:18,repulse:15,sweep:22,slam:25})){
  const g=cast(action,{x:400,y:212}),p=g.player,hp=p.hp;
  for(let i=0;i<220&&p.hp===hp;i++)stepActors(g,{});
  assert.equal(hp-p.hp,damage,action);
 }
});

test('both arms and free play opt in independently of Trial 4, with matching replay and checkpoint guards',()=>{
 for(const arm of ['depth','adaptive'])for(const free of [false,true]){
  const options=trialOptions(arm,{ordinaryLimit:8},1001,5);
  const c=createStripController(1001,undefined,undefined,{...options,weapon:'reed',
    ...(free?{descentTrial:undefined,birthBinding:undefined,pairedResearch:undefined,matchedRewards:undefined}:{})});
  try{
   assert.ok(c.run.game.keeperEscape);
   c.step({});
   const r=recordStrip(c);
   assert.equal(r.contentVersion,free?ESCAPE_CONTENT:ESCAPE_TRIAL_CONTENT);
   replayStrip(JSON.parse(JSON.stringify(r)));
   assert.throws(()=>replayStrip({...r,contentVersion:free?AREA_CONTENT:'strip-58+btb-trial-4'}),/escape/);
  }finally{c.dispose();}
 }
 const pair=startPairedStudy('DEV-01','reed',0),map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.ok(saveTrial(storage,pair,5).ok);
 assert.equal(loadTrial(storage,4).value,null);
 assert.equal(loadTrial(storage,5).value.pairId,pair.pairId);
 assert.equal(auditTrial(exportTrial(pair,5)).contentVersion,ESCAPE_TRIAL_CONTENT);
});
