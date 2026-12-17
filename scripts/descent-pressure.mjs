// Synthetic controls only. Keep tactic, pace, room, model and prior bank fixed.
import {createGame,foldOutcome} from '../src/crawler/simulation.ts';
import {dominantRoom,nextDominanceStreak,dominanceBudget} from '../src/crawler/dominance.ts';
import {sampleReinforcement,detectReinforcement} from '../src/crawler/researchReinforcement.ts';
import {pacedTier,pacedBias} from '../src/crawler/pressurePacing.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {driverV2} from './paired-bot-v2.mjs';
import {recordStrip,replayStrip} from '../src/crawler/stripReplay.ts';
import {stripHash} from '../src/crawler/strip.ts';
import assert from 'node:assert/strict';
const controls=[],runs=[];
for(const [label,entryHp,damage] of [['clear',100,0],['small',100,6],['threshold-crossing',100,11],['sustained',100,34],['low-health',25,0]]){
  const game=createGame(1001),state={samples:[],records:[],flex:true};
  game.entryHp=entryHp;game.player.hp=entryHp-damage;game.profile.rooms=4;game.roomState.budgetBias=3;
  sampleReinforcement(state,4,0,game.live);
  for(let tick=1;tick<=150;tick++){
    if(tick%12===0)game.live.shots++;
    game.live.ticks++;game.live.firing++;
    game.live.damageTaken=damage;
    sampleReinforcement(state,4,tick,game.live,true,true);
  }
  const d=detectReinforcement(state,150,game.live,{entryHp,currentHp:game.player.hp,maxHp:100});
  const qualified=dominantRoom({weapon:'reed',budget:12,waves:2,seconds:12,grossLoss:damage,entryHp,kills:4});
  const tier=nextDominanceStreak(3,qualified);
  const adapt=boosted=>{
    const g={...game,...structuredClone({profile:game.profile,player:game.player,roomState:game.roomState})};
    foldOutcome(g,{target:.15},damage/entryHp,.15,true,4,boosted);
    return {bias:g.roomState.budgetBias,skill:g.profile.skill};
  };
  const next=pacedTier(3,qualified,d.pressure.high);
  controls.push({paced:{tier:next,budget:dominanceBudget(12,next),unboostedBias:pacedBias(3,adapt(false).bias,d.pressure.high)},label,habit:d.habit,pressure:d.pressure.high,tier,budget:dominanceBudget(12,tier),boosted:adapt(true),baseline:adapt(false)});
}
for(const seed of [1001,1002])for(const fresh of [false,true]){
 const c=createStripController(seed,undefined,undefined,{weapon:'reed',tide:false,living:true,gated:true,mods:true,memory:null,liveReinforcement:true,closeControlEvidence:true,tacticControlEvidence:true,reinforcementMoves:true,reinforcementFormations:true,reinforcementFallbacks:true,dominanceBudget:true,singleReinforcement:true,tacticalSquads:true,specialistSquads:true,teammateCover:true,...(fresh?{pressurePacing:true}:{}),executionPlan:true,rosterSafety:true,nativeRoles:true,plantedScreen:true,counterLearning:true,roomier:true,hookDisk:true,combatPacing:true,keeperNavigation:true,warningCleanup:true,relics:true,simpleKit:true,dryRun:true,evolvedForge:true});
  const {run:r}=c,g=r.game,drive=driverV2('reed','sustain');
  for(let n=0;n<9000&&g.status!=='dead';n++)c.step(r.forgeChoice?{forgeLeave:true}:r.modChoice?{pick:0}:drive(r));
  const p=recordStrip(c);
  assert.equal(stripHash(replayStrip(JSON.parse(JSON.stringify(p)))),p.hash);
  if(!fresh)assert.equal(p.hash,seed===1001?'d4e2ebe1':'aaa77630');
  runs.push({seed,version:p.contentVersion,hash:p.hash,tick:g.tick,status:g.status,pacing:p.pacing,
    decisions:p.nativeRecords.map(x=>({chunk:x.chunk,habit:x.detection.habit,pressure:x.detection.pressure,reason:x.reason,
      family:x.squad?.family,births:x.spawned.map(s=>s.kind),actions:x.squad?.actions?.map(a=>a.execution)})),
    rooms:r.windows.map(w=>w.dominance)});
}
console.log(JSON.stringify({scope:'development-only, Reed sustain, 9000 input cap',controls,runs},null,2));
