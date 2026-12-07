import { hasMod } from './mods.ts';
import { ENEMIES } from './content.ts';
import type { Weapon, Kind, BossId } from './content.ts';
import type { Point } from './planner.ts';
import type { Game, Enemy, Player } from './simulation.ts';
import { DT, PLAYER_RADIUS, PRACTICE_BELL, enemyAirborne } from './simulation.ts';
import type { Boss } from './bosses.ts';
import { bossShot } from './bosses.ts';
import { ENEMY_AI, hunterDamage } from './enemies.ts';
import { damageMultiplier, onPlayerHit } from './arsenal.ts';
import { rushHolder, rushOutcome } from './rush.ts';
import { BOUNDARY, circleHit, distance, unit, wallHit } from './geometry.ts';
import type { WallHit } from './geometry.ts';

export type DamageSource = Kind|BossId|'projectile'|'zone'|'vengeful';
export interface Projectile extends Point { id:number; vx:number; vy:number; life:number; bounces:number; bounced:boolean; damage:number;
  owner:'player'|'enemy'; source:Weapon|Kind|BossId|'lanternFish'; motion:'shot'|'pierce'|'lob'|'boomerang'; pierce:number; hitIds:number[];
  tx?:number; ty?:number; flight?:number; t?:number; radius?:number;
  /** Enemy shots, live strip: shooter id (-1 boss), cast number and whether it hurt the player. */
  ownerId?:number; cast?:number; landed?:boolean; /** Live strip enemy orb turn rate, radians/s. */ homing?:number }
export interface Zone extends Point { id:number; kind:'net'|'flood'|'smoke'|'mine'|'mark'|'ward'|'aura'; r:number; w?:number; h?:number; angle?:number;
  life:number; maxLife:number; owner:'player'|'enemy'; slow:number; dps:number; blocksSight:boolean; armIn:number; dmg?:number }
export type GameEvent = { type:'shot'|'hit'|'block'|'reflect'|'telegraph'|'death'|'wave'|'clear'|'decision'|'depth'|'item'|'counter'|'playerHit'; x:number; y:number; tag?:string; amount?:number };

export function emit(game:Game, e:GameEvent): void { game.events.push(e); }

function applyPlayerDamage(game:Game, damage:number, source:DamageSource, invulnerability:number): boolean {
  const player = game.player;
  if (game.cheats.invulnerable || player.invulnerable > 0 || player.dodgeTime > 0 || game.status === 'dead' || player.hp <= 0 || damage <= 0) return false;
  const applied = Math.min(player.hp,Math.max(0,onPlayerHit(game,damage)));
  if (applied <= 0) return false;
  player.hp -= applied;
  player.hitFlash = 0.12;
  player.invulnerable = invulnerability;
  game.grossDamage += applied;
  game.live.damageTaken += applied;
  game.live.damageTakenBy[source] = (game.live.damageTakenBy[source] ?? 0)+applied;
  game.effects.push({kind:'hit',x:player.x,y:player.y,radius:22,life:0.3,maxLife:0.3});
  emit(game,{type:'playerHit',x:player.x,y:player.y,tag:source});
  return true;
}

export function hurtPlayer(game:Game, damage:number, source:DamageSource): boolean {
  return applyPlayerDamage(game,damage,source,0.4);
}

export function damageEnemy(game:Game, target:Enemy|Boss, amount:number, shot:Projectile|null): void {
  if (target.hp <= 0 || amount <= 0 || ('kind' in target && enemyAirborne(target))) return;
  const applied = Math.min(target.hp,Math.max(0,amount*(shot ? damageMultiplier(game,target,shot) : 1)*('kind' in target ? hunterDamage(game,target,shot) : 1)));
  const nearest = game.enemies.filter(enemy => enemy.hp > 0).sort((a,b) => distance(a,game.player)-distance(b,game.player))[0];
  target.hp -= applied;
  if ('kind' in target && applied>0 && target.hp>0) ENEMY_AI[target.kind].onHit?.(game,target);
  target.hitFlash = 0.12;
  game.live.damage += applied;
  if (shot) {
    game.live.hitShots.add(shot.id);
    if (shot.bounced) game.live.bouncedDamage += applied;
  }
  game.effects.push({kind:'hit',x:target.x,y:target.y,radius:18,life:0.2,maxLife:0.2});
  emit(game,{type:'hit',x:target.x,y:target.y,tag:'kind' in target ? target.kind : target.id,amount:applied});
  if (target.hp <= 0) {
    game.kills++;
    game.live.kills++;
    if ('kind' in target && ENEMIES[target.kind].ranged && nearest !== target) game.live.rangedFirst++;
    if ('kind' in target) ENEMY_AI[target.kind].onDeath?.(game,target);
    emit(game,{type:'death',x:target.x,y:target.y,tag:'kind' in target ? target.kind : target.id});
    game.effects.push({kind:'death',x:target.x,y:target.y,radius:26,life:0.4,maxLife:0.4});
  }
}

export function spawnProjectile(game:Game, p:Omit<Projectile,'id'|'hitIds'|'bounced'>): Projectile {
  const shot:Projectile = {...p,id:game.nextId++,hitIds:[],bounced:false};
  if (shot.motion === 'lob') {
    shot.flight ??= 0.6;
    shot.t = 0;
    shot.tx ??= shot.x+shot.vx*shot.flight;
    shot.ty ??= shot.y+shot.vy*shot.flight;
    shot.vx = (shot.tx-shot.x)/shot.flight;
    shot.vy = (shot.ty-shot.y)/shot.flight;
    addZone(game,{kind:'mark',x:shot.tx,y:shot.ty,r:shot.radius ?? 48,life:shot.flight,maxLife:shot.flight,owner:shot.owner,slow:0,dps:0,blocksSight:false,armIn:0});
  } else if (shot.motion === 'boomerang') {
    shot.flight ??= shot.life/2;
    shot.t = 0;
  }
  game.projectiles.push(shot);
  emit(game,{type:'shot',x:shot.x,y:shot.y,tag:shot.owner});
  return shot;
}

export function addZone(game:Game, z:Omit<Zone,'id'>): Zone {
  const zone = {...z,id:game.nextId++};
  game.zones.push(zone);
  return zone;
}

export function inZone(point:Point, zone:Zone): boolean {
  if (zone.w === undefined || zone.h === undefined) return distance(point,zone) <= zone.r;
  const angle = zone.angle ?? 0, dx = point.x-zone.x, dy = point.y-zone.y;
  const x = dx*Math.cos(angle)+dy*Math.sin(angle), y = -dx*Math.sin(angle)+dy*Math.cos(angle);
  return Math.abs(x) <= zone.w/2 && Math.abs(y) <= zone.h/2;
}

function damageBossArea(game:Game, contains:(point:Point)=>boolean, amount:number, shot:Projectile|null): void {
  const boss = game.boss;
  if (!boss || boss.hp <= 0) return;
  const bodies = boss.bodies.length ? boss.bodies.filter(body => body.hp > 0) : [boss];
  for (const body of bodies) {
    if (!contains(body)) continue;
    // bossShot owns body-specific defenses. Zone contacts carry no weapon hit.
    const contact:Projectile = shot ? {...shot,x:body.x,y:body.y} : {
      x:body.x,y:body.y,id:-4,vx:0,vy:0,life:0,bounces:0,bounced:false,damage:amount,
      owner:'player',source:game.player.build?.weapon ?? 'reed',motion:'lob',pierce:0,hitIds:[],
    };
    if (bossShot(game,boss,contact) === 'hit') {
      damageEnemy(game,boss,amount,shot ? contact : null);
    }
  }
}

export function tickZones(game:Game): void {
  for (const enemy of game.enemies) enemy.slow = 0;
  for (const zone of game.zones) {
    zone.life -= DT;
    zone.armIn = Math.max(0,zone.armIn-DT);
    if (zone.life <= 0 || zone.armIn > 0) continue;
    if (zone.owner === 'enemy' && inZone(game.player,zone) && zone.dps > 0) applyPlayerDamage(game,zone.dps*DT,'zone',0);
    if (zone.owner === 'player') {
      const targets = game.enemies.filter(enemy => !enemyAirborne(enemy) && enemy.phase !== 'submerged' && enemy.hp > 0 && inZone(enemy,zone));
      const bossInside = !!game.boss && (game.boss.bodies.length ? game.boss.bodies.filter(body => body.hp > 0) : [game.boss]).some(body => inZone(body,zone));
      if (zone.kind === 'mine' && (targets.length || bossInside)) {
        for (const target of targets) damageEnemy(game,target,zone.dmg ?? 40,null);
        damageBossArea(game,point => inZone(point,zone),zone.dmg ?? 40,null);
        zone.life = 0;
      } else {
        for (const target of targets) {
          target.slow = Math.max(target.slow,zone.slow);
          if (zone.dps > 0) damageEnemy(game,target,zone.dps*DT,null);
        }
        if (zone.dps > 0) damageBossArea(game,point => inZone(point,zone),zone.dps*DT,null);
      }
    }
  }
  game.zones = game.zones.filter(zone => zone.life > 0);
}

function detonate(game:Game, shot:Projectile): void {
  shot.x = shot.tx ?? shot.x;
  shot.y = shot.ty ?? shot.y;
  const radius = shot.radius ?? 48;
  if (shot.owner === 'enemy') {
    if (distance(shot,game.player) <= radius+PLAYER_RADIUS && hurtPlayer(game,shot.damage,shot.source as DamageSource)) shot.landed = true;
  } else {
    for (const target of game.enemies.filter(enemy => !enemyAirborne(enemy) && enemy.phase !== 'submerged')) {
      if (distance(shot,target) <= radius+ENEMIES[target.kind].radius) {
        damageEnemy(game,target,shot.damage,shot);
        if (game.liveKit && shot.source === 'mortar' && hasMod(game,'tidalSlam') && target.affix !== 'anchored') target.stun = Math.max(target.stun,0.4);
      }
    }
    damageBossArea(game,point => distance(shot,point) <= radius+25,shot.damage,shot);
  }
  if (game.liveKit && shot.owner === 'player' && shot.source === 'mortar') {
    const base = {x:shot.x,y:shot.y,owner:'player' as const,blocksSight:false};
    if (hasMod(game,'mineShells')) addZone(game,{...base,kind:'mine',r:50,life:8,maxLife:8,slow:0,dps:0,armIn:0.3,dmg:30});
    else if (hasMod(game,'tarPit')) addZone(game,{...base,kind:'flood',r:64,life:3.5,maxLife:3.5,slow:0.5,dps:6,armIn:0});
    else addZone(game,{...base,kind:'flood',r:radius,life:2,maxLife:2,slow:0,dps:10,armIn:0});
  }
  game.effects.push({kind:'wake',x:shot.x,y:shot.y,radius,life:0.3,maxLife:0.3});
  shot.life = 0;
}

/** Sweeps each segment to the first wall/actor. A rebound consumes remaining step time. */
export function advanceProjectiles(game:Game): void {
  for (const shot of game.projectiles) {
    if (game.liveKit && shot.owner==='enemy' && shot.homing && shot.life>0) {
      const speed=Math.hypot(shot.vx,shot.vy),angle=Math.atan2(shot.vy,shot.vx),aim=Math.atan2(game.player.y-shot.y,game.player.x-shot.x);
      const difference=Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle)),turned=angle+Math.max(-shot.homing*DT,Math.min(shot.homing*DT,difference));
      shot.vx=Math.cos(turned)*speed; shot.vy=Math.sin(turned)*speed;
    }
    if (game.liveKit && game.player.build?.perks.lodestone && shot.owner === 'player' && shot.motion === 'shot' && shot.life > 0) {
      let nearest:Enemy|undefined, reach = 200;
      for (const enemy of game.enemies) {
        if (enemy.hp <= 0 || enemy.phase === 'submerged' || enemyAirborne(enemy)) continue;
        const d = distance(shot,enemy);
        if (d < reach || (d === reach && (!nearest || enemy.id < nearest.id))) { nearest = enemy; reach = d; }
      }
      if (nearest) {
        const speed = Math.hypot(shot.vx,shot.vy), angle = Math.atan2(shot.vy,shot.vx);
        const aim = Math.atan2(nearest.y-shot.y,nearest.x-shot.x), difference = Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle));
        const turned = angle+Math.max(-1.5*DT,Math.min(1.5*DT,difference));
        shot.vx = Math.cos(turned)*speed; shot.vy = Math.sin(turned)*speed;
      }
    }
    if (shot.motion === 'lob') {
      shot.t = (shot.t ?? 0)+DT;
      shot.life -= DT;
      shot.x += shot.vx*DT;
      shot.y += shot.vy*DT;
      if (shot.t+1e-8 >= (shot.flight ?? 0.6)) detonate(game,shot);
      continue;
    }
    if (shot.motion === 'boomerang') {
      const previous = shot.t ?? 0;
      shot.t = previous+DT;
      if (previous < (shot.flight ?? 0) && shot.t >= (shot.flight ?? 0)) shot.hitIds = [];
      if (shot.t >= (shot.flight ?? 0)) {
        const owner = shot.owner === 'player' ? game.player : game.enemies.find(enemy => enemy.kind === shot.source);
        if (owner) {
          const direction = unit(owner.x-shot.x,owner.y-shot.y), speed = Math.hypot(shot.vx,shot.vy);
          shot.vx = direction.x*speed; shot.vy = direction.y*speed;
          if (distance(shot,owner) < speed*DT+8) { shot.life = 0; if (game.liveKit && owner === game.player) game.player.shotCooldown = 0; continue; }
        }
      }
    }
    shot.life -= DT;
    let remaining = DT;
    for (let contact=0; contact<32 && remaining>1e-7 && shot.life>0; contact++) {
      const dx = shot.vx*remaining, dy = shot.vy*remaining;
      let wall:WallHit|null = null;
      for (const candidate of game.arena?.solids ?? [...BOUNDARY,...game.walls]) {
        const hit = wallHit(shot,dx,dy,candidate,3);
        if (hit && (!wall || hit.t < wall.t-1e-7)) wall = hit;
        else if (hit && wall && Math.abs(hit.t-wall.t) < 1e-7) { wall.nx ||= hit.nx; wall.ny ||= hit.ny; }
      }
      let actor:Enemy|Boss|Player|Point|null = null, actorT = 2;
      const bodies = game.boss?.bodies ?? [];
      const actorId = (target:Point):number => target === game.player ? -2 : target === game.boss ? -1 :
        bodies.includes(target as Point & {hp:number}) ? -100-bodies.indexOf(target as Point & {hp:number}) : 'id' in target ? (target as Enemy).id : -3;
      const targets:(Enemy|Boss|Player|Point)[] = shot.owner === 'enemy' ? [game.player] : [
        ...game.enemies.filter(enemy => enemy.hp > 0 && !enemyAirborne(enemy) && enemy.phase !== 'submerged'),
        ...(game.boss && game.boss.hp > 0 ? bodies.length ? bodies.filter(body => body.hp > 0) : [game.boss] : []),...(game.room === 'landing' ? [PRACTICE_BELL] : []),
      ];
      for (const target of targets) {
        const id = actorId(target);
        if (shot.hitIds.includes(id)) continue;
        const radius = target === game.boss || bodies.includes(target as Point & {hp:number}) ? 25 : target === PRACTICE_BELL ? 23 : target === game.player ? PLAYER_RADIUS : ENEMIES[(target as Enemy).kind].radius;
        const t = circleHit(shot,dx,dy,target,radius+3);
        if (t !== null && t < actorT) { actorT = t; actor = target; }
      }
      if (actor && actorT <= (wall?.t ?? 2)) {
        shot.x += dx*actorT; shot.y += dy*actorT;
        const id = actorId(actor);
        shot.hitIds.push(id);
        let result:'hit'|'block'|'reflect'|'ignore' = 'hit';
        if (actor === game.player) {
          if (game.zones.some(zone => zone.kind === 'ward' && zone.owner === 'player' && zone.armIn <= 0 && inZone(actor!,zone))) result = 'block';
          else if (hurtPlayer(game,shot.damage,shot.source as DamageSource)) shot.landed = true;
        } else if (actor === PRACTICE_BELL) {
          game.bellHits++;
          game.effects.push({kind:'bell',...PRACTICE_BELL,radius:48,life:0.65,maxLife:0.65});
        } else {
          const target = bodies.includes(actor as Point & {hp:number}) ? game.boss! : actor as Enemy|Boss;
          result = 'kind' in target ? ENEMY_AI[target.kind].onShot?.(game,target,shot) ?? 'hit' : bossShot(game,target,shot);
          if (result === 'hit') damageEnemy(game,target,shot.damage,shot);
          else if (result === 'block' || result === 'reflect') {
            emit(game,{type:result,x:target.x,y:target.y});
            game.effects.push({kind:'block',x:target.x,y:target.y,radius:25,life:0.2,maxLife:0.2});
          }
          if (result === 'reflect') { shot.owner = 'enemy'; shot.source = (target as Enemy).kind; shot.damage *= 0.5; shot.vx *= -1; shot.vy *= -1; }
        }
        const piercing = shot.motion === 'pierce' || shot.motion === 'boomerang' || shot.pierce > 0;
        if ((result === 'block' && shot.motion !== 'boomerang') || (result === 'hit' && !piercing)) shot.life = 0;
        if (result === 'hit' && shot.pierce > 0) shot.pierce--;
        remaining *= 1-actorT;
      } else if (wall) {
        shot.x += dx*wall.t; shot.y += dy*wall.t;
        if (shot.bounces <= 0) { shot.life = 0; break; }
        shot.bounces--; shot.bounced = true;
        if (wall.nx) shot.vx = -shot.vx;
        if (wall.ny) shot.vy = -shot.vy;
        shot.x += wall.nx*0.05; shot.y += wall.ny*0.05;
        remaining *= 1-wall.t;
      } else {
        shot.x += dx; shot.y += dy; remaining = 0;
      }
    }
  }
  if (game.rushOn) for (const shot of game.projectiles) {
    if (shot.life <= 0 && shot.owner === 'enemy' && shot.ownerId !== undefined) rushOutcome(rushHolder(game,shot.ownerId),shot.cast ?? 0,!!shot.landed);
  }
  game.projectiles = game.projectiles.filter(shot => shot.life > 0);
}
