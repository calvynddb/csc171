import { ENEMIES } from './content.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { addZone, emit } from './combat.ts';
import { collides, distance } from './geometry.ts';
import type { WallHit } from './geometry.ts';
import type { Point, Rect, Trap } from './planner.ts';
import { WIDTH } from './planner.ts';
import { DT, enemyAirborne, PLAYER_RADIUS } from './simulation.ts';
import type { Game } from './simulation.ts';
import { chunkAt, chunkIndexAt, roomHeight, roomPoint, roomTop } from './strip.ts';
import type { StripChunk, StripRun } from './strip.ts';
import { trapState } from './traps.ts';

type RoomRelicId = 'borrowedTrap'|'sluiceChalk'|'locksmithChalk'|'floodSalvage';
type TimedTrap = Extract<Trap,{kind:'jet'}> | (Point & {kind:'steam'|'spikes';phase:number});
export interface RoomRelicState {
  borrowedTrap?:{index:number;cycle:number;hitIds:number[]};
  sluice?:{wall:Rect;spent:boolean};
  locksmith?:Point & {axis:'x'|'y';armedUntil:number;closedUntil:number;spent:boolean};
  salvage?:Point & {used:boolean};
  salvageChecked?:true;
}
type ActorSnapshot=Map<number,Point>;
const activeRuns=new WeakMap<Game,StripRun>();
const SEAL_HALF_LENGTH=68;
const active=(run:StripRun,id:RoomRelicId) => !!run.game.relicKit && !!run.game.player.build?.relics?.includes(id);
const currentChunk=(run:StripRun) => chunkAt(run,chunkIndexAt(run.game.player.y,!!run.options.gated,run.chunks));
const ticks=(seconds:number) => Math.round(seconds/DT);
const trapCycle=(trap:TimedTrap,tick:number) => Math.floor((tick+trap.phase)/ticks(STRIP_SETTINGS.traps[trap.kind].period));
const timedTrap=(trap:Trap):trap is TimedTrap => trap.kind==='spikes'||trap.kind==='steam'||trap.kind==='jet';

function feedback(run:StripRun,point:Point,name:string,life=0.45) {
  run.game.message=name;
  run.game.effects.push({kind:'wake',x:point.x,y:point.y,radius:30,life,maxLife:life});
  emit(run.game,{type:'item',x:point.x,y:point.y,tag:'roomRelic'});
}

/** The currently borrowed cycle, including warning; a prior cycle never grants immunity. */
export function borrowedTrapCycle(run:StripRun,chunk:StripChunk,index:number,trap:Trap) {
  const mark=chunk.relics?.borrowedTrap;
  return active(run,'borrowedTrap') && mark?.index===index && timedTrap(trap) && trapCycle(trap,run.game.tick)===mark.cycle ? mark : undefined;
}

/** The visible chalk mark exists through the borrowed cycle, not for later hostile cycles. */
export function borrowedTrapMarked(run:StripRun,chunk:StripChunk,index:number,trap:Trap) {
  const mark=chunk.relics?.borrowedTrap;
  return active(run,'borrowedTrap') && mark?.index===index && timedTrap(trap) && trapCycle(trap,run.game.tick)<=mark.cycle;
}

/** Snapshot only what enemy crossings need, keeping old modes free of additional state. */
export function captureRoomRelicActors(run:StripRun):ActorSnapshot|undefined {
  if (active(run,'sluiceChalk')) activeRuns.set(run.game,run);
  if (!active(run,'locksmithChalk') || !run.chunks.some(chunk => {
    const seal=chunk.relics?.locksmith;
    return seal && (!seal.spent&&seal.armedUntil>=run.game.tick || seal.closedUntil>=run.game.tick);
  })) return undefined;
  return new Map(run.game.enemies.filter(enemy=>enemy.hp>0&&!enemyAirborne(enemy)).map(enemy=>[enemy.id,{x:enemy.x,y:enemy.y}]));
}

const wallDistance=(point:Point,wall:Rect) => Math.hypot(point.x-Math.max(wall.x,Math.min(point.x,wall.x+wall.w)),
  point.y-Math.max(wall.y,Math.min(point.y,wall.y+wall.h)));
const inside=(point:Point,chunk:StripChunk,margin:number) => point.y>roomTop(chunk)+margin &&
  point.y<roomTop(chunk)+roomHeight(chunk)-margin && point.x>margin && point.x<WIDTH-margin;

/** The real enemy projectile/cover contact, not a proximity or projectile-disappearance heuristic. */
export function noteRoomRelicCoverImpact(game:Game,point:Point,normal:WallHit):void {
  const run=activeRuns.get(game);
  if (!run || !active(run,'sluiceChalk')) return;
  for (const chunk of run.chunks) {
    const mark=chunk.relics?.sluice;
    if (!mark || mark.spent || chunk.gateOpen || wallDistance(point,mark.wall)>4.3) continue;
    mark.spent=true;
    const nx=normal.nx,ny=nx===0?normal.ny:0;
    const floor={x:point.x+nx*8,y:point.y+ny*8};
    let length=0;
    for (let step=12;step<=144;step+=12) {
      const probe={x:floor.x+nx*step,y:floor.y+ny*step};
      if (!inside(probe,chunk,28) || collides(probe,8,game.walls,game.arena)) break;
      length=step;
    }
    if (length>0) addZone(game,{kind:'flood',x:floor.x+nx*length/2,y:floor.y+ny*length/2,w:length,h:44,
      angle:Math.atan2(ny,nx),r:length/2,owner:'player',life:2.4,maxLife:2.4,slow:0.62,dps:4,blocksSight:false,armIn:0});
    feedback(run,point,'Sluice Chalk: current released.');
    break;
  }
}

/** True consumes this interact. Shrines and the descent never share the room-chalk input. */
export function interactRoomRelic(run:StripRun):boolean {
  if (!run.game.relicKit) return false;
  const {game}=run, {player}=game, chunk=currentChunk(run);
  if (!chunk?.entered || chunk.landmark==='shrine') return false;
  const state=chunk.relics, cache=state?.salvage;
  if (active(run,'floodSalvage') && cache && !cache.used && distance(cache,player)<=40) {
    cache.used=true;
    const restored=Math.min(player.maxHp-player.hp,player.maxHp*0.12);
    player.hp+=restored;
    game.healing+=restored;
    player.itemCooldown=0;
    player.dodgeCooldown=0;
    feedback(run,cache,'Flood Salvage: recovered supplies.');
    return true;
  }
  if (chunk.gateOpen!==false) return false;
  if (active(run,'borrowedTrap')&&!state?.borrowedTrap) {
    const candidates=(chunk.plan.traps??[]).flatMap((trap,index) => {
      if (!timedTrap(trap)||trapState(trap,game.tick)!=='idle') return [];
      const point=roomPoint(chunk,trap), reach=trap.kind==='jet'?62:52, d=distance(player,point);
      return d<=reach?[{index,trap,point,d}]:[];
    }).sort((a,b)=>a.d-b.d||a.index-b.index);
    const nearest=candidates[0];
    if (nearest) {
      (chunk.relics??={}).borrowedTrap={index:nearest.index,cycle:trapCycle(nearest.trap,game.tick)+1,hitIds:[]};
      feedback(run,nearest.point,'Borrowed Trap: next cycle targets enemies.');
      return true;
    }
  }
  const cover=chunk.plan.walls.map(wall=>({...wall,...roomPoint(chunk,wall)}));
  if (active(run,'sluiceChalk')&&!state?.sluice) {
    const nearest=cover.map(wall=>({wall,d:wallDistance(player,wall)})).filter(v=>v.d<=47).sort((a,b)=>a.d-b.d)[0];
    if (nearest) {
      (chunk.relics??={}).sluice={wall:nearest.wall,spent:false};
      feedback(run,player,'Sluice Chalk: bait enemy fire into this cover.');
      return true;
    }
  }
  if (active(run,'locksmithChalk')&&!state?.locksmith) {
    const axis=Math.abs(Math.cos(player.angle))>Math.abs(Math.sin(player.angle))?'x':'y';
    const center={x:player.x+Math.cos(player.angle)*32,y:player.y+Math.sin(player.angle)*32};
    if ([-SEAL_HALF_LENGTH,0,SEAL_HALF_LENGTH].every(offset=>{
      const p={x:center.x+(axis==='y'?offset:0),y:center.y+(axis==='x'?offset:0)};
      return inside(p,chunk,62)&&!collides(p,12,game.walls,game.arena);
    })) {
      (chunk.relics??={}).locksmith={...center,axis,armedUntil:game.tick+ticks(8),closedUntil:-1,spent:false};
      feedback(run,center,'Locksmith Chalk: ready to close after a crossing.');
      return true;
    }
  }
  return false;
}

function stepLocksmith(run:StripRun,chunk:StripChunk,before:ActorSnapshot|undefined):void {
  const seal=chunk.relics?.locksmith, {game}=run;
  if (!seal || chunk.gateOpen || !active(run,'locksmithChalk')) return;
  if (!seal.spent && game.tick>seal.armedUntil) {
    delete chunk.relics!.locksmith;
    return;
  }
  if (!before || seal.spent&&game.tick>seal.closedUntil) return;
  const axis=seal.axis, along=axis==='x'?'y':'x', enemies=[...game.enemies].sort((a,b)=>a.id-b.id);
  for (const enemy of enemies) {
    const start=before.get(enemy.id);
    if (!start || enemy.hp<=0||enemyAirborne(enemy)||enemy.phase==='submerged') continue;
    const from=start[axis]-seal[axis], to=enemy[axis]-seal[axis];
    if (from===0 ? to===0 : Math.sign(from)===Math.sign(to)) continue;
    const cross=start[along]+(enemy[along]-start[along])*from/(from-to);
    if (Math.abs(cross-seal[along])>SEAL_HALF_LENGTH+ENEMIES[enemy.kind].radius) continue;
    if (!seal.spent) {
      seal.spent=true;
      seal.closedUntil=game.tick+ticks(3.5);
      feedback(run,seal,'Locksmith Chalk: enemy lane sealed.');
      continue;
    }
    enemy.x=start.x; enemy.y=start.y;
    if (axis==='x') enemy.vx=0; else enemy.vy=0;
    enemy.stun=Math.max(enemy.stun,0.2);
  }
}

function placeSalvage(run:StripRun,chunk:StripChunk) {
  if (!active(run,'floodSalvage') || chunk.landmark==='shrine'|| !chunk.entered || !chunk.gateOpen || chunk.relics?.salvageChecked) return;
  const state=chunk.relics??={};
  state.salvageChecked=true;
  const top=roomTop(chunk), back=top+roomHeight(chunk)-68, belowPlayer=run.game.player.y+88;
  const lastDry=run.options.tide?Math.min(back,run.tideY-56):back;
  for (let y=lastDry;y>=Math.max(top+95,belowPlayer);y-=44) {
    for (const x of [WIDTH/2,WIDTH/2-100,WIDTH/2+100,WIDTH/2-180,WIDTH/2+180]) {
      const cache={x,y};
      if (collides(cache,PLAYER_RADIUS+7,run.game.walls,run.game.arena)) continue;
      state.salvage={...cache,used:false};
      feedback(run,cache,'Flood Salvage: supplies behind you, near the tide.');
      return;
    }
  }
  // When the clear happens far south, let the player move ahead before choosing a backtrack target.
  delete state.salvageChecked;
}

export function stepRoomRelics(run:StripRun,before:ActorSnapshot|undefined):void {
  if (!run.game.relicKit) return;
  for (const chunk of run.chunks) stepLocksmith(run,chunk,before);
  const chunk=currentChunk(run);
  if (chunk) placeSalvage(run,chunk);
}

export const roomRelicSealHalfLength=SEAL_HALF_LENGTH;
