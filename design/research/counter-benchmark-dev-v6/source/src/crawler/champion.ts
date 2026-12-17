import type { BossId } from './content.ts';
import type { Profile } from './profile.ts';
import type { Point, Rect } from './planner.ts';
import { BOUNDARY, circleHit, collides, distance, lineOfSight, unit, wallHit } from './geometry.ts';
import { MIN_RECOVER, STRIP_SETTINGS, scaleFor } from './difficulty.ts';
import { chordHits, floodGeometry, pulseHits, quakeHits, spitGeometry } from './bosses.ts';
export type BossAction = 'pulse'|'shield'|'charge'|'hold'|'toll'|'sweep'|'summon'|'flood'|'volley'|'quake'|'ringIn'|'spit'|'riptide'|'canon'|'chord'|'slam';
export type Reply = 'stand'|'strafeL'|'strafeR'|'dodgeL'|'dodgeR'|'dodgeThrough'|'retreat'|'cover'|'close';
export interface BossSnapshot { id:BossId; depth:number; phase2:boolean; boss:Point; bodies:Point[]; hpFraction:number;
  player:Point&{hp:number;maxHp:number;dodgeCooldown:number;vx:number;vy:number}; walls:Rect[];
  incoming:number; cooldowns:Partial<Record<BossAction,number>>; lastActions:BossAction[]; legal:BossAction[]; preferred?:BossAction[]; stripOffset?:number; perimeter?:Rect[]; misses?:number; leadSeconds?:number }
export interface Decision { action:BossAction; aimOffset:number; replies:Reply[]; table:Record<string,Record<string,number>>; plies:1|2; ms?:never }

const ACTION_ORDER = ['pulse','shield','charge','toll','sweep','volley','flood','summon','hold','quake','ringIn','spit','riptide','canon','chord','slam'] as const;
const REPLY_ORDER = ['stand','strafeL','strafeR','dodgeL','dodgeR','dodgeThrough','retreat','cover','close'] as const;
const DT = 1/30;
const MAX_HORIZON = 1.6;
const WALK_SPEED = 166;
const DODGE_TIME = 0.18;
const DODGE_SPEED = 510;
const PLAYER_RADIUS = 11;

type ActionSpec = {telegraph:number; active:number; recover:number; cooldown:number; damage:number; speed:number; range:number};

export const ACTIONS:Record<BossAction,ActionSpec> = {
  pulse:  {telegraph:0.64,active:0.70,recover:0.64,cooldown:2.65,damage:20,speed:0,range:230},
  toll:   {telegraph:0.62,active:0.96,recover:0.62,cooldown:3.60,damage:16,speed:0,range:230},
  charge: {telegraph:0.53,active:0.67,recover:0.58,cooldown:2.35,damage:24,speed:530,range:0},
  shield: {telegraph:0.49,active:0.69,recover:0.48,cooldown:2.25,damage:0,speed:170,range:0},
  hold:   {telegraph:0.45,active:0.65,recover:0.45,cooldown:0,damage:0,speed:225,range:0},
  sweep:  {telegraph:0.48,active:0.42,recover:0.62,cooldown:2.70,damage:22,speed:0,range:110},
  volley: {telegraph:0.59,active:0.92,recover:0.54,cooldown:2.30,damage:15,speed:520,range:0},
  flood:  {telegraph:0.75,active:0.80,recover:0.62,cooldown:4.40,damage:8,speed:0,range:0},
  summon: {telegraph:1.00,active:0.35,recover:0.50,cooldown:6.50,damage:0,speed:0,range:0},
  quake:STRIP_SETTINGS.live.boss.quake,ringIn:STRIP_SETTINGS.live.boss.ringIn,spit:STRIP_SETTINGS.live.boss.spit,
  riptide:STRIP_SETTINGS.live.boss.riptide,canon:STRIP_SETTINGS.live.boss.canon,chord:STRIP_SETTINGS.live.boss.chord,
  slam:   {telegraph:0.74,active:0.58,recover:0.82,cooldown:3.8,damage:25,speed:0,range:64},
};
const MOVING_ACTIONS:readonly BossAction[] = ['hold','shield','charge'];

export const VOLLEY_SPREAD = [-0.48,-0.24,0,0.24,0.48];
export const TOLL_DELAYS = [0,0.20,0.40];
export const TOLL_TRAVEL = 0.56;
export const PULSE_GAP = Math.PI/9;
export const PULSE_BAND = 18;
export const CHARGE_RADIUS = 39;
export function aimAngle(origin:Point,target:Point):number { return Math.atan2(target.y-origin.y,target.x-origin.x); }
export function slamTarget(origin:Point, target:Point, walls:Rect[]):Point {
  const dir = toward(origin,target);
  const length = clippedDistance(origin,dir,Math.min(245,distance(origin,target)),25,walls);
  return {x:origin.x+dir.x*length,y:origin.y+dir.y*length};
}
export const SLAM_TRAVEL = 0.4;

export function angleDelta(from:number,to:number):number { return Math.atan2(Math.sin(from-to),Math.cos(from-to)); }

export function bossTiming(action:BossAction,depth:number):ActionSpec {
  const scale = scaleFor(depth), spec = ACTIONS[action];
  return {...spec,telegraph:Math.max(0.45,spec.telegraph*scale.telegraph),recover:Math.max(MIN_RECOVER,spec.recover*scale.recover),
    damage:spec.damage*scale.damage,speed:spec.speed*scale.speed};
}

function toward(from:Point, to:Point):Point { return unit(to.x-from.x,to.y-from.y); }

function replyVector(reply:Reply, player:Point, boss:Point, cover:Point|null):Point {
  const front = toward(player,boss);
  switch (reply) {
    case 'stand': return {x:0,y:0};
    case 'strafeL': case 'dodgeL': return {x:front.y,y:-front.x};
    case 'strafeR': case 'dodgeR': return {x:-front.y,y:front.x};
    case 'retreat': return {x:-front.x,y:-front.y};
    case 'cover': return cover ? toward(player,cover) : {x:0,y:0};
    case 'close': case 'dodgeThrough': return front;
  }
}

function coverPoint(player:Point, boss:Point, walls:Rect[]):Point|null {
  let best:Point|null = null, length = Infinity;
  for (const wall of walls) {
    const x = Math.max(wall.x,Math.min(player.x,wall.x+wall.w));
    const y = Math.max(wall.y,Math.min(player.y,wall.y+wall.h));
    if (distance(player,{x,y}) > 120) continue;
    const r = PLAYER_RADIUS+2;
    const candidates = [{x:wall.x-r,y},{x:wall.x+wall.w+r,y},{x,y:wall.y-r},{x,y:wall.y+wall.h+r}];
    if (!lineOfSight(boss,player,[wall])) candidates.push(player);
    for (const candidate of candidates) {
      const travel = distance(player,candidate);
      if (travel >= length || collides(candidate,PLAYER_RADIUS,walls) || lineOfSight(boss,candidate,walls)) continue;
      if (walls.some(rect => wallHit(player,candidate.x-player.x,candidate.y-player.y,rect,PLAYER_RADIUS))) continue;
      best = candidate; length = travel;
    }
  }
  return best;
}

function canDodge(reply:Reply, player:Point, boss:Point, walls:Rect[]):boolean {
  const dir = replyVector(reply,player,boss,null);
  const dx = dir.x*DODGE_SPEED*DODGE_TIME, dy = dir.y*DODGE_SPEED*DODGE_TIME;
  return !collides({x:player.x+dx,y:player.y+dy},PLAYER_RADIUS,walls) &&
    !walls.some(wall => wallHit(player,dx,dy,wall,PLAYER_RADIUS));
}

function repliesFor(s:BossSnapshot, profile:Profile, walls:Rect[]) {
  const cover = coverPoint(s.player,s.boss,s.walls);
  const legal = REPLY_ORDER.filter(reply => {
    if (reply === 'cover') return cover !== null;
    if (reply.startsWith('dodge')) return s.player.dodgeCooldown <= 0 && canDodge(reply,s.player,s.boss,walls);
    return true;
  });
  // After a few decisions, only habits seen often enough are modelled. Changing habit is the player's opening.
  const seen = profile.bossDecisions >= 4 ? legal.filter(reply => (profile.bossReplies[reply] ?? 0) >= 0.12) : [];
  const replies = seen.length ? seen : legal;
  return {replies,cover};
}

export type ChampionAction = 'pulse' | 'shield' | 'charge' | 'hold';
type LegacyReply = 'stand' | 'dodge';
export type ActionTable = Partial<Record<ChampionAction, Partial<Record<LegacyReply, number>>>>;

/** A fixed order resolves ties without consuming another subsystem's random stream. */
export function minimax<A extends string,R extends string>(table:Partial<Record<A,Partial<Record<R,number>>>>, replies:R[], order:readonly A[]): A {
  let chosen = order[order.length-1];
  let best = -Infinity;
  for (const action of order) {
    const row = table[action];
    if (!row) continue;
    const guaranteed = Math.min(...replies.map(reply => row[reply] ?? -Infinity));
    if (guaranteed > best) { best = guaranteed; chosen = action; }
  }
  return chosen;
}

export interface ChampionSnapshot {
  distance: number;
  dodgeReady: boolean;
  dodgeLegal: boolean;
  lineOfSight: boolean;
  incomingShots: number;
  healthFraction: number;
  lastAction: ChampionAction | null;
  cooldowns: Record<ChampionAction, number>;
}

/** The first descent uses the plan's smallest two-reply model of a committed exchange.
 * Values combine damage opportunity (0..6), exposure (0..4), and a repetition cost.
 * Only visible state enters the table. The action remains fixed through its warning.
 */
export function chooseChampionAction(snapshot: ChampionSnapshot): ChampionAction {
  const { distance, lineOfSight, incomingShots, healthFraction, cooldowns } = snapshot;
  const exposure = Math.min(2, incomingShots * 0.25);
  const repetition = (action: ChampionAction) => snapshot.lastAction === action ? 0.6 : 0;
  const table: ActionTable = { hold: { stand: -0.8, dodge: -0.8 } };
  if (cooldowns.pulse <= 0) {
    const reach = distance < 190 ? 1 : -2;
    table.pulse = { stand: 2 + reach - repetition('pulse'), dodge: 1 + reach - repetition('pulse') };
  }
  if (cooldowns.charge <= 0 && lineOfSight) {
    const reach = distance > 90 && distance < 470 ? 1 : -2;
    table.charge = { stand: 6 + reach - exposure - repetition('charge'), dodge: -4 + reach - repetition('charge') };
  }
  if (cooldowns.shield <= 0) {
    const position = distance > 170 ? 1.3 : 0;
    const defense = Math.min(1.5, incomingShots * 0.3) + (1 - healthFraction) * 0.4;
    table.shield = { stand: position + defense - repetition('shield'), dodge: position + defense - 0.4 - repetition('shield') };
  }
  return minimax(table, snapshot.dodgeReady && snapshot.dodgeLegal ? ['stand', 'dodge'] : ['stand'], ['pulse','shield','charge','hold']);
}

function clippedDistance(origin:Point, dir:Point, length:number, radius:number, walls:Rect[]):number {
  let fraction = 1;
  for (const wall of walls) {
    const hit = wallHit(origin,dir.x*length,dir.y*length,wall,radius);
    if (hit) fraction = Math.min(fraction,hit.t);
  }
  return length*fraction;
}

function walkAxis(player:Point, dx:number, dy:number, walls:Rect[]):void {
  const x = player.x+dx;
  if (!wallOverlap(x,player.y,walls)) player.x = x;
  const y = player.y+dy;
  if (!wallOverlap(player.x,y,walls)) player.y = y;
}

function advanceReply(player:Point, dx:number, dy:number, walls:Rect[]):void {
  const steps = Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
  for (let i=0; i<steps; i++) walkAxis(player,dx/steps,dy/steps,walls);
}

function wallOverlap(x:number,y:number,walls:Rect[]):boolean {
  for (const wall of walls) {
    const right = wall.x+wall.w, bottom = wall.y+wall.h;
    if (x <= wall.x-PLAYER_RADIUS || x >= right+PLAYER_RADIUS || y <= wall.y-PLAYER_RADIUS || y >= bottom+PLAYER_RADIUS) continue;
    const dx = Math.max(wall.x-x,0,x-right), dy = Math.max(wall.y-y,0,y-bottom);
    if (dx*dx+dy*dy < PLAYER_RADIUS*PLAYER_RADIUS) return true;
  }
  return false;
}

function prepare(s:BossSnapshot, action:BossAction, walls:Rect[], lead:number) {
  const timing = bossTiming(action,s.depth);
  const target = {x:s.player.x+s.player.vx*(s.leadSeconds ?? 0),y:s.player.y+s.player.vy*(s.leadSeconds ?? 0)};
  const angle = aimAngle(s.boss,action === 'charge' ? target : s.player)+(action === 'charge' && s.leadSeconds === undefined ? lead : 0);
  const landing = action === 'slam' ? slamTarget(s.boss,target,walls) : s.boss;
  const dir = {x:Math.cos(angle),y:Math.sin(angle)};
  const moving = MOVING_ACTIONS.includes(action);
  const stride = moving ? clippedDistance(s.boss,dir,timing.speed*timing.active,25,walls) : 0;
  const origins = s.bodies.length ? s.bodies : [s.boss];
  const rings = action === 'pulse' || action === 'toll' ? origins.map(origin => {
    const angle = aimAngle(origin,s.player)+Math.PI;
    return {origin,angle,gap:{x:Math.cos(angle),y:Math.sin(angle)}};
  }) : [];
  const rays = action === 'volley' ? origins.flatMap(origin => VOLLEY_SPREAD.map(offset => {
    const aim = aimAngle(origin,s.player)+offset;
    const dir = {x:Math.cos(aim),y:Math.sin(aim)};
    return {origin,dir,length:clippedDistance(origin,dir,timing.speed*timing.active,3,walls)};
  })) : [];
  const lanes = action === 'flood' ? floodGeometry(s.boss,s.player,s.walls,s.stripOffset).filter(lane => !lane.safe) : [];
  const repeats = s.lastActions.slice(-2).filter(previous => previous === action).length;
  return {action,timing,angle,dir,stride,rings,rays,lanes,repeats,landing};
}

export const ROLLOUTS = {count:0};
/** Mutable on purpose: champion-check sets it to the measured minimax mean. */
export const MCTS = {rollouts:81};

interface RolloutWalls { movement:Rect[]; sight:Rect[] }

function withinWallReach(point:Point, wall:Rect, reach:number):boolean {
  return point.x >= wall.x-reach && point.x <= wall.x+wall.w+reach &&
    point.y >= wall.y-reach && point.y <= wall.y+wall.h+reach;
}

/** Both actors stay within bounded displacement of their initial positions in one rollout. */
function localRolloutWalls(s:BossSnapshot, walls:Rect[]):RolloutWalls {
  const playerReach = WALK_SPEED*MAX_HORIZON+DODGE_SPEED*DODGE_TIME;
  const movement = walls.filter(wall => withinWallReach(s.player,wall,playerReach+PLAYER_RADIUS+1));
  const bossSpeed = scaleFor(s.depth).speed;
  const bossReach = Math.max(...MOVING_ACTIONS.map(action => ACTIONS[action].speed*bossSpeed*ACTIONS[action].active));
  // Any moving sight line stays within this padding of the initial segment.
  const reach = Math.max(playerReach,bossReach)+2;
  const left = Math.min(s.boss.x,s.player.x)-reach, right = Math.max(s.boss.x,s.player.x)+reach;
  const top = Math.min(s.boss.y,s.player.y)-reach, bottom = Math.max(s.boss.y,s.player.y)+reach;
  const dx = s.player.x-s.boss.x, dy = s.player.y-s.boss.y;
  const sight = s.walls.filter(wall => {
    if (wall.x > right || wall.x+wall.w < left || wall.y > bottom || wall.y+wall.h < top) return false;
    // A segment starting inside a padded wall can yield no entry hit. Check both endpoints.
    return withinWallReach(s.boss,wall,reach) || withinWallReach(s.player,wall,reach) ||
      wallHit(s.boss,dx,dy,wall,reach) !== null;
  });
  return {movement,sight};
}

function rollout(s:BossSnapshot, model:ReturnType<typeof prepare>, reply:Reply, cover:Point|null, walls:RolloutWalls) {
  ROLLOUTS.count++;
  const {action,timing,angle,dir,stride,rings,rays,lanes,repeats,landing} = model;
  const player = {...s.player}, boss = {x:s.boss.x,y:s.boss.y};
  const moving = replyVector(reply,player,boss,cover);
  const dodges = reply.startsWith('dodge');
  const dodgeAt = Math.max(0,timing.telegraph-0.10);
  const dodgeUntil = dodgeAt+DODGE_TIME;
  const horizon = Math.min(MAX_HORIZON,timing.telegraph+timing.active);
  const onFlood = (point:Point) => lanes.some(lane => point.x >= lane.x && point.x <= lane.x+lane.w && point.y >= lane.y && point.y <= lane.y+lane.h);
  let dealt = 0, exposed = 0, lastHit = -Infinity, ringHits = 0, sample = 0;
  for (let time=0; time < horizon;) {
    const dt = Math.min(DT,horizon-time), start = time;
    time += dt;
    const dodgeStep = dodges ? Math.max(0,Math.min(time,dodgeUntil)-Math.max(start,dodgeAt)) : 0;
    const dodging = dodgeStep > 0;
    const slow = lanes.length && time >= timing.telegraph && onFlood(player) ? 0.30 : 0;
    const travel = WALK_SPEED*(dt-dodgeStep)*(1-slow)+DODGE_SPEED*dodgeStep;
    const stopAt = reply === 'cover' ? cover : reply === 'close' ? boss : null;
    const step = stopAt ? Math.min(travel,Math.max(0,distance(player,stopAt)-(reply === 'close' ? 34 : 0))) : travel;
    if (step && (moving.x || moving.y)) {
      if (dodging) advanceReply(player,moving.x*step,moving.y*step,walls.movement);
      else walkAxis(player,moving.x*step,moving.y*step,walls.movement);
    }
    const active = time-timing.telegraph;
    if (active >= 0) {
      const previousX = boss.x, previousY = boss.y;
      const progress = Math.min(stride,timing.speed*active);
      if (action === 'slam') {
        const fraction = Math.min(1,active/SLAM_TRAVEL);
        boss.x = s.boss.x+(landing.x-s.boss.x)*fraction;
        boss.y = s.boss.y+(landing.y-s.boss.y)*fraction;
      } else {
        boss.x = s.boss.x+dir.x*progress; boss.y = s.boss.y+dir.y*progress;
      }
      if (!dodging && time-lastHit >= 0.40-1e-8) {
        let hit = false;
        switch (action) {
          case 'pulse': case 'toll': {
            const delays = action === 'toll' ? TOLL_DELAYS : [0];
            const duration = action === 'toll' ? TOLL_TRAVEL : timing.active;
            for (let ring=0; ring<delays.length; ring++) {
              const elapsed = active-delays[ring];
              if ((ringHits & (1<<ring)) || elapsed < 0 || elapsed > duration) continue;
              const radius = timing.range*elapsed/duration;
              if (rings.some(({origin,angle,gap}) => pulseHits(player,origin,radius,angle,gap))) {
                ringHits |= 1<<ring; hit = true; break;
              }
            }
            break;
          }
          case 'slam': hit = dealt === 0 && active >= SLAM_TRAVEL && distance(player,landing) <= timing.range+PLAYER_RADIUS && lineOfSight(landing,player,walls.sight); break;
          case 'charge': hit = dealt === 0 && circleHit({x:previousX,y:previousY},boss.x-previousX,boss.y-previousY,player,CHARGE_RADIUS) !== null; break;
          case 'sweep': hit = dealt === 0 && distance(boss,player) <= timing.range && Math.abs(angleDelta(aimAngle(boss,player),angle)) <= Math.PI/3; break;
          case 'volley': {
            const from = timing.speed*Math.max(0,start-timing.telegraph), end = active*timing.speed;
            for (const {origin,dir,length} of rays) {
              const to = Math.min(length,end);
              if (to <= from) continue;
              const dx = player.x-origin.x, dy = player.y-origin.y;
              const along = Math.max(from,Math.min(to,dx*dir.x+dy*dir.y));
              const x = dx-along*dir.x, y = dy-along*dir.y;
              if (x*x+y*y <= (PLAYER_RADIUS+3)**2) { hit = true; break; }
            }
            break;
          }
          case 'flood': if (onFlood(player)) dealt += timing.damage*dt; break;
          case 'quake':
            for (let segment=0;segment<STRIP_SETTINGS.live.boss.quake.segments;segment++) {
              const age=active-segment*STRIP_SETTINGS.live.boss.quake.interval;
              if (age>=0 && age<=STRIP_SETTINGS.live.boss.quake.eruption && !(ringHits & (1<<segment)) && quakeHits(player,boss,angle,segment)) {
                ringHits|=1<<segment; hit=true; break;
              }
            }
            break;
          case 'ringIn': hit=dealt===0 && pulseHits(player,boss,timing.range*Math.max(0,1-active/timing.active),angle+Math.PI); break;
          case 'spit':
            if (dealt===0 && active>=STRIP_SETTINGS.live.boss.spit.flight && start-timing.telegraph<STRIP_SETTINGS.live.boss.spit.flight) {
              const target={x:s.player.x+s.player.vx*STRIP_SETTINGS.live.boss.spit.lead,y:s.player.y+s.player.vy*STRIP_SETTINGS.live.boss.spit.lead};
              hit=spitGeometry(s.boss,target).some(point => distance(point,player)<=STRIP_SETTINGS.live.boss.spit.radius);
            }
            break;
          case 'riptide': {
            const pull=toward(player,boss);
            walkAxis(player,pull.x*STRIP_SETTINGS.live.boss.riptide.pull*dt,pull.y*STRIP_SETTINGS.live.boss.riptide.pull*dt,walls.movement);
            if (distance(player,boss)<=timing.range) dealt+=timing.damage*dt;
            break;
          }
          case 'canon': {
            const canon=STRIP_SETTINGS.live.boss.canon;
            for (let shot=0;shot<canon.shots;shot++) {
              const travel=active-shot*canon.interval;
              if (travel<0 || (ringHits & (1<<shot))) continue;
              const target={x:s.player.x+s.player.vx*(shot%2 ? canon.lead : 0),y:s.player.y+s.player.vy*(shot%2 ? canon.lead : 0)};
              if (s.bodies.some(origin => {
                const aim=aimAngle(origin,target),dir={x:Math.cos(aim),y:Math.sin(aim)},length=canon.speed*travel;
                return circleHit({x:origin.x+dir.x*Math.max(0,length-canon.speed*dt),y:origin.y+dir.y*Math.max(0,length-canon.speed*dt)},dir.x*canon.speed*dt,dir.y*canon.speed*dt,player,PLAYER_RADIUS+3)!==null;
              })) { ringHits|=1<<shot; hit=true; break; }
            }
            break;
          }
          case 'chord': hit=dealt===0 && chordHits(player,s.bodies); break;
        }
        if (hit) { dealt += timing.damage; lastHit = time; }
      }
    }
    // Average the firing window at 10 Hz. Motion and damage still advance at 30 Hz.
    if (++sample%3 === 0 && lineOfSight(player,boss,walls.sight)) exposed += 3*dt;
  }
  const guarded = action === 'shield' && Math.abs(angleDelta(aimAngle(boss,player),angle)) < Math.acos(0.52);
  const recoverExposure = lineOfSight(player,boss,walls.sight) ? timing.recover : 0;
  const taken = (exposed*(guarded ? 0.42 : 1)+recoverExposure)*0.075 + Math.min(6,s.incoming)*(guarded ? 0.002 : 0.012);
  const desiredRange = s.id === 'matron' ? 175 : 95;
  const position = 1-Math.min(2,Math.abs(distance(boss,player)-desiredRange)/120)+(action === 'summon' ? 0.6 : 0);
  const closesGap = action === 'charge' || action === 'slam';
  const gap = distance(s.boss,player);
  const closure = Math.max(0,Math.min(1,(gap-distance(boss,player))/150));
  const pressure = action === 'slam' ? 0.38 : 0.16+0.2*Math.min(1,gap/150);
  const adjustment = closesGap && s.misses ? Math.min(1,s.misses/3)*(pressure+0.62*closure)*(repeats ? 0.35 : 1) : 0;
  const value = adjustment+10*dealt/s.player.maxHp-2*taken-0.5*recoverExposure+0.3*position-0.6*repeats+
    (s.preferred?.includes(action) ? STRIP_SETTINGS.live.boss.habitBonus : 0);
  player.hp = Math.max(0,player.hp-dealt);
  const elapsed = horizon+timing.recover;
  player.dodgeCooldown = Math.max(0,(dodges ? dodgeAt+1.45 : s.player.dodgeCooldown)-elapsed);
  return {value,boss,player,elapsed,taken};
}

function choices(s:BossSnapshot):BossAction[] {
  return ACTION_ORDER.filter(action => s.legal.includes(action) && (s.cooldowns[action] ?? 0) <= 1e-8);
}

/** The state one exchange later, as both searches see it. */
function followState(s:BossSnapshot, model:ReturnType<typeof prepare>, result:ReturnType<typeof rollout>):BossSnapshot {
  const cooldowns = {...s.cooldowns,[model.action]:model.timing.cooldown};
  for (const key of ACTION_ORDER) cooldowns[key] = Math.max(0,(cooldowns[key] ?? 0)-result.elapsed);
  const bodies = s.bodies.map(body => body.x === s.boss.x && body.y === s.boss.y ? result.boss : body);
  return {...s,boss:result.boss,bodies,player:result.player,cooldowns,incoming:0,
    hpFraction:Math.max(0,s.hpFraction-result.taken),lastActions:[...s.lastActions.slice(-1),model.action]};
}

function nextValue(s:BossSnapshot, profile:Profile, walls:Rect[], lead:number, cutoff:number, cull:boolean):number {
  const {replies,cover} = repliesFor(s,profile,walls);
  const rolloutWalls = cull ? localRolloutWalls(s,walls) : {movement:walls,sight:s.walls};
  let best = -Infinity;
  for (const action of choices(s)) {
    const model = prepare(s,action,walls,lead);
    let worst = Infinity;
    for (const reply of replies) {
      worst = Math.min(worst,rollout(s,model,reply,cover,rolloutWalls).value);
      if (worst <= best) break;
    }
    best = Math.max(best,worst);
    if (best >= cutoff) break;
  }
  return best === -Infinity ? 0 : best;
}

/** Authored phase script: first ready attack not used recently; order reverses below half health. */
export function scriptedBossAction(s:BossSnapshot):Decision {
  const ready = choices(s).filter(action => action !== 'hold');
  if (s.hpFraction < 0.5) ready.reverse();
  if (s.preferred) ready.sort((a,b) => Number(s.preferred!.includes(b))-Number(s.preferred!.includes(a)));
  const action = ready.find(action => !s.lastActions.includes(action)) ?? ready[0] ?? 'hold';
  return {action,aimOffset:0,replies:[],table:{},plies:1};
}

/** Deterministic minimax. Disable wall culling to compare against the full-geometry search. */
export function chooseBossAction(s:BossSnapshot, profile:Profile, cull=true):Decision {
  const walls = [...(s.perimeter ?? BOUNDARY),...s.walls];
  const rolloutWalls = cull ? localRolloutWalls(s,walls) : {movement:walls,sight:s.walls};
  const lead = Math.abs(profile.strafeCW) > 0.4 ? 0.25*Math.sign(profile.strafeCW) : 0;
  const {replies,cover} = repliesFor(s,profile,walls);
  const plies = s.phase2 || s.depth >= 4 ? 2 : 1;
  const order = choices(s);
  const table:Decision['table'] = {};
  let action:BossAction = order[0] ?? 'hold', best = -Infinity;
  let bestIndex = 0;
  const branches = order.map((candidate,index) => {
    const model = prepare(s,candidate,walls,lead);
    const outcomes = replies.map(reply => ({reply,result:rollout(s,model,reply,cover,rolloutWalls)}));
    if (plies === 2) outcomes.sort((a,b) => a.result.value-b.result.value);
    return {candidate,index,model,outcomes};
  });
  if (plies === 2) branches.sort((a,b) => b.outcomes[0].result.value-a.outcomes[0].result.value);
  for (const {candidate,index,model,outcomes} of branches) {
    const row:Record<string,number> = {};
    let worst = Infinity;
    for (const {reply,result} of outcomes) {
      let follow = 0;
      if (plies === 2 && result.player.hp > 0) {
        follow = nextValue(followState(s,model,result),profile,walls,lead,2*(worst-result.value),cull);
      }
      row[reply] = result.value+0.5*follow;
      worst = Math.min(worst,row[reply]);
      // A later candidate cannot win a tie. Unvisited entries are omitted from the table.
      if (plies === 2 && (worst < best || (worst === best && index > bestIndex))) break;
    }
    table[candidate] = row;
    if (worst > best || (worst === best && index < bestIndex)) { action = candidate; best = worst; bestIndex = index; }
  }
  return {action,aimOffset:action === 'charge' ? lead : 0,replies,table,plies};
}

interface Visits { n:number; sum:number }
interface MaxNode { s:BossSnapshot; replies:Reply[]; cover:Point|null; actions:ActionNode[] }
interface ActionNode extends Visits { model:ReturnType<typeof prepare>; replies:ReplyNode[] }
interface ReplyNode extends Visits { reply:Reply; result?:ReturnType<typeof rollout>; next?:MaxNode }

/** UCT over alternating boss (max) and reply (min) layers, to the same depth as the minimax. No RNG: ties go to list order. */
export function mctsBossAction(s:BossSnapshot, profile:Profile, budget=MCTS.rollouts):Decision {
  const walls = [...BOUNDARY,...s.walls];
  const rolloutWalls = {movement:walls,sight:s.walls};
  const lead = Math.abs(profile.strafeCW) > 0.4 ? 0.25*Math.sign(profile.strafeCW) : 0;
  const plies = s.phase2 || s.depth >= 4 ? 2 : 1;
  const expand = (state:BossSnapshot):MaxNode => {
    const {replies,cover} = repliesFor(state,profile,walls);
    return {s:state,replies,cover,actions:choices(state).map(action => ({n:0,sum:0,model:prepare(state,action,walls,lead),
      replies:replies.map(reply => ({n:0,sum:0,reply}))}))};
  };
  let used = 0, low = Infinity, high = -Infinity;
  const select = <T extends Visits>(children:T[], sign:1|-1):T => {
    const total = children.reduce((sum,child) => sum+child.n,0), c = 1.4*(high > low ? high-low : 1);
    const score = (child:T) => child.n ? sign*child.sum/child.n+c*Math.sqrt(Math.log(total)/child.n) : Infinity;
    return children.reduce((best,child) => score(child) > score(best) ? child : best);
  };
  const simulate = (node:MaxNode, action:ActionNode, reply:ReplyNode) => { used++; return rollout(node.s,action.model,reply.reply,node.cover,rolloutWalls); };
  const root = expand(s);
  // A line that ends the player costs no new rollout on revisits, so iterations are bounded too.
  for (let iteration=0; root.actions.length && used < budget && iteration < 4*budget; iteration++) {
    const action = select(root.actions,1), reply = select(action.replies,-1);
    const result = reply.result ?? simulate(root,action,reply);
    if (plies === 2) reply.result = result;
    let value = result.value;
    const path:Visits[] = [action,reply];
    if (plies === 2 && result.player.hp > 0 && used < budget) {
      const next = reply.next ??= expand(followState(s,action.model,result));
      if (next.actions.length) {
        const second = select(next.actions,1), answer = select(second.replies,-1), follow = simulate(next,second,answer).value;
        value += 0.5*follow;
        path.push(second,answer);
      }
    }
    low = Math.min(low,value); high = Math.max(high,value);
    for (const node of path) { node.n++; node.sum += value; }
  }
  let chosen:ActionNode|undefined;
  for (const action of root.actions) if (!chosen || action.n > chosen.n) chosen = action;
  const action = chosen?.model.action ?? 'hold';
  const table = Object.fromEntries(root.actions.map(a => [a.model.action,
    Object.fromEntries(a.replies.filter(r => r.n).map(r => [r.reply,r.sum/r.n]))]));
  return {action,aimOffset:action === 'charge' ? lead : 0,replies:root.replies,table,plies};
}
