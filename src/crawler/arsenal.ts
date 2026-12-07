import { weaponTable, ENEMIES } from './content.ts';
import { hasMod } from './mods.ts';
import type { Item, Weapon } from './content.ts';
import type { Game, Enemy } from './simulation.ts';
import { DT, PLAYER_RADIUS, enemyAirborne } from './simulation.ts';
import type { Boss } from './bosses.ts';
import type { Projectile, Zone } from './combat.ts';
import { addZone, damageEnemy, inZone, spawnProjectile } from './combat.ts';
import { hasAcolyteAura } from './enemies.ts';
import { BOUNDARY, distance, move, wallHit } from './geometry.ts';

const bellShots = new WeakSet<Projectile>();
const breathShots = new WeakSet<Projectile>();
const harpooned = new WeakSet<Projectile>(), tolled = new WeakSet<Projectile>();
const spentBrineSkin = new WeakSet<Game['live']>();
const bossMarks = new WeakMap<Boss,number>();
const MORTAR_RANGE = 260;
const MORTAR_ARMING_RANGE = 90;

function fire(game:Game, weapon:Weapon, held:boolean, released:boolean): void {
  const player = game.player, build = player.build;
  if (!build) return;
  if (weapon === 'reed' && game.liveKit) {
    const was = player.spin ?? 0;
    player.spin = held ? Math.min(1,was+DT) : 0;
    if (!held && was >= 1-1e-8 && hasMod(game,'lungBurst')) lungBurst(game);
  }
  let charged = false;
  if (weapon === 'lance') {
    const need = hasMod(game,'channelBeam') ? 0.4 : 0.75;
    if (held) player.charge = Math.min(need,player.charge+DT);
    if (!released) return;
    charged = player.charge >= need-1e-8;
    player.charge = 0;
    if (!charged && need < 0.75) return;
  } else if (!held) return;
  if (player.shotCooldown > 1e-8) return;
  if (weapon === 'chakram' && game.projectiles.some(shot => shot.owner === 'player' && shot.source === 'chakram' && shot.life > 0)) {
    if (hasMod(game,'recall')) for (const ring of game.projectiles) {
      if (ring.owner === 'player' && ring.source === 'chakram' && ring.life > 0 && (ring.t ?? 0) < (ring.flight ?? 0)) { ring.t = ring.flight; ring.hitIds = []; }
    }
    return;
  }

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

  const definition = weaponTable(game.liveKit)[weapon], perks = build.perks;
  let spread = weapon === 'fan' && perks.heavyShell ? [-0.45,...definition.spread,0.45] : definition.spread;
  const motion = weapon === 'lance' && !charged ? 'shot' : definition.motion;
  const baseDamage = weapon === 'lance' && !charged ? 12 : definition.damage;
  let damage = baseDamage*(perks.heavyShell && weapon !== 'fan' ? 1.15 : 1);
  const spinFloor = hasMod(game,'gatling') ? 0.06 : 0.1;
  player.shotCooldown = (weapon === 'reed' && game.liveKit ? 0.2-(0.2-spinFloor)*(player.spin ?? 0) : definition.cooldown)*0.72**(perks.quickRecovery ?? 0);
  player.shots++;
  let life = definition.life, bounces = definition.bounces, pierce = 0, jitter = 0;
  if (game.liveKit) {
    if (weapon === 'echo') {
      if (hasMod(game,'twinBells')) { spread = [-0.12,0.12]; damage *= 0.6; }
      if (hasMod(game,'ricochetStorm')) bounces += 2;
    } else if (weapon === 'reed') {
      if (hasMod(game,'needleBurst') && player.shots%8 === 0) spread = [-0.3,-0.15,0,0.15,0.3];
      if (hasMod(game,'gatling')) jitter = ((player.shots*37)%9-4)*0.02;
    } else if (weapon === 'fan') {
      if (hasMod(game,'wideFan')) { spread = [-0.6,-0.4,-0.2,0,0.2,0.4,0.6]; life *= 1.2; }
      if (hasMod(game,'shellBurst')) pierce = 1;
      if (hasMod(game,'razorEdge')) { bounces = 1; life *= 1.4; }
    } else if (weapon === 'lance' && charged && hasMod(game,'trident')) { spread = [-0.15,0,0.15]; damage *= 0.6; }
    else if (weapon === 'chakram' && hasMod(game,'twinRings')) spread = [-0.12,0.12];
    else if (weapon === 'mortar') {
      if (hasMod(game,'tidalSlam')) damage *= 0.8;
    }
  }
  const breath = !!perks.heldBreath && game.time-(player.lastShot ?? -Infinity) >= 1;
  if (perks.heldBreath) player.lastShot = game.time;
  for (const offset of spread) {
    const angle = player.angle+offset+jitter;
    const shot = spawnProjectile(game,{
      x:player.x,y:player.y,vx:Math.cos(angle)*definition.speed,vy:Math.sin(angle)*definition.speed,
      life,bounces:motion === 'shot' ? bounces+(perks.secondEcho ?? 0)+(game.liveKit && perks.skippingStone ? 1 : 0) : 0,
      damage,owner:'player',source:weapon,motion,pierce:motion === 'shot' ? pierce+(perks.piercing ? 1 : 0) : 0,
      ...(weapon === 'mortar' ? {tx,ty,flight:definition.life,radius:game.liveKit && hasMod(game,'tidalSlam') ? 72 : 48} : {}),
      ...(weapon === 'chakram' ? {flight:260/definition.speed+DT/2} : {}),
    });
    if (perks.bellToll && player.shots%6 === 0) bellShots.add(shot);
    if (breath) breathShots.add(shot);
  }
}

/** Lung Burst: a spun-up reed released all at once. */
function lungBurst(game:Game): void {
  const player = game.player, def = weaponTable(true).reed;
  for (const offset of [-0.25,-0.15,-0.05,0.05,0.15,0.25]) {
    const angle = player.angle+offset;
    spawnProjectile(game,{x:player.x,y:player.y,vx:Math.cos(angle)*def.speed,vy:Math.sin(angle)*def.speed,life:def.life,bounces:0,
      damage:8,owner:'player',source:'reed',motion:'shot',pierce:0});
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

function itemZone(game:Game, kind:Zone['kind'], radius:number, life:number, armIn=0, dx=0, dmg?:number): boolean {
  addZone(game,{kind,x:game.player.x+dx,y:game.player.y,r:radius,life,maxLife:life,owner:'player',slow:0,dps:0,blocksSight:kind === 'smoke',armIn,...(dmg === undefined ? {} : {dmg})});
  return true;
}

export const ITEM_USE: Record<Item,(game:Game)=>boolean> = {
  smokeLantern:game => itemZone(game,'smoke',70,3),
  tideWard:game => itemZone(game,'ward',70,1.5),
  anchorMine:game => itemZone(game,'mine',50,20,0.5),
  drowningBell:game => {
    const player = game.player;
    game.effects.push({kind:'bell',x:player.x,y:player.y,radius:110,life:0.6,maxLife:0.6});
    for (const enemy of [...game.enemies]) {
      if (distance(enemy,player) > 110 || enemy.phase === 'submerged') continue;
      damageEnemy(game,enemy,20,null);
      if (enemy.affix !== 'anchored') enemy.stun = Math.max(enemy.stun,0.6);
    }
    if (game.boss && distance(game.boss,player) <= 110) damageEnemy(game,game.boss,20,null);
    return true;
  },
  tideDraught:game => {
    const player = game.player, restored = Math.min(20,player.maxHp-player.hp);
    if (restored <= 0) return false;
    player.hp += restored; game.healing += restored;
    return true;
  },
  barnaclePair:game => itemZone(game,'mine',50,20,0.5,-20,28) && itemZone(game,'mine',50,20,0.5,20,28),
  lanternFish:game => {
    if (!game.liveKit) return false;
    const player = game.player;
    const targets = game.enemies.filter(enemy => enemy.hp > 0 && enemy.phase !== 'submerged' && !enemyAirborne(enemy))
      .sort((a,b) => distance(a,player)-distance(b,player) || a.id-b.id).slice(0,3);
    if (!targets.length) return false;
    for (const enemy of targets) {
      const angle = Math.atan2(enemy.y-player.y,enemy.x-player.x);
      spawnProjectile(game,{x:player.x,y:player.y,vx:Math.cos(angle)*300,vy:Math.sin(angle)*300,life:2.5,bounces:0,
        damage:18,owner:'player',source:'lanternFish',motion:'shot',pierce:0});
    }
    return true;
  },
  cursedPearl:game => {
    const player = game.player;
    if (!game.liveKit || player.hp <= 10) return false;
    player.hp -= 10; player.curseUntil = game.time+3;
    return true;
  },
  pearlMagnet:game => {
    if (!game.liveKit) return false;
    const player = game.player;
    const targets = game.enemies.filter(enemy => enemy.hp > 0 && enemy.phase !== 'submerged' && !enemyAirborne(enemy) && enemy.affix !== 'anchored' && distance(enemy,player) <= 160);
    if (!targets.length) return false;
    const point = {x:player.x+Math.cos(player.angle)*100,y:player.y+Math.sin(player.angle)*100};
    for (const enemy of targets) {
      const d = distance(enemy,point), pull = Math.min(60,d);
      if (d > 0) move(enemy,(point.x-enemy.x)/d*pull,(point.y-enemy.y)/d*pull,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      enemy.stun = Math.max(enemy.stun,0.3);
    }
    return true;
  },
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
  const player = game.player;
  if (player.build?.perks.backwash) player.backwashUntil = game.time+0.8;
  if (game.liveKit && player.build?.perks.undercurrent) addZone(game,{kind:'flood',x:player.x,y:player.y,r:50,slow:0.5,dps:0,life:2,maxLife:2,owner:'player',blocksSight:false,armIn:0});
  if (!player.build?.perks.wakeStep) return;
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
  // New perks only: product clamped to 2.0 so existing multipliers are untouched.
  if (perks && (perks.runningTide || perks.shoalBite || perks.ebbPact || perks.backwash || breathShots.has(shot) ||
    (game.liveKit && (perks.pressureShell || perks.huntersTally || perks.skippingStone || perks.bellDebt || game.time < (game.player.curseUntil ?? 0))))) {
    const player = game.player, d = distance(player,target);
    let fresh = 1;
    if (perks.runningTide) fresh *= player.still === 0 ? 1.2 : player.still+1e-8 >= 0.5 ? 0.85 : 1;
    if (perks.shoalBite) fresh *= 1+(d <= 90 ? 0.2*perks.shoalBite : d > 220 ? -0.1*perks.shoalBite : 0);
    if (perks.ebbPact) fresh *= 1+Math.min(0.4,0.04*Math.floor((1-player.hp/player.maxHp)*10+1e-9));
    if (perks.backwash && game.time < (player.backwashUntil ?? 0)) fresh *= 1.35;
    if (breathShots.has(shot)) fresh *= 1.6;
    if (game.liveKit) {
      if (perks.pressureShell && player.hp >= player.maxHp*0.8) fresh *= 1.25;
      if (perks.huntersTally) fresh *= 1+Math.min(0.3,0.03*game.live.kills);
      if (perks.skippingStone && shot.bounced) fresh *= 1.25;
      if (perks.bellDebt) fresh *= 1.3;
      if (game.time < (player.curseUntil ?? 0)) fresh *= 1.6;
    }
    multiplier *= Math.min(2,fresh);
  }
  if (game.liveKit) {
    if (shot.source === 'echo' && shot.bounced) multiplier *= 1.5;
    if (shot.source === 'chakram' && (shot.t ?? 0) >= (shot.flight ?? Infinity)) multiplier *= 1.3;
  }
  if ('kind' in target) {
    const enemy = target;
    if (enemy.kind === 'diver' && enemy.phase === 'recover') multiplier *= 1.5;
    if (enemy.affix === 'anchored' && !shot.bounced && shot.motion !== 'lob') multiplier *= 1.15;
    if (hasAcolyteAura(game,enemy)) multiplier *= 0.8;
    if (enemy.marked > 0) multiplier *= 1.2;
    if (perks?.echoMark) enemy.marked = 3;
    if (enemy.affix !== 'anchored' && bellShots.has(shot)) enemy.stun = Math.max(enemy.stun,0.4);
    if (game.liveKit) {
      if (shot.source === 'lance' && shot.damage > 12 && hasMod(game,'harpoon') && enemy.affix !== 'anchored' && !harpooned.has(shot)) {
        harpooned.add(shot);
        const d = distance(enemy,game.player) || 1, pull = Math.min(80,Math.max(0,d-40));
        move(enemy,(game.player.x-enemy.x)/d*pull,(game.player.y-enemy.y)/d*pull,ENEMIES[enemy.kind].radius,game.arena?.solids ?? [...BOUNDARY,...game.walls],game.arena);
      }
      if (shot.source === 'echo' && shot.bounced && hasMod(game,'tollWave') && !tolled.has(shot)) {
        tolled.add(shot);
        game.effects.push({kind:'bell',x:enemy.x,y:enemy.y,radius:60,life:0.4,maxLife:0.4});
        for (const other of [...game.enemies]) if (other !== enemy && other.phase !== 'submerged' && distance(other,enemy) <= 60) damageEnemy(game,other,12,null);
      }
    }
  } else {
    if ((bossMarks.get(target) ?? 0) > game.time) multiplier *= 1.2;
    if (perks?.echoMark) bossMarks.set(target,game.time+3);
  }
  return multiplier;
}

export function onPlayerHit(game:Game, damage:number): number {
  const player = game.player, perks = player.build?.perks;
  if (perks?.brineSkin && !spentBrineSkin.has(game.live)) {
    spentBrineSkin.add(game.live);
    return 0;
  }
  if (game.liveKit) {
    damage *= 1-0.1*(perks?.saltCrust ?? 0);
    if (perks?.secondTide && !player.tideSpent && damage >= player.hp) {
      player.tideSpent = true; player.hp = player.maxHp*0.3; player.invulnerable = 1.5;
      return 0;
    }
  }
  return damage;
}
