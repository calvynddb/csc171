import type { Boss, BossVariant } from './bosses.ts';
import type { BossAction } from './champion.ts';
import type { Game } from './simulation.ts';
import type { BossId } from './content.ts';
import { circleHit, distance, lineOfSight, move, unit, waypoint } from './geometry.ts';

export const procession = ['keeper','sluiceRegent','floodSmith','matron','choir'] as const;
export type Encounter = BossId | BossVariant;
export interface Footwork { top:number; ticks:number; walking:boolean }
const style = {
  keeper:       {range:146, flank:.32, speed:71, steps:48},
  sluiceRegent: {range:185, flank:.92, speed:112, steps:52},
  floodSmith:   {range:96,  flank:.18, speed:62, steps:60},
  matron:       {range:224, flank:.65, speed:82, steps:54},
  choir:        {range:128, flank:.43, speed:79, steps:65},
};

export function bossPace(boss:Boss) {
  return 1 + .5 * (1 - Math.max(0, Math.min(1, boss.hp / boss.maxHp)));
}

// Only step after the full punish window. Never move a committed attack origin.
export function takeSteps(game:Game,boss:Boss,feet:Footwork,dt:number) {
  const key=boss.variant??boss.id, {range,flank,speed,steps}=style[key];
  const bodies=boss.id==='choir'?boss.bodies.filter(b=>b.hp>0):[boss];
  const p=game.player, side=(boss.decisions+Math.floor(feet.ticks/90))%2?-1:1;
  feet.walking=false;
  for(const [i,b] of bodies.entries()) {
    const d=distance(b,p), to=d<.01?{x:0,y:p.y>feet.top+224?1:-1}:unit(p.x-b.x,p.y-b.y);
    const advance=Math.max(-1,Math.min(1,(d-range)/55));
    const across=flank*side;
    const goal={x:Math.max(56,Math.min(744,b.x+100*(to.x*advance-to.y*across))),
      y:Math.max(feet.top+60,Math.min(feet.top+388,b.y+100*(to.y*advance+to.x*across)))};
    const r=key==='choir'?20:25;
    // Two outside voices try to draw a chord through the player. The third hangs back.
    if(key==='choir'&&bodies.length>1) {
      const center=bodies.length===3&&i===1;
      goal.x=Math.max(60,Math.min(740,p.x+(center?side*42:i===0?-118:118)));
      goal.y=Math.max(feet.top+60,Math.min(feet.top+388,p.y-(center?118:(i===0?side:-side)*46)));
    }
    const target=!lineOfSight(b,p,game.walls)?p:goal;
    const next=waypoint(b,target,r,game.walls,game.arena);
    const dir=unit(next.x-b.x,next.y-b.y), before={x:b.x,y:b.y};
    const step=Math.min(speed*bossPace(boss)*dt,distance(b,next));
    move(b,dir.x*step,dir.y*step,r,game.walls,game.arena);
    if(b.y<feet.top+42||b.y>feet.top+406||distance(b,p)<Math.min(d,48)||
       bodies.some(other=>other!==b&&distance(b,other)<Math.min(distance(before,other),68))) Object.assign(b,before);
    feet.walking ||= distance(b,before)>.01;
  }
  boss.angle=Math.atan2(p.y-boss.y,p.x-boss.x);
  return ++feet.ticks*bossPace(boss)>=steps;
}

export function chooseOpening(game:Game,boss:Boss,feet:Footwork,legal:BossAction[]):BossAction|undefined {
  const p=game.player, d=distance(boss,p), clear=lineOfSight(boss,p,game.walls);
  const choices:BossAction[]=[];
  switch(boss.variant??boss.id) {
    case 'keeper':
      if(d<205 && boss.phase2) choices.push('toll');
      if(d<219) choices.push('pulse');
      if(clear) choices.push('quake');
      break;
    case 'sluiceRegent':
      if(d<=108&&clear) choices.push('sweep');
      if(d>112&&d<350&&clear) choices.push('charge');
      if(d<220) choices.push('ringIn');
      break;
    case 'floodSmith':
      if(clear&&d<242) choices.push('slam');
      if(!clear||Math.hypot(p.vx,p.vy)>90) choices.push('flood');
      if(clear) choices.push('volley');
      choices.push('flood');
      break;
    case 'matron':
      if(d<150) choices.push('riptide');
      if(!game.enemies.some(e=>e.hp>0)) choices.push('summon');
      choices.push('spit');
      break;
    case 'choir': {
      const live=boss.bodies.filter(b=>b.hp>0);
      if(live.some((b,i)=>live.slice(i+1).some(other=>
        circleHit(b,other.x-b.x,other.y-b.y,p,56)!==null))) choices.push('chord');
      if(live.some(b=>lineOfSight(b,p,game.walls))) choices.push('canon');
      break;
    }
  }
  const ready=choices.filter(a=>legal.includes(a)&&(boss.cooldowns[a]??0)<=1e-8);
  return ready.find(a=>a!==boss.lastActions.at(-1))??(feet.ticks>=105?ready[0]:undefined);
}
