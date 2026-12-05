import { EXIT } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import type { Game, Input } from './simulation.ts';
import { RACKS, SHRINE_POINTS } from './simulation.ts';
import { SETTINGS } from './difficulty.ts';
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
  const next = waypoint(game.player,point,11,game.walls);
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
    .find(point => !collides(point,16,game.walls) && lineOfSight(point,enemy,game.walls)) ?? enemy;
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
  const point = positions.filter(point => !collides(point,16,game.walls) && !lineOfSight(point,enemy,game.walls))
    .sort((a,b) => distance(a,game.player)-distance(b,game.player)).find(() => true);
  if (!point) return attackInput(game,p);
  const sheltered = !lineOfSight(game.player,enemy,game.walls) && game.walls.some(wall => distance(game.player,{
    x:Math.max(wall.x,Math.min(game.player.x,wall.x+wall.w)),y:Math.max(wall.y,Math.min(game.player.y,wall.y+wall.h)),
  }) <= 60);
  return {...toward(game,point),aimX:enemy.x,aimY:enemy.y,fire:sheltered && (game.player.build?.weapon !== 'lance' || game.tick%48 < 46)};
}

export function dodgy(game:Game, p:BotParams=SETTINGS.bots.default):Input {
  const input = mobile(game,p);
  input.dodge = game.player.dodgeCooldown <= 0 && (game.enemies.some(enemy => enemy.phase === 'telegraph') || game.boss?.phase === 'telegraph');
  return input;
}
