import { WEAPONS } from './content.ts';
import type { Build, Item, Kind, Tactic } from './content.ts';
import type { DamageSource } from './combat.ts';
import type { Reply } from './champion.ts';
import type { Point } from './planner.ts';
import { modPrior } from './mods.ts';
import { floodpotArmingRange } from './arsenal.ts';
import type { Game, Input } from './simulation.ts';
import { distance, lineOfSight, unit } from './geometry.ts';
import type { OnlineFit } from './onlineFit.ts';
export { applyFit, updateFit } from './onlineFit.ts';

export interface Profile { rooms:number; range:{close:number;mid:number;far:number}; meanRange:number;
  coverShare:number|null; bankShare:number|null; accuracy:number|null; dodgesPerMin:number;
  dodgeDir:{toward:number;lateral:number;away:number}; reactiveDodge:number|null; strafeCW:number; stillFiring:number;
  damageTakenBy:Partial<Record<DamageSource,number>>; killOrder:number; itemUses:Partial<Record<Item,number>>;
  clearTime:number; lossFraction:number; fireShare:number; skill:number; fit?:OnlineFit; bossReplies:Partial<Record<Reply,number>>; bossDecisions:number }

export interface LiveStats {
  ticks:number; firing:number; range:{close:number;mid:number;far:number}; rangeTotal:number; rangeSamples:number;
  coverShots:number; coverOpportunities:number; shots:number; hitShots:Set<number>; damage:number; bouncedDamage:number;
  expiredHitShots?:number;
  enemyAttacks?:Partial<Record<Kind,number>>;
  steadyTriggers?:number;
  peakActiveEnemies?:number;
  impactDamage?:number; impactContacts?:number; poolDamage?:number; insideArmingTicks?:number;
  dodges:number; dodgeDir:{toward:number;lateral:number;away:number}; reactive:number; orbit:number; orbitSamples:number;
  still:number; damageTakenBy:Partial<Record<DamageSource,number>>; damageTaken:number; kills:number; rangedFirst:number;
  itemUses:Partial<Record<Item,number>>; previousDodge:number; bossReplies:Partial<Record<Reply,number>>; bossDecisions:number;
  pendingReplies:{ at:number; before:Point; boss:Point; dodged:boolean }[];
}

export const EMPTY_PROFILE: Profile = {
  rooms:0, range:{close:0,mid:0,far:0}, meanRange:0, coverShare:null, bankShare:null, accuracy:null,
  dodgesPerMin:0, dodgeDir:{toward:0,lateral:0,away:0}, reactiveDodge:null, strafeCW:0, stillFiring:0,
  damageTakenBy:{}, killOrder:0, itemUses:{}, clearTime:0, lossFraction:0, fireShare:0.5, skill:1, bossReplies:{}, bossDecisions:0,
};

/** Endless rooms accumulate hit counts while retaining IDs only for shots still in flight. */
export function createLiveStats(boundedShots=false): LiveStats {
  return {
    ticks:0, firing:0, range:{close:0,mid:0,far:0}, rangeTotal:0, rangeSamples:0,
    coverShots:0, coverOpportunities:0, shots:0, hitShots:new Set(), damage:0, bouncedDamage:0,
    ...(boundedShots ? {expiredHitShots:0} : {}),
    dodges:0, dodgeDir:{toward:0,lateral:0,away:0}, reactive:0, orbit:0, orbitSamples:0, still:0,
    damageTakenBy:{}, damageTaken:0, kills:0, rangedFirst:0, itemUses:{}, previousDodge:0,
    bossReplies:{}, bossDecisions:0, pendingReplies:[],
  };
}

/** Strip solids list the perimeter first; side walls and jambs are not cover. */
const coverWalls = (game:Game) => game.arena ? game.arena.solids.slice(game.arena.perimeter.length) : game.walls;

function wallDistance(point:Point, game:Game): number {
  return Math.min(...coverWalls(game).map(wall => distance(point, {
    x:Math.max(wall.x,Math.min(point.x,wall.x + wall.w)),
    y:Math.max(wall.y,Math.min(point.y,wall.y + wall.h)),
  })));
}

export function recordTick(game:Game, input:Input): void {
  if (game.room !== 'combat' && game.room !== 'boss') return;
  const live = game.live, player = game.player;
  live.ticks++;
  const targets = [...game.enemies.filter(e => e.hp > 0), ...(game.boss && game.boss.hp > 0 ? [game.boss] : [])];
  targets.sort((a,b) => distance(player,a) - distance(player,b));
  const target = targets[0];
  if (game.renewedKit) {
    const active = game.enemies.filter(enemy => enemy.hp>0 && !enemy.entry && enemy.phase!=='reveal').length;
    live.peakActiveEnemies = Math.max(live.peakActiveEnemies ?? 0,active);
    if (player.build?.weapon==='mortar' && target && distance(player,target)<floodpotArmingRange(game))
      live.insideArmingTicks = (live.insideArmingTicks ?? 0)+1;
  }
  const shooting = !!input.fire || game.events.some(event => event.type === 'shot' && event.tag === 'player');
  if (shooting && target) {
    const range = distance(player,target);
    live.firing++;
    live.range[range < 140 ? 'close' : range <= 300 ? 'mid' : 'far']++;
    live.rangeTotal += range;
    live.rangeSamples++;
    if (player.still >= 0.5) live.still++;
    const toward = unit(target.x-player.x,target.y-player.y);
    const velocity = unit(player.vx,player.vy);
    if (Math.hypot(player.vx,player.vy) > 1) {
      live.orbit += toward.x*velocity.y - toward.y*velocity.x;
      live.orbitSamples++;
    }
  }
  const playerShots = game.events.filter(event => event.type === 'shot' && event.tag === 'player');
  live.shots += playerShots.length;
  if (live.expiredHitShots !== undefined && live.hitShots.size) {
    const activeShots = new Set(game.projectiles.map(shot => shot.id));
    if (game.hookDisc) activeShots.add(game.hookDisc.id);
    for (const id of live.hitShots) {
      if (activeShots.has(id)) continue;
      live.hitShots.delete(id);
      live.expiredHitShots++;
    }
  }
  if (target && playerShots.length) {
    const near = wallDistance(player,game);
    if (near <= 80) live.coverOpportunities += playerShots.length;
    if (near <= 60 && !lineOfSight(player,target,coverWalls(game))) live.coverShots += playerShots.length;
  }
  const startedDodge = player.dodgeTime > 0 && live.previousDodge <= 0;
  if (startedDodge) {
    live.dodges++;
    if (target) {
      const toward = unit(target.x-player.x,target.y-player.y);
      const dot = toward.x*player.dodgeX + toward.y*player.dodgeY;
      live.dodgeDir[dot > 0.5 ? 'toward' : dot < -0.5 ? 'away' : 'lateral']++;
    }
    if (targets.some(t => t.phase === 'telegraph' && distance(t,{x:player.x,y:player.y}) > 0 &&
      distance({x:t.aimX,y:t.aimY},player) < 90)) live.reactive++;
  }
  live.previousDodge = player.dodgeTime;
  for (const event of game.events) {
    if (event.type === 'item' && event.tag) {
      const item = event.tag as Item;
      live.itemUses[item] = (live.itemUses[item] ?? 0) + 1;
    }
    if (event.type === 'decision' && event.tag === 'p0' && game.boss) {
      live.pendingReplies.push({at:game.time+1,before:{x:player.x,y:player.y},boss:{x:game.boss.x,y:game.boss.y},dodged:false});
    }
  }
  for (const pending of live.pendingReplies) {
    pending.dodged ||= startedDodge;
    if (game.time + 1e-8 < pending.at) continue;
    const reply = classifyReply(pending.before,player,pending.boss,pending.dodged,wallDistance(player,game) <= 120);
    live.bossReplies[reply] = (live.bossReplies[reply] ?? 0) + 1;
    live.bossDecisions++;
  }
  live.pendingReplies = live.pendingReplies.filter(p => p.at > game.time + 1e-8);
}

export function foldRoom(profile:Profile, live:LiveStats, entryHp:number): Profile {
  const alpha = profile.rooms === 0 ? 1 : 0.35;
  const blend = (before:number, after:number) => before*(1-alpha) + after*alpha;
  const optional = (before:number|null, after:number|null) => after === null ? before : before === null ? after : blend(before,after);
  const map = <K extends string>(before:Partial<Record<K,number>>, after:Partial<Record<K,number>>): Partial<Record<K,number>> => {
    const result:Partial<Record<K,number>> = {};
    for (const key of new Set([...Object.keys(before),...Object.keys(after)]) as Set<K>) result[key] = blend(before[key] ?? 0,after[key] ?? 0);
    return result;
  };
  const seconds = live.ticks/60;
  return {
    rooms:profile.rooms+1, skill:profile.skill, ...(profile.fit ? {fit:{...profile.fit}} : {}), fireShare:blend(profile.fireShare,live.firing/(live.ticks || 1)),
    range:{close:blend(profile.range.close,live.range.close/(live.rangeSamples || 1)),mid:blend(profile.range.mid,live.range.mid/(live.rangeSamples || 1)),far:blend(profile.range.far,live.range.far/(live.rangeSamples || 1))},
    meanRange:blend(profile.meanRange,live.rangeTotal/(live.rangeSamples || 1)),
    coverShare:optional(profile.coverShare,live.coverOpportunities ? live.coverShots/live.coverOpportunities : null),
    bankShare:optional(profile.bankShare,live.damage ? live.bouncedDamage/live.damage : null),
    accuracy:optional(profile.accuracy,live.shots ? Math.min(1,(live.hitShots.size+(live.expiredHitShots ?? 0))/live.shots) : null),
    dodgesPerMin:blend(profile.dodgesPerMin,seconds ? live.dodges*60/seconds : 0),
    dodgeDir:{toward:blend(profile.dodgeDir.toward,live.dodgeDir.toward/(live.dodges || 1)),lateral:blend(profile.dodgeDir.lateral,live.dodgeDir.lateral/(live.dodges || 1)),away:blend(profile.dodgeDir.away,live.dodgeDir.away/(live.dodges || 1))},
    reactiveDodge:optional(profile.reactiveDodge,live.dodges ? live.reactive/live.dodges : null),
    strafeCW:blend(profile.strafeCW,live.orbit/(live.orbitSamples || 1)), stillFiring:blend(profile.stillFiring,live.still/(live.firing || 1)),
    damageTakenBy:map(profile.damageTakenBy,live.damageTakenBy), killOrder:blend(profile.killOrder,live.rangedFirst/(live.kills || 1)),
    itemUses:map(profile.itemUses,live.itemUses), clearTime:blend(profile.clearTime,seconds),
    lossFraction:blend(profile.lossFraction,live.damageTaken/Math.max(1,entryHp)),
    bossReplies:live.bossDecisions ? map(profile.bossReplies,Object.fromEntries(Object.entries(live.bossReplies).map(([key,value]) => [key,value!/live.bossDecisions]))) : {...profile.bossReplies},
    bossDecisions:profile.bossDecisions + live.bossDecisions,
  };
}

export function tacticWeights(profile:Profile, build:Build): Record<Tactic,number> {
  const observations:Record<Tactic,number|null> = {
    close:profile.range.close, far:profile.range.far, cover:profile.coverShare, bank:profile.bankShare,
    dodge:Math.min(1,profile.dodgesPerMin/20), strafe:Math.abs(profile.strafeCW),
    burst:Math.max(0,1-2*profile.fireShare), sustain:Math.max(0,2*profile.fireShare-1),
    static:profile.stillFiring, item:Math.min(1,Object.values(profile.itemUses).reduce((sum,n) => sum+n,0)),
  };
  const result = {} as Record<Tactic,number>;
  for (const tactic of Object.keys(observations) as Tactic[]) {
    const prior = modPrior(build,tactic);
    const observed = observations[tactic];
    result[tactic] = observed === null ? prior : Math.max(0,Math.min(1,(prior*2 + observed*profile.rooms)/(2+profile.rooms)));
  }
  return result;
}

export function classifyReply(before:Point, after:Point, boss:Point, dodged:boolean, nearWall:boolean): Reply {
  const dx = after.x-before.x, dy = after.y-before.y;
  const toward = unit(boss.x-before.x,boss.y-before.y);
  const travel = Math.hypot(dx,dy);
  const along = dx*toward.x + dy*toward.y;
  const across = toward.x*dy - toward.y*dx;
  if (dodged) {
    if (along > 20 && (after.x-boss.x)*toward.x + (after.y-boss.y)*toward.y > 0) return 'dodgeThrough';
    return across < 0 ? 'dodgeL' : 'dodgeR';
  }
  if (travel < 8) return 'stand';
  if (nearWall) return 'cover';
  if (along > travel*0.65) return 'close';
  if (along < -travel*0.65) return 'retreat';
  return across < 0 ? 'strafeL' : 'strafeR';
}
