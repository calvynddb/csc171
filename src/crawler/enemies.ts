import { rushDuration, rushOutcome } from './rush.ts';
import { ENEMIES } from './content.ts';
import type { Kind } from './content.ts';
import type { Game, Enemy } from './simulation.ts';
import type { Point } from './planner.ts';
import { DT } from './simulation.ts';
import type { Projectile } from './combat.ts';
import { addZone, emit, hurtPlayer, spawnProjectile } from './combat.ts';
import { collides, distance, lineOfSight, move, turnToward, unit, waypoint } from './geometry.ts';
import { APPROACH } from './planner.ts';
import { MIN_RECOVER, MIN_REVEAL, MIN_TELEGRAPH, STRIP_SETTINGS, scaleFor } from './difficulty.ts';

const live=STRIP_SETTINGS.live;

export interface EnemyAI { update(game:Game, e:Enemy):void; onShot?(game:Game, e:Enemy, shot:Projectile):'hit'|'block'|'reflect'|'ignore'; onHit?(game:Game,e:Enemy):void; onDeath?(game:Game, e:Enemy):void }

/** Applies to projectiles, mines and dodge pulses, so every promised opening is usable. */
export function hunterDamage(game:Game,enemy:Enemy,shot:Projectile|null):number {
  if (!enemy.hunter) return 1;
  if (enemy.hunter.opening>0 || (enemy.affix==='tidebound' && distance(enemy,game.player)>200)) return 1.5;
  if (enemy.affix==='shellback' && (game.player.hunterMemory?.fireAgo ?? Infinity)<0.4) {
    const incoming=shot && Math.hypot(shot.vx,shot.vy)>0 ? unit(-shot.vx,-shot.vy) : unit(game.player.x-enemy.x,game.player.y-enemy.y);
    if (incoming.x*Math.cos(enemy.angle)+incoming.y*Math.sin(enemy.angle)>0.35) return 0.4;
  }
  return 1;
}

function tideRing(game:Game,enemy:Enemy):void {
  // The same ground marker becomes the slow ring after its fixed warning.
  addZone(game,{kind:'flood',x:enemy.x,y:enemy.y,r:90,life:3.6,maxLife:3.6,owner:'enemy',slow:0.45,dps:0,blocksSight:false,armIn:0.6});
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'tidebound'});
}

function onHit(game:Game,enemy:Enemy):void {
  if (enemy.affix!=='tidebound' || !enemy.hunter) return;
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
    const last=memory?.lastDodge,direction=last ? {x:last.dx,y:last.dy} : unit(game.player.vx,game.player.vy);
    hunter.aimX=(last?.x ?? game.player.x)+direction.x*510*0.18;
    hunter.aimY=(last?.y ?? game.player.y)+direction.y*510*0.18;
    hunter.windup=enemy.affix==='ripple' ? 0.8 : 0.6;
    enemy.phase='telegraph'; enemy.timer=hunter.windup;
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
  const base = game.liveKit && (enemy.kind==='mudskipper' || enemy.kind==='lamprey' || enemy.kind==='swarmling') ? live[enemy.kind].speed : definition.speed;
  const speed = base*scaleFor(game.depth).speed*(enemy.affix === 'swift' ? 1.35 : 1)*(1-enemy.slow)*multiplier;
  move(enemy,direction.x*speed*DT,direction.y*speed*DT,definition.radius,game.walls,game.arena);
}

function shoot(game:Game, enemy:Enemy, angle:number, damage=ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage, speed=360): void {
  spawnProjectile(game,{
    x:enemy.x,y:enemy.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:2.5,bounces:0,
    damage,owner:'enemy',source:enemy.kind,motion:'shot',pierce:0,
    ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {}),
  });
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
  spawnProjectile(game,{
    x:enemy.x,y:enemy.y,vx:0,vy:0,tx:target.x,ty:target.y,flight:live.lob.flight,life:live.lob.flight+DT,
    radius:live.lob.radius,bounces:0,damage:ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage,
    owner:'enemy',source:enemy.kind,motion:'lob',pierce:0,
    ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {}),
  });
}

function warn(game:Game, enemy:Enemy, hop=false): void {
  const base = Math.max(game.liveKit ? live.telegraphFloor : MIN_TELEGRAPH,ENEMIES[enemy.kind].telegraph*scaleFor(game.depth).telegraph);
  const duration = hop ? live.mudskipper.hopTelegraph : game.rushOn ? rushDuration(game,enemy,enemy.id,base) : base;
  enemy.phase = 'telegraph'; enemy.timer = duration; enemy.hit = false;
  enemy.aimX = game.player.x; enemy.aimY = game.player.y;
  // Guards turn at their authored rate. A melee warning never snaps their facing.
  if (game.liveKit) {
    enemy.lock=duration-live.lock; enemy.castAt=game.time;
    if (enemy.kind==='mudskipper') enemy.scratch=hop ? 1 : 0;
    liveAim(game,enemy);
  } else if (enemy.kind !== 'warden' && enemy.kind !== 'mirrorCrab') enemy.angle = Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x);
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:enemy.kind});
  if (enemy.kind === 'netWeaver') {
    const net=addZone(game,{
      kind:'net',x:game.liveKit ? enemy.aimX : enemy.x+Math.cos(enemy.angle)*150,y:game.liveKit ? enemy.aimY : enemy.y+Math.sin(enemy.angle)*150,
      r:150,w:300,h:30,angle:enemy.angle,life:duration+3,maxLife:duration+3,owner:'enemy',
      slow:0.45,dps:0,blocksSight:false,armIn:duration,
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
  if ([...game.enemies,...game.parked ?? []].filter(enemy => enemy.hp > 0 && enemy.homeChunk === parent.homeChunk).length >= 9) return false;
  for (let pad=0; pad<12; pad++) {
    const angle = parent.angle+pad*Math.PI/6;
    const position = {x:parent.x+Math.cos(angle)*24,y:parent.y+Math.sin(angle)*24};
    if (collides(position,ENEMIES.swarmling.radius,game.walls,game.arena) || game.enemies.some(enemy => enemy.hp > 0 && distance(enemy,position) < ENEMIES[enemy.kind].radius+ENEMIES.swarmling.radius+2)) continue;
    const hp = ENEMIES.swarmling.hp*scaleFor(game.depth).hp;
    game.enemies.push({
      // A child appended during AI update is also visited on its birth tick.
      ...position,id:game.nextId++,kind:'swarmling',affix:null,hp,maxHp:hp,phase:'reveal',timer:MIN_REVEAL+DT,
      angle,aimX:game.player.x,aimY:game.player.y,hit:false,vx:0,vy:0,hitFlash:0,stun:0,slow:0,marked:0,scratch:-1,born:game.time,
      ...(parent.homeChunk === undefined ? {} : {homeChunk:parent.homeChunk}),
    });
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

/** Where an advancing enemy heads, or null while a melee 'hold' enemy waits. Deterministic, no search. */
function goal(game:Game, enemy:Enemy): Point|null {
  const player = game.player, approach = enemy.approach;
  if (approach === 'hold' && (enemy.kind === 'caster' || enemy.kind === 'netWeaver')) return player;
  if (approach === 'hold' && !enemy.engaged) {
    if (distance(player,enemy) > APPROACH.holdTrigger && enemy.hp >= enemy.maxHp && game.time-enemy.born < APPROACH.holdPatience) return null;
    enemy.engaged = true;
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
  if (range < near) walk(game,enemy,enemy.x-(player.x-enemy.x),enemy.y-(player.y-enemy.y));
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
  } else kite(game,enemy,200,360);
}

function idle(game:Game, enemy:Enemy): void {
  const player = game.player, range = distance(player,enemy), angle = Math.atan2(player.y-enemy.y,player.x-enemy.x);
  const visible = lineOfSight(enemy,player,game.walls,game.zones);
  let ready = true;
  if (game.liveKit && range > live.wake && enemy.hp >= enemy.maxHp && game.time-enemy.born < live.patience) { enemy.angle = angle; return; }
  switch (enemy.kind) {
    case 'mudskipper':
      enemy.angle = angle;
      if (range > 120 || !visible) { const target = goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready = range <= 200;
      break;
    case 'warden':
    case 'mirrorCrab':
      turnToward(enemy,angle,game.liveKit ? live.guardTurn : enemy.kind === 'warden' ? 2.2 : 1.2);
      if (range > 42 || !visible) { const target = goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready = range <= (game.liveKit ? live.guard.trigger : 62);
      break;
    case 'caster':
    case 'harrier':
      enemy.angle = angle;
      kite(game,enemy,game.liveKit ? 160 : 260,game.liveKit ? 220 : 360);
      break;
    case 'lamprey':
      enemy.angle = angle;
      if (enemy.approach === 'flank' || enemy.approach === 'hold') {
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
    case 'netWeaver':
      enemy.angle = angle;
      kite(game,enemy,game.liveKit ? 140 : 160,game.liveKit ? 220 : 280);
      ready = range <= 320;
      break;
    case 'siltMortar':
    case 'shellDrake':
      enemy.angle = angle;
      break;
    case 'barbel':
      turnToward(enemy,angle,live.meleeTurn);
      if (range>live.barbel.reach || !visible) { const target=goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready=range<=live.barbel.reach;
      break;
    case 'snapjaw':
      turnToward(enemy,angle,live.meleeTurn);
      if (range>42 || !visible) { const target=goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready=range<=live.snapjaw.reach;
      break;
    case 'bellows':
      turnToward(enemy,angle,live.guardTurn);
      if (range>live.guard.trigger || !visible) { const target=goal(game,enemy); if (target) walk(game,enemy,target.x,target.y); }
      ready=(enemy.charge ?? 0)>=live.bellows.charge;
      break;
    case 'diver':
      submerge(game,enemy);
      return;
  }
  if (game.liveKit && (Math.abs(player.y-enemy.y) > live.view || range > (live.engage[enemy.kind] ?? live.engageDefault))) ready = false;
  if (enemy.timer <= 0 && ready && (visible || enemy.kind === 'siltMortar' || enemy.kind === 'shellDrake' || enemy.kind === 'acolyte')) warn(game,enemy);
}

function activate(game:Game, enemy:Enemy): void {
  enemy.phase = 'active'; enemy.timer = ENEMIES[enemy.kind].active;
  if (game.liveKit && enemy.kind==='mudskipper' && enemy.scratch===1) enemy.timer=live.mudskipper.hopActive;
  if (enemy.kind === 'caster') {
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
    if (enemy.kind==='harrier') for (const offset of live.harrier.spread) shoot(game,enemy,enemy.angle+offset,undefined,live.harrier.shotSpeed);
    else if (enemy.kind==='acolyte') {
      const orb=spawnProjectile(game,{x:enemy.x,y:enemy.y,vx:Math.cos(enemy.angle)*live.acolyte.speed,vy:Math.sin(enemy.angle)*live.acolyte.speed,
        life:live.acolyte.life,bounces:0,damage:live.acolyte.damage*scaleFor(game.depth).damage,owner:'enemy',source:enemy.kind,motion:'shot',pierce:0,
        ...(game.rushOn ? {ownerId:enemy.id,cast:enemy.rush?.casts ?? 0} : {})});
      orb.homing=live.acolyte.turn;
    } else if (enemy.kind==='siltMortar') for (const target of enemy.landings ?? []) lob(game,enemy,target);
    else if (enemy.kind==='netWeaver') enemy.volley={left:1,timer:live.net.shotDelay};
    else if (enemy.kind==='shellDrake') {
      lob(game,enemy,game.player);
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
      if (game.liveKit && ENEMIES[enemy.kind].active-enemy.timer<=live.guard.active) move(enemy,Math.cos(enemy.angle)*live.guard.dash*DT,Math.sin(enemy.angle)*live.guard.dash*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 58;
      break;
    case 'snapjaw':
      reach=live.snapjaw.reach;
      break;
    case 'barbel':
      enemy.angle+=live.meleeTurn*DT;
      reach=live.barbel.reach;
      break;
  }
  const toward = unit(game.player.x-enemy.x,game.player.y-enemy.y);
  const cone=game.liveKit && enemy.kind==='snapjaw' ? Math.cos(live.snapjaw.cone) : 0.35;
  const inFront = (game.liveKit && enemy.kind==='barbel') || toward.x*Math.cos(enemy.angle)+toward.y*Math.sin(enemy.angle) > cone;
  const previous=before && unit(game.player.x-before.x,game.player.y-before.y);
  const crossed=before && previous && distance(before,game.player)<=reach && (enemy.kind==='barbel' || previous.x*Math.cos(before.angle)+previous.y*Math.sin(before.angle)>cone) && lineOfSight(before,game.player,game.walls,game.zones);
  if (reach > 0 && !enemy.hit && ((distance(enemy,game.player) <= reach && inFront && lineOfSight(enemy,game.player,game.walls,game.zones)) || crossed)) {
    const hurt = hurtPlayer(game,ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage,enemy.kind);
    enemy.hit = true;
    if (hurt && enemy.rush) enemy.rush.connected = true;
  }
  if (enemy.timer <= 0) {
    if (game.liveKit && enemy.kind==='mudskipper' && !(enemy.rush?.connected ?? enemy.hit) && enemy.scratch===0) { warn(game,enemy,true); return; }
    if (game.rushOn && reach > 0) rushOutcome(enemy,enemy.rush?.casts ?? 0,!!enemy.rush?.connected);
    enemy.phase = 'recover';
    enemy.timer = Math.max(MIN_RECOVER,ENEMIES[enemy.kind].recover*scaleFor(game.depth).recover);
    if (enemy.kind === 'acolyte') enemy.timer = game.liveKit ? Math.max(0,live.acolyte.interval-(game.time-(enemy.castAt ?? game.time))) : Math.max(0,5-ENEMIES.acolyte.telegraph*scaleFor(game.depth).telegraph-ENEMIES.acolyte.active);
  }
}

function update(game:Game, enemy:Enemy): void {
  if (enemy.hp <= 0) return;
  enemy.marked = Math.max(0,enemy.marked-DT);
  if (updateHunter(game,enemy)) return;
  enemy.stun = enemy.affix === 'anchored' ? 0 : Math.max(0,enemy.stun-DT);
  if (enemy.stun > 0) return;
  enemy.timer -= DT;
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
    if (enemy.kind==='snapjaw' && game.player.dodgeAt===game.tick && enemy.phase!=='reveal' && enemy.phase!=='submerged' && enemy.phase!=='active') {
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
  } else if (enemy.phase === 'idle') idle(game,enemy);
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
      if (enemy.kind === 'diver') submerge(game,enemy);
      else { enemy.phase = 'idle'; enemy.timer = 0; }
    }
  }
  if (enemy.kind === 'acolyte' && enemy.phase !== 'reveal') updateAura(game,enemy);
}

function onShot(game:Game, enemy:Enemy, shot:Projectile): 'hit'|'block'|'reflect'|'ignore' {
  if (enemy.hp <= 0 || enemy.phase === 'submerged') return 'ignore';
  if (enemy.entry) return 'hit';
  if (enemy.hunter && (enemy.hunter.opening>0 || enemy.affix==='shellback' || (enemy.affix==='tidebound' && distance(enemy,game.player)>200))) return 'hit';
  if (enemy.affix === 'deflecting' && shot.bounced) return 'block';
  if (shot.motion === 'lob') return 'hit';
  const incoming = unit(-shot.vx,-shot.vy);
  const facing = incoming.x*Math.cos(enemy.angle)+incoming.y*Math.sin(enemy.angle);
  if (game.liveKit && enemy.kind==='bellows' && facing>0.35) {
    enemy.charge=(enemy.charge ?? 0)+1;
    return 'block';
  }
  if (enemy.kind === 'mirrorCrab' && shot.motion !== 'boomerang' && facing > 0.5) {
    if (enemy.phase === 'reveal' || enemy.scratch > 0) return 'block';
    // The core reflects immediately. Retire that projectile and commit a warned reply.
    enemy.scratch = shot.damage*0.5;
    if (game.liveKit) warn(game,enemy);
    else {
      enemy.aimX = enemy.x+incoming.x*300; enemy.aimY = enemy.y+incoming.y*300;
      enemy.phase = 'telegraph'; enemy.timer = Math.max(MIN_TELEGRAPH,ENEMIES.mirrorCrab.telegraph*scaleFor(game.depth).telegraph);
      enemy.hit = false;
    }
    shot.life = 0;
    emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'mirrorCrab:reflect'});
    return 'reflect';
  }
  if (enemy.kind === 'mirrorCrab' && facing > 0.5) return 'block';
  const guarded = enemy.affix === 'armored' || hasAcolyteAura(game,enemy) || (enemy.kind === 'warden' && enemy.phase !== 'recover');
  if (guarded && facing > 0.35) return 'block';
  return 'hit';
}

function onDeath(game:Game, enemy:Enemy): void {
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
  diver:authoredAI,siltMortar:authoredAI,mirrorCrab:authoredAI,netWeaver:authoredAI,swarmling:authoredAI,
  barbel:liveAI,harrier:liveAI,snapjaw:liveAI,bellows:liveAI,shellDrake:liveAI,
};
