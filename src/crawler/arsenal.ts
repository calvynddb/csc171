import { WEAPONS } from './content.ts';
import type { Item, Weapon } from './content.ts';
import type { Game, Enemy } from './simulation.ts';
import { DT, PLAYER_RADIUS } from './simulation.ts';
import type { Boss } from './bosses.ts';
import type { Projectile, Zone } from './combat.ts';
import { addZone, damageEnemy, inZone, spawnProjectile } from './combat.ts';
import { hasAcolyteAura } from './enemies.ts';
import { BOUNDARY, distance, move, wallHit } from './geometry.ts';

const bellShots = new WeakSet<Projectile>();
const spentBrineSkin = new WeakSet<Game['live']>();
const bossMarks = new WeakMap<Boss,number>();
const MORTAR_RANGE = 260;
const MORTAR_ARMING_RANGE = 90;

function fire(game:Game, weapon:Weapon, held:boolean, released:boolean): void {
  const player = game.player, build = player.build;
  if (!build) return;
  let charged = false;
  if (weapon === 'lance') {
    if (held) player.charge = Math.min(0.75,player.charge+DT);
    if (!released) return;
    charged = player.charge >= 0.75-1e-8;
    player.charge = 0;
  } else if (!held) return;
  if (player.shotCooldown > 1e-8) return;
  if (weapon === 'chakram' && game.projectiles.some(shot => shot.owner === 'player' && shot.source === 'chakram' && shot.life > 0)) return;

  let tx:number|undefined, ty:number|undefined;
  if (weapon === 'mortar') {
    // The simulation supplies an angle. Stop the fixed-range lob at the arena edge.
    const dx = Math.cos(player.angle)*MORTAR_RANGE, dy = Math.sin(player.angle)*MORTAR_RANGE;
    let fraction = 1;
    for (const wall of game.arena?.perimeter ?? BOUNDARY) {
      const hit = wallHit(player,dx,dy,wall,3);
      if (hit) fraction = Math.min(fraction,hit.t);
    }
    if (fraction*MORTAR_RANGE < MORTAR_ARMING_RANGE) return;
    tx = player.x+dx*fraction;
    ty = player.y+dy*fraction;
  }

  const definition = WEAPONS[weapon], perks = build.perks;
  const spread = weapon === 'fan' && perks.heavyShell ? [-0.45,...definition.spread,0.45] : definition.spread;
  const motion = weapon === 'lance' && !charged ? 'shot' : definition.motion;
  const baseDamage = weapon === 'lance' && !charged ? 12 : definition.damage;
  const damage = baseDamage*(perks.heavyShell && weapon !== 'fan' ? 1.15 : 1);
  player.shotCooldown = definition.cooldown*0.72**(perks.quickRecovery ?? 0);
  player.shots++;
  for (const offset of spread) {
    const angle = player.angle+offset;
    const shot = spawnProjectile(game,{
      x:player.x,y:player.y,vx:Math.cos(angle)*definition.speed,vy:Math.sin(angle)*definition.speed,
      life:definition.life,bounces:motion === 'shot' ? definition.bounces+(perks.secondEcho ?? 0) : 0,
      damage,owner:'player',source:weapon,motion,pierce:motion === 'shot' && perks.piercing ? 1 : 0,
      ...(weapon === 'mortar' ? {tx,ty,flight:definition.life,radius:48} : {}),
      ...(weapon === 'chakram' ? {flight:260/definition.speed+DT/2} : {}),
    });
    if (perks.bellToll && player.shots%6 === 0) bellShots.add(shot);
  }
}

export const WEAPON_FIRE: Record<Weapon,(game:Game, held:boolean, released:boolean)=>void> = {
  echo:(game,held,released) => fire(game,'echo',held,released),
  reed:(game,held,released) => fire(game,'reed',held,released),
  fan:(game,held,released) => fire(game,'fan',held,released),
  lance:(game,held,released) => fire(game,'lance',held,released),
  mortar:(game,held,released) => fire(game,'mortar',held,released),
  chakram:(game,held,released) => fire(game,'chakram',held,released),
};

function itemZone(game:Game, kind:Zone['kind'], radius:number, life:number, armIn=0): boolean {
  addZone(game,{kind,x:game.player.x,y:game.player.y,r:radius,life,maxLife:life,owner:'player',slow:0,dps:0,blocksSight:kind === 'smoke',armIn});
  return true;
}

export const ITEM_USE: Record<Item,(game:Game)=>boolean> = {
  smokeLantern:game => itemZone(game,'smoke',70,3),
  tideWard:game => itemZone(game,'ward',70,1.5),
  anchorMine:game => itemZone(game,'mine',50,20,0.5),
  blinkShell:game => {
    if (game.zones.some(zone => zone.kind === 'net' && zone.owner === 'enemy' && zone.life > 0 && zone.armIn <= 0 && inZone(game.player,zone))) return false;
    const before = {x:game.player.x,y:game.player.y};
    const dx = Math.cos(game.player.angle)*140, dy = Math.sin(game.player.angle)*140;
    let fraction = 1;
    for (const wall of game.arena?.solids ?? [...BOUNDARY,...game.walls]) {
      const hit = wallHit(before,dx,dy,wall,PLAYER_RADIUS);
      if (hit) fraction = Math.min(fraction,hit.t);
    }
    const safeFraction = fraction < 1 ? Math.max(0,fraction-1e-11) : fraction;
    move(game.player,dx*safeFraction,dy*safeFraction,PLAYER_RADIUS,game.walls,game.arena);
    return distance(before,game.player) > 1e-8;
  },
};

export function onDodgeEnd(game:Game): void {
  if (!game.player.build?.perks.wakeStep) return;
  const player = game.player;
  game.effects.push({kind:'wake',x:player.x,y:player.y,radius:74,life:0.45,maxLife:0.45});
  for (const enemy of [...game.enemies]) {
    if (distance(enemy,player) <= 74 && enemy.affix !== 'anchored' && enemy.phase !== 'submerged') {
      damageEnemy(game,enemy,14*(hasAcolyteAura(game,enemy) ? 0.8 : 1)*(enemy.kind === 'diver' && enemy.phase === 'recover' ? 1.5 : 1),null);
    }
  }
  if (game.boss && distance(game.boss,player) <= 94) damageEnemy(game,game.boss,14,null);
}

export function damageMultiplier(game:Game, target:Enemy|Boss, shot:Projectile): number {
  const enemy = 'kind' in target ? target : null;
  if (enemy?.phase === 'submerged' || (enemy?.affix === 'deflecting' && shot.bounced)) return 0;
  if (shot.source === 'mortar' && shot.motion === 'lob' && shot.tx !== undefined && shot.ty !== undefined && shot.flight !== undefined) {
    const origin = {x:shot.tx-shot.vx*shot.flight,y:shot.ty-shot.vy*shot.flight};
    if (distance(origin,enemy ?? shot) < MORTAR_ARMING_RANGE) return 0;
  }
  const perks = game.player.build?.perks;
  let multiplier = game.player.build?.power ?? 1;
  if (perks?.riptide && distance(game.player,target) > 220) multiplier *= 1.25;
  if (perks?.stillWater && game.player.still+1e-8 >= 0.5) multiplier *= 1.3;
  if ('kind' in target) {
    const enemy = target;
    if (enemy.kind === 'diver' && enemy.phase === 'recover') multiplier *= 1.5;
    if (enemy.affix === 'anchored' && !shot.bounced && shot.motion !== 'lob') multiplier *= 1.15;
    if (hasAcolyteAura(game,enemy)) multiplier *= 0.8;
    if (enemy.marked > 0) multiplier *= 1.2;
    if (perks?.echoMark) enemy.marked = 3;
    if (enemy.affix !== 'anchored' && bellShots.has(shot)) enemy.stun = Math.max(enemy.stun,0.4);
  } else {
    if ((bossMarks.get(target) ?? 0) > game.time) multiplier *= 1.2;
    if (perks?.echoMark) bossMarks.set(target,game.time+3);
  }
  return multiplier;
}

export function onPlayerHit(game:Game, damage:number): number {
  if (!game.player.build?.perks.brineSkin || spentBrineSkin.has(game.live)) return damage;
  spentBrineSkin.add(game.live);
  return 0;
}
