import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMY_AI, attackPressure, planTeammateCover } from '../src/crawler/enemies.ts';
import { createGame, spawnEnemy, DT } from '../src/crawler/simulation.ts';
import { damageEnemy } from '../src/crawler/combat.ts';
import { createStrip, LEGACY_OPTIONS, stripHash } from '../src/crawler/strip.ts';
import { STRIP_CONTENT, replayStrip } from '../src/crawler/stripReplay.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';

function fight(enabled=true){
 const game=createGame(1005);
 Object.assign(game,{room:'combat',tick:100,time:100*DT,liveKit:true,tacticalKit:true,renewedKit:true,warningCleanup:true,walls:[]});
 Object.assign(game.player,{x:400,y:360,hp:100,maxHp:100,build:{weapon:'fan',item:null,perks:{},maxHp:100}});
 if(enabled)game.teammateCover={home:0,warnings:{},coverWarnings:0,handoffs:0};
 const front=spawnEnemy(game,{kind:'mudskipper',affix:null,x:400,y:277});
 const side=spawnEnemy(game,{kind:'caster',affix:null,x:548,y:267});
 Object.assign(front,{phase:'idle',timer:.35,homeChunk:0});
 Object.assign(side,{phase:'idle',timer:0,homeChunk:0});
 front.reinforcementMove={kind:'baitClose',stage:'pending',squad:'native',since:game.tick};
 side.reinforcementMove={kind:'shiftAngle',stage:'pending',squad:'native',since:game.tick,waitForId:front.id};
 return {game,front,side};
}
test('same room, roster, and HP: supporting caster warns before the isolated target is one-shot',()=>{
 const stale=fight(false), live=fight();
 for(const f of [stale,live]){
   planTeammateCover(f.game);
   ENEMY_AI.caster.update(f.game,f.side);
 }
 assert.equal(stale.side.phase,'idle');
 assert.equal(live.side.phase,'telegraph');
 assert.ok(live.side.timer>=.7);
 assert.equal(live.game.teammateCover?.coverWarnings,1);
 assert.equal(live.game.teammateCover?.handoffs,1);
 assert.equal([...attackPressure(live.game).values()].reduce((a,b)=>a+b,0),1);
 const amount=live.front.hp+10;
 damageEnemy(live.game,live.front,amount,null);
 damageEnemy(stale.game,stale.front,amount,null);
 assert.ok(live.front.hp<=0&&stale.front.hp<=0);
 assert.equal(live.game.teammateCover?.firstEnemyDeathBeforeTeammateWarning,false);
 assert.equal(live.side.maxHp,stale.side.maxHp);
});
test('with only one attack slot, a ready flank gets the warning before the advancing anchor',()=>{
 const {game,front,side}=fight();front.timer=0;
 planTeammateCover(game);ENEMY_AI.mudskipper.update(game,front);ENEMY_AI.caster.update(game,side);
 assert.equal(front.phase,'idle');assert.equal(side.phase,'telegraph');
 assert.equal([...attackPressure(game).values()].reduce((a,b)=>a+b,0),1);
});

test('a one-shot before the tell is logged and the assigned survivor takes the opening without a parent',()=>{
 const {game,front,side}=fight();
 planTeammateCover(game);
 assert.equal(game.teammateCover?.partnerId,side.id);
 damageEnemy(game,front,front.hp+10,null);
 assert.equal(game.teammateCover?.firstEnemyDeathBeforeTeammateWarning,true);
 game.tick++;planTeammateCover(game);ENEMY_AI.caster.update(game,side);
 assert.equal(side.phase,'telegraph');
 assert.equal(game.teammateCover?.coverWarnings,1);
 assert.equal(game.teammateCover?.handoffs,1);
});
test('no forced attack through walls, at critical HP, or when a native slot is already occupied',()=>{
 for(const reason of ['geometry','health','cap'] as const){
   const {game,front,side}=fight();
   if(reason==='geometry')game.walls=[{x:425,y:255,w:35,h:105}];
   if(reason==='health')game.player.hp=20;
   if(reason==='cap')front.phase='telegraph';
   planTeammateCover(game);ENEMY_AI.caster.update(game,side);
   if(reason!=='health')assert.notEqual(side.phase,'telegraph',reason);
   else assert.equal(game.teammateCover?.partnerId,undefined,'ordinary attacks remain legal; no coordinated pressure');
   assert.equal(game.teammateCover?.coverWarnings,0,reason);
 }
});
test('depth-only and old replay envelopes cannot opt into teammate cover',()=>{
 const plan:RoomPlan={shell:'court',cover:0,walls:[],budget:1,target:.12,predictedLoss:.12,opportunity:'clear',score:0,fallback:false,counters:[],waves:[
   {trigger:'entry',at:0,altPads:[{x:150,y:125}],spawns:[{x:150,y:125,kind:'mudskipper',affix:null}]}
 ]};
 const initial=Array.from({length:3},(_,index)=>({index,key:'cover',plan}));
 const base={...LEGACY_OPTIONS,gated:true,living:true,weapon:'fan' as const,pairedResearch:'adaptive' as const};
 const updated=createStrip(1005,initial,{...base,teammateCover:true});
 assert.ok(updated.game.teammateCover);
 assert.equal(createStrip(1005,initial,{...base,pairedResearch:'depth',teammateCover:true}).game.teammateCover,undefined);
 const old=createStrip(1005,initial,base);
 const record={version:1 as const,mode:'strip' as const,contentVersion:STRIP_CONTENT.replace(/^strip-\d+\+/,'strip-46+'),
   seed:1005,initial,options:base,inputs:[],commits:[],hash:stripHash(old)};
 assert.equal(stripHash(replayStrip(record)),record.hash);
 assert.throws(()=>replayStrip({...record,options:{...base,teammateCover:true}}),/Incompatible teammate cover/);
});
