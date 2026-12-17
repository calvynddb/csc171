import { shieldPilotHooks } from './shieldPilotHooks.ts';
import { observeEnemyWarning } from './firstKillObservation.ts';
import { traceAttackContact, traceHostileProjectile, traceNativePhase, traceNativeWarning, traceSummon } from './decisionTrace.ts';
import { cancelSluiceTender, stepSluiceTender } from './sluiceTender.ts';
import { cancelChainFerry, stepChainFerry } from './chainFerry.ts';
import { cancelWickkeeper, stepWickkeeper } from './wickkeeper.ts';
import { cancelSiltMason, stepSiltMason } from './siltMason.ts';
import { witnessBreaksGuard } from './playerRelics.ts';
import { rushDuration, rushOutcome } from './rush.ts';
import { ENEMIES } from './content.ts';
import type { Kind } from './content.ts';
import type { Game, Enemy } from './simulation.ts';
import type { Point } from './planner.ts';
import { DT, PLAYER_RADIUS } from './simulation.ts';
import type { Projectile } from './combat.ts';
import { addZone, emit, hurtPlayer, spawnProjectile } from './combat.ts';
import { collides, distance, lineOfSight, move, turnToward, unit, waypoint } from './geometry.ts';
import { APPROACH } from './planner.ts';
import { MIN_RECOVER, MIN_REVEAL, MIN_TELEGRAPH, STRIP_SETTINGS, scaleFor, stripFightDepth } from './difficulty.ts';

const live=STRIP_SETTINGS.live;
export const MENDER_HEAL_RADIUS=126;
const MENDER_CASTS=2, MENDER_COOLDOWN=204;
function mendAllies(game:Game,mender:Enemy,at:Point=mender) {
  return game.enemies.filter(ally=>ally!==mender && ally.kind!=='mender' && ally.homeChunk===mender.homeChunk &&
    ally.hp>0 && ally.hp<=ally.maxHp-4 && !ally.entry && ally.phase!=='reveal' && ally.phase!=='submerged' &&
    distance(at,ally)<=MENDER_HEAL_RADIUS && lineOfSight(at,ally,game.walls));
}
function mayMend(game:Game,mender:Enemy):boolean {
  return !!game.simpleKit && mender.scratch<MENDER_CASTS && game.tick>=(mender.mendReadyAt??0);
}
const canWarnWithoutSight=(kind:Kind)=>kind==='siltMortar'||kind==='shellDrake'||kind==='acolyte';
const coordinatedReach=(enemy:Enemy,role:'feint'|'reangle')=>{
  const action=enemy.reinforcementMove;
  return action?.reserveCoordinationV6&&action.squad===role&&
    (action.stage==='pending'||action.stage==='move'||action.windupTick!==undefined&&
      (enemy.phase==='telegraph'||enemy.phase==='active'));
};
export const barbelReach=(enemy:Enemy)=>coordinatedReach(enemy,'feint')?88:live.barbel.reach;
const liveAttackRange=(enemy:Enemy)=>enemy.kind==='harrier'&&coordinatedReach(enemy,'reangle')?296:
  live.engage[enemy.kind]??live.engageDefault;
const inLiveAttackBand=(enemy:Enemy,player:Point,range=distance(enemy,player))=>
  Math.abs(enemy.y-player.y)<=live.view && range<=liveAttackRange(enemy);

/** Geometry and authored readiness for candidates waiting on the shared attack slot. */
function attackReach(game:Game,enemy:Enemy):number {
  switch(enemy.kind) {
    case 'mudskipper': return 200;
    case 'warden': return game.tacticalKit
      ? enemy.intent==='close' ? STRIP_SETTINGS.tactical.warden.shoveRange : STRIP_SETTINGS.tactical.warden.chargeRange
      : live.guard.trigger;
    case 'mirrorCrab': return live.guard.trigger;
    case 'lamprey': return 100;
    case 'mender': return 240;
    case 'swarmling': return 56;
    case 'barbel': return barbelReach(enemy);
    case 'snapjaw': return live.snapjaw.reach;
    default: return liveAttackRange(enemy);
  }
}
function bellowsReady(enemy:Enemy,range:number,paced=false):boolean {
  return (enemy.charge??0)>=live.bellows.charge || paced && enemy.timer<=-1.25 && range<=live.guard.trigger+8;
}
function stillWaitingForTurn(game:Game,enemy:Enemy):boolean {
  const range=distance(enemy,game.player);
  if(enemy.timer>1e-8 || !inLiveAttackBand(enemy,game.player,range)) return false;
  if(enemy.phase==='submerged') return enemy.kind==='diver';
  if(enemy.kind==='mender' && enemy.action==='mend') return range<=260 && mayMend(game,enemy) && mendAllies(game,enemy).length>0;
  if(range>attackReach(game,enemy) || enemy.kind==='bellows'&&!bellowsReady(enemy,range,true)) return false;
  return canWarnWithoutSight(enemy.kind) || lineOfSight(enemy,game.player,game.walls,game.zones);
}

/** Warnings and their remaining shots share a slot; weak pack attacks cost a quarter slot. */
export function attackPressure(game:Game):Map<number,number> {
  const occupied=new Map<number,number>();
  // A streamed-out cast cannot advance to free its slot until that enemy returns.
  for (const enemy of game.combatPacingKit ? game.enemies : [...game.enemies,...game.parked ?? []]) {
    if (enemy.hp>0 && (enemy.phase==='telegraph' || enemy.phase==='active' || enemy.volley || (enemy.hunter?.windup ?? 0)>0 || (enemy.hunter?.shots ?? 0)>0))
      occupied.set(enemy.id,enemy.kind==='swarmling' ? 0.25 : 1);
  }
  for (const shot of game.projectiles) if (shot.owner==='enemy' && shot.life>0 && shot.ownerId!==undefined)
    occupied.set(shot.ownerId,shot.source==='swarmling' ? 0.25 : 1);
  for (const zone of game.zones) if (zone.owner==='enemy' && zone.life>0 && zone.ownerId!==undefined) occupied.set(zone.ownerId,1);
  return occupied;
}

export interface TeammateCover {
  home:number; warnings:Record<number,number>;
  anchorId?:number; partnerId?:number; perch?:Point; refreshAt?:number;
  relayId?:number; relayUntil?:number; holdSince?:number;
  firstEnemyDeathTick?:number; firstEnemyDeathBeforeTeammateWarning?:boolean;
  coverWarnings:number; handoffs:number;
}
const ordinary=(e:Enemy)=>!e.hunter&&!e.affix&&!e.entry&&e.hp>0&&e.stun<=0&&
  !e.chainFerry&&!e.siltMason&&!e.wickkeeper&&!e.sluiceTender&&e.kind!=='mender'&&e.kind!=='acolyte'&&
  !(e.reinforcementScreen&&e.reinforcementScreen.leftTick===undefined);
const readyToCover=(game:Game,e:Enemy)=>e.phase==='idle'&&e.timer<=0&&distance(e,game.player)<=attackReach(game,e)&&
  inLiveAttackBand(e,game.player)&&stillWaitingForTurn(game,e)&&lineOfSight(e,game.player,game.walls,game.zones);

/** Work from visible room geometry and current readiness, never upcoming player input. */
export function planTeammateCover(game:Game):void {
  const c=game.teammateCover;
  if(!c)return;
  const p=game.player;
  const alive=(id:number|undefined)=>game.enemies.some(e=>e.id===id&&e.hp>0);
  if(c.anchorId!==undefined&&(!alive(c.anchorId)||!alive(c.partnerId)))c.refreshAt=0;
  if(game.tick<(c.refreshAt??0)&&p.hp>p.maxHp*.25)return;
  c.refreshAt=game.tick+6;
  const prior=[c.anchorId,c.partnerId];
  delete c.anchorId;delete c.partnerId;delete c.perch;
  if(p.hp<=p.maxHp*.25)return;
  const actors=game.enemies.filter(e=>ordinary(e)&&e.homeChunk===c.home&&e.phase!=='reveal'&&e.phase!=='submerged');
  let best=0;
  const maxAlignment=p.build?.weapon==='fan'?(p.build.forgeForm==='splitJaw'?.60:.75):.87;
  for(const anchor of actors){
    const range=distance(anchor,p);
    if(range>218||!lineOfSight(anchor,p,game.walls,game.zones))continue;
    const lead=unit(anchor.x-p.x,anchor.y-p.y);
    // Keep a readable gap, rather than stack two silhouettes inside one close spread.
    for(const ally of actors){
      if(anchor===ally||ally.phase!=='idle'||ally.timer>.45||distance(anchor,ally)>246||distance(anchor,ally)<88)continue;
      const flank=unit(ally.x-p.x,ally.y-p.y), alignment=lead.x*flank.x+lead.y*flank.y;
      if(alignment>maxAlignment||alignment<-.72||!lineOfSight(ally,anchor,game.walls,game.zones))continue;
      const ranged=ENEMIES[ally.kind].ranged&&ENEMIES[ally.kind].damage>0;
      const ready=readyToCover(game,ally);
      if(!ranged&&!ready)continue;
      let perch:Point|undefined;
      if(!ready) {
        const aim=Math.atan2(p.y-ally.y,p.x-ally.x);
        perch=[.42,-.42,0].map(turn=>({x:ally.x+Math.cos(aim+turn)*54,y:ally.y+Math.sin(aim+turn)*54}))
          .find(at=>{
            const toward=unit(at.x-p.x,at.y-p.y);
            if(toward.x*lead.x+toward.y*lead.y>maxAlignment)return false;
            return distance(at,anchor)>=88&&distance(at,anchor)<=246&&distance(at,p)<=attackReach(game,ally)&&
            Math.abs(at.y-p.y)<=live.view&&responseLane(game,ally,at)&&lineOfSight(at,p,game.walls,game.zones);
          });
        if(!perch)continue;
      }
      const score=(ready?4:1)+(ranged?1:0)+(218-range)/85+(prior[0]===anchor.id&&prior[1]===ally.id?.55:0);
      if(score<=best)continue;
      best=score;c.anchorId=anchor.id;c.partnerId=ally.id;c.perch=perch;
    }
  }
  if(c.partnerId===undefined&&c.relayId!==undefined&&game.tick<=(c.relayUntil??0)){
    const relay=actors.find(e=>e.id===c.relayId);
    if(relay&&readyToCover(game,relay))c.partnerId=relay.id;
  }
  if(c.anchorId!==prior[0]||c.partnerId!==prior[1])c.holdSince=game.tick;
}

function attackTurn(game:Game,enemy:Enemy):boolean {
  if (!game.tacticalKit) return true;
  enemy.pressureWait ??= game.tick;
  const occupied=attackPressure(game),cost=enemy.kind==='swarmling' ? 0.25 : 1;
  const cap=STRIP_SETTINGS.tactical.attacks[Math.min(2,stripFightDepth(enemy.homeChunk ?? 0)-1)];
  const used=[...occupied.values()].reduce((sum,value)=>sum+value,0);
  if (occupied.has(enemy.id) || used+cost>cap) {
    if(enemy.reinforcementMove?.squad)shieldPilotHooks.get(game)?.roleEvent?.(game,enemy,'slot-full');
    return false;
  }
  const cover=game.teammateCover;
  const covering=game.player.hp>game.player.maxHp*.25;
  if(covering&&cover?.anchorId===enemy.id&&cover.partnerId!==undefined&&used+cost+1>cap){
    const ally=game.enemies.find(a=>a.id===cover.partnerId);
    if(ally&&ordinary(ally)&&!occupied.has(ally.id)&&readyToCover(game,ally))return false;
  }
  const earlier=game.enemies.some(other=>other!==enemy && other.hp>0 && !other.entry && other.stun<=0 && !occupied.has(other.id) &&
    other.pressureWait!==undefined && (other.phase==='idle' || other.phase==='submerged') &&
    (other.pressureWait<enemy.pressureWait! || (other.pressureWait===enemy.pressureWait && other.id<enemy.id)) &&
    (game.combatPacingKit ? stillWaitingForTurn(game,other) :
      inLiveAttackBand(other,game.player) && (lineOfSight(other,game.player,game.walls,game.zones) || canWarnWithoutSight(other.kind))));
  if (earlier && !(covering&&game.teammateCover?.partnerId===enemy.id&&readyToCover(game,enemy))) {
    if(enemy.reinforcementMove?.squad)shieldPilotHooks.get(game)?.roleEvent?.(game,enemy,'earlier-queue');
    return false;
  }
  delete enemy.pressureWait;
  return true;
}

export interface EnemyAI { update(game:Game, e:Enemy):void; onShot?(game:Game, e:Enemy, shot:Projectile):'hit'|'block'|'reflect'|'ignore'; onHit?(game:Game,e:Enemy):void; onDeath?(game:Game, e:Enemy):void }

/** Applies to projectiles, mines and dodge pulses, so every promised opening is usable. */
export function hunterDamage(game:Game,enemy:Enemy,shot:Projectile|null):number {
  if (!enemy.hunter) return 1;
  if (enemy.hunter.opening>0 || (enemy.affix==='tidebound' && distance(enemy,game.player)>200)) return 1.5;
  if (enemy.affix==='shellback' && (game.player.hunterMemory?.fireAgo ?? Infinity)<0.4) {
    const incoming=shot && Math.hypot(shot.vx,shot.vy)>0 ? unit(-shot.vx,-shot.vy) : unit(game.player.x-enemy.x,game.player.y-enemy.y);
    if (!game.simpleKit && incoming.x*Math.cos(enemy.angle)+incoming.y*Math.sin(enemy.angle)>0.35) return 0.4;
  }
  return 1;
}

function tideRing(game:Game,enemy:Enemy):void {
  // The same ground marker becomes the slow ring after its fixed warning.
  addZone(game,{kind:'flood',x:enemy.x,y:enemy.y,r:90,life:3.6,maxLife:3.6,owner:'enemy',slow:0.45,dps:0,blocksSight:false,armIn:0.6,
    ...(game.tacticalKit ? {ownerId:enemy.id} : {})});
  observeEnemyWarning(game,enemy,'tidebound');
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'tidebound'});
}

function onHit(game:Game,enemy:Enemy):void {
  if (enemy.affix!=='tidebound' || !enemy.hunter) return;
  if (!attackTurn(game,enemy)) return;
  tideRing(game,enemy);
  if (enemy.hunter.windup<=0) enemy.hunter.windup=0.6;
}

/** All Hunter timers use DT; no wall clock or combat RNG is involved. */
function updateHunter(game:Game,enemy:Enemy):boolean {
  const hunter=enemy.hunter;
  if (!hunter) return false;
  const wasOpen=hunter.opening>0;
  hunter.opening=Math.max(0,hunter.opening-DT);
  if (hunter.opening<1e-8) hunter.opening=0;
  hunter.cooldown=Math.max(0,hunter.cooldown-DT);
  if (wasOpen && hunter.opening===0) { enemy.phase='idle'; enemy.timer=0.2; }
  if (enemy.phase==='reveal' || enemy.phase==='submerged') return false;
  const memory=game.player.hunterMemory;
  if (enemy.affix==='shellback') {
    if (!memory || memory.pause+1e-8<0.5) hunter.pauseOpened=false;
    else if (memory.fired && !hunter.pauseOpened) {
      hunter.opening=1.5; hunter.pauseOpened=true;
      enemy.phase='recover'; enemy.timer=0;
    }
  }
  if (hunter.windup>0) {
    hunter.windup=Math.max(0,hunter.windup-DT);
    if (hunter.windup<1e-8) {
      hunter.windup=0; hunter.cooldown=4.5;
      if (enemy.affix==='ripple') { hunter.shots=3; hunter.shotTimer=0; }
      else { hunter.opening=1.5; enemy.phase='recover'; enemy.timer=0; }
    }
    else return true;
  }
  if (hunter.shots>0) {
    hunter.shotTimer-=DT;
    if (hunter.shotTimer<=0) {
      shoot(game,enemy,Math.atan2(hunter.aimY-enemy.y,hunter.aimX-enemy.x),Math.max(12,ENEMIES[enemy.kind].damage)*scaleFor(game.depth).damage,320);
      hunter.shots--; hunter.shotTimer+=0.16;
      if (!hunter.shots) { hunter.opening=1.5; enemy.phase='recover'; enemy.timer=0; }
    }
    return true;
  }
  if (hunter.opening>0) return true;
  if (hunter.cooldown<=0 && (enemy.affix==='ripple' || enemy.affix==='shellback')) {
    if (!attackTurn(game,enemy)) return false;
    const last=memory?.lastDodge,direction=last ? {x:last.dx,y:last.dy} : unit(game.player.vx,game.player.vy);
    hunter.aimX=(last?.x ?? game.player.x)+direction.x*510*0.18;
    hunter.aimY=(last?.y ?? game.player.y)+direction.y*510*0.18;
    hunter.windup=enemy.affix==='ripple' ? 0.8 : 0.6;
    enemy.phase='telegraph'; enemy.timer=hunter.windup;
    observeEnemyWarning(game,enemy,enemy.affix);
    emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:enemy.affix});
    return true;
  }
  return false;
}

/** A living source keeps its aura until killed, including during its toll recovery. */
export function hasAcolyteAura(game:Game, enemy:Enemy): boolean {
  return game.enemies.some(source => source !== enemy && source.kind === 'acolyte' && source.hp > 0 && !source.entry && source.phase !== 'reveal' && distance(source,enemy) <= 120);
}

function walk(game:Game, enemy:Enemy, x:number, y:number, multiplier=1): void {
  const definition = ENEMIES[enemy.kind], next = waypoint(enemy,{x,y},definition.radius,game.walls,game.arena), direction = unit(next.x-enemy.x,next.y-enemy.y);
  const base = game.tacticalKit && (enemy.kind==='siltMortar' || enemy.kind==='shellDrake') ? 45 : game.liveKit && (enemy.kind==='mudskipper' || enemy.kind==='lamprey' || enemy.kind==='swarmling') ? live[enemy.kind].speed : definition.speed;
  const speed = base*scaleFor(game.depth).speed*(enemy.affix === 'swift' ? 1.35 : 1)*(1-enemy.slow)*multiplier;
  move(enemy,direction.x*speed*DT,direction.y*speed*DT,definition.radius,game.walls,game.arena);
}

type ReinforcementMoveKind=NonNullable<Enemy['reinforcementMove']>['kind'];
const REINFORCEMENT_MOVERS:readonly Kind[]=['mudskipper','lamprey','barbel','caster','harrier'];
export function reinforcementMoveAllowed(kind:Kind,_move:ReinforcementMoveKind):boolean {
  return REINFORCEMENT_MOVERS.includes(kind);
}

const MOVE_APPROACH_TICKS=300,MOVE_WALK_TICKS=66,MOVE_CLOSE_WALK_TICKS=36,MOVE_WAIT_TICKS=105;
const isResolvedMove=(stage:NonNullable<Enemy['reinforcementMove']>['stage'])=>stage==='recovered'||stage==='aborted';
function stopResponseMove(game:Game,enemy:Enemy,reason:'expired'|'blocked'|'interrupted',cause?:string):void {
  const response=enemy.reinforcementMove;
  if(!response||isResolvedMove(response.stage))return;
  response.stage='aborted'; response.abortTick=game.tick; response.reason=reason;
  if(response.squad)shieldPilotHooks.get(game)?.roleEvent?.(game,enemy,cause??(enemy.hp<=0?'death':
    enemy.stun>0?'stun':reason==='expired'?(distance(enemy,game.player)>attackReach(game,enemy)?'out-of-range':
    !lineOfSight(enemy,game.player,game.walls,game.zones)?'lost-sight':enemy.pressureWait!==undefined?'queue-expired':'deadline'):reason));
  delete response.x; delete response.y;
}

/** These are short continuous runs through legal space, not a position change or an attack. */
function responseLane(game:Game,enemy:Enemy,target:Point):boolean {
  const radius=ENEMIES[enemy.kind].radius;
  // A response never crosses an arena seam or claims the open gate throat.
  const room=game.arena?.rooms?.find(r=>enemy.y>=r.top&&enemy.y<r.top+r.h);
  if(room&&(target.y<room.top+radius+18||target.y>room.top+room.h-radius-18))return false;
  const minimumGap=Math.min(radius+22,Math.max(0,distance(enemy,game.player)-.25));
  for(let i=1;i<=6;i++){
    const t=i/6, point={x:enemy.x+(target.x-enemy.x)*t,y:enemy.y+(target.y-enemy.y)*t};
    if(collides(point,radius,game.walls,game.arena)||distance(point,game.player)<minimumGap)return false;
  }
  return !game.enemies.some(ally=>ally!==enemy&&ally.hp>0&&!ally.entry&&
    distance(target,ally)<radius+ENEMIES[ally.kind].radius+4);
}

function responseDestination(game:Game,enemy:Enemy,kind:ReinforcementMoveKind,range:number,alternate=false):Point|undefined {
  const p=game.player,radial=unit(enemy.x-p.x,enemy.y-p.y);
  if(!radial.x&&!radial.y)return;
  const side={x:-radial.y,y:radial.x};
  // Prefer the angular change away from the player's current aim. Once picked the lane is fixed.
  const aimSide=side.x*Math.cos(p.angle)+side.y*Math.sin(p.angle);
  const sign=Math.abs(aimSide)>.05?(aimSide>0?-1:1):(enemy.id%2?1:-1);
  const previous=enemy.reinforcementMove;
  const offsets:readonly [number,number][]=alternate
    ? kind==='baitClose' ? [[12,-16],[12,16],[14,0]]
      : kind==='flankFar' ? [[-20,-34],[-20,34],[-20,-22],[-20,22]]
      : [[0,-34],[0,34],[-12,-24],[-12,24]]
    : kind==='baitClose'
    ? [[34,20],[24,-23],[20,18],[18,-15]]
    : kind==='flankFar'
      ? [[-34,72],[-34,-72],[-30,44],[-30,-44]]
      : [[4,72],[4,-72],[-28,50],[-28,-50]];
  for(const [out,lateral] of offsets){
    const point={x:enemy.x+radial.x*out+side.x*sign*lateral,y:enemy.y+radial.y*out+side.y*sign*lateral};
    const total=distance(point,p);
    if(alternate&&previous?.failedX!==undefined&&previous.failedY!==undefined&&distance(point,{x:previous.failedX,y:previous.failedY})<15)continue;
    if(kind==='baitClose'&&total>Math.max(attackReach(game,enemy)*1.15,75))continue;
    if(kind==='flankFar'&&total>=range)continue;
    if(kind==='shiftAngle'&&!lineOfSight(point,p,game.walls,game.zones))continue;
    if(responseLane(game,enemy,point))return point;
  }
}

/** One shorter alternative at most. If it cannot run, an ordinary reachable tell may still be used. */
function recoverBlockedResponse(game:Game,enemy:Enemy,withinWalkTime:boolean):boolean {
  const response=enemy.reinforcementMove!;
  if(!response.fallbackEnabled){stopResponseMove(game,enemy,'blocked');return false;}
  const range=distance(enemy,game.player);
  if(!response.retryUsed){
    response.retryUsed=true;
    response.failedX=response.x;
    response.failedY=response.y;
    const alternate=withinWalkTime&&responseDestination(game,enemy,response.kind,range,true);
    if(alternate){
      response.stage='move';response.startedTick??=game.tick;
      response.x=alternate.x;response.y=alternate.y;
      response.fallback='alternate-lane';response.fallbackTick=game.tick;
      delete enemy.pressureWait;
      return true;
    }
  }
  // Never grant a slot or a distance/visibility exception to the stationary option.
  if(stillWaitingForTurn(game,enemy)){
    response.stage='move'; response.startedTick??=game.tick;
    delete response.x; delete response.y;
    warn(game,enemy);
    if(response.windupTick===game.tick){
      response.fallback='standing-tell';response.fallbackTick=game.tick;
      return true;
    }
  }
  stopResponseMove(game,enemy,'blocked');
  return false;
}

/** Consume an idle tick only for deliberate movement or a successfully committed native tell. */
function runResponseMove(game:Game,enemy:Enemy):boolean {
  const response=enemy.reinforcementMove;
  if(!response||isResolvedMove(response.stage)||response.stage==='windup'||response.stage==='released')return false;
  if(response.squad)return runSquadMove(game,enemy);
  if(!reinforcementMoveAllowed(enemy.kind,response.kind)||enemy.affix||enemy.hunter||game.player.hp<=game.player.maxHp*.25){
    stopResponseMove(game,enemy,'interrupted');
    return false;
  }
  const p=game.player,range=distance(enemy,p);
  if(response.stage==='pending'){
    if(game.tick-response.since>=MOVE_APPROACH_TICKS){
      stopResponseMove(game,enemy,'expired'); return false;
    }
    const visible=lineOfSight(enemy,p,game.walls,game.zones);
    const ready=response.kind==='baitClose'
      ? visible&&range<=Math.min(145,attackReach(game,enemy)*1.05)
      : response.kind==='flankFar' ? range>=108&&range<=285 : range>=55&&range<=245;
    if(!ready||enemy.timer>.08)return false;
    const point=responseDestination(game,enemy,response.kind,range);
    if(!point){
      if(response.fallbackEnabled)return enemy.timer>0||recoverBlockedResponse(game,enemy,true);
      // Native pursuit still gets its turn if a wall or ally denies the scripted lane.
      if(game.tick-response.since>=MOVE_APPROACH_TICKS-90)stopResponseMove(game,enemy,'blocked');
      return false;
    }
    response.stage='move'; response.startedTick=game.tick; response.x=point.x; response.y=point.y;
    delete enemy.pressureWait;
  }
  const elapsed=game.tick-(response.startedTick??game.tick);
  if(response.x===undefined||response.y===undefined){
    if(elapsed>=MOVE_WAIT_TICKS)stopResponseMove(game,enemy,'expired');
    return false;
  }
  const target={x:response.x,y:response.y};
  if(distance(enemy,target)<=7){
    delete response.x; delete response.y;
    return false;
  }
  const walkTicks=response.kind==='baitClose'?MOVE_CLOSE_WALK_TICKS:MOVE_WALK_TICKS;
  if(elapsed>=walkTicks||!responseLane(game,enemy,target)){
    return recoverBlockedResponse(game,enemy,elapsed<walkTicks-6);
  }
  const angle=Math.atan2(target.y-enemy.y,target.x-enemy.x);
  turnToward(enemy,angle,live.meleeTurn*1.5);
  walk(game,enemy,target.x,target.y);
  return true;
}


/** A squad play coordinates existing attacks; nothing here owns an attack slot or changes damage. */
/** true = finished, false = still waiting, null = broken or no coordinated action. */
function squadBeat(game:Game,parent?:Enemy):boolean|null {
  if(!parent||parent.hp<=0||parent.specialistFallback)return null;
  const wick=parent.wickkeeper;
  if(wick)return wick.abortTick!==undefined?null:wick.signalTick!==undefined;
  const specialist=parent.chainFerry??parent.siltMason??parent.sluiceTender;
  if(specialist)return specialist.interruptedTick!==undefined?null:specialist.releaseTick!==undefined&&
    specialist.recoverTick!==undefined&&!attackPressure(game).has(parent.id);
  const turn=parent.reinforcementMove;
  if(!turn||turn.stage==='aborted')return null;
  return turn.releaseTick!==undefined&&!attackPressure(game).has(parent.id);
}

function runSquadMove(game:Game,enemy:Enemy):boolean {
  const r=enemy.reinforcementMove!;
  const player=game.player,reach=attackReach(game,enemy);
  const coordinated=r.reserveCoordinationV6&&(r.reserveCoordinationV8||shieldPilotHooks.get(game)?.reserveCoordinationV7);
  if(!game.liveKit||enemy.hunter||player.hp<=player.maxHp*.25){
    stopResponseMove(game,enemy,'interrupted','safety-or-kit'); return false;
  }
  if(r.waitForId!==undefined&&r.readyTick===undefined){
    const parent=game.enemies.find(e=>e.id===r.waitForId&&e.homeChunk===enemy.homeChunk);
    const completed=squadBeat(game,parent);
    // A committed feint may finish its visible windup and active frames.
    // Anchor grace to the first warning. Waiting and slot contention cannot renew it.
    const turn=parent?.reinforcementMove, cutoff=r.since+240;
    const warning=coordinated&&turn?.squad==='feint'?turn.windupTick:undefined;
    const deadline=warning!==undefined&&warning<cutoff?Math.max(cutoff,warning+60):cutoff;
    if(completed===null||game.tick>=deadline){
      stopResponseMove(game,enemy,'interrupted',completed===null?'lead-lost':'handoff-timeout');return false;
    }
    if(game.tick===cutoff)shieldPilotHooks.get(game)?.roleEvent?.(game,enemy,'committed-handoff');
    if(!completed){
      delete enemy.pressureWait;
      // Keep the supporting lane live until the lead recovers. The original
      // slot queue, range and LOS still govern the actual cast.
      if(coordinated&&(enemy.kind==='caster'||enemy.kind==='harrier')){
        r.prepositionStart??=game.tick;
        const x=enemy.x,y=enemy.y;
        kite(game,enemy,180,230);
        if(enemy.x!==x||enemy.y!==y)r.prepositionTick??=game.tick;
        return true;
      }
      if(r.reserveCoordinationV6&&r.squad==='native')r.prepositionStart??=game.tick;
      if(r.prepositionStart!==undefined&&game.tick-r.prepositionStart<60){
        const side=unit(enemy.x-player.x,enemy.y-player.y);
        const target=r.targetX===undefined||r.targetY===undefined?
          {x:player.x+side.x*155,y:player.y+side.y*155}:{x:r.targetX,y:r.targetY};
        if(distance(enemy,player)>161&&distance(target,player)>=80&&distance(enemy,target)>6&&
          responseLane(game,enemy,target)&&lineOfSight(target,player,game.walls,game.zones)){
          r.prepositionTick??=game.tick;
          walk(game,enemy,target.x,target.y);
        }
      }
      return true;
    }
    const waypoint=parent?.wickkeeper?.signalAt;
    if(waypoint&&responseLane(game,enemy,waypoint)){r.targetX=waypoint.x;r.targetY=waypoint.y;}
  }
  r.readyTick??=game.tick;
  if(game.tick-r.readyTick>=175){
    stopResponseMove(game,enemy,'expired');return false;
  }
  if(r.squad==='native'){
    r.stage='move';r.startedTick??=game.tick;
    if(r.targetX!==undefined&&r.targetY!==undefined){
      const target={x:r.targetX,y:r.targetY};
      const gap=distance(enemy,target);
      if(gap>6&&game.tick-r.readyTick<60&&responseLane(game,enemy,target)){
        delete enemy.pressureWait;walk(game,enemy,target.x,target.y);return true;
      }
      if(gap<=6)r.reachedTick=game.tick;
      delete r.targetX;delete r.targetY;
    }
    // Native pursuit, support logic, or submerge without granting reach or sight exceptions.
    return false;
  }
  const feint=r.squad==='feint',range=distance(enemy,player);
  if((feint&&enemy.kind!=='barbel')||(!feint&&enemy.kind!=='harrier')||enemy.affix){
    stopResponseMove(game,enemy,'interrupted');return false;
  }
  const canTell=()=>stillWaitingForTurn(game,enemy);
  if(r.stage==='pending'){
    if(enemy.timer>0)return false;
    // If we're not yet in the attack band, normal pursuit handles the approach.
    if(feint?range>reach+5||!lineOfSight(enemy,player,game.walls,game.zones):range>reach+58)return false;
    const radial=unit(enemy.x-player.x,enemy.y-player.y);
    const side={x:-radial.y,y:radial.x};
    const support=coordinated&&!feint&&r.waitForId===undefined?game.enemies.find(e=>
      e.kind==='caster'&&e.hp>0&&e.homeChunk===enemy.homeChunk&&e.reinforcementMove?.since===r.since):undefined;
    const offset=support?(support.x-player.x)*side.x+(support.y-player.y)*side.y:0;
    const dir=offset?-Math.sign(offset):enemy.id%2?1:-1;
    const at=(out:number,offset:number)=>({x:enemy.x+out*radial.x+offset*side.x,y:enemy.y+out*radial.y+offset*side.y});
    const planned=r.targetX===undefined||r.targetY===undefined?undefined:{x:r.targetX,y:r.targetY};
    const compact=feint&&coordinated?[at(16,dir*18),at(16,-dir*18),at(20,0)]:feint?[at(24,dir*16),at(24,-dir*16),at(20,0)]:[at(-20,dir*45),at(-20,-dir*45),at(-32,dir*28),at(-32,-dir*28)];
    const aim=(!feint&&planned?[planned,...compact]:compact).find(pt=>
      distance(enemy,pt)>=16&&distance(enemy,pt)<=80&&responseLane(game,enemy,pt)&&
      (!feint?distance(pt,player)<=reach&&inLiveAttackBand(enemy,player,distance(pt,player))&&lineOfSight(pt,player,game.walls,game.zones):
        distance(pt,player)>range+6));
    r.stage='move';r.startedTick=game.tick;
    if(aim){r.x=aim.x;r.y=aim.y;delete enemy.pressureWait;}
    else {
      if(feint){stopResponseMove(game,enemy,'blocked');return false;}
      r.fallback='standing-tell';r.fallbackTick=game.tick;
    }
  }
  const age=game.tick-r.startedTick!;
  if(r.x!==undefined&&r.y!==undefined){
    const target={x:r.x,y:r.y};
    if(distance(enemy,target)<=6){r.reachedTick=game.tick;delete r.x;delete r.y;}
    else if(age>=(feint?25:56)||!responseLane(game,enemy,target)){
      delete r.x;delete r.y;
      if(feint){stopResponseMove(game,enemy,'blocked');return false;}
      // One compact re-angle on a newly blocked path, inside the original walk window.
      if(!r.retryUsed&&age<33){
        r.retryUsed=true;r.failedX=target.x;r.failedY=target.y;
        const radial=unit(enemy.x-player.x,enemy.y-player.y),side={x:-radial.y,y:radial.x};
        const alternate=[-1,1].map(sign=>({x:enemy.x-radial.x*16+side.x*sign*24,y:enemy.y-radial.y*16+side.y*sign*24}))
          .find(pt=>distance(pt,target)>=13&&distance(pt,player)<=reach&&inLiveAttackBand(enemy,player,distance(pt,player))&&
            responseLane(game,enemy,pt)&&lineOfSight(pt,player,game.walls,game.zones));
        if(alternate){
          r.x=alternate.x;r.y=alternate.y;r.fallback='alternate-lane';r.fallbackTick=game.tick;
          delete enemy.pressureWait;
          return true;
        }
      }
      r.fallback='standing-tell';r.fallbackTick=game.tick;
    } else {
      const facing=feint?player:target;
      turnToward(enemy,Math.atan2(facing.y-enemy.y,facing.x-enemy.x),live.meleeTurn*1.5);
      walk(game,enemy,target.x,target.y);
      return true;
    }
  }
  turnToward(enemy,Math.atan2(player.y-enemy.y,player.x-enemy.x),live.meleeTurn);
  if(canTell()){
    warn(game,enemy);
    if(r.windupTick===game.tick)return true;
  } else delete enemy.pressureWait;
  // Harrier waits just long enough for a legal turn; losing sight falls back to native pursuit.
  // A live competing cast can outlast the compact re-angle. Keep the normal
  // pressure queue until the existing squad timeout, never bypass attackTurn.
  if(r.nativeRole&&!feint&&canTell())return true;
  const end=(r.reachedTick??r.fallbackTick??r.startedTick!)+(feint?27:36);
  if(feint&&r.reserveCoordinationV6&&r.reachedTick!==undefined&&game.tick>=end&&game.tick<end+24&&
    enemy.pressureWait!==undefined&&enemy.pressureWait<end&&canTell())return true;
  if(feint&&r.reacquire&&r.reachedTick!==undefined&&game.tick>=r.reachedTick+(coordinated?5:12)&&game.tick<end){
    // After the open beat, return to ordinary reach if the original window allows it.
    const gap=distance(enemy,player),radial=unit(enemy.x-player.x,enemy.y-player.y);
    const target={x:player.x+radial.x*(reach-1),y:player.y+radial.y*(reach-1)};
    const travel=(end-game.tick)*DT*ENEMIES[enemy.kind].speed*scaleFor(game.depth).speed*(1-enemy.slow);
    if(gap>reach&&distance(enemy,target)<=travel&&responseLane(game,enemy,target)&&
      lineOfSight(target,player,game.walls,game.zones)){
      r.pursuitTick??=game.tick;
      walk(game,enemy,target.x,target.y);
      return true;
    }
  }
  // A target leaving the lane should not root the Harrier for the remaining window.
  if(!feint&&game.tick<end&&r.reacquire&&!canTell()){
    r.pursuitTick??=game.tick;
    return false;
  }
  if(game.tick<end)return true;
  stopResponseMove(game,enemy,'expired');return false;
}

function shoot(game:Game, enemy:Enemy, angle:number, damage=ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage, speed=360): void {
  const shot=spawnProjectile(game,{
    x:enemy.x,y:enemy.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:2.5,bounces:0,
    damage,owner:'enemy',source:enemy.kind,motion:'shot',pierce:0,
    ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {}),
  });
  traceHostileProjectile(game,enemy,shot);
}

/** Recomputed by the simulation only; the stored landing pads also drive the live warning art. */
function liveAim(game:Game,enemy:Enemy):void {
  const player=game.player,kind=enemy.kind;
  const speed=kind==='caster' ? live.caster.speed : kind==='harrier' ? live.harrier.shotSpeed : live.shotSpeed;
  let lead=(enemy.rush?.casts ?? 0)%2 ? Math.min(ENEMIES[kind].ranged ? distance(enemy,player)/speed : live.meleeLead,live.leadCap) : 0;
  if (kind==='harrier') lead=live.harrier.lead;
  else if (kind==='netWeaver') lead=live.net.lead;
  else if (kind==='siltMortar') lead=Math.min(distance(enemy,player)/speed,live.leadCap);
  else if (kind==='shellDrake' || kind==='diver') lead=0;
  let dx=player.vx*lead,dy=player.vy*lead;
  if (kind==='siltMortar') {
    const length=Math.hypot(dx,dy),cap=Math.min(1,live.lob.leadCap/(length || 1));
    dx*=cap; dy*=cap;
  }
  enemy.aimX=player.x+dx; enemy.aimY=player.y+dy;
  const angle=Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x);
  if (ENEMIES[kind].ranged && kind!=='bellows') enemy.angle=angle;
  else turnToward(enemy,angle,kind==='warden' || kind==='mirrorCrab' || kind==='bellows' ? live.guardTurn : live.meleeTurn);
  if (kind==='siltMortar') {
    const direction=unit(player.vx,player.vy);
    const side=direction.x || direction.y ? direction : unit(player.x-enemy.x,player.y-enemy.y);
    enemy.landings=[{x:enemy.aimX,y:enemy.aimY},...[-1,1].map(sign => ({x:player.x-side.y*live.lob.side*sign,y:player.y+side.x*live.lob.side*sign}))];
  }
  if (kind==='netWeaver') {
    const net=game.zones.find(zone => zone.id===enemy.scratch && zone.kind==='net');
    if (net) { net.x=enemy.aimX; net.y=enemy.aimY; net.angle=enemy.angle; }
  }
}

function lob(game:Game,enemy:Enemy,target:Point):void {
  const shot=spawnProjectile(game,{
    x:enemy.x,y:enemy.y,vx:0,vy:0,tx:target.x,ty:target.y,flight:live.lob.flight,life:live.lob.flight+DT,
    radius:live.lob.radius,bounces:0,damage:ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage,
    owner:'enemy',source:enemy.kind,motion:'lob',pierce:0,
    ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {}),
  });
  traceHostileProjectile(game,enemy,shot);
}

function runTeammateCover(game:Game,e:Enemy):boolean {
  const c=game.teammateCover;
  if(!c||!ordinary(e)||game.player.hp<=game.player.maxHp*.25)return false;
  if(c.anchorId===e.id&&c.partnerId!==e.id&&game.tick-(c.holdSince??game.tick)<24&&
     distance(e,game.player)>attackReach(game,e)+8){
    const ally=game.enemies.find(a=>a.id===c.partnerId&&a.hp>0&&a.phase==='idle');
    if(ally&&(c.perch||distance(e,ally)>205)){
      const at={x:e.x+(ally.x-e.x)*.22,y:e.y+(ally.y-e.y)*.22};
      if(distance(at,ally)>=95&&distance(at,game.player)>=attackReach(game,e)&&responseLane(game,e,at)){
        walk(game,e,at.x,at.y);return true;
      }
    }
  }
  if(c.partnerId!==e.id)return false;
  if(readyToCover(game,e)){
    const action=e.reinforcementMove;
    let handoff=c.relayId===e.id&&game.tick<=(c.relayUntil??0);
    // Take a real opening instead of spending it waiting for a scripted first beat.
    if(action&&(action.stage==='pending'||action.stage==='move')){
      action.stage='move';action.startedTick??=game.tick;action.readyTick??=game.tick;
      handoff ||= action.waitForId!==undefined||action.x!==undefined||action.squad!=='native';
      delete action.waitForId;delete action.x;delete action.y;action.squad='native';
    }
    warn(game,e,'cover');
    if(e.phase==='telegraph'){
      c.coverWarnings++;
      if(handoff)c.handoffs++;
      if(c.relayId===e.id){delete c.relayId;delete c.relayUntil;}
      return true;
    }
    // Shared slot busy. Keep the supporting angle instead of chasing the player alone.
    e.vx=0;e.vy=0;return true;
  }
  const p=c.perch;
  if(!p||distance(e,p)<7||!responseLane(game,e,p))return false;
  delete e.pressureWait;
  walk(game,e,p.x,p.y);
  return true;
}

// Only ordinary roster beats use this check. A free endpoint behind a wall
// or inside a committed mortar landing isn't an escape.
function hasRosterExit(game:Game,enemy:Enemy):boolean {
  const room=game.rosterRooms?.[enemy.homeChunk??-1];
  if(!room)return true;
  const p=game.player;
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,dx=Math.cos(angle),dy=Math.sin(angle);
    const end={x:p.x+dx*64,y:p.y+dy*64};
    if(distance(end,enemy)<Math.min(80,distance(p,enemy)+12))continue;
    if(enemy.kind==='bellows'){
      const turn=Math.atan2(end.y-enemy.y,end.x-enemy.x)-enemy.angle;
      const gap=2*Math.PI/live.bellows.rays;
      if(Math.abs(Math.sin(turn-Math.round(turn/gap)*gap))*distance(end,enemy)<PLAYER_RADIUS+6)continue;
    }
    if(game.enemies.some(other=>other.hp>0&&other.phase==='telegraph'&&(other.lock??0)<=0&&
      (other.kind==='siltMortar'?other.landings?.some(at=>distance(at,end)<live.lob.radius+PLAYER_RADIUS):
        other.kind==='shellDrake'&&Math.hypot(end.x-other.aimX,end.y-other.aimY)<live.lob.radius+PLAYER_RADIUS)))continue;
    if(game.projectiles.some(s=>s.owner==='enemy'&&s.motion==='lob'&&s.tx!==undefined&&s.ty!==undefined&&
      Math.hypot(end.x-s.tx,end.y-s.ty)<(s.radius??live.lob.radius)+PLAYER_RADIUS))continue;
    if([16,32,48,64].every(d=>{
      const at={x:p.x+dx*d,y:p.y+dy*d};
      return !collides(at,PLAYER_RADIUS,game.walls,game.arena)&&
        !game.enemies.some(other=>other.hp>0&&distance(at,other)<PLAYER_RADIUS+ENEMIES[other.kind].radius);
    }))return true;
  }
  room.unsafeTurns[enemy.kind]=(room.unsafeTurns[enemy.kind]??0)+1;
  delete enemy.pressureWait;
  return false;
}

function warn(game:Game, enemy:Enemy, source:'attack'|'hop'|'cover'|'reflect'='attack'): void {
  const hop=source==='hop';
  const queued=enemy.reinforcementMove;
  if(queued?.squad&&queued.waitForId!==undefined&&queued.readyTick===undefined&&queued.stage==='pending')return;
  if(!hop&&game.rosterRooms&&(enemy.kind==='bellows'||enemy.kind==='snapjaw'||
    (enemy.kind==='harrier'||enemy.kind==='lamprey')&&enemy.reinforcementMove?.squad)&&!hasRosterExit(game,enemy))return;
  if (!hop && !attackTurn(game,enemy)) return;
  if(game.teammateCover?.home===enemy.homeChunk&&game.teammateCover)game.teammateCover.warnings[enemy.id]??=game.tick;
  if (game.renewedKit && !hop) {
    game.live.enemyAttacks ??= {};
    game.live.enemyAttacks[enemy.kind]=(game.live.enemyAttacks[enemy.kind] ?? 0)+1;
  }
  const base = Math.max(game.liveKit ? live.telegraphFloor : MIN_TELEGRAPH,ENEMIES[enemy.kind].telegraph*scaleFor(game.depth).telegraph);
  let duration = hop ? live.mudskipper.hopTelegraph : game.rushOn && !game.tacticalKit ? rushDuration(game,enemy,enemy.id,base) : base;
  if (game.tacticalKit && enemy.kind==='warden') {
    enemy.action=distance(enemy,game.player)<=STRIP_SETTINGS.tactical.warden.shoveRange ? 'shove' : 'charge';
    duration=enemy.action==='shove' ? 0.65 : 0.85;
  } else if (game.tacticalKit && enemy.kind==='harrier') {
    enemy.action=enemy.intent==='strafe' || (!enemy.intent && Math.hypot(game.player.vx,game.player.vy)>50) ? 'spread' : 'aimed';
    duration=enemy.action==='spread' ? STRIP_SETTINGS.tactical.harrier.spreadTelegraph : STRIP_SETTINGS.tactical.harrier.aimedTelegraph;
  }
  enemy.phase = 'telegraph'; enemy.timer = duration; enemy.hit = false;
  traceNativeWarning(game,enemy,enemy.kind==='mender'&&enemy.action==='mend'?'mend':source);
  observeEnemyWarning(game,enemy,enemy.kind==='mender'&&enemy.action==='mend'?'mend':source);
  const response=enemy.reinforcementMove;
  if(!hop&&response?.stage==='move'&&response.x===undefined&&response.y===undefined){
    response.stage='windup'; response.windupTick=game.tick;
    if(response.squad==='native')response.reachedTick??=game.tick;
  }
  if(game.warningCleanup) enemy.warningDuration=duration;
  enemy.aimX = game.player.x; enemy.aimY = game.player.y;
  // Guards turn at their authored rate. A melee warning never snaps their facing.
  if (game.liveKit) {
    enemy.lock=duration-live.lock; enemy.castAt=game.time;
    if (enemy.kind==='mudskipper') enemy.scratch=hop ? 1 : 0;
    if(enemy.kind==='mender' && enemy.action==='mend') {
      enemy.aimX=enemy.x; enemy.aimY=enemy.y; enemy.lock=0;
    } else liveAim(game,enemy);
  } else if (enemy.kind !== 'warden' && enemy.kind !== 'mirrorCrab') enemy.angle = Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x);
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:enemy.kind});
  if (enemy.kind === 'netWeaver') {
    const net=addZone(game,{
      kind:'net',x:game.liveKit ? enemy.aimX : enemy.x+Math.cos(enemy.angle)*150,y:game.liveKit ? enemy.aimY : enemy.y+Math.sin(enemy.angle)*150,
      r:150,w:300,h:30,angle:enemy.angle,life:duration+3,maxLife:duration+3,owner:'enemy',
      slow:0.45,dps:0,blocksSight:false,armIn:duration,
      ...(game.tacticalKit ? {ownerId:enemy.id} : {}),
      ...(game.warningCleanup ? {ownerId:enemy.id,pendingCast:true as const} : {}),
    });
    if (game.liveKit) enemy.scratch=net.id;
  } else if (enemy.kind === 'siltMortar' && !game.liveKit) {
    // Projectiles advance later in this same tick, after the warning is emitted.
    const flight = duration+DT;
    spawnProjectile(game,{
      x:enemy.x,y:enemy.y,vx:0,vy:0,tx:enemy.aimX,ty:enemy.aimY,flight,
      life:flight+DT,radius:46,bounces:0,damage:ENEMIES.siltMortar.damage*scaleFor(game.depth).damage,
      owner:'enemy',source:'siltMortar',motion:'lob',pierce:0,
      ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {}),
    });
  }
}

function submerge(game:Game, enemy:Enemy): void {
  enemy.phase = 'submerged'; enemy.timer = 1.6;
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'diver:submerge'});
}

/** Children get their own full reveal and cannot recursively create another pack. */
function spawnSwarmling(game:Game, parent:Enemy): boolean {
  // Rooms have no homeChunk or parked list, so this counts every living enemy there.
  const cap=game.tacticalKit ? STRIP_SETTINGS.tactical.bodies[Math.min(2,stripFightDepth(parent.homeChunk ?? 0)-1)] : 9;
  if ([...game.enemies,...game.parked ?? []].filter(enemy => enemy.hp > 0 && enemy.homeChunk === parent.homeChunk).length >= cap) return false;
  const room=game.rosterRooms?.[parent.homeChunk??-1];
  if(room&&[...game.enemies,...game.parked??[]].filter(e=>e.homeChunk===parent.homeChunk&&e.hp>0&&e.kind==='swarmling'&&e.scratch<0).length>=2)return false;
  for (let pad=0; pad<12; pad++) {
    const angle = parent.angle+pad*Math.PI/6;
    const position = {x:parent.x+Math.cos(angle)*24,y:parent.y+Math.sin(angle)*24};
    if (collides(position,ENEMIES.swarmling.radius,game.walls,game.arena) || game.enemies.some(enemy => enemy.hp > 0 && distance(enemy,position) < ENEMIES[enemy.kind].radius+ENEMIES.swarmling.radius+2)) continue;
    const hp = ENEMIES.swarmling.hp*scaleFor(game.depth).hp;
    const child:Enemy={
      // A child appended during AI update is also visited on its birth tick.
      ...position,id:game.nextId++,kind:'swarmling',affix:null,hp,maxHp:hp,phase:'reveal',timer:MIN_REVEAL+DT,
      angle,aimX:game.player.x,aimY:game.player.y,hit:false,vx:0,vy:0,hitFlash:0,stun:0,slow:0,marked:0,scratch:-1,born:game.time,
      ...(parent.homeChunk === undefined ? {} : {homeChunk:parent.homeChunk}),
    };
    game.enemies.push(child);
    if(room)room.swarmChildren++;
    traceSummon(game,child,parent);
    emit(game,{type:'telegraph',...position,tag:'swarmling:reveal'});
    return true;
  }
  return false;
}

function updateAura(game:Game, enemy:Enemy): void {
  let aura = game.zones.find(zone => zone.id === enemy.scratch && zone.kind === 'aura');
  if (!aura) {
    aura = addZone(game,{kind:'aura',x:enemy.x,y:enemy.y,r:120,life:6,maxLife:6,owner:'enemy',slow:0,dps:0,blocksSight:false,armIn:0});
    enemy.scratch = aura.id;
  }
  aura.x = enemy.x; aura.y = enemy.y; aura.life = 6;
}

const isShield = (enemy:Enemy) => enemy.kind==='warden' || enemy.kind==='mirrorCrab';
const screenCache = new WeakMap<Game,{tick:number; targets:Map<number,Point>}>();

/** Match the live roster's shields to reachable firing lanes, one per shooter. */
export function screenAssignments(game:Game):Map<number,Point> {
  const eligible=game.enemies.filter(enemy=>enemy.hp>0 && !enemy.entry && enemy.phase!=='reveal' && enemy.phase!=='submerged' && enemy.stun<=0);
  const shields=eligible.filter(enemy=>isShield(enemy)&&(!enemy.reinforcementScreen||enemy.reinforcementScreen.leftTick!==undefined));
  const shooters=eligible.filter(enemy=>ENEMIES[enemy.kind].ranged && !['acolyte','diver'].includes(enemy.kind) &&
    lineOfSight(enemy,game.player,game.walls,game.zones));
  const candidates:{shield:number; shooter:number; target:Point; cost:number}[]=[];
  for (const shield of shields) for (const shooter of shooters) {
    if (shield.homeChunk!==shooter.homeChunk || distance(shooter,game.player)<96) continue;
    const dx=game.player.x-shooter.x,dy=game.player.y-shooter.y;
    for (const fraction of [0.58,0.38,0.72]) {
      const target={x:shooter.x+dx*fraction,y:shooter.y+dy*fraction};
      if (collides(target,ENEMIES[shield.kind].radius,game.walls,game.arena) ||
          !lineOfSight(shield,target,game.walls)) continue;
      candidates.push({shield:shield.id,shooter:shooter.id,target,cost:distance(shield,target)});
      break;
    }
  }
  candidates.sort((a,b)=>a.cost-b.cost || a.shield-b.shield || a.shooter-b.shooter);
  const targets=new Map<number,Point>(), screened=new Set<number>();
  for (const {shield,shooter,target} of candidates) {
    if (targets.has(shield) || screened.has(shooter)) continue;
    targets.set(shield,target);
    screened.add(shooter);
  }
  return targets;
}

function shieldIntercept(game:Game,enemy:Enemy):Point|undefined {
  if (!game.renewedKit || game.time<6 || !isShield(enemy) || (enemy.reinforcementScreen&&enemy.reinforcementScreen.leftTick===undefined)) return;
  // A shield may escort its caster early, but never walks away from a clear attack or waits on a forever-moving screen.
  if (game.combatPacingKit && (enemy.timer<=-.9 ||
      distance(enemy,game.player)<=attackReach(game,enemy) && lineOfSight(enemy,game.player,game.walls,game.zones))) return;
  if (game.coordinatedKit) {
    let cached=screenCache.get(game);
    if (cached?.tick!==game.tick) {
      cached={tick:game.tick,targets:screenAssignments(game)};
      screenCache.set(game,cached);
    }
    return cached.targets.get(enemy.id);
  }
  const shooter=game.enemies.find(ally=>ally!==enemy && ally.hp>0 && !ally.entry && ENEMIES[ally.kind].ranged && ally.phase!=='reveal');
  if (shooter) return {x:shooter.x+(game.player.x-shooter.x)*0.58,y:shooter.y+(game.player.y-shooter.y)*0.58};
}

const SCREEN_REACH_TICKS=132, SCREEN_HOLD_TICKS=36;

function endReinforcementScreen(game:Game,enemy:Enemy):void {
  const screen=enemy.reinforcementScreen;
  if(!screen||screen.leftTick!==undefined)return;
  screen.leftTick=game.tick;
  if(screen.nativeRole)screen.endBlockId=game.nextId;
  if(screen.blockTick!==undefined){
    if(game.tick-screen.engagedTick!>=SCREEN_HOLD_TICKS)screen.releaseTick=game.tick;
    else screen.interruptionTick=game.tick;
  }
}

// Called only after native collision and guard resolution. The shot must point through the partner.
export function plantOnBlock(game:Game,guard:Enemy,shot:Projectile):void {
  const s=guard.reinforcementScreen;
  if(!s?.plantEnabled||s.blockTick!==undefined||s.engagedTick===undefined||s.leftTick!==undefined||
    game.tick-s.engagedTick>=SCREEN_HOLD_TICKS||guard.phase!=='idle'||guard.stun>0||game.player.hp<=game.player.maxHp*.25)return;
  const ally=game.enemies.find(e=>e.id===s.allyId);
  if(!ally||ally.hp<=0||ally.entry||ally.homeChunk!==guard.homeChunk||!lineOfSight(guard,ally,game.walls,game.zones))return;
  const dx=ally.x-shot.x,dy=ally.y-shot.y;
  if(dx*shot.vx+dy*shot.vy<=0||Math.abs(dx*shot.vy-dy*shot.vx)>ENEMIES[ally.kind].radius*Math.hypot(shot.vx,shot.vy))return;
  if(s.nativeRole){s.blockShotId=shot.id;s.afterBlockId=game.nextId;}
  s.blockTick=game.tick;
  s.plantAngle=guard.angle;
}

/** A shield screens only where its real collider and native frontal block meet the shot line. */
function runReinforcementScreen(game:Game,warden:Enemy):boolean {
  const screen=warden.reinforcementScreen;
  if(!screen||screen.leftTick!==undefined)return false;
  const p=game.player,ally=game.enemies.find(e=>e.id===screen.allyId);
  if(warden.kind!=='warden'||p.hp<=p.maxHp*.25||!ally||ally===warden||ally.hp<=0||ally.homeChunk!==warden.homeChunk||
      (screen.engagedTick===undefined?game.tick-screen.since>=SCREEN_REACH_TICKS:game.tick-screen.engagedTick>=SCREEN_HOLD_TICKS)){
    endReinforcementScreen(game,warden); return false;
  }
  // Wait for the named ally's normal entrance. Never put a body in an obscured firing line.
  if(ally.entry||ally.phase==='reveal'||ally.phase==='submerged')return false;
  const allyRange=distance(p,ally),guardianRange=distance(p,warden);
  if(allyRange<126||guardianRange<72||!lineOfSight(p,ally,game.walls,game.zones)){
    if(screen.engagedTick!==undefined)endReinforcementScreen(game,warden);
    return false;
  }
  if(screen.blockTick!==undefined){
    warden.angle=screen.plantAngle!;
    return true;
  }
  const dx=ally.x-p.x,dy=ally.y-p.y;
  const along=((warden.x-p.x)*dx+(warden.y-p.y)*dy)/(allyRange*allyRange);
  const projected={x:p.x+dx*along,y:p.y+dy*along};
  const toward=unit(p.x-warden.x,p.y-warden.y);
  const face=Math.atan2(toward.y,toward.x);
  const room=game.arena?.rooms?.find(r=>warden.y>=r.top&&warden.y<r.top+r.h);
  const outOfGateThroat=!room||warden.y>=room.top+35&&warden.y<=room.top+room.h-35;
  const isInLane=outOfGateThroat&&along*allyRange>=72&&(1-along)*allyRange>=42&&
    distance(warden,projected)<=ENEMIES.warden.radius-4&&lineOfSight(p,warden,game.walls,game.zones);
  if(isInLane){
    turnToward(warden,face,live.guardTurn);
    if(toward.x*Math.cos(warden.angle)+toward.y*Math.sin(warden.angle)>=.72)screen.engagedTick??=game.tick;
    delete warden.pressureWait;
    return true;
  }
  const minimum=Math.max(78,allyRange*.35),maximum=allyRange-43;
  for(const fraction of [.58,.45,.72]){
    const length=Math.max(minimum,Math.min(maximum,allyRange*fraction));
    if(length>maximum)continue;
    const target={x:p.x+dx*length/allyRange,y:p.y+dy*length/allyRange};
    if(!responseLane(game,warden,target))continue;
    turnToward(warden,face,live.guardTurn);
    delete warden.pressureWait;
    walk(game,warden,target.x,target.y);
    return true;
  }
  if(screen.engagedTick!==undefined)endReinforcementScreen(game,warden);
  return false;
}

/** Where an advancing enemy heads, or null while a melee 'hold' enemy waits. */
function goal(game:Game, enemy:Enemy): Point|null {
  const player = game.player, approach = enemy.approach;
  if (approach === 'hold' && (enemy.kind === 'caster' || enemy.kind === 'netWeaver')) return player;
  if (approach === 'hold' && !enemy.engaged) {
    if (distance(player,enemy) > APPROACH.holdTrigger && enemy.hp >= enemy.maxHp && game.time-enemy.born < (game.combatPacingKit?2.6:APPROACH.holdPatience)) return null;
    enemy.engaged = true;
  }
  const intercept=shieldIntercept(game,enemy);
  if (intercept) return intercept;
  if (approach !== 'flank' && !game.renewedKit) return player;
  if (game.renewedKit && !ENEMIES[enemy.kind].ranged && !['warden','mirrorCrab'].includes(enemy.kind)) {
    const squad=[enemy,...game.enemies.filter(ally=>ally!==enemy && ally.hp>0 && !ally.entry && !ENEMIES[ally.kind].ranged)].sort((a,b)=>a.id-b.id);
    if (squad.length>1) {
      const rank=squad.findIndex(ally=>ally.id===enemy.id);
      const areaWeapon=player.build?.weapon==='mortar';
      const spread=areaWeapon?APPROACH.flankOffset*1.8:APPROACH.flankOffset;
      // Keep different run-in angles, but put the formation's end points inside the strike bands.
      const radius=game.combatPacingKit?Math.min(spread,attackReach(game,enemy)*(areaWeapon?.78:.62)):spread;
      const angle=2*Math.PI*(rank+0.5)/squad.length+(enemy.id%2)*0.12;
      return {x:player.x+Math.cos(angle)*radius,y:player.y+Math.sin(angle)*radius};
    }
  }
  if (approach !== 'flank') return player;
  const dx = player.x-enemy.x, dy = player.y-enemy.y, range = Math.hypot(dx,dy) || 1;
  // Sticky side, chosen once: the one away from where the player aims.
  enemy.flankSign ??= (-dy*Math.cos(player.angle)+dx*Math.sin(player.angle))/range <= 0 ? 1 : -1;
  const offset = Math.min(APPROACH.flankOffset,range*APPROACH.flankReach)*enemy.flankSign/range;
  return {x:player.x-dy*offset,y:player.y+dx*offset};
}

function kite(game:Game, enemy:Enemy, near:number, far:number): void {
  const player = game.player, range = distance(player,enemy);
  // A held ranged enemy backs off earlier and keeps its standoff band.
  if (enemy.approach === 'hold') near += APPROACH.holdBand;
  if (game.combatPacingKit && !lineOfSight(enemy,player,game.walls,game.zones)) {
    // A firing lane is worth more than blindly retreating into the same obstructed standoff band.
    const target=goal(game,enemy);
    if(target) walk(game,enemy,target.x,target.y);
  } else if (range < near) walk(game,enemy,enemy.x-(player.x-enemy.x),enemy.y-(player.y-enemy.y));
  else if (range > far || !lineOfSight(enemy,player,game.walls,game.zones)) {
    const target = goal(game,enemy);
    if (target) walk(game,enemy,target.x,target.y);
  }
}

function support(game:Game, enemy:Enemy): void {
  const allies = game.enemies.filter(ally => ally !== enemy && ally.hp > 0);
  if (allies.length) {
    const center = allies.reduce((point,ally) => ({x:point.x+ally.x/allies.length,y:point.y+ally.y/allies.length}),{x:0,y:0});
    if (distance(center,enemy) > 35) walk(game,enemy,center.x,center.y);
  } else kite(game,enemy,game.tacticalKit ? 140 : 200,game.tacticalKit ? 220 : 360);
}

function idle(game:Game, enemy:Enemy): void {
  const player = game.player, range = distance(player,enemy), angle = Math.atan2(player.y-enemy.y,player.x-enemy.x);
  const visible = lineOfSight(enemy,player,game.walls,game.zones);
  let ready = true;
  const intercept=shieldIntercept(game,enemy);
  if (intercept && distance(enemy,intercept)>32) {
    if (game.coordinatedKit) turnToward(enemy,angle,live.guardTurn);
    walk(game,enemy,intercept.x,intercept.y);
    return;
  }
  if (game.liveKit && range > live.wake && enemy.hp >= enemy.maxHp && game.time-enemy.born < (game.combatPacingKit?2.8:live.patience)) { enemy.angle = angle; return; }
  switch (enemy.kind) {
    case 'mudskipper':
      enemy.angle = angle;
      if (game.renewedKit) {
        const target=goal(game,enemy);
        if (target && (distance(enemy,target)>32 || !visible)) walk(game,enemy,target.x,target.y);
      } else if (range > 120 || !visible) { const target = goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready = range <= 200;
      break;
    case 'warden':
    case 'mirrorCrab':
      turnToward(enemy,angle,game.liveKit ? live.guardTurn : enemy.kind === 'warden' ? 2.2 : 1.2);
      if (range > 42 || !visible) { const target = goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready = range <= (game.tacticalKit && enemy.kind==='warden' ? enemy.intent==='close' ? STRIP_SETTINGS.tactical.warden.shoveRange : STRIP_SETTINGS.tactical.warden.chargeRange : game.liveKit ? live.guard.trigger : 62);
      break;
    case 'caster':
    case 'harrier':
      enemy.angle = angle;
      kite(game,enemy,game.liveKit ? 160 : 260,game.liveKit ? 220 : 360);
      break;
    case 'lamprey':
      enemy.angle = angle;
      if (game.combatPacingKit) {
        const target=goal(game,enemy);
        if (target && (range>attackReach(game,enemy) || !visible)) {
          // The offset creates an approach from behind but does not stack another 90px on a squad flank.
          const back=target===player && visible ? 58 : 0;
          walk(game,enemy,target.x-Math.cos(player.angle)*back,target.y-Math.sin(player.angle)*back);
        }
      } else if (enemy.approach === 'flank' || enemy.approach === 'hold') {
        const target = goal(game,enemy);
        if (target) walk(game,enemy,target.x-Math.cos(player.angle)*90,target.y-Math.sin(player.angle)*90);
      } else walk(game,enemy,player.x-Math.cos(player.angle)*90,player.y-Math.sin(player.angle)*90);
      ready = range <= 100;
      break;
    case 'swarmling': {
      enemy.angle = angle;
      const flank = (enemy.id%3-1)*0.45;
      if ((range > 30 || !visible) && (enemy.approach !== 'hold' || goal(game,enemy))) walk(game,enemy,player.x+Math.cos(angle+Math.PI/2)*flank*range,player.y+Math.sin(angle+Math.PI/2)*flank*range);
      ready = range <= 56;
      break;
    }
    case 'acolyte':
      enemy.angle = angle;
      support(game,enemy);
      break;
    case 'mender': {
      enemy.angle=angle;
      if(!game.simpleKit) return;
      const readyToHeal=mayMend(game,enemy);
      const near=readyToHeal && mendAllies(game,enemy).length>0;
      if(near) { enemy.action='mend'; ready=range<=260; }
      else {
        delete enemy.action;
        const injured=readyToHeal ? game.enemies.filter(ally=>ally!==enemy && ally.kind!=='mender' &&
          ally.homeChunk===enemy.homeChunk && ally.hp>0 && ally.hp<=ally.maxHp-4 && !ally.entry &&
          ally.phase!=='reveal' && ally.phase!=='submerged' && distance(ally,enemy)<300)
          .sort((a,b)=>distance(a,enemy)-distance(b,enemy)||a.id-b.id)[0] : undefined;
        if(injured) walk(game,enemy,injured.x,injured.y);
        else kite(game,enemy,125,195);
        // Give a nearby injured ally a short chance to enter the pulse before choosing the backup shot.
        ready=range<=240 && (!injured || enemy.timer<=-1.05);
      }
      break;
    }
    case 'netWeaver':
      enemy.angle = angle;
      kite(game,enemy,game.liveKit ? 140 : 160,game.liveKit ? 220 : 280);
      ready = range <= 320;
      break;
    case 'siltMortar':
    case 'shellDrake':
      enemy.angle = angle;
      // A distant artillery survivor closes into its firing band instead of holding the gate forever.
      if (game.tacticalKit && (range>(live.engage[enemy.kind] ?? live.engageDefault) ||
        game.combatPacingKit && Math.abs(player.y-enemy.y)>live.view)) walk(game,enemy,player.x,player.y);
      break;
    case 'barbel':
      turnToward(enemy,angle,live.meleeTurn);
      if (range>barbelReach(enemy) || !visible) { const target=goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready=range<=barbelReach(enemy);
      break;
    case 'snapjaw':
      turnToward(enemy,angle,live.meleeTurn);
      if (range>42 || !visible) { const target=goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready=range<=live.snapjaw.reach;
      break;
    case 'bellows':
      turnToward(enemy,angle,live.guardTurn);
      if (range>live.guard.trigger || !visible) { const target=goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      // Shot blocks still accelerate its burst, but close players no longer have to feed it shots to see one.
      ready=bellowsReady(enemy,range,!!game.combatPacingKit);
      break;
    case 'diver':
      submerge(game,enemy);
      return;
  }
  if (game.liveKit && !inLiveAttackBand(enemy,player,range)) ready = false;
  const hasAttackLane=visible||canWarnWithoutSight(enemy.kind)||enemy.kind==='mender'&&enemy.action==='mend';
  if (game.tacticalKit && (!ready || !hasAttackLane)) delete enemy.pressureWait;
  if (enemy.timer <= 0 && ready && hasAttackLane) warn(game,enemy);
}

function activate(game:Game, enemy:Enemy): void {
  enemy.phase = 'active'; enemy.timer = ENEMIES[enemy.kind].active;
  traceNativePhase(game,enemy,'release');
  if(enemy.reinforcementMove?.stage==='windup'){
    enemy.reinforcementMove.stage='released'; enemy.reinforcementMove.releaseTick=game.tick;
  }
  if (game.tacticalKit && enemy.action==='charge') enemy.timer=STRIP_SETTINGS.tactical.warden.chargeSeconds;
  if (game.liveKit && enemy.kind==='mudskipper' && enemy.scratch===1) enemy.timer=live.mudskipper.hopActive;
  if (enemy.kind==='mender' && game.simpleKit) {
    if(enemy.action==='mend') {
      enemy.scratch++;
      enemy.mendReadyAt=game.tick+MENDER_COOLDOWN;
      const origin={x:enemy.aimX,y:enemy.aimY};
      const targets=mendAllies(game,enemy,origin).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id).slice(0,3);
      for(const ally of targets) {
        const amount=Math.min(ally.maxHp-ally.hp,20,Math.max(4,Math.round(ally.maxHp*.22)));
        ally.hp+=amount;
        emit(game,{type:'menderHeal',x:ally.x,y:ally.y,fromX:origin.x,fromY:origin.y,tag:ally.kind,amount});
      }
    } else shoot(game,enemy,enemy.angle,undefined,275);
  } else if (enemy.kind === 'caster') {
    const spread = game.liveKit ? live.caster.spread : game.depth >= 3 ? [-0.22,0,0.22] : [0];
    for (const offset of spread) shoot(game,enemy,enemy.angle+offset,undefined,game.liveKit ? live.caster.speed : undefined);
  } else if (enemy.kind === 'diver') {
    const rays=game.liveKit ? game.depth>=live.diver.deepAt ? live.diver.deepRays : live.diver.rays : 4;
    const angle=game.liveKit ? Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x) : enemy.angle;
    for (let ray=0; ray<rays; ray++) shoot(game,enemy,angle+ray*Math.PI*2/rays);
  } else if (enemy.kind === 'mirrorCrab' && enemy.scratch > 0) {
    shoot(game,enemy,Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x),enemy.scratch);
    enemy.scratch = 0; enemy.hit = true;
  } else if (game.liveKit) {
    if (enemy.kind==='harrier') {
      const spread=game.tacticalKit ? enemy.action==='spread' ? STRIP_SETTINGS.tactical.harrier.spread : [0] : live.harrier.spread;
      const speed=game.tacticalKit && enemy.action==='spread' ? STRIP_SETTINGS.tactical.harrier.spreadSpeed : live.harrier.shotSpeed;
      for (const offset of spread) shoot(game,enemy,enemy.angle+offset,undefined,speed);
    }
    else if (enemy.kind==='acolyte') {
      const orb=spawnProjectile(game,{x:enemy.x,y:enemy.y,vx:Math.cos(enemy.angle)*live.acolyte.speed,vy:Math.sin(enemy.angle)*live.acolyte.speed,
        life:live.acolyte.life,bounces:0,damage:live.acolyte.damage*scaleFor(game.depth).damage,owner:'enemy',source:enemy.kind,motion:'shot',pierce:0,
        ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {})});
      orb.homing=live.acolyte.turn;
      traceHostileProjectile(game,enemy,orb);
    } else if (enemy.kind==='siltMortar') for (const target of enemy.landings ?? []) lob(game,enemy,target);
    else if (enemy.kind==='netWeaver') {
      traceNativePhase(game,enemy,'unlinked');
      if(game.warningCleanup) {
        const net=game.zones.find(zone=>zone.id===enemy.scratch&&zone.pendingCast);
        if(net) { delete net.pendingCast; net.armIn=0; net.life=3; }
      }
      enemy.volley={left:1,timer:live.net.shotDelay};
    }
    else if (enemy.kind==='shellDrake') {
      // Honor the first locked ring. The two follow-ups still sample on release.
      lob(game,enemy,game.rosterRooms?.[enemy.homeChunk??-1]?{x:enemy.aimX,y:enemy.aimY}:game.player);
      enemy.volley={left:live.shellDrake.lobs-1,timer:live.shellDrake.spacing};
    } else if (enemy.kind==='bellows') {
      for (let ray=0;ray<live.bellows.rays;ray++) shoot(game,enemy,enemy.angle+ray*Math.PI*2/live.bellows.rays,undefined,live.bellows.shotSpeed);
      enemy.charge=Math.max(0,(enemy.charge ?? 0)-live.bellows.charge);
    }
  }
}

function active(game:Game, enemy:Enemy): void {
  const before=game.liveKit ? {x:enemy.x,y:enemy.y,angle:enemy.angle} : null;
  let reach = 0;
  switch (enemy.kind) {
    case 'mudskipper':
      move(enemy,Math.cos(enemy.angle)*(game.liveKit ? live.mudskipper.dash : 430)*DT,Math.sin(enemy.angle)*(game.liveKit ? live.mudskipper.dash : 430)*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 29;
      break;
    case 'lamprey':
      move(enemy,Math.cos(enemy.angle)*(game.liveKit ? live.lamprey.dash : 300)*DT,Math.sin(enemy.angle)*(game.liveKit ? live.lamprey.dash : 300)*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 24;
      break;
    case 'swarmling':
      move(enemy,Math.cos(enemy.angle)*(game.liveKit ? live.swarmling.dash : 220)*DT,Math.sin(enemy.angle)*(game.liveKit ? live.swarmling.dash : 220)*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 20;
      break;
    case 'warden':
    case 'mirrorCrab':
      if (game.tacticalKit && enemy.kind==='warden') {
        if (enemy.action==='charge') move(enemy,Math.cos(enemy.angle)*live.guard.dash*DT,Math.sin(enemy.angle)*live.guard.dash*DT,ENEMIES.warden.radius,game.walls,game.arena);
        reach=enemy.action==='charge' ? STRIP_SETTINGS.tactical.warden.chargeReach : STRIP_SETTINGS.tactical.warden.shoveReach;
      } else {
        if (game.liveKit && ENEMIES[enemy.kind].active-enemy.timer<=live.guard.active) move(enemy,Math.cos(enemy.angle)*live.guard.dash*DT,Math.sin(enemy.angle)*live.guard.dash*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
        reach = 58;
      }
      break;
    case 'snapjaw':
      reach=live.snapjaw.reach;
      break;
    case 'barbel':
      enemy.angle+=live.meleeTurn*DT;
      reach=barbelReach(enemy);
      break;
  }
  const toward = unit(game.player.x-enemy.x,game.player.y-enemy.y);
  const cone=game.liveKit && enemy.kind==='snapjaw' ? Math.cos(live.snapjaw.cone) : 0.35;
  const inFront = (game.liveKit && enemy.kind==='barbel') || toward.x*Math.cos(enemy.angle)+toward.y*Math.sin(enemy.angle) > cone;
  const previous=before && unit(game.player.x-before.x,game.player.y-before.y);
  const crossed=before && previous && distance(before,game.player)<=reach && (enemy.kind==='barbel' || previous.x*Math.cos(before.angle)+previous.y*Math.sin(before.angle)>cone) && lineOfSight(before,game.player,game.walls,game.zones);
  if (reach > 0 && !enemy.hit && ((distance(enemy,game.player) <= reach && inFront && lineOfSight(enemy,game.player,game.walls,game.zones)) || crossed)) {
    traceAttackContact(game,enemy);
    const hurt = hurtPlayer(game,ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage,enemy.kind,enemy);
    enemy.hit = true;
    if (hurt && enemy.rush) enemy.rush.connected = true;
  }
  if (enemy.timer <= 0) {
    if (game.liveKit && enemy.kind==='mudskipper' && !(enemy.rush?.connected ?? enemy.hit) && enemy.scratch===0) { warn(game,enemy,'hop'); return; }
    if (game.rushOn && reach > 0) rushOutcome(enemy,enemy.rush?.casts ?? 0,!!enemy.rush?.connected);
    enemy.phase = 'recover';
    const role=enemy.reinforcementMove;
    if(role?.nativeRole&&role.stage==='released'){role.recoveryStart=game.tick;role.recoveryFirstId=game.nextId;}
    traceNativePhase(game,enemy,'recover');
    enemy.timer = Math.max(MIN_RECOVER,ENEMIES[enemy.kind].recover*scaleFor(game.depth).recover);
    if (game.tacticalKit && enemy.kind==='warden') enemy.timer=enemy.action==='charge' ? STRIP_SETTINGS.tactical.warden.chargeRecover : STRIP_SETTINGS.tactical.warden.shoveRecover;
    if (game.tacticalKit && enemy.kind==='harrier') enemy.timer=STRIP_SETTINGS.tactical.harrier.recover;
    if (enemy.kind==='mender' && enemy.action==='mend') enemy.timer=1.10;
    if (enemy.kind === 'acolyte') enemy.timer = game.liveKit ? Math.max(0,live.acolyte.interval-(game.time-(enemy.castAt ?? game.time))) : Math.max(0,5-ENEMIES.acolyte.telegraph*scaleFor(game.depth).telegraph-ENEMIES.acolyte.active);
  }
}

function update(game:Game, enemy:Enemy): void {
  if (enemy.hp <= 0) return;
  const screen=enemy.reinforcementScreen;
  if(screen&&screen.leftTick===undefined){
    const elapsed=game.tick-(screen.engagedTick??screen.since);
    if((screen.blockTick!==undefined&&(enemy.stun>0||enemy.phase!=='idle'))||elapsed>=(screen.engagedTick===undefined?SCREEN_REACH_TICKS:SCREEN_HOLD_TICKS))
      endReinforcementScreen(game,enemy);
  }
  if(enemy.reinforcementMove?.stage==='windup'&&enemy.phase!=='telegraph')
    stopResponseMove(game,enemy,'interrupted');
  enemy.marked = Math.max(0,enemy.marked-DT);
  if (updateHunter(game,enemy)) return;
  enemy.stun = enemy.affix === 'anchored' ? 0 : Math.max(0,enemy.stun-DT);
  if (enemy.stun > 0) {
    if(enemy.sluiceTender)cancelSluiceTender(game,enemy);
    if(enemy.chainFerry)cancelChainFerry(game,enemy);
    if(enemy.wickkeeper)cancelWickkeeper(game,enemy);
    if(enemy.siltMason)cancelSiltMason(game,enemy);
    return;
  }
  enemy.timer -= DT;
  if(game.liveKit&&enemy.sluiceTender&&stepSluiceTender(game,enemy,()=>attackTurn(game,enemy)))return;
  if(game.liveKit&&!enemy.specialistFallback&&(enemy.chainFerry||enemy.wickkeeper||enemy.siltMason)){
    if(enemy.specialistWait){
      const {actorId,since}=enemy.specialistWait;
      const parent=game.enemies.find(e=>e.id===actorId&&e.homeChunk===enemy.homeChunk);
      const beat=squadBeat(game,parent);
      if(beat===false&&game.tick-since<240&&game.player.hp>game.player.maxHp*.25){delete enemy.pressureWait;return;}
      delete enemy.specialistWait;
      if(beat!==true)enemy.specialistFallback=true;
    }
    // Do not commence a new coordinated action while the player is critically low.
    const low=game.player.hp<=game.player.maxHp*.25;
    const mayStart=()=>!low&&attackTurn(game,enemy);
    if(!enemy.specialistFallback){
      if(enemy.chainFerry&&(enemy.chainFerry.stage!=='ready'||!low)&&stepChainFerry(game,enemy,mayStart))return;
      if(enemy.wickkeeper&&(enemy.wickkeeper.stage!=='ready'||!low)&&stepWickkeeper(game,enemy,mayStart))return;
      if(enemy.siltMason&&(enemy.siltMason.stage!=='ready'||!low)&&stepSiltMason(game,enemy,mayStart))return;
    }
  }
  if (game.liveKit) {
    if (enemy.volley) {
      enemy.volley.timer-=DT;
      if (enemy.volley.timer<=0) {
        if (enemy.kind==='shellDrake') lob(game,enemy,game.player);
        else if (enemy.kind==='netWeaver') shoot(game,enemy,Math.atan2(game.player.y-enemy.y,game.player.x-enemy.x),live.net.damage*scaleFor(game.depth).damage,live.net.speed);
        if (--enemy.volley.left<=0) delete enemy.volley;
        else enemy.volley.timer+=live.shellDrake.spacing;
      }
    }
    if (enemy.kind==='snapjaw' && game.player.dodgeAt===game.tick &&
        (!game.rosterRooms?.[enemy.homeChunk??-1]||enemy.phase==='idle'&&enemy.timer<=0&&lineOfSight(enemy,game.player,game.walls,game.zones)) &&
        enemy.phase!=='reveal' && enemy.phase!=='submerged' && enemy.phase!=='active') {
      const start={x:game.player.x-game.player.vx*DT,y:game.player.y-game.player.vy*DT},toward=unit(enemy.x-start.x,enemy.y-start.y);
      if (distance(enemy,start)<=live.snapjaw.trigger && toward.x*game.player.dodgeX+toward.y*game.player.dodgeY>live.snapjaw.dot) warn(game,enemy);
    }
  }
  if (enemy.kind === 'swarmling' && enemy.scratch >= 0) {
    while (enemy.scratch < 2 && spawnSwarmling(game,enemy)) enemy.scratch++;
  }
  if (enemy.phase === 'reveal') {
    if (enemy.timer <= 0) { enemy.phase = 'idle'; enemy.timer = 0.15; }
  } else if (enemy.phase === 'submerged' && enemy.approach === 'ambush') {
    // Planned ambush: surfaces on approach, on damage or after a fixed wait, never blocking a cleared room.
    if (distance(enemy,game.player) <= APPROACH.ambushReach || enemy.hp < enemy.maxHp || enemy.timer <= 0) {
      enemy.phase = 'reveal'; enemy.timer = MIN_REVEAL;
      emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'ambush:reveal'});
    }
  } else if (enemy.phase === 'submerged') {
    if (game.liveKit) walk(game,enemy,game.player.x+game.player.vx*live.diver.lead,game.player.y+game.player.vy*live.diver.lead);
    else kite(game,enemy,90,110);
    if (enemy.timer <= 0) warn(game,enemy);
  } else if (enemy.phase === 'idle') {
    const planted=screen?.blockTick!==undefined&&screen.leftTick===undefined;
    const role=enemy.reinforcementMove;
    const executing=role?.nativeRole&&(role.stage==='pending'||role.stage==='move');
    const covering=planted||screen?.nativeRole&&screen.leftTick===undefined?runReinforcementScreen(game,enemy):executing?false:
      runTeammateCover(game,enemy)||runReinforcementScreen(game,enemy);
    if(!covering&&!runResponseMove(game,enemy))idle(game,enemy);
  }
  else if (enemy.phase === 'telegraph') {
    if (game.liveKit && (enemy.lock ?? 0)>0) { liveAim(game,enemy); enemy.lock=Math.max(0,enemy.lock!-DT); }
    if (enemy.timer <= 0) activate(game,enemy);
  }
  else if (enemy.phase === 'active') active(game,enemy);
  else if (enemy.phase === 'recover') {
    if (enemy.kind === 'caster' || (game.liveKit && enemy.kind==='harrier')) kite(game,enemy,260,360);
    else if (enemy.kind === 'netWeaver') kite(game,enemy,160,280);
    else if (enemy.kind === 'acolyte') support(game,enemy);
    if (enemy.timer <= 0) {
      traceNativePhase(game,enemy,'close');
      if (enemy.kind === 'diver') submerge(game,enemy);
      else { enemy.phase = 'idle'; enemy.timer = 0; }
      if(enemy.reinforcementMove?.stage==='released'){
        enemy.reinforcementMove.stage='recovered'; enemy.reinforcementMove.recoverTick=game.tick;
      }
    }
  }
  if (enemy.kind === 'acolyte' && enemy.phase !== 'reveal') updateAura(game,enemy);
}

/** Physical armor reduces a landed hit without stacking multiple armor types into immunity. */
export function enemyArmor(game:Game,enemy:Enemy,shot:Projectile|null):number {
  if(!game.simpleKit || !shot || witnessBreaksGuard(game,enemy,shot)) return 1;
  let reduction=enemy.affix==='deflecting'&&shot.bounced ? .78 : 1;
  if(shot.motion==='lob') return reduction;
  const incoming=unit(-shot.vx,-shot.vy);
  const facing=incoming.x*Math.cos(enemy.angle)+incoming.y*Math.sin(enemy.angle);
  if(facing>.35 && enemy.phase!=='recover') {
    if(enemy.affix==='armored') reduction=Math.min(reduction,.74);
    if(enemy.kind==='bellows') reduction=Math.min(reduction,.78);
    if(enemy.affix==='shellback' && !enemy.hunter?.opening && (game.player.hunterMemory?.fireAgo??Infinity)<.4)
      reduction=Math.min(reduction,.74);
  }
  if(facing>.5 && enemy.kind==='mirrorCrab' && enemy.phase!=='recover') reduction=Math.min(reduction,.70);
  return reduction;
}

function onShot(game:Game, enemy:Enemy, shot:Projectile): 'hit'|'block'|'reflect'|'ignore' {
  if (enemy.hp <= 0 || enemy.phase === 'submerged') return 'ignore';
  if (enemy.entry) return 'hit';
  if (enemy.hunter && (enemy.hunter.opening>0 || enemy.affix==='shellback' || (enemy.affix==='tidebound' && distance(enemy,game.player)>200))) return 'hit';
  if (!game.simpleKit && enemy.affix === 'deflecting' && shot.bounced) return witnessBreaksGuard(game,enemy,shot) ? 'hit' : 'block';
  if (shot.motion === 'lob') return 'hit';
  const incoming = unit(-shot.vx,-shot.vy);
  const facing = incoming.x*Math.cos(enemy.angle)+incoming.y*Math.sin(enemy.angle);
  if(game.simpleKit) {
    if(witnessBreaksGuard(game,enemy,shot)) return 'hit';
    // The door is actual cover. The mouth and mirrored carapace only soften impacts.
    if(enemy.kind==='warden' && enemy.phase!=='recover' && facing>.35) return 'block';
    if(enemy.kind==='bellows' && facing>.35 && enemy.phase!=='recover')
      enemy.charge=Math.min(live.bellows.charge,(enemy.charge??0)+1);
    if(enemy.kind==='mirrorCrab' && facing>.5 && shot.motion!=='boomerang' && enemy.phase==='idle' && enemy.scratch<=0) {
      warn(game,enemy,'reflect');
      if((enemy.phase as Enemy['phase'])==='telegraph') {
        enemy.scratch=shot.damage*.5;
        emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'mirrorCrab:reflect'});
      }
    }
    return 'hit';
  }
  if (game.liveKit && enemy.kind==='bellows' && facing>0.35) {
    if (witnessBreaksGuard(game,enemy,shot)) return 'hit';
    enemy.charge=(enemy.charge ?? 0)+1;
    return 'block';
  }
  if (enemy.kind === 'mirrorCrab' && shot.motion !== 'boomerang' && facing > 0.5) {
    if (witnessBreaksGuard(game,enemy,shot)) return 'hit';
    if (enemy.phase === 'reveal' || enemy.scratch > 0) return 'block';
    // The core reflects immediately. Retire that projectile and commit a warned reply.
    enemy.scratch = shot.damage*0.5;
    if (game.liveKit) warn(game,enemy,'reflect');
    else {
      enemy.aimX = enemy.x+incoming.x*300; enemy.aimY = enemy.y+incoming.y*300;
      enemy.phase = 'telegraph'; enemy.timer = Math.max(MIN_TELEGRAPH,ENEMIES.mirrorCrab.telegraph*scaleFor(game.depth).telegraph);
      enemy.hit = false;
    }
    shot.life = 0;
    emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'mirrorCrab:reflect'});
    return 'reflect';
  }
  if (enemy.kind === 'mirrorCrab' && facing > 0.5) return witnessBreaksGuard(game,enemy,shot) ? 'hit' : 'block';
  const guarded = enemy.affix === 'armored' || hasAcolyteAura(game,enemy) || (enemy.kind === 'warden' && enemy.phase !== 'recover');
  if (guarded && facing > 0.35) return witnessBreaksGuard(game,enemy,shot) ? 'hit' : 'block';
  return 'hit';
}

function onDeath(game:Game, enemy:Enemy): void {
  if(enemy.reinforcementScreen?.plantEnabled)endReinforcementScreen(game,enemy);
  for(const guard of game.enemies)if(guard.reinforcementScreen?.plantEnabled&&guard.reinforcementScreen.allyId===enemy.id)
    endReinforcementScreen(game,guard);
  const c=game.teammateCover;
  if(c&&c.home===enemy.homeChunk){
    if(c.firstEnemyDeathTick===undefined){
      c.firstEnemyDeathTick=game.tick;
      const teammates=game.enemies.filter(e=>e!==enemy&&e.homeChunk===c.home&&e.hp>0);
      if(teammates.length)c.firstEnemyDeathBeforeTeammateWarning=!teammates.some(e=>c.warnings[e.id]!==undefined||
        e.wickkeeper?.windupTick!==undefined||e.chainFerry?.warnTick!==undefined||e.siltMason?.warnTick!==undefined||e.sluiceTender?.warnTick!==undefined);
    }
    if(c.anchorId===enemy.id&&c.partnerId!==undefined){c.relayId=c.partnerId;c.relayUntil=game.tick+45;}
    c.refreshAt=0;
  }
  stopResponseMove(game,enemy,'interrupted');
  if(enemy.sluiceTender)cancelSluiceTender(game,enemy);
  if(enemy.chainFerry)cancelChainFerry(game,enemy);
  if(enemy.wickkeeper)cancelWickkeeper(game,enemy);
  if(enemy.siltMason)cancelSiltMason(game,enemy);
  endReinforcementScreen(game,enemy);
  if(game.warningCleanup&&enemy.kind==='netWeaver')
    game.zones=game.zones.filter(zone=>!zone.pendingCast||zone.ownerId!==enemy.id);
  if (enemy.affix==='tidebound') tideRing(game,enemy);
  if (enemy.kind === 'acolyte') game.zones = game.zones.filter(zone => zone.id !== enemy.scratch || zone.kind !== 'aura');
  if (enemy.affix === 'vengeful') {
    emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'vengeful'});
    spawnProjectile(game,{
      x:enemy.x,y:enemy.y,vx:0,vy:0,tx:enemy.x,ty:enemy.y,flight:0.5+DT,life:0.5+2*DT,radius:70,
      bounces:0,damage:12*scaleFor(game.depth).damage,owner:'enemy',source:enemy.kind,motion:'lob',pierce:0,
    });
  } else if (enemy.affix === 'splitting') {
    spawnSwarmling(game,enemy);
    spawnSwarmling(game,enemy);
  }
}

const authoredAI:EnemyAI = {update,onShot,onHit,onDeath};
const liveAI:EnemyAI = {...authoredAI,update:(game,enemy) => { if (game.liveKit) update(game,enemy); }};
export const ENEMY_AI: Record<Kind,EnemyAI> = {
  mudskipper:authoredAI,warden:authoredAI,caster:authoredAI,lamprey:authoredAI,acolyte:authoredAI,
  diver:authoredAI,siltMortar:authoredAI,mirrorCrab:authoredAI,netWeaver:authoredAI,swarmling:authoredAI,mender:authoredAI,
  barbel:liveAI,harrier:liveAI,snapjaw:liveAI,bellows:liveAI,shellDrake:liveAI,
};
