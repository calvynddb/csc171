import { STRIP_SETTINGS } from '../difficulty.ts';
import { DT } from '../simulation.ts';
import type { Trap, TrapState } from '../traps.ts';

type V=[number,number,number];
type RGB=[number,number,number];
type Face={v:V[];material:RGB};
type Kit={stone:RGB;metal:RGB;trim:RGB};
const KITS:Record<string,Kit>={
  market:{stone:[112,83,73],metal:[88,105,104],trim:[166,116,70]},
  archive:{stone:[78,89,117],metal:[103,116,133],trim:[145,130,88]},
  cistern:{stone:[55,91,96],metal:[77,114,113],trim:[144,109,65]},
  foundry:{stone:[103,71,66],metal:[110,105,105],trim:[188,118,61]},
  crypt:{stone:[89,79,104],metal:[91,97,115],trim:[148,122,92]},
  boiler:{stone:[78,83,79],metal:[113,102,82],trim:[167,103,60]},
};
const black:RGB=[23,31,39], steel:RGB=[190,187,155];
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const shade=(rgb:RGB,k:number)=>'rgb('+rgb.map(n=>Math.max(0,Math.min(255,4*Math.round(n*k/4)))).join(',')+')';

function solid(out:Face[],bottom:V[],top:V[],material:RGB) {
  if(top.length!==bottom.length) return;
  out.push({v:top,material});
  for(let i=0;i<top.length;i++) {
    const j=(i+1)%top.length;
    out.push({v:[bottom[i],bottom[j],top[j],top[i]],material});
  }
}
function prism(out:Face[],x:number,y:number,z:number,w:number,d:number,h:number,m:RGB,bevel=0,angle=0,topScale=1) {
  const a=w/2,b=d/2,k=Math.min(bevel,a/2,b/2),ca=Math.cos(angle),sa=Math.sin(angle);
  const pts=k?[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
  const ring=(t:number,zz:number):V[]=>pts.map(([u,v])=>[x+t*(u*ca-v*sa),y+t*(u*sa+v*ca),zz]);
  solid(out,ring(1,z),ring(topScale,z+h),m);
}
function cylinder(out:Face[],x:number,y:number,z:number,r:number,h:number,m:RGB,taper=1,n=10) {
  const ring=(radius:number,zz:number):V[]=>Array.from({length:n},(_,i)=>[x+radius*Math.cos(i*2*Math.PI/n),y+radius*Math.sin(i*2*Math.PI/n),zz]);
  solid(out,ring(r,z),ring(r*taper,z+h),m);
}
const facing=(side:'west'|'east')=>side==='west'?1:-1;

function buildMesh(trap:Trap,kit:Kit,step:number,pose:number):Face[] {
  const f:Face[]=[],{stone,metal,trim}=kit;
  if(trap.kind==='spikes') {
    const s=STRIP_SETTINGS.traps.spikes.size;
    prism(f,0,0,-2,s,s,4,stone,6);
    prism(f,0,0,2,s-7,s-7,2,black,4);
    for(const side of [-1,1]) prism(f,side*20,0,4,3,31,2,trim,1);
    for(const x of [-14,0,14]) for(const y of [-14,0,14]) {
      cylinder(f,x,y,4,5,2,metal,.84,8);
      cylinder(f,x,y,6,3.1,step===2?21:step===1?5:2,step===2?steel:trim,step===2?.07:.74,5);
    }
    for(const x of [-19,19]) for(const y of [-19,19]) cylinder(f,x,y,2,2.4,3,trim,1,6);
  } else if(trap.kind==='steam') {
    cylinder(f,0,0,-2,23,5,stone,.92,12);
    cylinder(f,0,0,3,19,5,trim,.91,12);
    cylinder(f,0,0,8,15,1,black,1,12);
    for(let i=-2;i<=2;i++) prism(f,i*5,0,9,2.5,24-Math.abs(i)*4,2,metal,1);
    for(const x of [-13,13]) for(const y of [-13,13]) cylinder(f,x,y,5,2.1,4,steel,.82,6);
  } else if(trap.kind==='jet') {
    const d=facing(trap.side);
    // The feed disappears into the bank instead of leaving a nozzle floating in the canal.
    prism(f,-d*18,0,-3,36,30,4,stone,4);
    prism(f,-d*24,0,1,22,15,8,metal,3);
    for(const yoke of [-28,-16]) prism(f,d*yoke,0,2,4,20,10,trim,1);
    prism(f,-d*7,0,-1,34,35,5,stone,6);
    prism(f,-d*7,0,4,26,26,16,metal,5,.0,.8);
    prism(f,d*5,0,6,11,21,11,trim,4);
    prism(f,d*11,0,7,5,15,7,black,2);
    prism(f,d*8,0,15,10,18,3,trim,3);
    for(const y of [-5,0,5]) prism(f,d*12,y,14,4,2,2,steel,0);
    for(const y of [-12,12]) prism(f,-d*11,y,3,15,3,4,trim,1);
    for(const y of [-9,9]) cylinder(f,-d*8,y,20,2.4,2,steel,.8,6);
  } else if(trap.kind==='clapper') {
    const arm=STRIP_SETTINGS.traps.clapper.arm, a=pose*2*Math.PI/48, dx=Math.cos(a),dy=Math.sin(a);
    // The shaft stays over the actual sweep. The world-facing light is recomputed per angle.
    prism(f,0,0,-3,33,33,5,stone,6);
    cylinder(f,0,0,2,13,7,trim,.87,12);
    prism(f,dx*arm/2,dy*arm/2,8,arm,9,8,metal,2,a);
    prism(f,dx*arm/2,dy*arm/2,16,arm-20,3,2,trim,0,a);
    for(const d of [22,58,94,119]) {
      prism(f,dx*d,dy*d,6,5,14,12,trim,1,a);
      cylinder(f,dx*d,dy*d,18,2,2,steel,.8,6);
    }
    cylinder(f,dx*arm,dy*arm,5,10,17,metal,.80,10);
    cylinder(f,dx*arm,dy*arm,17,10.7,3,trim,.94,10);
    cylinder(f,dx*arm,dy*arm,22,7,2,black,.88,10);
    cylinder(f,dx*arm,dy*arm,24,4.5,2,steel,.72,8);
    for(const d of [-1,1]) prism(f,dx*arm+dy*d*7,dy*arm-dx*d*7,11,8,12,6,trim,2,a);
    cylinder(f,0,0,18,9.3,5,trim,.73,12);
    cylinder(f,0,0,23,3.5,2,steel,1,6);
  } else {
    const r=STRIP_SETTINGS.traps.crumble.size/2;
    prism(f,0,0,-13,r*2,r*2,1,black,5);
    for(const sign of [-1,1]) {
      prism(f,sign*(r-3),0,-12,6,r*2,13,stone,2);
      prism(f,0,sign*(r-3),-12,r*2-10,6,13,stone,2);
    }
    if(step<2) {
      for(let j=0;j<3;j++) for(let i=0;i<3;i++) {
        const drop=step===1&&i===j?1+(i%2)*2:0;
        const slab=stone.map((channel,k)=>Math.min(255,channel+((i+3*j)*7%17)-8+(k===0?3:0))) as RGB;
        prism(f,(i-1)*17+(j%2===1?1:0),(j-1)*17,-3-drop,16,16,6,slab,step===1?3:1,step===1?(i-j)*.12:0);
      }
    } else {
      for(let i=0;i<5;i++) prism(f,((i*23)%43)-21,((i*13)%43)-24,-11,6+i%3,7,3,i%2?stone:black,2,i*.6);
    }
  }
  return f;
}

type Plate={canvas:HTMLCanvasElement;offset:number;scale:number};
const cache=new Map<string,Plate>(), PIXEL=2;
// Orthographic 3D mesh bake: downsample before compositing so bevels, shadows and edges share the sprite grid.
function plate(trap:Trap,theme:string,step:number,pose:number):Plate {
  const key=[theme,trap.kind,trap.kind==='jet'?trap.side:'',trap.kind==='clapper'?pose:step].join('/');
  const got=cache.get(key);
  if(got){cache.delete(key);cache.set(key,got);return got;}
  const kit=KITS[theme]??KITS.cistern;
  const offset=trap.kind==='clapper'?158:46;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=offset*2/PIXEL;
  const c=canvas.getContext('2d')!;
  const faces=buildMesh(trap,kit,step,pose).map(face=>{
    const normal=cross(sub(face.v[1],face.v[0]),sub(face.v[2],face.v[0]));
    const visible=normal[1]*.5+normal[2];
    const distance=face.v.reduce((sum,p)=>sum+p[1]*.5+p[2],0)/face.v.length;
    return {face,normal,visible,distance};
  }).filter(f=>f.visible>.001).sort((a,b)=>a.distance-b.distance);
  for(const {face,normal} of faces) {
    const n=Math.hypot(...normal)||1, light=(normal[0]*-.49+normal[1]*-.38+normal[2]*.78)/n;
    c.fillStyle=shade(face.material,.71+.41*light);
    c.beginPath();
    for(const [i,[x,y,z]] of face.v.entries()) {
      const px=(offset+x)/PIXEL,py=(offset+y-z*.5)/PIXEL;
      if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.closePath(); c.fill();
  }
  const made={canvas,offset,scale:offset*2};cache.set(key,made);
  if(cache.size>120)cache.delete(cache.keys().next().value!);
  return made;
}

export function trapSwing(trap:Extract<Trap,{kind:'clapper'}>|Trap,tick:number) {
  const a=trap.phase+tick*DT*STRIP_SETTINGS.traps.clapper.speed;
  const angle=((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
  return {x:trap.x+Math.cos(angle)*STRIP_SETTINGS.traps.clapper.arm,y:trap.y+Math.sin(angle)*STRIP_SETTINGS.traps.clapper.arm,pose:Math.round(angle*48/(Math.PI*2))%48};
}
export function paintTrapFixture(c:CanvasRenderingContext2D,trap:Trap,state:TrapState,tick:number,theme:string) {
  const step=state==='active'?2:state==='warn'?1:0;
  const pose=trap.kind==='clapper'?trapSwing(trap,tick).pose:0;
  const model=plate(trap,theme,trap.kind==='spikes'||trap.kind==='crumble'?step:0,pose);
  c.save();c.imageSmoothingEnabled=false;
  // Pixelated contact silhouette beneath the fixture, independent of the animated danger area.
  c.fillStyle='#09131a7d';
  if(trap.kind!=='crumble') {
    const r=trap.kind==='jet'?17:trap.kind==='clapper'?13:23, x=Math.round(trap.x),y=Math.round(trap.y);
    c.fillRect(x-r+4,y+r-4,r*2,5);
    c.fillRect(x-r+8,y+r+1,r*2-8,3);
  }
  c.drawImage(model.canvas,Math.round(trap.x)-model.offset,Math.round(trap.y)-model.offset,model.scale,model.scale);
  c.restore();
}

export function trapZone(trap:Trap) {
  const s=STRIP_SETTINGS.traps;
  if(trap.kind==='steam') return {x:trap.x-s.steam.radius,y:trap.y-s.steam.radius,w:s.steam.radius*2,h:s.steam.radius*2};
  if(trap.kind==='jet') return {x:trap.x+(trap.side==='east'?-s.jet.length:0),y:trap.y-s.jet.width/2,w:s.jet.length,h:s.jet.width};
  const span=trap.kind==='spikes'?s.spikes.size:trap.kind==='crumble'?s.crumble.size:2*s.clapper.arm;
  return {x:trap.x-span/2,y:trap.y-span/2,w:span,h:span};
}

export function paintTrapTell(c:CanvasRenderingContext2D,trap:Trap,state:TrapState,tick:number,motion:boolean,borrowed=false) {
  if(state==='idle')return;
  const s=STRIP_SETTINGS.traps, zone=trapZone(trap),warn=state==='warn';
  const color=borrowed?'#8df4ce':warn?'#ffc178':'#ff8a6e';
  const x=Math.round(trap.x),y=Math.round(trap.y);
  c.save();
  c.strokeStyle=color;c.fillStyle=color;c.lineWidth=warn?2:1.5;
  if(trap.kind==='clapper') {
    const head=trapSwing(trap,tick);
    c.globalAlpha=.19;c.setLineDash([3,11]);c.beginPath();c.arc(x,y,s.clapper.arm,0,Math.PI*2);c.stroke();
    c.setLineDash([]);c.globalAlpha=.85;
    c.fillRect(Math.round(head.x)-7,Math.round(head.y)-1,14,2);
    c.restore();return;
  }
  c.setLineDash(warn?[7,5]:[]);
  c.globalAlpha=warn?.8:trap.kind==="jet"?.56:.75;
  if(trap.kind==='steam') {
    c.beginPath();c.arc(x,y,s.steam.radius,0,Math.PI*2);c.stroke();
  } else c.strokeRect(Math.round(zone.x),Math.round(zone.y),zone.w,zone.h);
  c.setLineDash([]);
  if(trap.kind==='jet') {
    const d=facing(trap.side);
    c.globalAlpha=warn?.24:.44;
    for(let i=0;i<9;i++) {
      const pos=9+(i*27+(motion?tick*5:0))%(s.jet.length-25);
      const yy=y+(i%3-1)*(warn?3:8);
      const width=warn?8:14+(i%3)*4;
      c.fillRect(x+d*pos-(d<0?width:0),yy,width,warn?2:4);
    }
    if(!warn) {
      c.globalAlpha=.36;c.fillStyle=borrowed?"#b2ffdd":"#ffe0a8";c.fillRect(zone.x,y-2,zone.w,4);
      c.globalAlpha=.85;c.fillRect(d>0?x:x-21,y-4,21,8);
    }
  } else if(trap.kind==='steam') {
    for(let i=0;i<13;i++) {
      const rise=(i*11+(motion?tick:0))%(warn?16:42), drift=(i*17)%31-15;
      c.globalAlpha=(1-rise/(warn?18:48))*(warn?.47:.74);
      c.fillStyle=borrowed?"#aaf3dc":i%3===0?"#f1e4c8":warn?"#ecc488":"#c2e0d8";
      c.fillRect(x+drift-(i%3),y+2-rise,3+i%4,2+i%3);
    }
  } else if(trap.kind==='crumble') {
    c.globalAlpha=.62;
    if(warn) {
      for(let i=0;i<11;i++) c.fillRect(x-24+i*4,y-13+Math.floor(i*.8)*3+(i%3)*2,5,2);
    } else for(let i=0;i<6;i++) {
      const fall=(i*11+(motion?tick*2:0))%33;
      c.globalAlpha=.48*(1-fall/36);
      c.fillRect(x-21+i*8,y-18+fall,2+i%3,3);
    }
  } else if(!warn) {
    c.globalAlpha=.8;
    for(let i=0;i<5;i++) c.fillRect(x-18+i*9,y+15+((motion?tick:0)+i*7)%6,3,2);
  } else {
    c.globalAlpha=.85;for(const d of [-1,1])c.fillRect(x-16,y+d*16,32,2);
  }
  c.restore();
}
