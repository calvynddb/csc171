import { observeEnemyWarning } from './firstKillObservation.ts';
import { addZone, emit } from './combat.ts';
import { collides, distance, lineOfSight } from './geometry.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import type { Enemy, Game } from './simulation.ts';

const LIFE_TICKS=180, TELL_TICKS=45, RECOVERY_TICKS=42, BERM_HP=42;
export interface SiltMasonBarrier {rect:Rect; owner:Enemy}
export interface SiltMasonState {
  stage:'ready'|'windup'|'built'|'recover'|'spent'; rect:Rect; hp:number; until:number;
  zoneId?:number; warnTick?:number; releaseTick?:number; recoverTick?:number; interruptedTick?:number;
}
const center=(rect:Rect)=>({x:rect.x+rect.w/2,y:rect.y+rect.h/2});
function room(game:Game,y:number):{top:number;h:number}|undefined {
  if(game.arena?.rooms)return game.arena.rooms.find(r=>y>r.top&&y<=r.top+r.h);
  return {top:game.arena?Math.floor((y-1e-6)/HEIGHT)*HEIGHT:0,h:HEIGHT};
}
function legalBerm(game:Game,rect:Rect):boolean {
  const bounds=room(game,game.player.y), c=center(rect);
  if(!bounds||distance(game.player,c)<62)return false;
  const clear=(p:Point)=>p.x>=44&&p.x<=WIDTH-44&&p.y>=bounds.top+42&&p.y<=bounds.top+bounds.h-42&&
    !collides(p,14,game.walls,game.arena)&&
    !game.zones.some(z=>z.siltBerm&&z.life>0&&Math.abs(z.x-p.x)<(z.w??0)/2+14&&Math.abs(z.y-p.y)<(z.h??0)/2+14);
  if(![rect.x,rect.x+rect.w/2,rect.x+rect.w].every(x=>
    [rect.y,rect.y+rect.h/2,rect.y+rect.h].every(y=>clear({x,y}))))return false;
  const vertical=rect.h>rect.w;
  const halfSpan=(vertical?rect.h:rect.w)/2, halfDepth=(vertical?rect.w:rect.h)/2;
  return [-1,1].some(sign=>[-halfDepth-25,0,halfDepth+25].every(offset=>clear(vertical?
    {x:c.x+offset,y:c.y+sign*(halfSpan+26)}:{x:c.x+sign*(halfSpan+26),y:c.y+offset})));
}
export function createSiltMason(game:Game,at:Point):SiltMasonState|undefined {
  const p=game.player, range=distance(at,p);
  if(range<104||range>340||!lineOfSight(at,p,game.walls,game.zones))return;
  const ux=(p.x-at.x)/range, uy=(p.y-at.y)/range;
  for(const drift of [0,-34,34]){
    const x=at.x+ux*53-uy*drift,y=at.y+uy*53+ux*drift;
    const horizontal=Math.abs(uy)>=Math.abs(ux), w=horizontal?72:18, h=horizontal?18:72;
    const rect={x:x-w/2,y:y-h/2,w,h};
    if(legalBerm(game,rect))return {stage:'ready',rect,hp:BERM_HP,until:0};
  }
}
const releaseZone=(game:Game,s:SiltMasonState)=>{
  const zone=game.zones.find(z=>z.id===s.zoneId);
  if(zone)zone.life=0;
  delete s.zoneId;
};
function recovery(game:Game,e:Enemy,s:SiltMasonState) {
  s.stage='recover';s.recoverTick=game.tick;s.until=game.tick+RECOVERY_TICKS;
  e.phase='recover';e.timer=RECOVERY_TICKS/60;
}
export function cancelSiltMason(game:Game,e:Enemy):void {
  const s=e.siltMason;if(!s)return;
  if(s.stage==='windup'){s.interruptedTick=game.tick;recovery(game,e,s);}
  if(e.hp<=0&&s.zoneId!==undefined)releaseZone(game,s);
}
export function stepSiltMason(game:Game,e:Enemy,mayAttack:()=>boolean):boolean {
  const s=e.siltMason;if(!s||e.hp<=0)return false;
  if(s.stage==='spent')return false;
  if(s.stage==='built'){
    if(game.tick<s.until)return false; // Ordinary attacks are available after the placement recovery below.
    releaseZone(game,s);s.stage='spent';return false;
  }
  if(s.stage==='recover'){
    if(game.tick<s.until){e.timer=(s.until-game.tick)/60;return true;}
    s.stage=s.zoneId===undefined?'spent':'built';s.until=(s.releaseTick??0)+LIFE_TICKS;
    e.phase='idle';e.timer=.15;return true;
  }
  if(s.stage==='windup'){
    if(e.phase!=='telegraph'){cancelSiltMason(game,e);return true;}
    if(game.tick<s.until){e.timer=(s.until-game.tick)/60;return true;}
    if(!legalBerm(game,s.rect)){cancelSiltMason(game,e);return true;}
    const c=center(s.rect), life=LIFE_TICKS/60;
    s.zoneId=addZone(game,{kind:'ward',...c,r:0,w:s.rect.w,h:s.rect.h,life,maxLife:life,
      owner:'enemy',armIn:0,slow:0,dps:0,blocksSight:true,siltBerm:true}).id;
    s.releaseTick=game.tick;
    emit(game,{type:'block',...c,tag:'siltMason'});
    recovery(game,e,s);return true;
  }
  if(e.phase!=='idle'||e.timer>0)return false;
  if(!legalBerm(game,s.rect)){s.stage='spent';return false;}
  if(!mayAttack())return true;
  s.stage='windup';s.warnTick=game.tick;s.until=game.tick+TELL_TICKS;
  e.phase='telegraph';e.timer=e.warningDuration=TELL_TICKS/60;
  const c=center(s.rect);e.aimX=c.x;e.aimY=c.y;e.angle=Math.atan2(c.y-e.y,c.x-e.x);
  observeEnemyWarning(game,e,'siltMason');
  emit(game,{type:'telegraph',...c,tag:'siltMason'});
  return true;
}
export function siltBerms(game:Game):SiltMasonBarrier[] {
  return game.enemies.flatMap(owner=>{
    const s=owner.siltMason;
    return owner.hp>0&&s?.zoneId!==undefined&&s.hp>0&&
      (s.releaseTick??Infinity)+LIFE_TICKS>game.tick?[{rect:s.rect,owner}]:[];
  });
}
export function chipSiltBerm(game:Game,b:SiltMasonBarrier,damage:number):void {
  const s=b.owner.siltMason;if(!s||s.zoneId===undefined||damage<=0)return;
  s.hp-=damage;
  if(s.hp<=0){
    releaseZone(game,s);
    const c=center(s.rect);
    game.effects.push({kind:'block',...c,radius:24,life:.24,maxLife:.24});
    emit(game,{type:'block',...c,tag:'siltBermBroken'});
  }
}
export function splashSiltBerms(game:Game,point:Point,radius:number,damage:number):void {
  for(const b of siltBerms(game)){
    const {x,y,w,h}=b.rect;
    if(distance(point,{x:Math.max(x,Math.min(x+w,point.x)),y:Math.max(y,Math.min(y+h,point.y))})<=radius)
      chipSiltBerm(game,b,damage);
  }
}
