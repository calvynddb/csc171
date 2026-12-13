import { WIDTH, HEIGHT } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import type { Zone } from './combat.ts';

export const BOUNDARY: Rect[] = [
  { x: -40, y: -40, w: WIDTH + 80, h: 64 },
  { x: -40, y: HEIGHT - 24, w: WIDTH + 80, h: 64 },
  { x: -40, y: 0, w: 64, h: HEIGHT },
  { x: WIDTH - 24, y: 0, w: 64, h: HEIGHT },
];
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const unit = (x: number, y: number) => {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

/** World-space terrain. `solids` already contains the perimeter, so BOUNDARY is not added to it. */
export interface ArenaGeometry { perimeter: Rect[]; solids: Rect[]; bounds: Rect; rooms?:{top:number;h:number}[] }

export function collides(position: Point, radius: number, walls: Rect[], arena?: ArenaGeometry): boolean {
  return (arena ? arena.solids : [...BOUNDARY, ...walls]).some(wall => {
    const x = Math.max(wall.x, Math.min(position.x, wall.x + wall.w));
    const y = Math.max(wall.y, Math.min(position.y, wall.y + wall.h));
    return Math.hypot(position.x - x, position.y - y) < radius;
  });
}

export function move(position: Point, dx: number, dy: number, radius: number, walls: Rect[], arena?: ArenaGeometry): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
  for (let i = 0; i < steps; i++) {
    if (!collides({ x: position.x + dx / steps, y: position.y }, radius, walls, arena)) position.x += dx / steps;
    if (!collides({ x: position.x, y: position.y + dy / steps }, radius, walls, arena)) position.y += dy / steps;
  }
}

export interface WallHit { t: number; nx: number; ny: number }
export function wallHit(start: Point, dx: number, dy: number, wall: Rect, radius: number): WallHit | null {
  const minX = wall.x - radius, maxX = wall.x + wall.w + radius;
  const minY = wall.y - radius, maxY = wall.y + wall.h + radius;
  if (Math.abs(dx) < 1e-9 && (start.x < minX || start.x > maxX)) return null;
  if (Math.abs(dy) < 1e-9 && (start.y < minY || start.y > maxY)) return null;
  const tx1 = dx === 0 ? -Infinity : (minX - start.x) / dx;
  const tx2 = dx === 0 ? Infinity : (maxX - start.x) / dx;
  const ty1 = dy === 0 ? -Infinity : (minY - start.y) / dy;
  const ty2 = dy === 0 ? Infinity : (maxY - start.y) / dy;
  const tx = Math.min(tx1, tx2), ty = Math.min(ty1, ty2);
  const near = Math.max(tx, ty), far = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
  if (near > far || far < 0 || near < -1e-7 || near > 1) return null;
  return { t: Math.max(0, near), nx: tx >= ty - 1e-7 ? -Math.sign(dx) : 0, ny: ty >= tx - 1e-7 ? -Math.sign(dy) : 0 };
}

export function circleHit(start: Point, dx: number, dy: number, target: Point, radius: number): number | null {
  const ox = start.x - target.x, oy = start.y - target.y;
  const c = ox * ox + oy * oy - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const b = 2 * (ox * dx + oy * dy);
  const discriminant = b * b - 4 * a * c;
  if (a === 0 || discriminant < 0) return null;
  const t = (-b - Math.sqrt(discriminant)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

export function lineOfSight(a: Point, b: Point, walls: Rect[], zones: Zone[] = []): boolean {
  const dx = b.x - a.x, dy = b.y - a.y;
  return !walls.some(wall => wallHit(a, dx, dy, wall, 1)) &&
    !zones.some(zone => zone.blocksSight && zone.life > 0 && zone.armIn <= 0 &&
      (zone.w !== undefined && zone.h !== undefined
        ? wallHit(a, dx, dy, { x:zone.x-zone.w/2, y:zone.y-zone.h/2, w:zone.w, h:zone.h }, 0) !== null
        : circleHit(a, dx, dy, zone, zone.r) !== null));
}
export function turnToward(enemy: Point & { angle:number }, angle: number, rate: number): void {
  const difference = Math.atan2(Math.sin(angle - enemy.angle), Math.cos(angle - enemy.angle));
  enemy.angle += Math.max(-rate * (1/60), Math.min(rate * (1/60), difference));
}

/** Does a disk moving along (dx,dy) touch the rectangle: two widened boxes plus four corner circles. */
export function diskHit(start: Point, dx: number, dy: number, wall: Rect, radius: number): boolean {
  const { x, y, w, h } = wall;
  return wallHit(start, dx, dy, { x: x - radius, y, w: w + 2 * radius, h }, 0) !== null ||
    wallHit(start, dx, dy, { x, y: y - radius, w, h: h + 2 * radius }, 0) !== null ||
    [{ x, y }, { x: x + w, y }, { x, y: y + h }, { x: x + w, y: y + h }].some(corner => circleHit(start, dx, dy, corner, radius) !== null);
}

/** Next point to steer at: the goal when a body of this radius fits straight there, else a grid detour. */
export function waypoint(start: Point, goal: Point, radius: number, walls: Rect[], arena?: ArenaGeometry): Point {
  const pitch = 16, cols = WIDTH / pitch;
  let rows = HEIGHT / pitch, top = 0;
  if (arena) {
    walls = arena.solids;
    // Search only this chunk and the next one toward the goal. Chunk i spans y in (-448i, 448-448i].
    if (arena.rooms) {
      const rooms=arena.rooms;
      const chunk=(y:number) => {
        const index=rooms.findIndex(room => room.top<y && y<=room.top+room.h);
        return index>=0 ? index : y<=rooms.at(-1)!.top ? rooms.length-1 : 0;
      };
      const from=chunk(start.y), to=chunk(goal.y), step=Math.sign(to-from), next=Math.max(0,Math.min(rooms.length-1,from+step));
      if (Math.abs(to-from)>1) goal={x:WIDTH/2,y:step>0 ? rooms[from].top-32 : rooms[from].top+rooms[from].h+32};
      top=Math.min(rooms[from].top,rooms[next].top);
      rows=(Math.max(rooms[from].top+rooms[from].h,rooms[next].top+rooms[next].h)-top)/pitch;
    } else {
      const last = Math.round(-arena.bounds.y / HEIGHT);
      const chunk = (y: number) => Math.max(0, Math.min(last, Math.floor((HEIGHT - y) / HEIGHT)));
      const from = chunk(start.y), to = chunk(goal.y), step = Math.sign(to - from);
      if (Math.abs(to - from) > 1) goal = { x: WIDTH / 2, y: step > 0 ? -HEIGHT * from - 32 : HEIGHT - HEIGHT * from + 32 };
      top = -HEIGHT * Math.max(from, from + step);
      rows *= step ? 2 : 1;
    }
    // Only solids near the grid, start or goal can affect the result; the whole dungeon is far too slow to test per cell.
    const reach = radius + 1;
    const x0 = Math.min(0, start.x, goal.x) - reach, x1 = Math.max(WIDTH, start.x, goal.x) + reach;
    const y0 = Math.min(top, start.y, goal.y) - reach, y1 = Math.max(top + rows * pitch, start.y, goal.y) + reach;
    walls = walls.filter(w => w.x <= x1 && w.x + w.w >= x0 && w.y <= y1 && w.y + w.h >= y0);
    arena = { ...arena, solids: walls };
  }
  // Rooms keep the box sweep. It reads a start inside a box corner as clear, which stalls bodies on seam jambs.
  const hits = (wall: Rect, dx: number, dy: number) => arena ? diskHit(start, dx, dy, wall, radius) : wallHit(start, dx, dy, wall, radius) !== null;
  const fits = (to: Point) => !walls.some(wall => hits(wall, to.x - start.x, to.y - start.y));
  if (fits(goal)) return goal;
  const center = (i: number) => ({ x: (i % cols + 0.5) * pitch, y: top + (Math.floor(i / cols) + 0.5) * pitch });
  let column = Math.floor(start.x / pitch), row = Math.floor((start.y - top) / pitch);
  // A body exactly on a chunk's south edge indexes one row past the window.
  if (arena) { column = Math.max(0, Math.min(cols - 1, column)); row = Math.max(0, Math.min(rows - 1, row)); }
  const from = row * cols + column;
  const parent = new Int32Array(cols * rows).fill(-1), queue = [from];
  parent[from] = from;
  let nearest = from;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (distance(center(i), goal) < distance(center(nearest), goal)) nearest = i;
    if (distance(center(i), goal) <= pitch) break;
    for (const j of [i - 1, i + 1, i - cols, i + cols]) {
      if (j < 0 || j >= parent.length || parent[j] >= 0 || Math.abs(i % cols - j % cols) > 1 || collides(center(j), radius + 1, walls, arena)) continue;
      parent[j] = i; queue.push(j);
    }
  }
  // The furthest path cell reachable in a straight line, so bodies do not snag on corners.
  let next = nearest;
  while (next !== from && parent[next] !== from && !fits(center(next))) next = parent[next];
  return next === from ? goal : center(next);
}
