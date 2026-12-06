import { ENEMIES } from './content.ts';
import type { Kind } from './content.ts';
import type { Game, Enemy } from './simulation.ts';
import { DT } from './simulation.ts';
import type { Projectile } from './combat.ts';
import { addZone, emit, hurtPlayer, spawnProjectile } from './combat.ts';
import { collides, distance, lineOfSight, move, turnToward, unit, waypoint } from './geometry.ts';
import { MIN_RECOVER, MIN_REVEAL, MIN_TELEGRAPH, scaleFor } from './difficulty.ts';

export interface EnemyAI { update(game:Game, e:Enemy):void; onShot?(game:Game, e:Enemy, shot:Projectile):'hit'|'block'|'reflect'|'ignore'; onDeath?(game:Game, e:Enemy):void }

/** A living source keeps its aura until killed, including during its toll recovery. */
export function hasAcolyteAura(game:Game, enemy:Enemy): boolean {
  return game.enemies.some(source => source !== enemy && source.kind === 'acolyte' && source.hp > 0 && !source.entry && source.phase !== 'reveal' && distance(source,enemy) <= 120);
}

function walk(game:Game, enemy:Enemy, x:number, y:number, multiplier=1): void {
  const definition = ENEMIES[enemy.kind], next = waypoint(enemy,{x,y},definition.radius,game.walls,game.arena), direction = unit(next.x-enemy.x,next.y-enemy.y);
  const speed = definition.speed*scaleFor(game.depth).speed*(enemy.affix === 'swift' ? 1.35 : 1)*(1-enemy.slow)*multiplier;
  move(enemy,direction.x*speed*DT,direction.y*speed*DT,definition.radius,game.walls,game.arena);
}

function shoot(game:Game, enemy:Enemy, angle:number, damage=ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage, speed=360): void {
  spawnProjectile(game,{
    x:enemy.x,y:enemy.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:2.5,bounces:0,
    damage,owner:'enemy',source:enemy.kind,motion:'shot',pierce:0,
  });
}

function warn(game:Game, enemy:Enemy): void {
  const duration = Math.max(MIN_TELEGRAPH,ENEMIES[enemy.kind].telegraph*scaleFor(game.depth).telegraph);
  enemy.phase = 'telegraph'; enemy.timer = duration; enemy.hit = false;
  enemy.aimX = game.player.x; enemy.aimY = game.player.y;
  // Guards turn at their authored rate. A melee warning never snaps their facing.
  if (enemy.kind !== 'warden' && enemy.kind !== 'mirrorCrab') enemy.angle = Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x);
  emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:enemy.kind});
  if (enemy.kind === 'netWeaver') {
    addZone(game,{
      kind:'net',x:enemy.x+Math.cos(enemy.angle)*150,y:enemy.y+Math.sin(enemy.angle)*150,
      r:150,w:300,h:30,angle:enemy.angle,life:duration+3,maxLife:duration+3,owner:'enemy',
      slow:0.45,dps:0,blocksSight:false,armIn:duration,
    });
  } else if (enemy.kind === 'siltMortar') {
    // Projectiles advance later in this same tick, after the warning is emitted.
    const flight = duration+DT;
    spawnProjectile(game,{
      x:enemy.x,y:enemy.y,vx:0,vy:0,tx:enemy.aimX,ty:enemy.aimY,flight,
      life:flight+DT,radius:46,bounces:0,damage:ENEMIES.siltMortar.damage*scaleFor(game.depth).damage,
      owner:'enemy',source:'siltMortar',motion:'lob',pierce:0,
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

function kite(game:Game, enemy:Enemy, near:number, far:number): void {
  const player = game.player, range = distance(player,enemy);
  if (range < near) walk(game,enemy,enemy.x-(player.x-enemy.x),enemy.y-(player.y-enemy.y));
  else if (range > far || !lineOfSight(enemy,player,game.walls,game.zones)) walk(game,enemy,player.x,player.y);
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
  switch (enemy.kind) {
    case 'mudskipper':
      enemy.angle = angle;
      if (range > 120 || !visible) walk(game,enemy,player.x,player.y);
      ready = range <= 200;
      break;
    case 'warden':
    case 'mirrorCrab':
      turnToward(enemy,angle,enemy.kind === 'warden' ? 2.2 : 1.2);
      if (range > 42 || !visible) walk(game,enemy,player.x,player.y);
      ready = range <= 62;
      break;
    case 'caster':
      enemy.angle = angle;
      kite(game,enemy,260,360);
      break;
    case 'lamprey':
      enemy.angle = angle;
      walk(game,enemy,player.x-Math.cos(player.angle)*90,player.y-Math.sin(player.angle)*90);
      ready = range <= 100;
      break;
    case 'swarmling': {
      enemy.angle = angle;
      const flank = (enemy.id%3-1)*0.45;
      if (range > 30 || !visible) walk(game,enemy,player.x+Math.cos(angle+Math.PI/2)*flank*range,player.y+Math.sin(angle+Math.PI/2)*flank*range);
      ready = range <= 56;
      break;
    }
    case 'acolyte':
      enemy.angle = angle;
      support(game,enemy);
      break;
    case 'netWeaver':
      enemy.angle = angle;
      kite(game,enemy,160,280);
      ready = range <= 320;
      break;
    case 'siltMortar':
      enemy.angle = angle;
      break;
    case 'diver':
      submerge(game,enemy);
      return;
  }
  if (enemy.timer <= 0 && ready && (visible || enemy.kind === 'siltMortar' || enemy.kind === 'acolyte')) warn(game,enemy);
}

function activate(game:Game, enemy:Enemy): void {
  enemy.phase = 'active'; enemy.timer = ENEMIES[enemy.kind].active;
  if (enemy.kind === 'caster') {
    const spread = game.depth >= 3 ? [-0.22,0,0.22] : [0];
    for (const offset of spread) shoot(game,enemy,enemy.angle+offset);
  } else if (enemy.kind === 'diver') {
    for (let ray=0; ray<4; ray++) shoot(game,enemy,enemy.angle+ray*Math.PI/2);
  } else if (enemy.kind === 'mirrorCrab' && enemy.scratch > 0) {
    shoot(game,enemy,Math.atan2(enemy.aimY-enemy.y,enemy.aimX-enemy.x),enemy.scratch);
    enemy.scratch = 0; enemy.hit = true;
  }
}

function active(game:Game, enemy:Enemy): void {
  let reach = 0;
  switch (enemy.kind) {
    case 'mudskipper':
      move(enemy,Math.cos(enemy.angle)*430*DT,Math.sin(enemy.angle)*430*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 29;
      break;
    case 'lamprey':
      move(enemy,Math.cos(enemy.angle)*300*DT,Math.sin(enemy.angle)*300*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 24;
      break;
    case 'swarmling':
      move(enemy,Math.cos(enemy.angle)*220*DT,Math.sin(enemy.angle)*220*DT,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      reach = 20;
      break;
    case 'warden':
    case 'mirrorCrab':
      reach = 58;
      break;
  }
  const toward = unit(game.player.x-enemy.x,game.player.y-enemy.y);
  const inFront = toward.x*Math.cos(enemy.angle)+toward.y*Math.sin(enemy.angle) > 0.35;
  if (reach > 0 && !enemy.hit && distance(enemy,game.player) <= reach && inFront && lineOfSight(enemy,game.player,game.walls,game.zones)) {
    hurtPlayer(game,ENEMIES[enemy.kind].damage*scaleFor(game.depth).damage,enemy.kind);
    enemy.hit = true;
  }
  if (enemy.timer <= 0) {
    enemy.phase = 'recover';
    enemy.timer = Math.max(MIN_RECOVER,ENEMIES[enemy.kind].recover*scaleFor(game.depth).recover);
    if (enemy.kind === 'acolyte') enemy.timer = Math.max(0,5-ENEMIES.acolyte.telegraph*scaleFor(game.depth).telegraph-ENEMIES.acolyte.active);
  }
}

function update(game:Game, enemy:Enemy): void {
  if (enemy.hp <= 0) return;
  enemy.marked = Math.max(0,enemy.marked-DT);
  enemy.stun = enemy.affix === 'anchored' ? 0 : Math.max(0,enemy.stun-DT);
  if (enemy.stun > 0) return;
  enemy.timer -= DT;
  if (enemy.kind === 'swarmling' && enemy.scratch >= 0) {
    while (enemy.scratch < 2 && spawnSwarmling(game,enemy)) enemy.scratch++;
  }
  if (enemy.phase === 'reveal') {
    if (enemy.timer <= 0) { enemy.phase = 'idle'; enemy.timer = 0.15; }
  } else if (enemy.phase === 'submerged') {
    kite(game,enemy,90,110);
    if (enemy.timer <= 0) warn(game,enemy);
  } else if (enemy.phase === 'idle') idle(game,enemy);
  else if (enemy.phase === 'telegraph' && enemy.timer <= 0) activate(game,enemy);
  else if (enemy.phase === 'active') active(game,enemy);
  else if (enemy.phase === 'recover') {
    if (enemy.kind === 'caster') kite(game,enemy,260,360);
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
  if (enemy.affix === 'deflecting' && shot.bounced) return 'block';
  if (shot.motion === 'lob') return 'hit';
  const incoming = unit(-shot.vx,-shot.vy);
  const facing = incoming.x*Math.cos(enemy.angle)+incoming.y*Math.sin(enemy.angle);
  if (enemy.kind === 'mirrorCrab' && shot.motion !== 'boomerang' && facing > 0.5) {
    if (enemy.phase === 'reveal' || enemy.scratch > 0) return 'block';
    // The core reflects immediately. Retire that projectile and commit a warned reply.
    enemy.scratch = shot.damage*0.5;
    enemy.aimX = enemy.x+incoming.x*300; enemy.aimY = enemy.y+incoming.y*300;
    enemy.phase = 'telegraph'; enemy.timer = Math.max(MIN_TELEGRAPH,ENEMIES.mirrorCrab.telegraph*scaleFor(game.depth).telegraph);
    enemy.hit = false; shot.life = 0;
    emit(game,{type:'telegraph',x:enemy.x,y:enemy.y,tag:'mirrorCrab:reflect'});
    return 'reflect';
  }
  if (enemy.kind === 'mirrorCrab' && facing > 0.5) return 'block';
  const guarded = enemy.affix === 'armored' || hasAcolyteAura(game,enemy) || (enemy.kind === 'warden' && enemy.phase !== 'recover');
  if (guarded && facing > 0.35) return 'block';
  return 'hit';
}

function onDeath(game:Game, enemy:Enemy): void {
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

const authoredAI:EnemyAI = {update,onShot,onDeath};
export const ENEMY_AI: Record<Kind,EnemyAI> = {
  mudskipper:authoredAI,warden:authoredAI,caster:authoredAI,lamprey:authoredAI,acolyte:authoredAI,
  diver:authoredAI,siltMortar:authoredAI,mirrorCrab:authoredAI,netWeaver:authoredAI,swarmling:authoredAI,
};
