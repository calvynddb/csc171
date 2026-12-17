import assert from 'node:assert/strict';
import {bot,visibleScene} from './three-weapon-qualification.mjs';
import {forgePathChoices,installForgePicks} from '../src/crawler/forgePath.ts';
import {distance,waypoint} from '../src/crawler/geometry.ts';
import {PLAYER_RADIUS} from '../src/crawler/simulation.ts';

export const profiles={
  echo:{rewards:['skippingStone','echoMark','quickRecovery','heart'],forgeBranch:0},
  fan:{rewards:['heavyShell','shoalBite','quickRecovery','heart'],forgeBranch:0,
    spacing:{'close-stay':64,'sustain-stay':125},shotRange:170},
  reed:{rewards:['quickRecovery','piercing','echoMark','heart'],forgeBranch:1},
};

export function rewardInput(run,weapon){
  const {current,entries}=run.pairedRewards;
  const entry=entries.at(-1);
  if(entry.appliedTick!==undefined)return {pairedRewardContinue:true};
  const profile=profiles[weapon];
  let picks=[];
  if(current.kind==='shrine'){
    const id=profile.rewards.find(id=>entry.offered.includes(id))??entry.offered[0];
    if(id)picks=[id];
  }else{
    const build=run.game.player.build;
    const choices=forgePathChoices(weapon,build).filter(choice=>entry.offered.includes(choice.id))
      .sort((a,b)=>Number(b.branch===profile.forgeBranch)-Number(a.branch===profile.forgeBranch));
    outer:for(const [index,first] of choices.entries()){
      for(const second of choices.slice(index+1)){
        const candidate=[first.id,second.id];
        if(!installForgePicks(weapon,structuredClone(build),candidate))continue;
        picks=candidate;
        break outer;
      }
    }
  }
  return {pairedRewardPicks:picks};
}

export function upgradedBot(weapon,style,baseline=false){
  const drive=bot(weapon,style),profile=profiles[weapon];
  return (run,scene)=>{
    if(run.pairedRewards.current)return {input:rewardInput(run,weapon)};
    const result=drive(run,scene),{input}=result,{target,walls}=scene;
    if(baseline||!profile.spacing||!target||input.dodge||!input.fire)return result;
    const {game}=run,{player:p}=game;
    if(p.dodgeTime>0||input.aimX!==target.x||input.aimY!==target.y||
      game.projectiles.some(s=>s.owner==='enemy'&&[.06,.14,.22].some(t=>
        Math.hypot(s.x+t*s.vx-p.x,s.y+t*s.vy-p.y)<25))||
      scene.enemies.some(e=>e.phase==='telegraph'&&e.timer<.24&&Math.hypot(e.aimX-p.x,e.aimY-p.y)<60))return result;
    const range=distance(p,target),wanted=profile.spacing[style];
    const offset=Math.abs(range-wanted)>10?(range-wanted)/Math.max(1,range):0;
    const goal={x:p.x+(target.x-p.x)*offset,y:p.y+(target.y-p.y)*offset};
    const next=waypoint(p,goal,PLAYER_RADIUS,walls,game.arena?{...game.arena,solids:walls}:undefined);
    return {input:{...input,fire:range<=profile.shotRange,moveX:next.x-p.x,moveY:next.y-p.y}};
  };
}

export function compareRewards(arms){
  const [first,second]=arms.map(arm=>arm.summary.rewardLedger);
  if(!second)return {status:'second-arm-unavailable'};
  const shared=[],divergent=[],firstOnly=[],secondOnly=[];
  for(const entry of first.entries){
    const mate=second.entries.find(other=>other.milestone===entry.milestone);
    if(!mate){firstOnly.push(entry.milestone);continue;}
    const same=['offered','picks','before','after'].every(key=>JSON.stringify(entry[key])===JSON.stringify(mate[key]));
    (same?shared:divergent).push(entry.milestone);
  }
  for(const entry of second.entries)
    if(!first.entries.some(other=>other.milestone===entry.milestone))secondOnly.push(entry.milestone);
  for(const fight of first.fights){
    const mate=second.fights.find(other=>other.chunk===fight.chunk);
    if(mate&&JSON.stringify(fight.build)!==JSON.stringify(mate.build))divergent.push('combat-'+fight.chunk);
  }
  return {status:divergent.length?'divergent':'compatible',shared,divergent,firstOnly,secondOnly};
}

export function verifyAppliedReward(run,input){
  if(!input.pairedRewardPicks)return;
  const entry=run.pairedRewards.entries.at(-1);
  assert.equal(entry.appliedTick,entry.openedTick,'Native reward failed to apply');
  assert.deepEqual(entry.picks,input.pairedRewardPicks);
  if(entry.picks.length)assert.notDeepEqual(entry.after,entry.before,'Selected reward did not change build');
}

export {visibleScene};
