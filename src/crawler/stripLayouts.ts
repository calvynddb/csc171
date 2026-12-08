import { anneal, ENTRY, EXIT, HEIGHT, WIDTH, hasOpening, legalRoom } from './planner.ts';
import type { Point, Rect, RoomPlan } from './planner.ts';
import { ENEMIES } from './content.ts';
import type { Build } from './content.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { diskHit, lineOfSight } from './geometry.ts';
import { STRIP_GATE_GAP, STRIP_WALL } from './strip.ts';
import type { RoomTheme } from './rooms.ts';

const settings = STRIP_SETTINGS.layout;
const landingRadius = Math.max(...Object.values(ENEMIES).map(enemy => enemy.radius));

/**
 * One authored motif per live theme: each blocks the centre line and leaves a west and an east way round.
 * Pieces stay clear of the planner's spawn pad columns (x 120, 300, 500, 680) so they survive real encounters.
 */
const themeWalls:Record<RoomTheme,Rect[]> = {
  market:[{x:376,y:152,w:48,h:144}], // split lane
  archive:[{x:248,y:166,w:176,h:16},{x:376,y:230,w:176,h:16}], // crossover
  cistern:[{x:376,y:200,w:48,h:48},{x:208,y:136,w:32,h:32},{x:560,y:136,w:32,h:32},{x:208,y:272,w:32,h:32},{x:560,y:272,w:32,h:32}], // pillar hall
  foundry:[{x:326,y:240,w:148,h:24},{x:326,y:176,w:24,h:64},{x:450,y:176,w:24,h:64}], // U bay
  crypt:[{x:326,y:128,w:56,h:40},{x:372,y:204,w:56,h:40},{x:418,y:280,w:56,h:40}], // diagonal
  boiler:[{x:376,y:200,w:48,h:48},{x:216,y:144,w:24,h:160},{x:560,y:144,w:24,h:160}], // twin pipes
};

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

function navigation(walls:readonly Rect[],h=HEIGHT,closed?:(point:Point)=>boolean):Navigation {
  const {pitch}=settings, cols=WIDTH/pitch, rows=h/pitch;
  const solids=roomSolids(walls,h), open=new Uint8Array(cols*rows), reached=new Uint8Array(open.length), queue=new Int32Array(open.length);
  const center=(i:number):Point => ({x:(i%cols+0.5)*pitch,y:(Math.floor(i/cols)+0.5)*pitch});
  // A half-cell margin makes every cardinal connection safe for the full enemy disk.
  for (let i=0;i<open.length;i++) open[i]=!closed?.(center(i)) && pointClear(center(i),landingRadius+pitch/2,solids) ? 1 : 0;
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

/** Ways from the south gate to the north gate that stay on one side of the centre line through the middle of the room. */
export function stripRoutes(walls:readonly Rect[],h=HEIGHT):{west:boolean;east:boolean} {
  const {band}=settings.routes;
  const way=(shut:(x:number)=>boolean) =>
    navigation(walls,h,point => point.y>band && point.y<h-band && shut(point.x)).reaches(EXIT);
  return {west:way(x => x>=WIDTH/2),east:way(x => x<WIDTH/2)};
}

/** How differently the enemies see the two ways round: 0 means the choice of side does not matter. */
function routeContrast(room:RoomPlan,spawns:readonly Point[]):number {
  const seen=settings.routes.xs.map(x => {
    const points=settings.routeYs.map(y => ({x,y})).filter(point => pointClear(point,1,room.walls));
    let visible=0;
    for (const point of points) for (const spawn of spawns) if (lineOfSight(spawn,point,room.walls)) visible++;
    return visible/Math.max(1,points.length*spawns.length);
  });
  return Math.abs(seen[0]-seen[1]);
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
  let score=weights.exposure*(exposure-targetExposure)**2+weights.attackLanes*(attackLanes-targetAttackLanes)**2+weights.coverDistance*coverDistance;
  // Live themed rooms only: experiment layouts keep their original score.
  if (room.theme) score+=settings.routes.weight*(settings.routes.contrast-routeContrast(room,spawns))**2;
  return {score,exposure,attackLanes,coverDistance};
}

/** Lower is better. E and A are fractions, D is mean distance to cover capped at 128 pixels and divided by 128. */
export function measureStripLayout(room:RoomPlan):StripLayoutMeasure { return measure(room,navigation(room.walls,room.h??HEIGHT)); }

/**
 * Places the theme's motif (mirrored by seed), skipping pieces that would bury a spawn, then keeps
 * whatever planner cover still leaves both ways round. Null when no mirror keeps most of the motif.
 */
function themeRoom(room:RoomPlan,seed:number):{plan:RoomPlan;motif:number}|null {
  const points=room.waves.flatMap(wave => [...wave.spawns,...wave.altPads]);
  const open=(walls:Rect[]) => {
    const ways=stripRoutes(walls,room.h??HEIGHT);
    return ways.west && ways.east && validateStripLayout({...room,walls});
  };
  for (const mirror of seed&1 ? [true,false] : [false,true]) {
    const motif=themeWalls[room.theme!].map(wall => mirror ? {...wall,x:WIDTH-wall.x-wall.w} : wall);
    const walls=motif.filter(wall => points.every(point => pointClear(point,landingRadius,[wall])));
    if (walls.length*2<=motif.length && motif.length>1 || !walls.length || !open(walls)) continue;
    const kept=walls.length;
    // Cover that touches the motif would merge into one blob and hide its shape.
    const touches=(a:Rect,b:Rect) => a.x<b.x+b.w+16 && b.x<a.x+a.w+16 && a.y<b.y+b.h+16 && b.y<a.y+a.h+16;
    for (const cover of room.walls) if (!walls.slice(0,kept).some(piece => touches(piece,cover)) && open([...walls,cover])) walls.push(cover);
    return {plan:{...room,walls},motif:kept};
  }
  return null;
}

/**
 * Takes an already valid authored planner room. Deterministic hill climbing reuses
 * the planner's streams. The original room is the fallback when no valid improvement is found.
 */
export function generateStripLayout(room:RoomPlan, seed:number, build:Build, search=true):RoomPlan {
  const placed=room.theme ? themeRoom(room,seed) : null;
  if (room.theme && !placed) return room;
  const themed=placed?.plan??room;
  const signature=(wall:Rect) => `${wall.x},${wall.y},${wall.w},${wall.h}`;
  const required=placed ? themed.walls.slice(0,placed.motif).map(signature) : [];
  const opening=hasOpening(room,build.weapon);
  const evaluate=(candidate:RoomPlan):number|null => {
    const ground=navigation(candidate.walls,candidate.h??HEIGHT);
    if (!required.every(wall=>candidate.walls.some(candidateWall=>signature(candidateWall)===wall)) ||
        !hardRules(candidate,ground,[]) || (opening && !hasOpening(candidate,build.weapon))) return null;
    if (room.theme) { const ways=stripRoutes(candidate.walls,candidate.h??HEIGHT); if (!ways.west || !ways.east) return null; }
    return measure(candidate,ground).score;
  };
  if (evaluate(themed)===null) return room;
  if (!search) return themed;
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
  const result=anneal(themed,evaluate,propose,seed,settings.proposals,1e-12,1e-12);
  return result.best===themed || legalRoom(result.best,build) || (room.theme!==undefined && hardRules(result.best,navigation(result.best.walls,result.best.h??HEIGHT),[]))
    ? result.best : room;
}
