import {driver} from './paired-bot-controller.mjs';
import {collides,distance} from '../src/crawler/geometry.ts';
import {DT,PLAYER_RADIUS} from '../src/crawler/simulation.ts';
import {bossTiming} from '../src/crawler/champion.ts';

export function arc(p,e,vx,vy){
  const t=distance(p,e)/375;
  const x=e.x-p.x+vx*t,y=e.y-p.y+vy*t;
  const angle=Math.atan2(y,x)-(p.vy<0?-1:1)*1.1*(Math.hypot(x,y)/375+DT)/2;
  return {aimX:p.x+200*Math.cos(angle),aimY:p.y+200*Math.sin(angle)};
}

export function lineUp(p,e,disc){
  const d=distance(e,disc);
  if(d<20||distance(p,disc)<d)return;
  return {x:e.x+125*(e.x-disc.x)/d,y:e.y+125*(e.y-disc.y)/d};
}

export function escape(p,b,range,clear){
  const slam=b.action==='slam',cx=Math.cos(b.angle),cy=Math.sin(b.angle);
  const margin=(x,y)=>slam?Math.hypot(x-b.aimX,y-b.aimY)-range-11:
    Math.max(Math.abs((x-b.x)*cy-(y-b.y)*cx)-31,Math.abs((x-b.x)*cx+(y-b.y)*cy-range/2)-range/2-11);
  const now=margin(p.x,p.y);
  if(now>32)return;
  let best=-Infinity,result;
  for(let i=0;i<16;i++){
    const x=Math.cos(i*Math.PI/8),y=Math.sin(i*Math.PI/8);
    if(![16,36,60,85].every(d=>clear({x:p.x+d*x,y:p.y+d*y})))continue;
    const score=margin(p.x+85*x,p.y+85*y);
    if(score>best){
      best=score;
      result={moveX:x,moveY:y,dodge:p.dodgeCooldown<=0&&now<5&&(b.phase==='active'||b.timer<.23)};
    }
  }
  return result;
}

export function driverV2(weapon,persona){
  const base=driver(weapon,persona);
  let prev;
  return run=>{
    const move=base(run),g=run.game,p=g.player,b=g.boss;
    if(move.aimX===undefined)return move;
    const clear=q=>!collides(q,PLAYER_RADIUS,g.walls,g.arena);
    if(weapon==='chakram'){
      const e=[...g.enemies,b].find(o=>o&&o.x===move.aimX&&o.y===move.aimY);
      if(e){
        const tracked=prev?.ref===e&&prev.tick===g.tick-1&&distance(prev,e)<4;
        Object.assign(move,arc(p,e,tracked?(e.x-prev.x)/DT:0,tracked?(e.y-prev.y)/DT:0));
        prev={ref:e,x:e.x,y:e.y,tick:g.tick};
        const disc=g.projectiles.find(s=>s.owner==='player'&&s.source==='chakram');
        if(disc&&disc.t>=disc.flight*.7&&!move.dodge&&!b){
          const q=lineUp(p,e,disc);
          if(q&&clear(q)&&clear({x:(p.x+q.x)/2,y:(p.y+q.y)/2})){
            move.moveX=q.x-p.x;move.moveY=q.y-p.y;
          }
        }
      }
    }
    if(b&&['slam','quake'].includes(b.action)&&['active','telegraph'].includes(b.phase)){
      const avoid=escape(p,b,bossTiming(b.action,g.depth).range,clear);
      if(avoid)Object.assign(move,avoid);
    }
    return move;
  };
}
