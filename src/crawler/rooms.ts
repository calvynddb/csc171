import type { Rect, RoomPlan, Trap } from './planner.ts';
import { makeRng } from './planner.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import { DT, PLAYER_RADIUS } from './simulation.ts';
import { validateStripLayout } from './stripLayouts.ts';

export type RoomTheme = 'market'|'archive'|'cistern'|'foundry'|'crypt'|'boiler';
const THEMES:RoomTheme[]=['market','archive','cistern','foundry','crypt','boiler'];

export function roomTheme(seed:number,index:number):RoomTheme {
  const themeRng=makeRng(seed^index,'room-dress');
  return THEMES[Math.floor(themeRng()*THEMES.length)];
}

/** Inserts an empty middle band after planning; invalid stretched layouts retain the authored room. */
export function stretchRoom(plan:RoomPlan,h:number):RoomPlan {
  if (h===HEIGHT) return plan;
  const shift=<T extends {y:number}>(point:T):T => ({...point,y:point.y+(point.y>=HEIGHT/2 ? h-HEIGHT : 0)});
  const stretched={...plan,h,walls:plan.walls.map(shift),waves:plan.waves.map(wave => ({...wave,
    spawns:wave.spawns.map(shift),altPads:wave.altPads.map(shift)}))};
  return validateStripLayout(stretched) ? stretched : plan;
}

function landmark(index:number):boolean {
  const {bossEvery,fightsPerShrine}=STRIP_SETTINGS.rooms, passed=index+1;
  return passed%bossEvery===0 || (passed-Math.floor(passed/bossEvery))%(fightsPerShrine+1)===0;
}

/** Gives live strip fight rooms deterministic visual dressing without changing their layout. */
export function dressRoom(plan:RoomPlan,index:number,seed:number,themed=false):RoomPlan {
  if(index<2 || landmark(index)) return plan;
  const theme=plan.theme??roomTheme(seed,index);
  const quirkRng=makeRng(seed^index,'room-quirk');
  const trapRng=makeRng(seed^index,'room-traps');
  const traps:Trap[]=[];
  let quirk:RoomPlan['quirk'];
  if (quirkRng()<STRIP_SETTINGS.traps.quirkChance) {
    const quirks=['dark','lowTide','echo'] as const;
    quirk=quirks[Math.floor(quirkRng()*quirks.length)];
  }
  if (themed) {
    const placed=placeThemedTraps(plan,theme,index,seed);
    return {...plan,theme,...(quirk ? {quirk} : {}),...(placed.length ? {traps:placed} : {})};
  }
  const placement=STRIP_SETTINGS.traps,count=placement.count.min+Math.floor(trapRng()*(placement.count.max-placement.count.min+1));
  const h=plan.h??HEIGHT;
  const reserved=[{x:400,y:386+h-HEIGHT},{x:400,y:42},... [0,h].flatMap(y=>[352,400,448].map(x=>({x,y}))),
    ...plan.waves.flatMap(wave=>[...wave.spawns,...wave.altPads])];
  for (let n=0;n<count;n++) {
    for (let attempt=0;attempt<placement.retries;attempt++) {
      const kinds=['spikes','steam','jet','clapper','crumble'] as const,kind=kinds[Math.floor(trapRng()*kinds.length)];
      const side=trapRng()<0.5?'west':'east',clapperPad=kind==='clapper'?placement.clapper.pads[Math.floor(trapRng()*placement.clapper.pads.length)]:undefined;
      const randomX=kind==='jet' ? (side==='west'?placement.edgeMargin/2:WIDTH-placement.edgeMargin/2) : placement.edgeMargin+Math.floor(trapRng()*(WIDTH-placement.edgeMargin*2));
      const x=clapperPad?.x??randomX;
      const y=clapperPad?.y??placement.verticalMargin+Math.floor(trapRng()*(h-placement.verticalMargin*2));
      const phase=kind==='clapper' ? trapRng()*Math.PI*2 : kind==='crumble' ? 0 : Math.floor(trapRng()*STRIP_SETTINGS.traps[kind].period/DT);
      const trap:Trap=kind==='jet' ? {kind,x,y,side,phase} : {kind,x,y,phase};
      const bounds=trapBounds(trap);
      const jambs=[{x:-40,y:-40,w:64,h:h+80},{x:WIDTH-24,y:-40,w:64,h:h+80},
        {x:-40,y:-40,w:392,h:64},{x:448,y:-40,w:392,h:64},
        {x:-40,y:h-24,w:392,h:64},{x:448,y:h-24,w:392,h:64}];
      const overlapsWall=[...plan.walls,...jambs].some(wall=>trapOverlapsWall(trap,bounds,wall));
      const clear=reserved.every(point=>trap.kind==='clapper'?
        Math.hypot(point.x-trap.x,point.y-trap.y)>=placement.clapper.arm+placement.clapper.width/2+PLAYER_RADIUS+placement.clearance:
        pointRectDistance(point,bounds)>=placement.clearance) &&
        traps.every(other=>{const b=trapBounds(other);return bounds.x+bounds.w/2 < b.x-placement.clearance || bounds.x+bounds.w/2 > b.x+b.w+placement.clearance || bounds.y+bounds.h/2 < b.y-placement.clearance || bounds.y+bounds.h/2 > b.y+b.h+placement.clearance;});
      if (!overlapsWall && clear) { traps.push(trap); break; }
    }
  }
  return {...plan,theme,...(quirk ? {quirk} : {}),...(traps.length ? {traps} : {})};
}

/** Theme props have different jobs; the ordered palette doubles as the fallback order. */
export const THEME_TRAPS:Record<RoomTheme,readonly Trap['kind'][]>={
  market:['crumble','spikes','jet'],
  archive:['spikes','clapper'],
  cistern:['jet','crumble'],
  foundry:['steam','clapper','spikes'],
  crypt:['clapper','spikes','crumble'],
  boiler:['steam','jet'],
};

function spacing(a:Rect,b:Rect):number {
  return Math.hypot(Math.max(a.x-b.x-b.w,b.x-a.x-a.w,0),Math.max(a.y-b.y-b.h,b.y-a.y-a.h,0));
}

/** Treat complete attack footprints as closed even between activations. */
export function hasDryTrapRoute(plan:RoomPlan,traps:readonly Trap[]):boolean {
  return validateStripLayout({...plan,walls:[...plan.walls,...traps.map(trapBounds)]});
}

/** Select floor fittings around actual cover flanks/open lanes, with jet nozzles mounted on a side bank. */
export function placeThemedTraps(plan:RoomPlan,theme:RoomTheme,index:number,seed:number):Trap[] {
  const rng=makeRng(seed^index,'themed-room-traps'), h=plan.h??HEIGHT, placed:Trap[]=[];
  const count=STRIP_SETTINGS.traps.count, limit=count.min+Math.floor(rng()*(count.max-count.min+1));
  const palette=THEME_TRAPS[theme];
  const doors=[{x:400,y:42},{x:400,y:h-62},... [0,h].flatMap(y=>[352,400,448].map(x=>({x,y})))];
  const reserved=plan.waves.flatMap(wave=>[...wave.spawns,...wave.altPads]);
  const walls=[...plan.walls,{x:0,y:0,w:24,h},{x:WIDTH-24,y:0,w:24,h}];
  const phase=(kind:Trap['kind'])=>kind==='clapper'?rng()*Math.PI*2:
    kind==='crumble'?0:Math.floor(rng()*STRIP_SETTINGS.traps[kind].period/DT);
  const candidates=new Map<Trap['kind'],{trap:Trap;bounds:Rect;score:number}[]>();
  for(const kind of palette) {
    const possibilities:Trap[]=[];
    if(kind==='jet') {
      for(let y=112;y<=h-112;y+=24) for(const side of ['west','east'] as const) {
        possibilities.push({kind,x:side==='west'?32:WIDTH-32,y,phase:phase(kind),side});
      }
    } else {
      const pitch=24;
      for(let y=104;y<=h-104;y+=pitch) for(let x=104;x<=WIDTH-104;x+=pitch) {
        possibilities.push({kind,x,y,phase:phase(kind)});
      }
    }
    candidates.set(kind,possibilities.flatMap(trap=>{
      const bounds=trapBounds(trap), edge=trap.kind==='jet'?trap.side==='west'?{x:trap.x+100,y:trap.y}:{x:trap.x-100,y:trap.y}:trap;
      if(bounds.y<70 || bounds.y+bounds.h>h-70 || walls.some(wall=>trapOverlapsWall(trap,bounds,wall)) ||
         doors.some(p=>pointRectDistance(p,bounds)<72) || reserved.some(p=>pointRectDistance(p,bounds)<28)) return [];
      const flank=Math.min(156,...plan.walls.map(wall=>spacing(bounds,wall)));
      const depth=Math.abs(edge.y-h*0.53)/h;
      const lateral=Math.abs(Math.abs(edge.x-WIDTH/2)-130);
      // Cover-adjacent flanks feel designed; do not set a hazard in a center-mouth funnel or far dead pocket.
      const score=1-flank/156-depth*0.95-lateral/470+rng()*0.38;
      return [{trap,bounds,score}];
    }).sort((a,b)=>b.score-a.score));
  }
  for(let n=0;n<limit;n++) {
    const offset=n===0?(rng()<0.72?0:Math.floor(rng()*palette.length)):Math.floor(rng()*palette.length);
    const ranked=[...palette.slice(offset),...palette.slice(0,offset)].sort((a,b)=>Number(placed.some(t=>t.kind===a))-Number(placed.some(t=>t.kind===b)));
    let selected:Trap|undefined;
    for(const kind of ranked) {
      for(const {trap,bounds} of candidates.get(kind)!.slice(0,32)) {
        if(placed.some(other=>spacing(bounds,trapBounds(other))<52)) continue;
        if(!hasDryTrapRoute(plan,[...placed,trap])) continue;
        selected=trap;
        break;
      }
      if(selected) break;
    }
    if(!selected) break; // Too congested: never manufacture an unsafe placement to meet the quota.
    placed.push(selected);
  }
  return placed;
}

function pointRectDistance(point:{x:number;y:number},rect:{x:number;y:number;w:number;h:number}):number {
  const dx=Math.max(rect.x-point.x,0,point.x-rect.x-rect.w),dy=Math.max(rect.y-point.y,0,point.y-rect.y-rect.h);
  return Math.hypot(dx,dy);
}
function trapOverlapsWall(trap:Trap,bounds:{x:number;y:number;w:number;h:number},wall:{x:number;y:number;w:number;h:number}):boolean {
  if(trap.kind!=='clapper') return bounds.x<wall.x+wall.w&&bounds.x+bounds.w>wall.x&&bounds.y<wall.y+wall.h&&bounds.y+bounds.h>wall.y;
  return pointRectDistance(trap,wall)<STRIP_SETTINGS.traps.clapper.arm+STRIP_SETTINGS.traps.clapper.width/2+PLAYER_RADIUS;
}

function trapBounds(trap:Trap):{x:number;y:number;w:number;h:number} {
  if (trap.kind==='jet') {
    const x=trap.side==='west'?24+PLAYER_RADIUS:trap.x-STRIP_SETTINGS.traps.jet.length-PLAYER_RADIUS;
    const end=trap.side==='west'?trap.x+STRIP_SETTINGS.traps.jet.length+PLAYER_RADIUS:WIDTH-24-PLAYER_RADIUS;
    return {x,y:trap.y-STRIP_SETTINGS.traps.jet.width/2-PLAYER_RADIUS,w:end-x,h:STRIP_SETTINGS.traps.jet.width+2*PLAYER_RADIUS};
  }
  if (trap.kind==='steam') return {x:trap.x-STRIP_SETTINGS.traps.steam.radius-PLAYER_RADIUS,y:trap.y-STRIP_SETTINGS.traps.steam.radius-PLAYER_RADIUS,w:2*(STRIP_SETTINGS.traps.steam.radius+PLAYER_RADIUS),h:2*(STRIP_SETTINGS.traps.steam.radius+PLAYER_RADIUS)};
  if (trap.kind==='clapper') return {x:trap.x-STRIP_SETTINGS.traps.clapper.arm-STRIP_SETTINGS.traps.clapper.width/2-PLAYER_RADIUS,y:trap.y-STRIP_SETTINGS.traps.clapper.arm-STRIP_SETTINGS.traps.clapper.width/2-PLAYER_RADIUS,w:2*(STRIP_SETTINGS.traps.clapper.arm+STRIP_SETTINGS.traps.clapper.width/2+PLAYER_RADIUS),h:2*(STRIP_SETTINGS.traps.clapper.arm+STRIP_SETTINGS.traps.clapper.width/2+PLAYER_RADIUS)};
  const size=(trap.kind==='spikes'?STRIP_SETTINGS.traps.spikes.size:STRIP_SETTINGS.traps.crumble.size)+2*PLAYER_RADIUS;
  return {x:trap.x-size/2,y:trap.y-size/2,w:size,h:size};
}
