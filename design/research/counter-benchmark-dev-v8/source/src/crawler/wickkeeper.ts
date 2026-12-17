import { observeEnemyWarning } from './firstKillObservation.ts';
import { ENEMIES } from './content.ts';
import { emit, inZone } from './combat.ts';
import { collides, distance, lineOfSight } from './geometry.ts';
import { HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import type { Enemy, Game } from './simulation.ts';

const SIGNAL_TICKS=33, RECOVERY_TICKS=35, MAX_WAIT_TICKS=158;
const MAX_ALLY_RANGE=310;
type AbortReason='interrupted'|'blocked'|'expired'|'allyLost';
export interface WickkeeperState {
  stage:'ready'|'windup'|'recover'|'done'|'cancelled';
  allyId:number; deadline:number; until:number;
  signalFrom?:Point; signalAt?:Point;
  windupTick?:number; signalTick?:number; completedTick?:number;
  abortTick?:number; reason?:AbortReason; windupHp?:number;
}
const roomOf=(game:Game,y:number)=>game.arena?.rooms?.find(r=>y>r.top&&y<=r.top+r.h)?.top??
  Math.floor((y-1e-6)/HEIGHT)*HEIGHT;
const lerp=(a:Point,b:Point,t:number):Point=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});

function safeRoute(game:Game,at:Point,ally:Enemy,locked?:Point):{from:Point;target:Point}|undefined {
  if(ally.hp<=0||ally.stun>0||distance(at,ally)<32||distance(at,ally)>MAX_ALLY_RANGE||
    roomOf(game,at.y)!==roomOf(game,ally.y)||!lineOfSight(at,ally,game.walls,game.zones))return;
  const radius=ENEMIES[ally.kind].radius;
  const response=ally.reinforcementMove;
  const route=locked??(response?.targetX!==undefined&&response.targetY!==undefined?
    {x:response.targetX,y:response.targetY}:undefined);
  const reaches=distance(ally,game.player);
  const lean=(turn:number)=>{
    const a=Math.atan2(game.player.y-ally.y,game.player.x-ally.x)+turn;
    const amount=Math.min(72,Math.max(36,reaches-80));
    return {x:ally.x+Math.cos(a)*amount,y:ally.y+Math.sin(a)*amount};
  };
  for(const next of route?[route]:[lean(0),lean(.56),lean(-.56)]){
    const gap=distance(ally,next);
    if(gap<18||gap>225||roomOf(game,next.y)!==roomOf(game,ally.y)||distance(next,game.player)<64)continue;
    const safe=(p:Point)=>!collides(p,radius+2,game.walls,game.arena)&&!game.zones.some(z=>
      z.life>0&&z.armIn<=0&&(z.dps>0||z.slow>=.4)&&inZone(p,z));
    const divisions=Math.ceil(gap/16);
    if(Array.from({length:divisions},(_,i)=>(i+1)/divisions).every(t=>safe(lerp(ally,next,t))))
      return {from:{x:ally.x,y:ally.y},target:{...next}};
  }
}

/** The ally must already exist, be reachable, and have a plausible path. Nothing gets spawned. */
export function createWickkeeper(game:Game,at:Point,allyId:number):WickkeeperState|undefined {
  const ally=game.enemies.find(e=>e.id===allyId);
  if(!ally||!safeRoute(game,at,ally))return;
  return {stage:'ready',allyId,deadline:game.tick+MAX_WAIT_TICKS,until:game.tick};
}
function abort(game:Game,enemy:Enemy,reason:AbortReason):void {
  const s=enemy.wickkeeper;
  if(!s||s.stage==='done'||s.stage==='cancelled'||s.stage==='recover')return;
  const wasSignaling=s.stage==='windup';
  s.abortTick=game.tick;s.reason=reason;
  delete s.signalFrom;delete s.signalAt;
  if(wasSignaling&&enemy.hp>0){
    s.stage='recover';s.until=game.tick+RECOVERY_TICKS;
    enemy.phase='recover';enemy.timer=RECOVERY_TICKS/60;
  }else s.stage='cancelled';
}
export function cancelWickkeeper(game:Game,enemy:Enemy):void { abort(game,enemy,'interrupted'); }

/** A warning and recovery for this actor only: no extra attack slot, buff, damage, or target lock. */
export function stepWickkeeper(game:Game,enemy:Enemy,_mayAttack:()=>boolean):boolean {
  const s=enemy.wickkeeper;
  if(!s||s.stage==='done'||s.stage==='cancelled')return false;
  if(enemy.hp<=0){abort(game,enemy,'interrupted');return false;}
  if(s.stage==='recover'){
    if(game.tick<s.until){enemy.timer=(s.until-game.tick)/60;return true;}
    s.completedTick=game.tick;s.stage=s.abortTick===undefined?'done':'cancelled';
    enemy.phase='idle';enemy.timer=.12;return true;
  }
  if(game.tick>=s.deadline){abort(game,enemy,'expired');return false;}
  if(enemy.stun>0||(s.stage==='windup'&&enemy.hp<(s.windupHp??enemy.hp))){
    abort(game,enemy,'interrupted');return true;
  }
  const ally=game.enemies.find(e=>e.id===s.allyId&&e.id!==enemy.id&&e.hp>0&&e.homeChunk===enemy.homeChunk);
  if(!ally){abort(game,enemy,'allyLost');return false;}
  if(s.stage==='windup'){
    if(enemy.phase!=='idle'){abort(game,enemy,'blocked');return false;}
    if(game.tick<s.until)return true;
    // Release nothing unless the telegraphed lane still exists. The partner was not buffed.
    if(!s.signalFrom||!s.signalAt||!safeRoute(game,enemy,ally,s.signalAt)){
      abort(game,enemy,'blocked');return true;
    }
    s.signalTick=game.tick;s.stage='recover';s.until=game.tick+RECOVERY_TICKS;
    enemy.phase='recover';enemy.timer=RECOVERY_TICKS/60;
    return true;
  }
  if(enemy.entry||enemy.phase!=='idle'||enemy.timer>0||ally.entry||ally.phase==='reveal')return false;
  if(game.tick+SIGNAL_TICKS>=s.deadline){abort(game,enemy,'expired');return false;}
  const route=safeRoute(game,enemy,ally);
  if(!route){abort(game,enemy,'blocked');return false;}
  s.stage='windup';s.windupTick=game.tick;s.until=game.tick+SIGNAL_TICKS;
  s.windupHp=enemy.hp;s.signalFrom=route.from;s.signalAt=route.target;
  enemy.angle=Math.atan2(ally.y-enemy.y,ally.x-enemy.x);enemy.vx=0;enemy.vy=0;
  observeEnemyWarning(game,enemy,'wickkeeper');
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'wickkeeper'});
  return true;
}

const pixel=(ctx:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number)=>{
  ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);
};

/** World-space signal and silhouette details. Reads tick only; reduced motion keeps the full cue. */
export function paintWickkeeper(ctx:CanvasRenderingContext2D,game:Game,enemy:Enemy,reducedMotion=false):void {
  const s=enemy.wickkeeper;
  if(!s||enemy.hp<=0||enemy.entry||enemy.phase==='reveal')return;
  const lift=s.stage==='windup'?12:s.stage==='recover'?3:0;
  const side=Math.cos(enemy.angle)>=0?1:-1;
  const x=enemy.x+side*12, y=enemy.y-16-lift;
  ctx.save();
  // Copper handle and a stepped lantern housing distinguish the support from a normal Caster.
  pixel(ctx,'#201b2e',x-4,y-8,8,16);
  pixel(ctx,'#4b2d32',x-3,y-6,6,12);
  pixel(ctx,'#ac5e42',x-3,y-2,6,7);
  pixel(ctx,'#ddb072',x-2,y-3,4,5);
  pixel(ctx,s.stage==='windup'?'#fff5ad':'#a7c580',x-1,y-1,2,4);
  pixel(ctx,'#f9ce88',x-3,y+6,6,2);
  pixel(ctx,'#322c40',enemy.x-6,enemy.y-21,12,3);
  pixel(ctx,'#8a677b',enemy.x-5,enemy.y-22,10,2);
  if(s.signalFrom&&s.signalAt&&(s.stage==='windup'||s.stage==='recover'&&s.signalTick!==undefined&&game.tick-s.signalTick<13)){
    const a=s.signalFrom,b=s.signalAt,length=distance(a,b),ux=(b.x-a.x)/length,uy=(b.y-a.y)/length;
    const count=Math.max(2,Math.floor(length/10));
    const progress=s.stage==='windup'&&s.windupTick!==undefined?
      Math.max(0,Math.min(1,(game.tick-s.windupTick)/SIGNAL_TICKS)):1;
    for(let i=1;i<=count;i++){
      const t=i/count,p=lerp(a,b,t),lit=reducedMotion||t<=progress;
      pixel(ctx,lit?'#f7d790':'#7e6057',p.x-1,p.y-1,lit?3:2,lit?3:2);
    }
    for(const sign of [-1,1]){
      for(let i=0;i<6;i++){
        const wx=b.x-ux*i-uy*i*sign*.7,wy=b.y-uy*i+ux*i*sign*.7;
        pixel(ctx,'#f7d790',wx-1,wy-1,2,2);
      }
    }
  }
  ctx.restore();
}
