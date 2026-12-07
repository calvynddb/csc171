import type { RoomPlan, Trap } from './planner.ts';
import { makeRng } from './planner.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import { DT, PLAYER_RADIUS } from './simulation.ts';
import { validateStripLayout } from './stripLayouts.ts';

export type RoomTheme = 'market'|'archive'|'cistern'|'foundry'|'crypt'|'boiler';
const THEMES:RoomTheme[]=['market','archive','cistern','foundry','crypt','boiler'];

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
export function dressRoom(plan:RoomPlan,index:number,seed:number):RoomPlan {
  if(index<2 || landmark(index)) return plan;
  const themeRng=makeRng(seed^index,'room-dress');
  const theme=THEMES[Math.floor(themeRng()*THEMES.length)];
  const quirkRng=makeRng(seed^index,'room-quirk');
  const trapRng=makeRng(seed^index,'room-traps');
  const traps:Trap[]=[];
  let quirk:RoomPlan['quirk'];
  if (quirkRng()<STRIP_SETTINGS.traps.quirkChance) {
    const quirks=['dark','lowTide','echo'] as const;
    quirk=quirks[Math.floor(quirkRng()*quirks.length)];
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
