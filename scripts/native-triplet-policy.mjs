import {upgradedBot} from './three-weapon-upgraded-policy.mjs';
import {waypoint} from '../src/crawler/geometry.ts';
import {PLAYER_RADIUS} from '../src/crawler/simulation.ts';

export function pilotDriver(weapon){
  return Object.fromEntries(['close','sustain'].map(style=>{
    const drive=upgradedBot(weapon,style+'-stay');
    const wanted=style==='close'?52:148;
    return [style,(run,scene)=>{
      const result=drive(run,scene),{input}=result,{target,walls}=scene;
      const {game:g}=run,{player:p}=g;
      if(weapon!=='fan'||run.pairedRewards.current||!target||input.dodge||p.dodgeTime>0||
        input.aimX!==target.x||input.aimY!==target.y||
        g.projectiles.some(s=>s.owner==='enemy'&&[.06,.14,.22].some(t=>
          Math.hypot(s.x+t*s.vx-p.x,s.y+t*s.vy-p.y)<25))||
        scene.enemies.some(e=>e.phase==='telegraph'&&e.timer<.24&&Math.hypot(e.aimX-p.x,e.aimY-p.y)<60))return result;
      const range=Math.hypot(p.x-target.x,p.y-target.y);
      const offset=Math.abs(range-wanted)>9?(range-wanted)/Math.max(1,range):0;
      const goal={x:p.x+(target.x-p.x)*offset,y:p.y+(target.y-p.y)*offset};
      const next=waypoint(p,goal,PLAYER_RADIUS,walls,g.arena?{...g.arena,solids:walls}:undefined);
      return {input:{...input,fire:input.fire&&(style==='sustain'||range<=78),
        moveX:next.x-p.x,moveY:next.y-p.y}};
    }];
  }));
}

