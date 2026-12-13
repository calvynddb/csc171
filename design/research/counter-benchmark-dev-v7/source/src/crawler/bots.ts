import { EXIT, HEIGHT } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import type { Game, Input } from './simulation.ts';
import { RACKS, SHRINE_POINTS } from './simulation.ts';
import { SETTINGS, STRIP_SETTINGS } from './difficulty.ts';
import { chunkIndexAt, toWorld } from './strip.ts';
import { collides, distance, lineOfSight, waypoint } from './geometry.ts';

export interface BotParams { reach:number; closeRange:number; coverCycle:number; coverOut:number }
function target(game:Game):Point|undefined {
  return [...game.enemies.filter(enemy => enemy.hp > 0),...(game.boss && game.boss.hp > 0 ? [game.boss] : [])]
    .sort((a,b) => distance(a,game.player)-distance(b,game.player))[0];
}

function goal(game:Game):Point {
  if (game.room === 'landing' && !game.player.build) return RACKS[1];
  if (game.room === 'shrine' && !game.shrineUsed) return SHRINE_POINTS[0];
  return EXIT;
}

function toward(game:Game, point:Point):Input {
  const next = waypoint(game.player,point,11,game.walls,game.arena);
  const direction = {x:next.x-game.player.x,y:next.y-game.player.y};
  return {moveX:direction.x,moveY:direction.y};
}

export function directionTo(game:Game):Input { return toward(game,goal(game)); }

export function walk(game:Game):Input {
  const point = goal(game);
  const interact = ((game.room === 'landing' && !game.player.build) || (game.room === 'shrine' && !game.shrineUsed)) && distance(game.player,point) < 50;
  return {...directionTo(game),interact};
}

export function attackInput(game:Game, p:BotParams=SETTINGS.bots.default):Input {
  const enemy = target(game);
  if (!enemy) return walk(game);
  const angle = Math.atan2(game.player.y-enemy.y,game.player.x-enemy.x);
  const point = ('kind' in enemy && 'angle' in enemy && typeof enemy.angle === 'number' && (enemy.kind === 'mirrorCrab' || enemy.kind === 'warden') ? [enemy.angle+Math.PI-angle,2.4,-2.4] : [0.9,-0.9,1.8,-1.8,Math.PI])
    .map(offset => { const reach = game.player.build?.weapon === 'mortar' ? 150 : p.reach; return {x:enemy.x+Math.cos(angle+offset)*reach,y:enemy.y+Math.sin(angle+offset)*reach}; })
    .find(point => !collides(point,16,game.walls,game.arena) && lineOfSight(point,enemy,game.walls)) ?? enemy;
  return {...toward(game,point),aimX:enemy.x,aimY:enemy.y,fire:game.player.build?.weapon !== 'lance' || game.tick%48 < 46};
}

export function mobile(game:Game, p:BotParams=SETTINGS.bots.default):Input { return target(game) ? attackInput(game,p) : walk(game); }

export function close(game:Game, p:BotParams=SETTINGS.bots.default):Input {
  const enemy = target(game);
  if (!enemy) return walk(game);
  const input = attackInput(game,p);
  input.fire = !!input.fire && distance(game.player,enemy) < p.closeRange;
  return input;
}

export function cover(game:Game, p:BotParams=SETTINGS.bots.default):Input {
  const enemy = target(game);
  if (!enemy) return walk(game);
  // Leave cover for a firing angle regularly, including weapons without a bank.
  if (game.roomTime%p.coverCycle >= p.coverCycle-p.coverOut) return attackInput(game,p);
  const positions:Point[] = [];
  for (const wall of game.walls) {
    for (const offset of [20,36,52]) {
      positions.push(
        {x:wall.x-offset,y:wall.y+wall.h/2},{x:wall.x+wall.w+offset,y:wall.y+wall.h/2},
        {x:wall.x+wall.w/2,y:wall.y-offset},{x:wall.x+wall.w/2,y:wall.y+wall.h+offset},
      );
    }
  }
  const point = positions.filter(point => !collides(point,16,game.walls,game.arena) && !lineOfSight(point,enemy,game.walls))
    .sort((a,b) => distance(a,game.player)-distance(b,game.player)).find(() => true);
  if (!point) return attackInput(game,p);
  const sheltered = !lineOfSight(game.player,enemy,game.walls) && game.walls.some(wall => distance(game.player,{
    x:Math.max(wall.x,Math.min(game.player.x,wall.x+wall.w)),y:Math.max(wall.y,Math.min(game.player.y,wall.y+wall.h)),
  }) <= 60);
  return {...toward(game,point),aimX:enemy.x,aimY:enemy.y,fire:sheltered && (game.player.build?.weapon !== 'lance' || game.tick%48 < 46)};
}

type Bot = (game:Game, params?:BotParams) => Input;
/** Walks north past anything it cannot see nearby; fights with `bot` otherwise. */
export function stripBot(bot:Bot):Bot {
  return (game,params) => {
    const p = game.player;
    if (game.liveKit && game.arena) {
      const seams=game.arena.perimeter.filter(wall => wall.x===0 && wall.h===48).map(wall => wall.y+24);
      const seam=Math.max(...seams.filter(y => y<p.y));
      const engaged=game.enemies.some(enemy => enemy.hp>0 && enemy.stun<1000 && distance(p,enemy)<=STRIP_SETTINGS.engage && lineOfSight(p,enemy,game.walls));
      return engaged ? bot(game,params) : toward(game,{x:400,y:(Number.isFinite(seam) ? seam : game.arena.bounds.y)-38});
    }
    // shortcut: bots see only solids within one chunk, because waypoint over every strip solid dominated the tick; drop once waypoint culls itself.
    const here = chunkIndexAt(p.y), top = toWorld(here+1,{x:0,y:0}).y, bottom = toWorld(here-1,{x:0,y:HEIGHT}).y;
    const walls = game.walls.filter(w => w.y < bottom && w.y+w.h > top);
    const near:Game = {...game,walls,...(game.arena ? {arena:{...game.arena,solids:walls}} : {})};
    const engaged = game.enemies.some(enemy => enemy.hp > 0 && enemy.stun < 1000 && distance(p,enemy) <= STRIP_SETTINGS.engage && lineOfSight(p,enemy,walls));
    // 80, not 40: EXIT.y-40 stops 2 px short of the seam and the bot never crosses it.
    return engaged ? bot(near,params) : toward(near,{x:400,y:toWorld(here,EXIT).y-80});
  };
}

export function dodgy(game:Game, p:BotParams=SETTINGS.bots.default):Input {
  const input = mobile(game,p);
  input.dodge = game.player.dodgeCooldown <= 0 && (game.enemies.some(enemy => enemy.phase === 'telegraph') || game.boss?.phase === 'telegraph');
  return input;
}

/** Stateful bot: starts as `mobile`, cycles habit (close, mobile, dodgy) after a room that cost more than `threshold` of max hp, then ignores the next `cooldown` rooms. */
export function makeReactive(habits:Bot[]=[close,mobile,dodgy], start:number=1, threshold:number=0.35, cooldown:number=2):Bot & {readonly habit:number} {
  let habit = start, room = -1, lastHp = -1, lost = 0, pending = false, wait = 0;
  const bot = ((game:Game,params?:BotParams):Input => {
    const liveRoom=game.liveKit && game.arena?.rooms?.find(room => room.top<game.player.y && game.player.y<=room.top+room.h);
    const index = liveRoom ? -liveRoom.top : chunkIndexAt(game.player.y,true);
    if (index !== room) {
      if (room >= 0) { if (pending) { habit = (habit+1)%habits.length; wait = cooldown; pending = false; } else if (wait > 0) wait--; }
      room = index; lost = 0;
    } else if (game.player.hp < lastHp) lost += lastHp-game.player.hp;
    lastHp = game.player.hp;
    if (wait === 0 && lost > threshold*game.player.maxHp) pending = true;
    return habits[habit](game,params);
  }) as Bot & {habit:number};
  Object.defineProperty(bot,'habit',{get:() => habit});
  return bot;
}
/** Shared instance for one-off use; its state persists across calls, so make a fresh one per run with `makeReactive()`. */
export const reactive:Bot = makeReactive();
