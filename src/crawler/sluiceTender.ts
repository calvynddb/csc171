import { observeEnemyWarning } from './firstKillObservation.ts';
import { addZone, emit, inZone } from './combat.ts';
import type { Zone } from './combat.ts';
import { circleHit, collides, distance, lineOfSight } from './geometry.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import type { Point } from './planner.ts';
import type { Enemy, Game } from './simulation.ts';

const KEY_RADIUS=12, KEY_HP=18, PLAYER_CLEARANCE=14;
const WARN_TICKS=54, CURRENT_TICKS=69, RECOVER_TICKS=49, NEXT_CAST_TICKS=265;
type SluiceLane=Pick<Zone,'x'|'y'|'r'|'w'|'h'|'angle'> & {angle:number;w:number;h:number};
export interface SluiceKey extends Point {id:number; hp:number}
export interface SluiceTenderState {
  stage:'ready'|'windup'|'current'|'recover'; until:number; readyAt:number;
  lane?:SluiceLane; key?:SluiceKey; zoneId?:number; warnTick?:number; releaseTick?:number;
  interruptedTick?:number; recoverTick?:number;
}
export const createSluiceTender=():SluiceTenderState=>({stage:'ready',until:0,readyAt:0});

function roomFor(game:Game,y:number) {
  if(game.arena?.rooms) return game.arena.rooms.find(({top,h})=>y>top&&y<=top+h);
  const top=game.arena?Math.max(game.arena.bounds.y,Math.floor((y-1e-6)/HEIGHT)*HEIGHT):0;
  return {top,h:HEIGHT};
}

const lanePoint=(lane:SluiceLane,along:number,side:number):Point=>({
  x:lane.x+Math.cos(lane.angle)*along-Math.sin(lane.angle)*side,
  y:lane.y+Math.sin(lane.angle)*along+Math.cos(lane.angle)*side,
});

function safeLane(game:Game,lane:SluiceLane,player:Point):boolean {
  const room=roomFor(game,player.y);
  if(!room)return false;
  const clear=(p:Point)=>p.x>=36&&p.x<=WIDTH-36&&p.y>=room.top+38&&p.y<=room.top+room.h-38&&
    !collides(p,PLAYER_CLEARANCE,game.walls,game.arena)&&!game.zones.some(z=>
      z.owner==='enemy'&&z.life>0&&z.armIn<=0&&(z.slow>=.4||z.dps>0)&&inZone(p,z));
  if(![-lane.w/2,0,lane.w/2].every(a=>[-lane.h/2,0,lane.h/2].every(b=>clear(lanePoint(lane,a,b)))))return false;
  for(const side of [-1,1]){
    // A walkable, full-length runway on at least one side. Compound hazards may not occupy it.
    const runway=[-lane.w/2,0,lane.w/2].flatMap(a=>[lane.h/2+12,lane.h/2+30,lane.h/2+47]
      .map(b=>lanePoint(lane,a,side*b)));
    if(!runway.every(clear))continue;
    if(game.enemies.some(e=>e.hp>0&&runway.some(p=>distance(e,p)<23)))continue;
    // If the player is already inside the warning, prove one short walking route out now.
    if(inZone(player,lane as Zone)){
      const ux=Math.cos(lane.angle),uy=Math.sin(lane.angle);
      const along=(player.x-lane.x)*ux+(player.y-lane.y)*uy;
      const out=lanePoint(lane,along,side*(lane.h/2+28));
      if(![.25,.5,.75,1].every(t=>clear({x:player.x+(out.x-player.x)*t,y:player.y+(out.y-player.y)*t})))continue;
    }
    return true;
  }
  return false;
}

function arrangement(game:Game,enemy:Point,player:Point):{lane:SluiceLane; key:Point}|undefined {
  const gap=distance(enemy,player);
  if(gap<88||gap>340||!lineOfSight(enemy,player,game.walls,game.zones))return;
  const angle=Math.atan2(player.y-enemy.y,player.x-enemy.x);
  for(const turn of [0,.52,-.52]) {
    const a=angle+turn, center={x:player.x-Math.cos(a)*22,y:player.y-Math.sin(a)*22};
    const lane={...center,r:0,w:108,h:36,angle:a};
    const offset=turn<0?-1:1;
    const key={x:enemy.x+Math.cos(a)*29-Math.sin(a)*offset*15,y:enemy.y+Math.sin(a)*29+Math.cos(a)*offset*15};
    if(collides(key,KEY_RADIUS,game.walls,game.arena)||!lineOfSight(player,key,game.walls,game.zones))continue;
    if(safeLane(game,lane,player))return {lane,key};
  }
}
export const canDeploySluice=(game:Game,enemy:Point,player:Point=game.player)=>!!arrangement(game,enemy,player);

function enterRecovery(game:Game,enemy:Enemy):void {
  const s=enemy.sluiceTender;
  if(!s)return;
  s.stage='recover'; s.until=game.tick+RECOVER_TICKS; s.recoverTick=game.tick;
  enemy.phase='recover'; enemy.timer=RECOVER_TICKS/60;
}
export function cancelSluiceTender(game:Game,enemy:Enemy):void {
  const s=enemy.sluiceTender;
  if(s?.stage!=='windup')return;
  if(s.key){
    game.effects.push({kind:'block',x:s.key.x,y:s.key.y,radius:18,life:.22,maxLife:.22});
    emit(game,{type:'block',x:s.key.x,y:s.key.y,tag:'sluiceKey'});
  }
  delete s.key; delete s.lane; s.interruptedTick=game.tick;
  enterRecovery(game,enemy);
}

/** Only the opted-in actor may enter a new cast; degrades to normal AI if geometry cannot support it. */
export function stepSluiceTender(game:Game,enemy:Enemy,mayAttack:()=>boolean):boolean {
  const s=enemy.sluiceTender;
  if(!s||enemy.hp<=0)return false;
  if(s.stage==='windup'){
    if(enemy.phase!=='telegraph'||!s.key||s.key.hp<=0){cancelSluiceTender(game,enemy);return true;}
    if(game.tick<s.until){enemy.timer=(s.until-game.tick)/60;return true;}
    if(!s.lane||!safeLane(game,s.lane,game.player)){cancelSluiceTender(game,enemy);return true;}
    const length=CURRENT_TICKS/60;
    s.zoneId=addZone(game,{...s.lane,kind:'flood',owner:'enemy',ownerId:enemy.id,life:length,maxLife:length,
      armIn:0,slow:.25,dps:0,blocksSight:false,sluiceCurrent:true}).id;
    delete s.key;s.stage='current';s.until=game.tick+CURRENT_TICKS;s.releaseTick=game.tick;
    enemy.phase='active';enemy.timer=length;
    return true;
  }
  if(s.stage==='current'){
    if(game.tick>=s.until)enterRecovery(game,enemy);
    else enemy.timer=(s.until-game.tick)/60;
    return true;
  }
  if(s.stage==='recover'){
    if(game.tick<s.until){enemy.timer=(s.until-game.tick)/60;return true;}
    s.stage='ready';s.readyAt=game.tick+NEXT_CAST_TICKS;
    delete s.lane;delete s.zoneId;
    enemy.phase='idle';enemy.timer=.12;
    return true;
  }
  if(enemy.phase!=='idle'||enemy.timer>0||game.tick<s.readyAt)return false;
  const next=arrangement(game,enemy,game.player);
  if(!next)return false;
  if(!mayAttack())return true;
  s.stage='windup';s.lane=next.lane;s.key={...next.key,hp:KEY_HP,id:game.nextId++};
  s.until=game.tick+WARN_TICKS;s.warnTick=game.tick;
  enemy.phase='telegraph';enemy.timer=enemy.warningDuration=WARN_TICKS/60;
  enemy.angle=Math.atan2(next.key.y-enemy.y,next.key.x-enemy.x);
  enemy.aimX=next.key.x;enemy.aimY=next.key.y;enemy.hit=false;
  observeEnemyWarning(game,enemy,'sluiceTender');
  emit(game,{type:'telegraph',x:next.key.x,y:next.key.y,tag:'sluiceTender'});
  return true;
}
export function sluiceKeys(game:Game):{enemy:Enemy;key:SluiceKey}[] {
  return game.enemies.flatMap(enemy=>enemy.hp>0&&enemy.sluiceTender?.stage==='windup'&&enemy.sluiceTender.key?
    [{enemy,key:enemy.sluiceTender.key}]:[]);
}
export function sluiceKeyHit(start:Point,dx:number,dy:number,key:SluiceKey,extra:number) {
  return circleHit(start,dx,dy,key,KEY_RADIUS+extra);
}
export function damageSluiceKey(game:Game, enemy:Enemy,amount:number):void {
  const key=enemy.sluiceTender?.key;
  if(!key||amount<=0)return;
  key.hp-=amount;
  if(key.hp<=0)cancelSluiceTender(game,enemy);
  else game.effects.push({kind:'hit',x:key.x,y:key.y,radius:12,life:.12,maxLife:.12});
}
export function splashSluiceKeys(game:Game,at:Point,radius:number,damage:number):void {
  for(const {enemy,key} of sluiceKeys(game))if(distance(key,at)<=radius+KEY_RADIUS)damageSluiceKey(game,enemy,damage);
}
