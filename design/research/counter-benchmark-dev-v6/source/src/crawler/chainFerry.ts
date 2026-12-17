import { observeEnemyWarning } from './firstKillObservation.ts';
import { emit } from './combat.ts';
import { collides, distance } from './geometry.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import type { Point } from './planner.ts';
import type { Enemy, Game } from './simulation.ts';

const RADIUS=14, NEAR_PLAYER=34, LANDING_GAP=59;
const WARN_TICKS=40, TRAVEL_TICKS=60, RECOVER_TICKS=38;
export interface ChainFerryState {
  stage:'ready'|'windup'|'crossing'|'recover'|'done';
  // Start and end are fixed world coordinates, committed before the enemy joins the wave.
  from:Point; to:Point; until:number; castHp?:number; readyTick?:number;
  warnTick?:number; releaseTick?:number; landedTick?:number; recoverTick?:number; interruptedTick?:number;
}
const pointAt=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const safeRoom=(y:number,game:Game)=>{
  if(game.arena?.rooms)return game.arena.rooms.find(r=>y>r.top&&y<r.top+r.h);
  const top=game.arena?Math.floor(y/HEIGHT)*HEIGHT:0;
  return {top,h:HEIGHT};
};
function safeRail(game:Game,from:Point,to:Point,enemy?:Enemy):boolean {
  const room=safeRoom(from.y,game);
  if(!room)return false;
  const inside=(p:Point)=>p.x>=42&&p.x<=WIDTH-42&&p.y>=room.top+44&&p.y<=room.top+room.h-44;
  if(!inside(from)||!inside(to)||distance(to,game.player)<LANDING_GAP)return false;
  if(game.enemies.some(other=>other!==enemy&&other.hp>0&&distance(other,to)<RADIUS+20))return false;
  const ticks=Math.max(1,Math.ceil(distance(from,to)/5));
  for(let i=0;i<=ticks;i++){
    const p=pointAt(from,to,i/ticks);
    if(!inside(p)||collides(p,RADIUS,game.walls,game.arena)||distance(p,game.player)<NEAR_PLAYER)return false;
  }
  return true;
}

/** A fixed rail must fit one combat room and finish in a materially different lane. */
export function createChainFerry(game:Game,at:Point):ChainFerryState|undefined {
  const sign=at.x<WIDTH/2?1:-1;
  const start=at.x<WIDTH/2?'left':'right';
  const candidates=[235,200,165,138].flatMap(gap=>[0,50,-50,75,-75].map(dy=>
    ({x:at.x+sign*gap,y:at.y+dy})));
  const facing=(p:Point)=>Math.atan2(p.y-game.player.y,p.x-game.player.x);
  const angleFrom=facing(at), difference=(p:Point)=>Math.abs(Math.atan2(Math.sin(facing(p)-angleFrom),Math.cos(facing(p)-angleFrom)));
  const viable=candidates.filter(p=>safeRail(game,at,p)&&(distance(p,game.player)>=95&&distance(p,game.player)<=365)&&
    ((p.x<WIDTH/2?'left':'right')!==start||difference(p)>=.52));
  viable.sort((a,b)=>difference(b)-difference(a)||Math.abs(distance(a,game.player)-160)-Math.abs(distance(b,game.player)-160));
  if(!viable[0])return;
  return {stage:'ready',from:{x:at.x,y:at.y},to:viable[0],until:0};
}

function recover(game:Game,e:Enemy,s:ChainFerryState):void {
  s.stage='recover';s.recoverTick=game.tick;s.until=game.tick+RECOVER_TICKS;
  e.phase='recover';e.timer=RECOVER_TICKS/60;
}
export function cancelChainFerry(game:Game,e:Enemy):void {
  const s=e.chainFerry;
  if(!s||s.stage==='done'||s.stage==='recover')return;
  s.interruptedTick=game.tick;
  recover(game,e,s);
}

/** One harmless crossing per wave body; the rider doesn't get its first attack for free. */
export function stepChainFerry(game:Game,e:Enemy,mayAttack:()=>boolean):boolean {
  const s=e.chainFerry;
  if(!s||s.stage==='done'||e.hp<=0)return false;
  if(s.stage==='recover'){
    if(game.tick<s.until){e.timer=(s.until-game.tick)/60;return true;}
    s.stage='done';e.phase='idle';e.timer=.15;return true;
  }
  if(s.stage==='ready'){
    if(e.phase!=='idle'||e.timer>0)return false;
    if(game.player.hp<=game.player.maxHp*.25||distance(e,s.from)>3||!safeRail(game,e,s.to,e)){
      s.stage='done';s.interruptedTick=game.tick;return false;
    }
    s.readyTick??=game.tick;
    if(!mayAttack()){
      if(game.tick-s.readyTick<105)return true;
      delete e.pressureWait;s.stage='done';s.interruptedTick=game.tick;
      return false;
    }
    s.warnTick=game.tick;s.until=game.tick+WARN_TICKS;s.stage='windup';s.castHp=e.hp;
    e.phase='telegraph';e.timer=e.warningDuration=WARN_TICKS/60;
    e.angle=Math.atan2(s.to.y-e.y,s.to.x-e.x);e.aimX=s.to.x;e.aimY=s.to.y;e.lock=0;
    observeEnemyWarning(game,e,'chainFerry');
    emit(game,{type:'telegraph',x:s.to.x,y:s.to.y,tag:'chainFerry'});
    return true;
  }
  if(s.stage==='windup'){
    if(e.phase!=='telegraph'||e.hp<(s.castHp??e.hp)){
      cancelChainFerry(game,e);return true;
    }
    if(game.tick<s.until){e.timer=(s.until-game.tick)/60;return true;}
    if(!safeRail(game,e,s.to,e)){cancelChainFerry(game,e);return true;}
    s.stage='crossing';s.releaseTick=game.tick;s.until=game.tick+TRAVEL_TICKS;
    e.phase='active';e.timer=TRAVEL_TICKS/60;
    return true;
  }
  if(e.phase!=='active'||!safeRail(game,e,s.to,e)){
    cancelChainFerry(game,e);return true;
  }
  const t=Math.min(1,Math.max(0,(game.tick-s.releaseTick!)/TRAVEL_TICKS));
  // The fixed rail was sampled at 5-unit intervals, more tightly than the travel step.
  const point=pointAt(s.from,s.to,t);
  if(collides(point,RADIUS,game.walls,game.arena)||distance(point,game.player)<NEAR_PLAYER||
    game.enemies.some(other=>other!==e&&other.hp>0&&!other.entry&&distance(other,point)<RADIUS+11)){
    cancelChainFerry(game,e);return true;
  }
  e.x=point.x;e.y=point.y;e.timer=Math.max(0,(s.until-game.tick)/60);
  if(t>=1){s.landedTick=game.tick;recover(game,e,s);}
  return true;
}

const snap=(n:number)=>Math.round(n/2)*2;
function pixel(ctx:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number){
  ctx.fillStyle=color;ctx.fillRect(snap(x),snap(y),w,h);
}

/** World-space rail links and a docking outline, visible before movement and during transit. */
export function paintChainFerryGround(ctx:CanvasRenderingContext2D,e:Enemy,tick:number):void {
  const s=e.chainFerry;
  if(!s||e.hp<=0||!(s.stage==='windup'||s.stage==='crossing'))return;
  const path=distance(s.from,s.to),n=Math.max(1,Math.floor(path/13));
  const dx=(s.to.x-s.from.x)/path,dy=(s.to.y-s.from.y)/path;
  ctx.save();
  const filled=s.stage==='windup'?Math.min(1,Math.max(0,(tick-s.warnTick!)/WARN_TICKS)):1;
  for(let i=0;i<=n;i++){
    const t=i/n,{x,y}=pointAt(s.from,s.to,t);
    pixel(ctx,'#142d36',x-5,y-3,10,8);
    pixel(ctx,t<=filled?'#72c6c5':'#40676c',x-4,y-2,8,4);
    pixel(ctx,'#b3c48f',x-2-dy*4,y-2+dx*4,4,2);
  }
  const {x,y}=s.to;
  for(const a of [-1,1])for(const b of [-1,1]){
    pixel(ctx,'#52b2b7',x+a*16-2,y+b*13-2,6,4);
    pixel(ctx,'#9de2cc',x+a*17-2,y+b*13-2,2,6);
  }
  pixel(ctx,'#e1aa64',x-4,y-2,8,4);
  ctx.restore();
}

/** Compact ferry deck, chain spindle, and bell over the Lamprey rig. */
export function paintChainFerryCrest(ctx:CanvasRenderingContext2D,e:Enemy,x:number,y:number,_tick:number):void {
  const s=e.chainFerry;
  if(!s||e.hp<=0)return;
  ctx.save();
  const deck=s.stage==='crossing'||s.stage==='windup';
  if(deck){
    pixel(ctx,'#10242d',x-19,y+3,38,8);
    pixel(ctx,'#35686e',x-17,y+2,34,6);
    pixel(ctx,'#69a29a',x-12,y,24,4);
    pixel(ctx,'#9b6841',x-13,y+2,4,5);pixel(ctx,'#9b6841',x+9,y+2,4,5);
  }
  pixel(ctx,'#17343a',x-11,y-22,22,4);
  pixel(ctx,'#477971',x-9,y-26,18,6);
  pixel(ctx,'#81b2a1',x-5,y-29,10,3);
  const glowing=s.stage==='windup';
  pixel(ctx,glowing?'#fff1a9':'#d4aa67',x+5,y-32,6,5);
  pixel(ctx,'#653852',x+7,y-27,2,2);
  ctx.restore();
}
