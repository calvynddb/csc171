import type { Point, Rect } from './planner.ts';
import type { StripTheme } from './art.ts';

export type LightingRoom=StripTheme|'descent'|'shrine'|'forge'|'bell';
export type LightingMode='atmospheric'|'clear'|'classic';
type Ink=CanvasRenderingContext2D;
type RGB=readonly [number,number,number];
export interface RoomLightInput {
  index:number; width:number; height:number; bank:number; theme:LightingRoom; walls:readonly Rect[]; dark?:boolean; gateOpen?:boolean; hearth?:Point; cover?:readonly Rect[];
}
interface LightStyle {shade:RGB; strength:number; water:RGB; left:RGB; right:RGB; bias:number; column:number}
const COLD:RGB=[72,198,222], AMBER:RGB=[254,176,89], MINT:RGB=[124,229,182], FROST:RGB=[170,218,248],
  CRIMSON:RGB=[255,102,46], PURPLE:RGB=[176,161,237], BONE:RGB=[238,211,149];
const STYLES:Record<LightingRoom,LightStyle>={
  cistern:{shade:[9,23,32],strength:.36,water:COLD,left:COLD,right:[132,190,180],bias:.14,column:65},
  foundry:{shade:[27,17,23],strength:.40,water:[167,104,83],left:AMBER,right:CRIMSON,bias:-.26,column:65},
  archive:{shade:[20,17,34],strength:.39,water:[111,129,205],left:PURPLE,right:[143,178,228],bias:.24,column:79},
  crypt:{shade:[12,22,25],strength:.42,water:[112,161,154],left:BONE,right:[189,198,148],bias:.19,column:65},
  boiler:{shade:[13,24,38],strength:.37,water:COLD,left:COLD,right:FROST,bias:-.18,column:65},
  market:{shade:[24,20,27],strength:.35,water:[103,167,170],left:AMBER,right:BONE,bias:.13,column:52},
  descent:{shade:[18,23,30],strength:.35,water:COLD,left:AMBER,right:AMBER,bias:0,column:52},
  shrine:{shade:[10,25,29],strength:.37,water:MINT,left:MINT,right:COLD,bias:.10,column:65},
  forge:{shade:[26,13,21],strength:.42,water:[101,158,165],left:AMBER,right:CRIMSON,bias:.08,column:65},
  bell:{shade:[22,16,33],strength:.41,water:[119,123,184],left:PURPLE,right:BONE,bias:-.12,column:65},
};
export const LIGHTING_THEMES=Object.keys(STYLES) as LightingRoom[];
export const LIGHT_GRID=4;
const MAX_CACHE=5;
const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const round=(n:number)=>Math.round(n/LIGHT_GRID)*LIGHT_GRID;
const rgba=(t:RGB,a:number)=>'rgba('+t[0]+','+t[1]+','+t[2]+','+a+')';
const smooth=(t:number)=>t*t*(3-2*t);
/** Segment through a rectangle; endpoints within cover do not darken the top of that cover. */
export function roomLightOccluded(ax:number,ay:number,bx:number,by:number,wall:Rect):boolean {
  const {x,y,w,h}=wall;
  if((ax>=x&&ax<=x+w&&ay>=y&&ay<=y+h)||(bx>=x&&bx<=x+w&&by>=y&&by<=y+h)) return false;
  let lo=.005,hi=.995;
  const dx=bx-ax,dy=by-ay;
  if(!dx){if(ax<x||ax>x+w)return false;}
  else {const a=(x-ax)/dx,b=(x+w-ax)/dx;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
  if(!dy){if(ay<y||ay>y+h)return false;}
  else {const a=(y-ay)/dy,b=(y+h-ay)/dy;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
  return hi>lo;
}

export interface LightFixture extends Point {groundY:number; color:RGB; power:number; kind:'sconce'|'gate'|'hearth'; side?:-1|1}
interface Source extends LightFixture {rx:number;ry:number;blocks:readonly Rect[]}
const EMPTY_WALLS:readonly Rect[]=[];
/** These anchors match the existing pixel-art pillar bulbs, or an actual gate/prop. */
export function lightFixtures(room:RoomLightInput):LightFixture[] {
  const s=STYLES[room.theme],result:LightFixture[]=[];
  const step=Math.min(210,Math.max(142,room.height*.40));
  for(const side of [-1,1] as const)for(let foot=87;foot<room.height-20;foot+=step){
    const x=side===-1?53:room.width-53, y=Math.round(foot)-s.column+20;
    result.push({x,y,groundY:y+34,color:side===-1?s.left:s.right,power:.72-side*s.bias,kind:'sconce',side});
  }
  // A closed gate cannot be a light source. Its frame is still visible in ambient light.
  if(room.gateOpen)result.push({x:room.width/2,y:9,groundY:22,color:AMBER,power:.44,kind:'gate'});
  if(room.hearth) result.push({x:room.hearth.x,y:room.hearth.y-17,groundY:room.hearth.y+6,color:room.theme==='forge'?AMBER:MINT,power:.58,kind:'hearth'});
  return result;
}
function sources(room:RoomLightInput,clear:boolean):Source[] {
  return lightFixtures(room).map(l=>{
    const rx=l.kind==='sconce'?Math.min(570,room.width*.66):l.kind==='gate'?143:172;
    const ry=l.kind==='sconce'?Math.min(243,Math.max(180,room.height*.34)):l.kind==='gate'?115:120;
    return {...l,rx,ry,blocks:clear?EMPTY_WALLS:room.walls.filter(w=>
      w.x<l.x+rx&&w.x+w.w>l.x-rx&&w.y<l.groundY+ry&&w.y+w.h>l.groundY-ry)};
  });
}
function lightAt(p:Point,l:Source):number {
  const dy=p.y-l.groundY,dx=p.x-l.x;
  if(Math.abs(dx)>=l.rx||Math.abs(dy)>=l.ry||l.kind==='gate'&&dy< -12) return 0;
  const r=(dx/l.rx)**2+(dy/l.ry)**2;
  if(r>=1)return 0;
  let light=smooth(1-r)*l.power/(1+r*.95);
  if(light>.025&&l.blocks.some(w=>roomLightOccluded(l.x,l.groundY,p.x,p.y,w))){
    const left=l.blocks.some(w=>roomLightOccluded(l.x-11,l.groundY+7,p.x,p.y,w));
    const right=l.blocks.some(w=>roomLightOccluded(l.x+11,l.groundY-7,p.x,p.y,w));
    light*=left&&right?.20:.52;
  }
  return light;
}
export interface BodyLight { x:number; y:number; strength:number; ambient:number; color:RGB }
function bodyLight(p:Point,lights:readonly Source[],dark?:boolean):BodyLight {
  // Neutral overhead fill keeps silhouettes readable under a blocked lamp. Distances
  // are softened rather than choosing a source, so crossing mid-lane never flips a shadow.
  let vx=-.15,vy=-.20,weight=.30,r=139*.30,g=162*.30,b=173*.30;
  for(const l of lights) {
    const value=lightAt(p,l);if(!value)continue;
    const dx=l.x-p.x,dy=l.groundY-p.y,range=Math.max(45,Math.hypot(dx,dy));
    vx+=dx/range*value;vy+=dy/range*value;
    r+=l.color[0]*value;g+=l.color[1]*value;b+=l.color[2]*value;weight+=value;
  }
  const k=Math.max(.45,Math.hypot(vx,vy));
  return {x:vx/k,y:vy/k,strength:clamp((weight-.30)*1.45),ambient:dark?.23:.15,color:[Math.round(r/weight),Math.round(g/weight),Math.round(b/weight)]};
}
export function sampleBodyLight(room:RoomLightInput,p:Point,clear=false):BodyLight{return bodyLight(p,sources(room,clear),room.dark);}
export function lightRoomSamples(room:RoomLightInput,points:readonly Point[],clear=false) {
  const lamps=sources(room,clear);
  return points.map(p=>lamps.reduce((sum,l)=>sum+lightAt(p,l),0));
}
export function castShadowOffset(light:BodyLight,height:number) {
  return {x:-light.x*height*.85,y:-light.y*height*.65};
}
export interface ShadowPose { x:number; y:number; travel:number; stride:number }
export interface ShadowMotion extends Point { time:number; vx:number; vy:number; phase:number }
export const SHADOW_PIXEL=2;
export function trackShadowMotion(at:Point,time:number,last?:ShadowMotion):ShadowMotion {
  const idle={x:at.x,y:at.y,time,vx:0,vy:0,phase:0};
  if(!last||time<last.time||time-last.time>.18) return idle;
  if(time===last.time) return last;
  const dx=at.x-last.x,dy=at.y-last.y;
  const dt=time-last.time, distance=Math.hypot(dx,dy);
  if(distance>Math.max(19,dt*480)) return idle; // room jump or teleport
  const blend=1-Math.exp(-dt*19), moving=distance>.045;
  return {...idle,vx:last.vx+(dx/dt-last.vx)*blend,vy:last.vy+(dy/dt-last.vy)*blend,
    phase:moving?(last.phase+distance*.14)%(2*Math.PI):last.phase};
}
export function shadowPose(motion:ShadowMotion):ShadowPose {
  const speed=Math.hypot(motion.vx,motion.vy), travel=clamp(speed/125);
  if(travel<.06) return {x:0,y:0,travel:0,stride:0};
  const norm=Math.max(1,speed), stride=Math.sin(motion.phase)*travel;
  return {x:motion.vx/norm*travel,y:motion.vy/norm*travel,travel,stride};
}
// Lay down world-grid rows of a silhouette, not a scaled antialiased polygon.
type ShadowPart=readonly [x:number,y:number,rx:number,ry:number];
function stamp(c:Ink, parts:readonly ShadowPart[], color:string) {
  const step=SHADOW_PIXEL, half=step/2;
  const ymin=Math.floor(Math.min(...parts.map(p=>p[1]-p[3]))/step)*step;
  const ymax=Math.ceil(Math.max(...parts.map(p=>p[1]+p[3]))/step)*step;
  c.fillStyle=color;c.beginPath();
  for(let y=ymin;y<ymax;y+=step) {
    // Merge overlaps before painting the row so the feet don't darken the torso twice.
    const segments:[number,number][]=[];
    for(const [x,py,rx,ry] of parts) {
      const d=(y+half-py)/ry;
      if(Math.abs(d)>=1)continue;
      const span=Math.sqrt(1-d*d)*rx;
      const left=Math.ceil((x-span-half)/step)*step, right=(Math.floor((x+span-half)/step)+1)*step;
      if(left<right) segments.push([left,right]);
    }
    segments.sort((a,b)=>a[0]-b[0]);
    let l=Infinity,r=-Infinity;
    for(const [a,b] of segments) {
      if(a>r) {
        if(r>l)c.rect(l,y,r-l,step);
        l=a; r=b;
      } else r=Math.max(r,b);
    }
    if(r>l)c.rect(l,y,r-l,step);
  }
  c.fill();
}
function makeSurface(w:number,h:number) {
  const canvas=document.createElement('canvas'); canvas.width=w;canvas.height=h;
  return canvas;
}
interface Cached {key:string;shade:HTMLCanvasElement;spill:HTMLCanvasElement;lights:Source[];floor:Path2D;dark:boolean}
function bake(room:RoomLightInput,mode:LightingMode,brightness:number,key:string):Cached {
  const w=Math.ceil(room.width/LIGHT_GRID),h=Math.ceil(room.height/LIGHT_GRID),style=STYLES[room.theme], clear=mode==='clear';
  const shade=makeSurface(w,h),spill=makeSurface(w,h),s=shade.getContext('2d')!,p=spill.getContext('2d')!;
  const a=s.createImageData(w,h),b=p.createImageData(w,h),aa=a.data,bb=b.data;
  const lights=sources(room,clear), bright=(brightness-100)/100;
  const point={x:0,y:0};
  for(let yy=0,k=0;yy<h;yy++){
    point.y=(yy+.5)*LIGHT_GRID;
    for(let xx=0;xx<w;xx++,k+=4){
      point.x=(xx+.5)*LIGHT_GRID;
      const water=point.x<room.bank||point.x>room.width-room.bank;
      const border=clamp(Math.abs(point.x-room.width*.50)/(room.width*.5));
      let sum=0,r=0,g=0,blue=0;
      for(const l of lights){
        const weight=lightAt(point,l);
        if(!weight) continue;
        sum+=weight;r+=l.color[0]*weight;g+=l.color[1]*weight;blue+=l.color[2]*weight;
      }
      // Old ambient tonality remains visible. Use quantized bands plus deterministic ordered dithering.
      const bits=(Math.imul(xx+1,0x45d9f3b)^Math.imul(yy+1,0x27d4eb2d))>>>0;
      const d=((bits^(bits>>>16))&7)*.0021;
      const intensity=Math.floor(clamp(sum)*(clear?18:13)+d*11)/(clear?18:13);
      const floor=clear?.20:style.strength;
      const nearEdge=border>.79?(clear?.035:.12)*(border-.79)/.21:0;
      const shadow=clamp(floor+nearEdge+(room.dark?(clear?.07:.13):0)+(water?.10:0)-intensity*(clear?.10:.23)-bright*.56,.065,clear?.34:.67);
      aa[k]=style.shade[0]; aa[k+1]=style.shade[1]; aa[k+2]=style.shade[2]; aa[k+3]=Math.round(shadow*255);
      if(sum>0){
        bb[k]=r/sum;bb[k+1]=g/sum;bb[k+2]=blue/sum;
        bb[k+3]=Math.round((clear?.13:.28)*intensity*(water?.75:1)*255);
      }
    }
  }
  s.putImageData(a,0,0);p.putImageData(b,0,0);
  const floor=new Path2D();floor.rect(room.bank+2,17,room.width-2*room.bank-4,room.height-29);
  for(const w of room.cover??room.walls)floor.rect(w.x-2,w.y-2,w.w+4,w.h+4);
  return {key,shade,spill,lights,floor,dark:!!room.dark};
}
export function createRoomLighting() {
  const cache=new Map<number,Cached>(), motions=new WeakMap<Point,ShadowMotion>();
  function discard(entry:Cached){entry.shade.width=entry.spill.width=0;}
  function prepare(room:RoomLightInput,mode:LightingMode,brightness:number) {
    if(mode==='classic')return;
    const key=[room.theme,room.width,room.height,room.bank,room.dark?1:0,room.gateOpen?1:0,room.hearth?.x??0,room.hearth?.y??0,mode,brightness,
      ...room.walls.flatMap(w=>[w.x,w.y,w.w,w.h])].join('/');
    let cached=cache.get(room.index);
    if(!cached||cached.key!==key) {
      if(cached)discard(cached);
      cached=bake(room,mode,brightness,key);
    }
    cache.delete(room.index);cache.set(room.index,cached);
    if(cache.size>MAX_CACHE){const old=cache.keys().next().value!;discard(cache.get(old)!);cache.delete(old);}
    return cached;
  }
  return {
    prepare,
    get cacheSize(){return cache.size;},
    motion(actor:Point,time:number) {
      const next=trackShadowMotion(actor,time,motions.get(actor));
      motions.set(actor,next);
      return shadowPose(next);
    },
    sample(index:number,top:number,at:Point):BodyLight|undefined {
      const room=cache.get(index);return room&&bodyLight({x:at.x,y:at.y-top},room.lights,room.dark);
    },
    shadow(c:Ink,index:number,top:number,at:Point,radius:number,height:number,clear=false,pose?:ShadowPose) {
      const entry=cache.get(index); if(!entry)return;
      const p={x:at.x,y:at.y-top},light=bodyLight(p,entry.lights,entry.dark);
      const off=castShadowOffset(light,height), x=p.x,y=p.y+10;
      const width=Math.max(4,radius*.74), stride=pose?.stride??0, travel=pose?.travel??0;
      // Keep the feet planted while the upper silhouette leans and counter-swings.
      const dx=off.x+(pose?.x??0)*5-(pose?.y??0)*stride*2.5;
      const dy=off.y+(pose?.y??0)*3+(pose?.x??0)*stride*2;
      const footSwing=stride*Math.min(5,width*.48);
      c.save();c.translate(0,top);c.clip(entry.floor,'evenodd');
      const ink:RGB=[3,10,19], opacity=(clear?.14:.22)+light.strength*.10;
      for(let edge=1;edge>=0;edge--) {
        const e=edge*SHADOW_PIXEL, px=width*(1+.09*stride);
        stamp(c,[
          [x+dx*.30,y+dy*.30,px*.72+Math.abs(dx)*.13+e,px*.35+Math.abs(dy)*.13+e],
          [x+dx*.61,y+dy*.61,px*.83+Math.abs(dx)*.13+e,px*.41+Math.abs(dy)*.14+e],
          [x+dx*.93,y+dy*.93,px*.48+Math.abs(dx)*.08+e,px*.31+Math.abs(dy)*.11+e],
        ],rgba(ink,opacity*(edge?.32:1)));
      }
      stamp(c,[
        [x-width*.26+footSwing,y+(pose?.y??0)*stride*2,width*.43,width*.30],
        [x+width*.26-footSwing*.5,y+travel*1.5,width*.42,width*.29],
      ],rgba(ink,clear?.26:.39));
      c.restore();
    },
    dispose(){for(const entry of cache.values())discard(entry);cache.clear();},
    paint(c:Ink,room:RoomLightInput,top:number,mode:LightingMode,brightness:number,time:number,motion:boolean) {
      const cached=prepare(room,mode,brightness);
      if(!cached)return;
      c.save();c.imageSmoothingEnabled=false;
      c.drawImage(cached.shade,0,top,room.width,room.height);
      c.globalCompositeOperation='screen';c.drawImage(cached.spill,0,top,room.width,room.height);
      c.globalCompositeOperation='source-over';
      details(c,room,top,cached.lights,time,mode==='atmospheric'&&motion);
      c.restore();
    },
  };
}
function details(c:Ink,room:RoomLightInput,top:number,lights:Source[],time:number,motion:boolean) {
  const style=STYLES[room.theme];
  for(const [i,l] of lights.entries()){
    if(l.kind==='hearth') {
      c.fillStyle=rgba(l.color,.53);c.fillRect(l.x-5,top+l.y-6,10,6);
      c.fillStyle=rgba(l.color,.94);c.fillRect(l.x-2,top+l.y-8,4,7);
      continue;
    }
    if(l.kind!=='sconce')continue;
    const x=l.x,y=top+l.y,phase=motion?Math.floor(time*5+i*2.1)%4:0;
    // Only the part of the existing sconce that emits light is overpainted.
    c.fillStyle='#111a22';c.fillRect(x-5,y-3,10,12);
    c.fillStyle='#8c7554';c.fillRect(x-4,y-2,8,1);c.fillRect(x-4,y+7,8,2);
    c.fillStyle=rgba(l.color,.88);c.fillRect(x-3,y,6,6);
    c.fillStyle=rgba(BONE,.82);c.fillRect(x-1,y,2,4+(phase===1?1:0));
    c.fillStyle='#34404a';c.fillRect(x-3,y+3,6,1);
    // Specular highlights are a broken vertical reflection below this exact lamp.
    const inner=l.side===-1?Math.min(room.bank-5,x+26):Math.max(room.width-room.bank+5,x-26);
    c.save(); c.beginPath();
    c.rect(l.side===-1?24:room.width-room.bank,top,room.bank-24,room.height);c.clip();
    for(let j=0;j<8;j++){
      const rw=6+(j*7)%17,xx=inner+(j%3-1)*7+phase-j%2,yy=top+l.groundY+j*6+phase;
      c.fillStyle=rgba(j%3?style.water:l.color,(1-j/9)*(.28+(j%3)*.05));
      c.fillRect(Math.round(xx-rw/2),Math.round(yy),rw,2);
    }
    c.restore();
  }
}
export function paintGateSpill(c:Ink,gate:Rect,open:boolean,mode:LightingMode) {
  if(mode==='classic') return;
  const x=gate.x,y=gate.y,w=gate.w,h=gate.h;
  c.save();
  if(open){
    for(let i=4;i>=0;i--){
      const a=14+i*7, reach=15+i*10;
      c.fillStyle=rgba(AMBER,.029+(4-i)*.007);
      c.beginPath(); c.moveTo(x+14,y+h-3);c.lineTo(x+w-14,y+h-3);c.lineTo(x+w+a,y+h+reach);
      c.lineTo(x-a,y+h+reach);c.closePath();c.fill();
    }
    c.fillStyle=rgba(BONE,.49);c.fillRect(x+12,y+h-2,w-24,2);
  }else{
    c.fillStyle=rgba(AMBER,.31);
    c.fillRect(x+6,y+h-3,10,3);c.fillRect(x+w-16,y+h-3,10,3);
  }
  c.restore();
}
/** Brief bounced light on the stone, below bodies and attack geometry. */
export function paintImpactSpill(c:Ink,x:number,y:number,frame:number,kind:'forge'|'impact') {
  const energy=clamp(1-frame/13),r=round(13+8*frame/13);
  if(!energy)return;
  c.save();c.globalCompositeOperation='screen';
  for(let i=2;i>=0;i--){
    const w=r+i*6; c.fillStyle=rgba(kind==='forge'?MINT:AMBER,energy*(.034+(2-i)*.016));
    c.fillRect(round(x)-w,round(y+9)-4-i,w*2,8+i*2);
  }
  c.restore();
}


