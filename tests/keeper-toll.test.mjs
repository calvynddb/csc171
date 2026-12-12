import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stepActors} from '../src/crawler/simulation.ts';
import {spawnBoss,bossLegalActions,guidedToll} from '../src/crawler/bosses.ts';
import {upgradedBuild} from '../src/crawler/meta.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,TOLL_CONTENT,PACING_CONTENT} from '../src/crawler/stripReplay.ts';
import {trialOptions,TRIAL_CONTENT,TOLL_TRIAL_CONTENT,saveTrial,loadTrial,finishTrial,exportTrial,readTrial} from '../src/crawler/descentTrial.ts';
import {startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {auditTrial} from '../scripts/descent-trial.mjs';

function start(weapon='reed',d=135,walls=[],modern=true){
 const g=createGame(1001);
 Object.assign(g,{room:'boss',bossPolicy:'script',walls,liveKit:true,rushOn:true,keeperToll:modern,combatPacingKit:true,hookDiskKit:true,renewedKit:true,tacticalKit:true});
 Object.assign(g.player,{x:400,y:132+d,build:upgradedBuild(weapon),invulnerable:0});
 const b=g.boss=spawnBoss('keeper',1);
 Object.assign(b,{timer:0,phase2:true,rush:{n:2,casts:4,scored:0}});
 for(const move of bossLegalActions(b,true))if(move!=='toll')b.cooldowns[move]=3;
 stepActors(g,{});
 assert.equal(b.action,'toll');
 return g;
}
function walk(g,steps){
 const b=g.boss,angle=b.angle,hp=g.player.hp;
 assert.ok(b.timer>=.72);
 for(let i=0;i<125&&b.phase!=='recover';i++){
  const moving=i>=12&&i<12+steps,center=g.player.y<155;
  stepActors(g,{moveX:moving?(center?Math.cos(angle):angle>Math.PI/2?-1:1):0,moveY:moving&&center?Math.sin(angle):0});
  assert.equal(b.angle,angle);
 }
 assert.equal(g.player.hp,hp);
 assert.equal(b.phase,'recover');
 assert.equal(g.player.dodgeCooldown,0);
}
for(const weapon of ['echo','reed','fan','lance','mortar','chakram'])test(weapon+' can walk Toll and land a real starter attack in recovery',()=>{
 const g=start(weapon),b=g.boss;
 walk(g,15);
 const hp=b.hp;
 for(let i=0;i<68&&b.hp===hp;i++)stepActors(g,{fire:i<32,aimX:b.x,aimY:b.y});
 assert.ok(b.hp<hp,weapon+' shots '+g.player.shots);
 assert.equal(b.phase,'recover');
});
test('close overlap, far edge, blocked side and constrained pocket all have a walking route',()=>{
 for(const d of [0,35,95,220])walk(start('reed',d),d<=35?5:Math.ceil(d*.1));
 const left={x:352,y:231,w:32,h:72},right={...left,x:416};
 const g=start('reed',135,[left]);
 assert.ok(g.boss.angle<Math.PI/2);
 walk(g,15);
 walk(start('reed',135,[left,right]),0);
});
test('ignoring the lane still hurts and the legacy opposite tracking gap stays intact',()=>{
 const g=start(),hp=g.player.hp;
 for(let i=0;i<104;i++)stepActors(g,{});
 assert.ok(g.player.hp<hp);
 const legacy=start('reed',135,[],false);
 assert.ok(legacy.boss.angle>Math.PI);
 assert.equal(guidedToll(legacy,legacy.boss),false);
 assert.equal(guidedToll(g,{...g.boss,action:'ringIn'}),false);
 assert.equal(guidedToll(g,{...g.boss,variant:'sluiceRegent'}),false);
});


test('both trial arms and free Descent isolate their guided Toll playback and checkpoint from legacy',()=>{
 const pair=startPairedStudy('DEV-01','reed',0);
 for(const arm of ['adaptive','depth']){
  const opts={...trialOptions(arm,{ordinaryLimit:8},1001,true),weapon:'reed'};
  for(const free of [false,true]){
   const c=createStripController(1001,undefined,undefined,free?{...opts,descentTrial:undefined,pairedResearch:undefined,matchedRewards:undefined}:opts);
   try{
    assert.ok(c.run.game.keeperToll);
    c.step({});
    const record=recordStrip(c);
    assert.equal(record.contentVersion,free?TOLL_CONTENT:TOLL_TRIAL_CONTENT);
    replayStrip(JSON.parse(JSON.stringify(record)));
    assert.throws(()=>replayStrip({...record,contentVersion:free?PACING_CONTENT:TRIAL_CONTENT}),/Toll/);
   }finally{c.dispose();}
  }
 }
 const p=finishTrial(pair,0,{reason:'explicitEnd',status:'finished',metrics:{ordinaryClears:0},decisionTrace:{version:1,episodeVersion:2,arm:'depth',endTick:80,rooms:[]}},undefined,true);
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.ok(saveTrial(storage,p,true).ok);
 assert.equal(loadTrial(storage).value,null);
 assert.equal(loadTrial(storage,true).value.stages[0].result.contentVersion,TOLL_TRIAL_CONTENT);
 const raw=exportTrial(p,true);
 assert.equal(auditTrial(raw).contentVersion,TOLL_TRIAL_CONTENT);
 assert.throws(()=>readTrial(raw));
 assert.throws(()=>readTrial(exportTrial(p)));
});
