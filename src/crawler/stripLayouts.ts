import { anneal, ENTRY, EXIT, HEIGHT, WIDTH, hasOpening, legalRoom } from './planner.ts';
import type { Point, Rect, RoomPlan } from './planner.ts';
import { ENEMIES } from './content.ts';
import type { Build } from './content.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { diskHit, lineOfSight } from './geometry.ts';
import { STRIP_GATE_GAP, STRIP_WALL } from './strip.ts';

const settings = STRIP_SETTINGS.layout;
const landingRadius = Math.max(...Object.values(ENEMIES).map(enemy => enemy.radius));

export interface StripLayoutMeasure { score:number; exposure:number; attackLanes:number; coverDistance:number }

function pointClear(point:Point, radius:number, walls:readonly Rect[]):boolean {
  return walls.every(wall => {
    const x=Math.max(wall.x,Math.min(point.x,wall.x+wall.w)), y=Math.max(wall.y,Math.min(point.y,wall.y+wall.h));
    return (point.x-x)**2+(point.y-y)**2 >= radius*radius;
  });
}

/** Open seams use the same jambs as the strip arena. A locked gate is checked in its open state. */
function roomSolids(walls:readonly Rect[],h=HEIGHT):Rect[] {
  const gap=STRIP_GATE_GAP, edge=STRIP_WALL;
  return [
    {x:-40,y:-40,w:40+edge,h:h+80},{x:WIDTH-edge,y:-40,w:40+edge,h:h+80},
    ...[-edge,h-edge].flatMap(y => [
      {x:0,y,w:gap.left,h:edge*2},{x:gap.right,y,w:WIDTH-gap.right,h:edge*2},
    ]),
    ...walls,
  ];
}

interface Navigation { reaches:(point:Point)=>boolean }

function navigation(walls:readonly Rect[],h=HEIGHT):Navigation {
  const {pitch}=settings, cols=WIDTH/pitch, rows=h/pitch;
  const solids=roomSolids(walls,h), open=new Uint8Array(cols*rows), reached=new Uint8Array(open.length), queue=new Int32Array(open.length);
  const center=(i:number):Point => ({x:(i%cols+0.5)*pitch,y:(Math.floor(i/cols)+0.5)*pitch});
  // A half-cell margin makes every cardinal connection safe for the full enemy disk.
  for (let i=0;i<open.length;i++) open[i]=pointClear(center(i),landingRadius+pitch/2,solids) ? 1 : 0;
  const connects=(point:Point,i:number):boolean => {
    const to=center(i);
    return !solids.some(wall => diskHit(point,to.x-point.x,to.y-point.y,wall,landingRadius));
  };
  const nearby=(point:Point,accept:(index:number)=>boolean):boolean => {
    const col=Math.floor(point.x/pitch), row=Math.floor(point.y/pitch);
    for (let y=Math.max(0,row-2);y<=Math.min(rows-1,row+2);y++) for (let x=Math.max(0,col-2);x<=Math.min(cols-1,col+2);x++) {
      const i=y*cols+x;
      if (open[i] && accept(i) && connects(point,i)) return true;
    }
    return false;
  };
  let head=0,tail=0;
  nearby({...ENTRY,y:ENTRY.y+h-HEIGHT},i => { reached[i]=1; queue[tail++]=i; return true; });
  while (head<tail) {
    const i=queue[head++], col=i%cols;
    for (const next of [col>0 ? i-1 : -1,col<cols-1 ? i+1 : -1,i-cols,i+cols]) {
      if (next<0 || next>=open.length || !open[next] || reached[next]) continue;
      reached[next]=1; queue[tail++]=next;
    }
  }
  return {reaches:point => pointClear(point,landingRadius,solids) && nearby(point,i => reached[i]===1)};
}

function requiredPoints(room:RoomPlan, required:readonly Point[]):Point[] {
  const h=room.h??HEIGHT;
  const points=[{...ENTRY,y:ENTRY.y+h-HEIGHT},EXIT,{x:WIDTH/2,y:0},{x:WIDTH/2,y:h},...required];
  for (const wave of room.waves) points.push(...wave.spawns,...wave.altPads);
  return [...new Map(points.map(point => [point.x+','+point.y,point])).values()];
}

function hardRules(room:RoomPlan, ground:Navigation, required:readonly Point[]):boolean {
  return room.walls.every(wall => [wall.x,wall.y,wall.w,wall.h].every(Number.isFinite) && wall.w>0 && wall.h>0 &&
    wall.x>=STRIP_WALL && wall.x+wall.w<=WIDTH-STRIP_WALL && wall.y>=STRIP_WALL && wall.y+wall.h<=(room.h??HEIGHT)-STRIP_WALL) &&
    room.waves.every(wave => [...wave.spawns,...wave.altPads].every(point => pointClear(point,landingRadius,room.walls))) &&
    requiredPoints(room,required).every(ground.reaches);
}

/** Both open gate mouths, all spawn disks and every alternate landing pad share one navigable component. */
export function validateStripLayout(room:RoomPlan, required:readonly Point[]=[]):boolean {
  return hardRules(room,navigation(room.walls,room.h??HEIGHT),required);
}

function measure(room:RoomPlan, ground:Navigation):StripLayoutMeasure {
  const route=settings.routeYs.flatMap(y => settings.routeXs.map(x => ({x,y}))).filter(ground.reaches);
  const spawns=[...new Map(room.waves.flatMap(wave => wave.spawns).map(spawn => [spawn.x+','+spawn.y,spawn])).values()];
  let visible=0,coverDistance=0;
  for (const point of route) {
    for (const spawn of spawns) if (lineOfSight(spawn,point,room.walls)) visible++;
    let nearest:number=settings.maxCoverDistance;
    for (const wall of room.walls) {
      const x=Math.max(wall.x,Math.min(point.x,wall.x+wall.w)), y=Math.max(wall.y,Math.min(point.y,wall.y+wall.h));
      nearest=Math.min(nearest,Math.hypot(point.x-x,point.y-y));
    }
    coverDistance+=nearest/settings.maxCoverDistance;
  }
  const exposure=visible/Math.max(1,route.length*spawns.length);
  const attackLanes=settings.laneXs.filter(x => {
    const north={x,y:settings.laneNorth}, south={x,y:settings.laneSouth};
    return pointClear(north,1,room.walls) && pointClear(south,1,room.walls) && lineOfSight(north,south,room.walls);
  }).length/settings.laneXs.length;
  coverDistance/=Math.max(1,route.length);
  const {weights,targetExposure,targetAttackLanes}=settings;
  const score=weights.exposure*(exposure-targetExposure)**2+weights.attackLanes*(attackLanes-targetAttackLanes)**2+weights.coverDistance*coverDistance;
  return {score,exposure,attackLanes,coverDistance};
}

/** Lower is better. E and A are fractions, D is mean distance to cover capped at 128 pixels and divided by 128. */
export function measureStripLayout(room:RoomPlan):StripLayoutMeasure { return measure(room,navigation(room.walls,room.h??HEIGHT)); }

/**
 * Takes an already valid authored planner room. Deterministic hill climbing reuses
 * the planner's streams. The original room is the fallback when no valid improvement is found.
 */
export function generateStripLayout(room:RoomPlan, seed:number, build:Build):RoomPlan {
  const opening=hasOpening(room,build.weapon);
  const evaluate=(candidate:RoomPlan):number|null => {
    const ground=navigation(candidate.walls,candidate.h??HEIGHT);
    if (!hardRules(candidate,ground,[]) || (opening && !hasOpening(candidate,build.weapon))) return null;
    return measure(candidate,ground).score;
  };
  if (evaluate(room)===null) return room;
  const propose=(current:RoomPlan,rng:()=>number):RoomPlan => {
    const walls=current.walls.map(wall => ({...wall})), pick=(length:number) => Math.floor(rng()*length);
    const move=pick(6), step=(rng()<0.5 ? -1 : 1)*settings.placementStep;
    if (move===4 && walls.length<settings.maxWalls) {
      walls.push({x:48+16*pick(41),y:48+16*pick(19),w:32+16*pick(3),h:32+16*pick(3)});
    } else if (move===5 && walls.length>1) walls.splice(pick(walls.length),1);
    else if (walls.length) {
      const wall=walls[pick(walls.length)];
      if (move%4===0) wall.x+=step;
      else if (move%4===1) wall.y+=step;
      else if (move%4===2) wall.w=Math.max(16,Math.min(160,wall.w+step));
      else wall.h=Math.max(16,Math.min(160,wall.h+step));
    }
    return {...current,walls};
  };
  const result=anneal(room,evaluate,propose,seed,settings.proposals,1e-12,1e-12);
  return result.best===room || legalRoom(result.best,build) ? result.best : room;
}
