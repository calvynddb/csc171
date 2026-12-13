import type { Rect } from '../planner.ts';
import { FX_PALETTE, pixelArt } from './pixelArt.ts';

export const MAP_TILE=56, MAP_ROW=44;
export const BRICK_FLIGHT_MS=560, EDGE_SPARK_MS=156;
const BUILD_LEAD_MS=12, BUILD_SWEEP_MS=900, RADIAL_JITTER_MS=10;
// Keep the final brick and its entire seam spark visible before restoring the baked map.
export const MAP_BUILD_MS=BUILD_LEAD_MS+BUILD_SWEEP_MS+RADIAL_JITTER_MS+BRICK_FLIGHT_MS+EDGE_SPARK_MS;
export type AssemblyOrigin='center'|'gate';
export interface MapBuild { since:number; origin:AssemblyOrigin }
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));

/** The first presentation of a room, independent of gate state and terrain cache eviction. */
export function createMapAssembly() {
  const rooms=new Map<number,MapBuild|null>();
  return {
    show(index:number,now:number,motion:boolean,visibleHeight:number):MapBuild|undefined {
      if(!motion) {rooms.set(index,null);return;}
      const remembered=rooms.get(index);
      if(remembered===null)return;
      const build=remembered??{since:now,origin:index===-1?'center' as const:'gate' as const};
      if(visibleHeight>=52&&!remembered) rooms.set(index,build);
      if(now-build.since<MAP_BUILD_MS)return build;
      rooms.set(index,null);
    },
    retire(first:number) {
      for(const index of rooms.keys())if(index>=0&&index<first)rooms.delete(index);
    },
  };
}
const pattern=(col:number,row:number)=>(Math.imul(col+17,37)^Math.imul(row+3,13))&31;
/** Descent is a radial build; elsewhere each course starts at the entrance, south of the room. */
export function tileBuildTime(col:number,row:number,origin:AssemblyOrigin,width:number,height:number) {
  const inset=row%2?MAP_TILE/2:0;
  const fromCenter=clamp(Math.abs((col+.5)*MAP_TILE-inset-width/2)/(width/2),0,1);
  const ripple=pattern(col,row)/31;
  if(origin==='center') {
    const vertical=clamp(Math.abs((row+.5)*MAP_ROW-height/2)/(height/2),0,1);
    const spread=(.66*Math.max(fromCenter,vertical)+.34*Math.hypot(fromCenter,vertical)/Math.SQRT2);
    return BUILD_LEAD_MS+BUILD_SWEEP_MS*spread+RADIAL_JITTER_MS*ripple*Math.min(1,spread*2);
  }
  const rows=Math.max(1,Math.ceil(height/MAP_ROW)), stride=BUILD_SWEEP_MS/rows;
  return BUILD_LEAD_MS+(rows-1-row)*stride+stride*(.56*fromCenter+.20*ripple);
}

export function assemblyEase(progress:number):number {
  const p=clamp(progress,0,1);
  // Quintic smoothstep: both velocity and acceleration settle to zero at either end.
  return p*p*p*(10+p*(-15+6*p));
}

export function brickFlight(elapsed:number,col:number,row:number) {
  const hash=pattern(col,row),side=(col+(row>>1))%2===0 ? -1 : 1;
  const p=clamp(elapsed/BRICK_FLIGHT_MS,0,1), travel=1-assemblyEase(p);
  if(p===1)return {p,x:0,y:0,scale:1,depth:3,alpha:1};
  const arc=15*Math.sin(p*Math.PI)**2;
  // The final press is a small vertical seat, not a lateral rebound.
  const seat=p>.78?2.2*Math.sin((p-.78)/.22*Math.PI)**2:0;
  return {p,x:Math.round(side*(61+hash*2.5)*travel),
    y:Math.round(-(45+(hash%9)*6)*travel-arc+seat),
    scale:1-.20*travel,depth:Math.round(3+8*travel),
    alpha:assemblyEase(p/.22)};
}
const GUIDE=['#35484e','#405254','#324047'];
const WALL_TOP='#242f36';
type Flying={x:number;y:number;w:number;h:number;elapsed:number;col:number;row:number};
type Click=Rect&{age:number;seed:number};
const JOIN_SPARK={height:6,aim:0};
/** Put the sparks on the joint that faces the assembly's already-built side. */
export function brickJoinEdge(tile:Rect,room:Rect,origin:AssemblyOrigin,seed:number) {
  const dx=(tile.x+tile.w/2-room.x-room.w/2)/room.w;
  const dy=(tile.y+tile.h/2-room.y-room.h/2)/room.h;
  const t=.3+(seed%13)/30;
  if(origin==='center'&&Math.abs(dx)>Math.abs(dy)) {
    return {x:dx>0?tile.x:tile.x+tile.w,y:tile.y+tile.h*t,angle:Math.PI/2};
  }
  return {x:tile.x+tile.w*t,y:origin==='gate'||dy<=0?tile.y+tile.h:tile.y,angle:0};
}

/** Assemble real pieces of the baked art. Settled pieces clip the normal terrain,
 * water and lighting pass; the returned painter layers flying bricks above it. */
export function clipAssemblingMap(c:CanvasRenderingContext2D,layer:HTMLCanvasElement,room:Rect,viewTop:number,
  viewHeight:number,build:MapBuild,now:number,playerY:number,playerX=room.x+room.w/2,flash=true):()=>void {
  const age=now-build.since,step=MAP_TILE;
  const from=clamp(Math.floor((viewTop-room.y)/MAP_ROW)-3,0,Math.ceil(room.h/MAP_ROW));
  const to=Math.min(Math.ceil(room.h/MAP_ROW),Math.ceil((viewTop+viewHeight-room.y)/MAP_ROW)+3);
  const blankTop=room.y+from*MAP_ROW,blankHeight=Math.max(0,Math.min(room.h,to*MAP_ROW)-from*MAP_ROW);
  const sy=layer.height/room.h,sx=layer.width/room.w;
  const activeRoom=playerY>=room.y&&playerY<room.y+room.h;
  const flying:Flying[]=[], clicks:Click[]=[];
  c.fillStyle='#121c23';c.fillRect(room.x,blankTop,room.w,blankHeight);
  c.beginPath();
  for(let row=from;row<to;row++) {
    // A half-brick offset gives the construction bonded courses instead of a grid wipe.
    const offset=row%2 ? step/2 : 0;
    for(let col=0;col*step-offset<room.w;col++) {
      const x=Math.max(0,col*step-offset),y=row*MAP_ROW;
      const w=Math.min(room.w,(col+1)*step-offset)-x,h=Math.min(MAP_ROW,room.h-y);
      const wx=room.x+x,wy=room.y+y, elapsed=age-tileBuildTime(col,row,build.origin,room.w,room.h);
      const foundation=activeRoom&&Math.abs(wy+h/2-playerY)<52&&Math.abs(wx+w/2-playerX)<98;
      if(foundation||elapsed>=BRICK_FLIGHT_MS) {
        c.rect(wx,wy,w,h);
        if(!foundation&&elapsed<BRICK_FLIGHT_MS+EDGE_SPARK_MS)
          clicks.push({x:wx,y:wy,w,h,age:elapsed-BRICK_FLIGHT_MS,seed:pattern(col,row)});
        continue;
      }
      c.globalAlpha=.5;c.fillStyle=GUIDE[(col+row*2)%3];
      c.fillRect(wx+2,wy+2,Math.max(0,w-4),1);
      c.fillRect(wx+2,wy+3,1,Math.max(0,h-5));
      if(elapsed>=0) flying.push({x,y,w,h,elapsed,col,row});
    }
  }
  c.globalAlpha=1;c.clip();
  return ()=>{
    if(!flying.length&&!clicks.length)return;
    c.save();c.beginPath();c.rect(room.x,room.y,room.w,room.h);c.clip();
    for(const tile of flying) {
      const {x,y,w,h}=tile,flight=brickFlight(tile.elapsed,tile.col,tile.row);
      const ww=Math.round(w*flight.scale),hh=Math.round(h*flight.scale);
      const wx=Math.round(room.x+x+flight.x+(w-ww)/2),wy=Math.round(room.y+y+flight.y+(h-hh)/2);
      const lift=Math.min(36,Math.max(0,-flight.y));
      c.globalAlpha=.26*flight.alpha*(1-lift/58);
      c.fillStyle='#090e13';c.fillRect(room.x+x+Math.round(flight.x*.46)+4,room.y+y+h-3,ww,4+Math.round(lift/5));
      c.globalAlpha=flight.alpha;
      c.fillStyle=WALL_TOP;c.fillRect(wx+3,wy+hh,ww-3,flight.depth);
      c.fillStyle='#354c50';c.fillRect(wx,wy+hh,ww-3,2);
      c.fillStyle='#0c171d';c.fillRect(wx+ww-3,wy+hh,3,flight.depth);
      c.drawImage(layer,x*sx,y*sy,w*sx,h*sy,wx,wy,ww,hh);
      c.globalAlpha=.53*flight.alpha;
      c.fillStyle='#c8d3b5';c.fillRect(wx,wy,ww,1);c.fillRect(wx,wy,1,hh);
    }
    for(const q of clicks) {
      const at=brickJoinEdge(q,room,build.origin,q.seed), p=clamp(q.age/EDGE_SPARK_MS,0,1);
      const vertical=at.angle!==0, trail=Math.round(2+assemblyEase(p)*7);
      c.globalAlpha=(1-assemblyEase(p))*(flash?.66:.33);
      c.fillStyle=build.origin==='center'?'#edbe77':'#9ed5bf';
      c.fillRect(Math.round(at.x)-(vertical?0:trail),Math.round(at.y)-(vertical?trail:0),
        vertical?1:trail*2+1,vertical?trail*2+1:1);
      pixelArt(c,'hitSpark',at.x,at.y,q.age/1000+.025,.25,
        build.origin==='center'?FX_PALETTE.gold:FX_PALETTE.mint,at.angle+(q.seed%2?Math.PI:0),JOIN_SPARK);
    }
    c.restore();
  };
}
