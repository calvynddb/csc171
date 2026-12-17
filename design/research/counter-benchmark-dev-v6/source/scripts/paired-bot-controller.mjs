import {bossTiming,TOLL_TRAVEL,TOLL_DELAYS} from '../src/crawler/champion.ts';
import {mobile} from '../src/crawler/bots.ts';
import {SETTINGS} from '../src/crawler/difficulty.ts';
import {distance,lineOfSight,waypoint,collides} from '../src/crawler/geometry.ts';
import {DT,PLAYER_RADIUS} from '../src/crawler/simulation.ts';
import {chunkAt,chunkIndexAt,roomTop} from '../src/crawler/strip.ts';

export function cadence(){
  let count=0,remaining=0;
  return (accepted,cooldown,ready)=>{
    if(accepted&&++count===2){
      remaining=Math.max(10,Math.ceil(cooldown/DT/3));
      count=0;
    }
    if(!remaining)return true;
    if(ready)remaining--;
    return false;
  };
}

export function driver(weapon,persona){
  let lastRoom,burst,shots,anchor,escape=0;
  return run=>{
    if(run.pairedRewards?.current)
      return run.pairedRewards.entries.at(-1)?.appliedTick===undefined?{pairedRewardPicks:[]}:{pairedRewardContinue:true};
    const g=run.game,p=g.player,r=chunkAt(run,chunkIndexAt(p.y,true,run.chunks))??run.chunks[0];
    if(lastRoom!==r.index){
      lastRoom=r.index;burst=cadence();shots=p.shots;anchor={x:p.x,y:p.y,t:g.tick};escape=0;
    }
    const walls=g.walls.filter(w=>Math.abs(w.y+w.h/2-p.y)<750);
    const arena=g.arena?{...g.arena,solids:walls}:undefined;
    const enemies=g.enemies.filter(e=>e.homeChunk===r.index&&e.hp>0);
    const boss=g.boss?.hp>0?g.boss:null;
    if(run.descentOpen||r.gateOpen||(!enemies.length&&!boss)){
      const end={x:400,y:run.descentOpen?300:roomTop(r)-50};
      const next=waypoint(p,end,PLAYER_RADIUS,walls,arena);
      return {moveX:next.x-p.x,moveY:next.y-p.y,interact:!!r.landmark&&distance(p,end)<170};
    }
    const visible=enemies.filter(e=>!['reveal','submerged'].includes(e.phase)&&lineOfSight(p,e,walls));
    const move=mobile({...g,enemies:visible.length?visible:enemies,walls,arena},
      {...SETTINGS.bots.default,reach:({fan:110,chakram:135,echo:160})[weapon]??190});
    const aim={x:move.aimX,y:move.aimY},range=distance(p,aim);
    const target=range<=({fan:175,mortar:300,chakram:240})[weapon]||(!['fan','mortar','chakram'].includes(weapon)&&range<470);
    const ready=target&&lineOfSight(p,aim,walls)&&p.shotCooldown<=1e-8&&p.dodgeTime<=0&&p.attackReleaseTick===undefined;
    if(persona==='burst')move.fire=burst(p.shots>shots,p.shotCooldown,ready)&&target&&lineOfSight(p,aim,walls);
    else if(weapon==='mortar')move.fire=range>100&&target;
    else if(weapon==='chakram')move.fire=target&&!g.hookDisc&&!g.projectiles.some(s=>s.owner==='player'&&s.source==='chakram');
    else if(weapon!=='lance')move.fire=target&&(persona==='sustain'||lineOfSight(p,aim,walls));
    shots=p.shots;
    if(g.tick-anchor.t>=90){
      if(distance(p,anchor)<30)escape=g.tick+42;
      anchor={x:p.x,y:p.y,t:g.tick};
    }
    // Read the visible ring and cross it as it approaches. Preserve dodge during windup.
    if(boss&&boss.phase!=='recover'&&['pulse','toll','ringIn'].includes(boss.action)){
      const timing=bossTiming(boss.action,g.depth),age=timing.active-boss.timer;
      const inward=boss.action==='ringIn',toll=boss.action==='toll';
      const d=distance(p,boss),angle=Math.atan2(p.y-boss.y,p.x-boss.x);
      const near=boss.phase==='active'&&(toll?TOLL_DELAYS:[0]).some(delay=>{
        const progress=(age-delay)/(toll?TOLL_TRAVEL:timing.active);
        return progress>=0&&progress<=1&&Math.abs(d-timing.range*(inward?1-progress:progress))<46;
      });
      const cross=near&&p.dodgeCooldown<=0;
      const dir=cross&&!inward?Math.PI:0;
      for(const off of [0,.65,-.65,1.3,-1.3]){
        const x=Math.cos(angle+dir+off),y=Math.sin(angle+dir+off);
        if(!collides({x:p.x+25*x,y:p.y+25*y},PLAYER_RADIUS,walls,arena))
          return {...move,moveX:x,moveY:y,dodge:cross};
      }
    }
    const missile=g.projectiles.find(s=>s.owner==='enemy'&&[.06,.14,.22].some(t=>Math.hypot(s.x+t*s.vx-p.x,s.y+t*s.vy-p.y)<25));
    const hazard=[...enemies,...(boss?[boss]:[])].find(e=>e.phase==='telegraph'&&e.timer<.24&&
      (e===boss||Math.hypot(e.aimX-p.x,e.aimY-p.y)<60));
    if(missile||hazard||escape>g.tick){
      const angle=missile?Math.atan2(missile.vy,missile.vx):Math.atan2(p.y-(hazard??aim).y,p.x-(hazard??aim).x);
      for(const off of [1.57,-1.57,0,3.14]){
        const x=Math.cos(angle+off),y=Math.sin(angle+off);
        if([22,55].some(d=>collides({x:p.x+x*d,y:p.y+y*d},PLAYER_RADIUS,walls,arena)))continue;
        return {...move,moveX:x,moveY:y,dodge:!!(missile||hazard)&&p.dodgeCooldown<=0};
      }
    }
    return move;
  };
}