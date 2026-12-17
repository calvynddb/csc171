import type {Rect} from './planner.ts';
import {deck,water,masonry,rise} from './roomArt13.ts';
import {bundledArt,art13,art11,art10Image,art10RoomRole,paintArt10RoomObject,paintArt10RoomTile} from './art10.ts';
import type {StripTheme} from './art.ts';
import {paintRoomPatina,paintRoomSetpieces,roomSetLayout} from './roomSetpieces.ts';
import type {LayoutContext} from './roomSetpieces.ts';

type Ink=CanvasRenderingContext2D;
type RoomArt=StripTheme|'descent'|'shrine'|'bell';
interface Material {ground:string; edge:string; dark:string; mid:string; top:string; trim:string; lamp:string; }
const material:Record<RoomArt,Material>={
  market:{ground:'#51463e',edge:'#2b2326',dark:'#3a292a',mid:'#654437',top:'#92604b',trim:'#ae8563',lamp:'#f5bd7a'},
  archive:{ground:'#494551',edge:'#282435',dark:'#342638',mid:'#523a48',top:'#766074',trim:'#a28c9b',lamp:'#c2baed'},
  cistern:{ground:'#39494a',edge:'#172c34',dark:'#1b3238',mid:'#38535a',top:'#648079',trim:'#88a1a0',lamp:'#83dbd0'},
  foundry:{ground:'#50413d',edge:'#2c2428',dark:'#302428',mid:'#504040',top:'#73554a',trim:'#ba8b68',lamp:'#ffae69'},
  crypt:{ground:'#414640',edge:'#222c2b',dark:'#263834',mid:'#405047',top:'#697765',trim:'#a2a68a',lamp:'#efcf9a'},
  boiler:{ground:'#414d56',edge:'#1c2c38',dark:'#263742',mid:'#405867',top:'#608190',trim:'#9eb5b9',lamp:'#afd7de'},
  descent:{ground:'#4a4743',edge:'#272932',dark:'#29313a',mid:'#4d5757',top:'#706e5f',trim:'#a08d6c',lamp:'#efbd84'},
  shrine:{ground:'#3f5650',edge:'#223439',dark:'#28423f',mid:'#426562',top:'#648c7b',trim:'#a3a589',lamp:'#a4e9c6'},
  bell:{ground:'#4b424b',edge:'#2e2934',dark:'#372d37',mid:'#59454a',top:'#7f625b',trim:'#aa8565',lamp:'#f2bb80'},
};
const box=(c:Ink,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(0,Math.round(w)),Math.max(0,Math.round(h)));};
function polygon(c:Ink,color:string|CanvasGradient,pts:number[][]) {
  c.fillStyle=color;c.beginPath();
  pts.forEach(([x,y],i)=>i?c.lineTo(Math.round(x),Math.round(y)):c.moveTo(Math.round(x),Math.round(y)));
  c.closePath();c.fill();
}
function oval(c:Ink,color:string,x:number,y:number,rx:number,ry:number){
  if(rx<=0||ry<=0)return;
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function glow(c:Ink,x:number,y:number,rx:number,ry:number,color:string,alpha:string) {
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,.08,0,0,1);
  g.addColorStop(0,color+alpha);g.addColorStop(.43,color+'17');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
const detail=(theme:RoomArt)=>theme==='descent'?'market':theme==='shrine'?'cistern':theme==='bell'?'foundry':theme;
const capHeight:Record<StripTheme,number>={market:37,archive:48,cistern:36,foundry:34,crypt:30,boiler:42};
const JAMB_RISE=16;
/** A finite upper-left key. Both materials and silhouettes keep their original footprints. */
export function depthShadowGeometry(foot:Rect,rise:number) {
  const x=foot.x,y=foot.y,r=x+foot.w,b=y+foot.h;
  const dx=Math.round(Math.min(35,Math.max(6,rise*.53))),dy=Math.round(dx*.64);
  return {dx,dy,points:[[x,y],[r,y],[r+dx,y+dy],[r+dx,b+dy],[x+dx,b+dy],[x,b]]};
}

function directionalShadow(c:Ink,foot:Rect,rise:number,opacity=.34) {
  const {dx,dy,points}=depthShadowGeometry(foot,rise);
  c.save();
  const b=foot.y+foot.h;
  const falloff=c.createLinearGradient(foot.x+foot.w*.7,b-dy*.25,foot.x+foot.w+dx,b+dy);
  falloff.addColorStop(0,`rgba(4,11,18,${opacity})`);
  falloff.addColorStop(.76,`rgba(4,11,18,${opacity*.78})`);
  falloff.addColorStop(1,`rgba(4,11,18,${opacity*.44})`);
  polygon(c,falloff,points);
  // A narrow edge pin is visibly attached to the floor instead of looking like a free-floating sprite.
  box(c,'#040c1770',foot.x+2,b-1,foot.w+1,3);
  box(c,'#040c173f',foot.x+5,b+2,Math.max(1,foot.w-2),2);
  c.restore();
}

const farWaterRate=.92,nearRailRate=1.08;
/** Only the paint layers move at different camera rates. Wall / actor geometry stays at 1.00. */
export function canalCameraOffsets(cameraY:number,motion:boolean) {
  if(!motion) return {far:0,near:0};
  return {far:Math.round(cameraY*(1-farWaterRate)),near:Math.round(cameraY*(1-nearRailRate))};
}

function parallaxCanal(c:Ink,top:number,h:number,w:number,bank:number,cameraY:number,time:number,motion:boolean) {
  const start=Math.max(top,cameraY-32),end=Math.min(top+h,cameraY+480);
  const offset=canalCameraOffsets(cameraY,motion);
  const drift=motion?Math.floor(time*9):0;
  for(const side of [-1,1]) {
    const a=side<0?24:w-bank,b=side<0?bank:w-24;
    // Keep reflections clear of static pillar faces. The near band is only the outer 8px of the channel.
    const waterX=side<0?b-17:a+4, railX=side<0?a:b-8;
    c.save();c.beginPath();c.rect(a,top,b-a,h);c.clip();
    for(let y=Math.floor((start-drift-offset.far)/31)*31;y<end+31-drift-offset.far;y+=31) {
      const i=Math.floor(y/31),n=(i%4+4)%4, yy=y+drift+offset.far;
      box(c,n===0?'#a5cebd4d':'#71a6aa3c',waterX+(n%2)*4,yy,5+n*2,n===0?2:1);
      if(n===0) box(c,'#60939833',waterX+3,yy+5,8,1);
    }
    for(let y=Math.floor((start-offset.near)/71)*71;y<end+71-offset.near;y+=71) {
      const yy=y+offset.near;
      box(c,'#060f1abf',railX,yy,8,13);box(c,'#3447576f',railX,yy,8,2);
    }
    c.restore();
  }
}

/** The gate owns its opening; jamb footprints only occupy the collision slab to either side. */
export function seamJambs(gate:Rect,width:number):Rect[] {
  const split=gate.x+gate.w;
  return [{x:0,y:gate.y,w:gate.x,h:gate.h},{x:split,y:gate.y,w:width-split,h:gate.h}];
}
export function seamJambBounds(foot:Rect):Rect {
  return {...foot,y:foot.y-JAMB_RISE,h:foot.h+JAMB_RISE};
}
/** Both banks carry a capped masonry wall. Below it, iron grilles read as barred culverts. */
export function paintSeamJamb(c:Ink,foot:Rect,theme:RoomArt,width:number,bank:number) {
  const {x,y,w,h}=seamJambBounds(foot), base=y+h;
  const m=material[theme], west=x===0, end=west?x+w:x, pier=west?end-22:end;
  const canal=west?24:width-bank, channel=bank-24;
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  box(c,m.edge,x,y,w,h);
  // Two courses of slab coping casting a continuous shadow onto the vertical face.
  box(c,m.mid,x,y+3,w,19); box(c,m.top,x,y+4,w,11);
  box(c,m.trim+'a0',x,y+4,w,2); box(c,m.trim+'70',x,y+17,w,2);
  box(c,'#141d26',x,y+21,w,4); box(c,m.mid,x,y+25,w,h-29);
  for(let row=0;row<3;row++){
    const yy=y+26+row*11;
    box(c,m.edge,x,yy+9,w,2);
    for(let xx=x-(row%2)*19;xx<x+w;xx+=43) {
      box(c,m.dark,xx,yy,2,10);
      box(c,m.top+'88',xx+3,yy+1,39,1);
      if((Math.floor(xx/19)+row)%3===0) box(c,m.top+'42',xx+17,yy+3,17,3);
    }
  }
  // Canal openings are grilles, not traversable passages; the side water runs up to their feet.
  box(c,m.top,canal+7,y+27,channel-14,h-29);
  box(c,'#071821',canal+11,y+33,channel-22,h-35);
  for(let gx=canal+15;gx<canal+channel-12;gx+=7)
    box(c,'#4f6a6e',gx,y+34,2,h-36);
  box(c,'#829e9c76',canal+12,base-9,channel-24,2);
  // End pier locks the old arch to the new stone without narrowing the opening.
  box(c,m.dark,pier,y,22,h); box(c,m.mid,pier+3,y+6,16,h-10);
  box(c,m.top,pier,y+3,22,7); box(c,m.trim+'b0',pier+2,y+4,18,2);
  for(const yy of [y+20,base-8]){box(c,m.dark,pier,yy,22,4);box(c,m.top,pier+2,yy,18,1);}
  box(c,m.lamp+'a0',pier+9,y+31,4,7);
  paintArt10RoomObject(c,detail(theme)+'.jamb',pier+11,base,22,h);
  box(c,'#080f18b0',x,base-3,w,3);
  c.restore();
}

/** Worn floor in the opening, deliberately less raised and gridded than the dividing wall. */
export function paintOpenSill(c:Ink,gate:Rect,theme:RoomArt) {
  const m=material[theme],x=gate.x+13,y=gate.y-4,w=gate.w-26,h=gate.h+8;
  box(c,'#192933',x,y,w,h);
  box(c,m.ground,x+3,y,w-6,h);
  box(c,m.trim+'4f',x+5,y+1,2,h-2);
  box(c,m.trim+'4f',x+w-7,y+1,2,h-2);
  for(const yy of [y+5,y+h-10]) {
    box(c,m.lamp+'9a',x+5,yy,3,5);
    box(c,m.lamp+'9a',x+w-8,yy,3,5);
  }
  paintArt10RoomObject(c,'shared.open',x+w/2,y+h,w,h);
}

function coverRise(wall:Rect,theme:RoomArt) {
  if((art13||bundledArt)&&theme!=='descent')return rise;
  return Math.min(capHeight[detail(theme)],Math.round(Math.min(wall.w,wall.h)*.65+14));
}
/** The floor footprint never moves. Only the visual top projects toward the back of the room. */
export function dressedCoverBounds(wall:Rect,theme:RoomArt):Rect {
  const rise=coverRise(wall,theme);
  return {...wall,y:wall.y-rise,h:wall.h+rise};
}
/** Same polygon is used for the cover paint and the behind-cover mask. */
export function traceDressedCover(p:Path2D,wall:Rect,theme:RoomArt) {
  const b=dressedCoverBounds(wall,theme),x=b.x,y=b.y,r=b.x+b.w,bottom=b.y+b.h;
  if((art13||bundledArt)&&theme!=='descent'){p.rect(x,y,b.w,b.h);return;}
  const style=detail(theme),w=b.w;
  // The outer silhouette, not just a material swap, identifies the prop at game zoom.
  const profile:Record<StripTheme,number[][]>={
    market:[[0,17],[.10,6],[.30,4],[.49,0],[.64,3],[.89,6],[1,17]],
    archive:[[0,15],[.11,15],[.11,3],[.38,3],[.38,0],[.74,0],[.74,9],[.9,9],[1,17]],
    cistern:[[0,19],[.12,9],[.25,3],[.5,0],[.75,3],[.88,9],[1,19]],
    foundry:[[0,18],[.14,9],[.34,9],[.34,0],[.67,0],[.67,9],[.86,9],[1,18]],
    crypt:[[0,20],[.50,0],[1,20]],
    boiler:[[0,19],[.10,15],[.22,7],[.39,5],[.39,0],[.60,0],[.60,5],[.78,7],[.90,15],[1,19]],
  };
  profile[style].forEach(([u,v],i)=>{
    if(i)p.lineTo(x+w*u,y+v);
    else p.moveTo(x+w*u,y+v);
  });
  p.lineTo(r,bottom);p.lineTo(x,bottom);p.closePath();
}
function dressedCover(c:Ink,wall:Rect,theme:RoomArt,i:number,dimensional=false) {
  const m=material[theme],style=detail(theme),b=dressedCoverBounds(wall,theme);
  const x=b.x,y=b.y,w=b.w,h=b.h,base=b.y+b.h;
  if(!dimensional) polygon(c,'#0a141a73',[[x+2,wall.y+3],[x+w+12,wall.y+3],[x+w+24,base+11],[x+13,base+11],[x,base]]);
  const p=new Path2D();traceDressedCover(p,wall,theme);c.save();c.clip(p);
  const revised=(art11||bundledArt)&&art10Image('revision/'+style+'-cover.png');
  if(revised) {
    box(c,m.dark,x,y,w,h);
    c.imageSmoothingEnabled=false;
    c.drawImage(revised,x,y,w,h);
    c.restore();return;
  }
  if(paintArt10RoomObject(c,style+'.cover',x+w/2,base,w,h)) {c.restore();return;}
  box(c,m.dark,x,y,w,h);
  box(c,m.mid,x+1,y+9,w-2,h-15);
  box(c,m.top,x+1,y+1,w-2,10);
  box(c,m.trim+'a0',x+3,y+2,w-6,1);
  const ledge=base-Math.min(15,Math.max(9,wall.h*.38));
  box(c,m.dark,x,ledge,w,base-ledge);
  box(c,'#090d126e',x,base-3,w,3);
  const count=Math.max(1,Math.floor((w+8)/38)), span=w/count;
  for(let j=0;j<count;j++){
    const left=x+j*span,mid=left+span/2;
    if(style==='market'){
      // Canvas awnings over salt crates and fish counters.
      const cloth=[m.top,'#765d4f','#6b4d49'][(j+i)%3];
      polygon(c,cloth,[[left-1,y+4],[left+span+1,y+4],[left+span+3,y+23],[left-3,y+23]]);
      box(c,m.trim+'80',left+3,y+6,span*.42,14);box(c,'#352a29',left,y+23,span,3);
      box(c,'#b68f64',left+2,ledge-2,span-5,3);
      for(let n=0;n<3;n++)box(c,'#79543b',left+4,ledge+2+n*4,span-9,2);
    } else if(style==='archive'){
      // Two rows of folios with deep shadow between the shelves.
      for(const shelf of [y+13,ledge-12]){
        box(c,'#261d2b',left+3,shelf,span-4,10);
        for(let n=0;n<4;n++) {const xx=left+5+n*(span-10)/4;
          box(c,['#786580','#917266','#64747a','#635057'][(n+j+i)%4],xx,shelf+1+(n%2)*2,Math.max(2,span/7),8-n%2*2);}
        box(c,m.trim+'98',left+2,shelf+9,span-3,2);
      }
      box(c,m.dark,left,y+8,3,h-13);
    } else if(style==='cistern'){
      // Valve plinths: a copper wheel sunk into the raised stone.
      box(c,'#274647',left+5,y+13,span-10,Math.max(8,ledge-y-17));
      const r=Math.min(12,span*.28);oval(c,m.dark,mid,y+23,r+2,r+2);oval(c,'#9c8055',mid,y+23,r,r);oval(c,'#344749',mid,y+23,r-3,r-3);
      box(c,'#b49b69',mid-r+2,y+22,2*r-4,2);box(c,'#b49b69',mid-1,y+23-r+2,2,r*2-4);
      box(c,'#85a9a278',left+5,ledge-2,span-9,2);
    } else if(style==='foundry'){
      polygon(c,'#2d2730',[[left+1,y+12],[left+span-2,y+12],[left+span-6,ledge],[left+6,ledge]]);
      oval(c,'#946954',mid,y+19,span*.36,6);oval(c,'#402b2b',mid,y+19,span*.27,4);
      box(c,'#d98c5c',mid-span*.18,y+20,span*.36,2);
      box(c,'#ad775b',left+5,ledge-4,span-11,1);box(c,'#322c2c',left,ledge,3,base-ledge);
    } else if(style==='crypt'){
      polygon(c,m.trim+'99',[[left+3,y+12],[mid,y+7],[left+span-3,y+12],[left+span-5,ledge-2],[left+5,ledge-2]]);
      polygon(c,'#3e514b',[[left+7,y+15],[mid,y+10],[left+span-7,y+15],[left+span-8,ledge-5],[left+8,ledge-5]]);
      box(c,'#98a58c84',mid-1,y+19,2,12);box(c,'#98a58c84',mid-5,y+23,10,2);
      box(c,m.top,left+3,ledge,span-6,3);
    } else {
      const r=Math.min(13,span*.31);
      box(c,'#263a47',mid-r,y+15,r*2,ledge-y-13);oval(c,m.top,mid,y+15,r,6);
      box(c,m.trim+'85',mid-r+3,y+18,3,Math.max(0,ledge-y-19));oval(c,'#273941',mid,y+17,r-4,3);
      box(c,'#9e8a66',mid-2,y+14,4,3);box(c,m.top,left+2,ledge,span-4,2);
    }
  }
  box(c,m.trim+'b0',x+1,base-5,w-2,1);
  if(dimensional) {
    const key=c.createLinearGradient(x,y,x+w*.76,base);
    key.addColorStop(0,'#fff1c52a');key.addColorStop(.41,'#bdcfb100');key.addColorStop(1,'#06142550');
    c.fillStyle=key;c.fillRect(x,y,w,h);
    box(c,m.trim+'8c',x+2,y+15,2,Math.max(3,h-26));
  }
  c.restore();
}
function portal(c:Ink,theme:RoomArt,x:number,y:number,w:number,h:number) {
  const m=material[theme],style=detail(theme);
  box(c,m.edge,x-w/2-5,y+6,w+10,h);
  if(style==='crypt'){
    polygon(c,m.top,[[x-w/2,y+h],[x-w/2,y+h*.46],[x,y],[x+w/2,y+h*.46],[x+w/2,y+h]]);
    polygon(c,m.dark,[[x-w/2+8,y+h],[x-w/2+8,y+h*.52],[x,y+10],[x+w/2-8,y+h*.52],[x+w/2-8,y+h]]);
  } else if(style==='cistern'||style==='boiler'){
    oval(c,m.top,x,y+h*.51,w/2,h*.48); box(c,m.top,x-w/2,y+h*.5,w,h*.5);
    oval(c,m.dark,x,y+h*.54,w/2-8,h*.37);box(c,m.dark,x-w/2+8,y+h*.55,w-16,h*.45);
  } else {
    const s=style==='market'?13:style==='foundry'?17:3;
    polygon(c,m.top,[[x-w/2,y+h],[x-w/2+s,y+2],[x+w/2-s,y+2],[x+w/2,y+h]]);
    polygon(c,m.dark,[[x-w/2+8,y+h],[x-w/2+8+s,y+10],[x+w/2-8-s,y+10],[x+w/2-8,y+h]]);
  }
  if(style==='market'){
    for(let i=0;i<7;i++) box(c,i%2?'#845850':'#b38a68',x-w/2+i*w/7,y+h*.24,w/7+1,h*.27);
    box(c,'#4b3535',x-w/2,y+h*.51,w,3);
  } else if(style==='archive'){
    for(let i=0;i<5;i++) box(c,i%2?m.top:m.mid,x-w*.27+i*w*.11,y+h*.46,3,h*.43);
    box(c,m.trim+'90',x-w*.34,y+h*.76,w*.68,2);
  } else if(style==='foundry'){
    glow(c,x,y+h*.71,w*.95,h*.65,m.lamp,'46');box(c,'#d58854',x-w*.25,y+h*.79,w*.5,3);
    polygon(c,m.trim,[[x-8,y+h*.3],[x+8,y+h*.3],[x+13,y+h*.68],[x-13,y+h*.68]]);
  } else if(style==='boiler'){
    oval(c,m.trim,x,y+h*.53,w*.24,w*.24);oval(c,m.dark,x,y+h*.53,w*.17,w*.17);
    polygon(c,'#d3b88e',[[x-1,y+h*.56],[x+2,y+h*.55],[x+w*.12,y+h*.44]]);
  } else if(style==='crypt'){
    for(const dx of [-w*.24,w*.24])box(c,m.lamp,x+dx,y+h*.78,2,5);
    box(c,m.trim+'aa',x-7,y+h*.48,14,11);
  } else {
    for(let i=-2;i<=2;i++)box(c,m.top,x+i*w*.117,y+h*.52,3,h*.45);
    box(c,m.trim,x-w*.31,y+h*.93,w*.62,2);
  }
  box(c,m.edge,x-w/2-2,y+h-3,w+4,4);box(c,m.trim+'65',x-w/2,y+h-5,w,2);
}
function pillar(c:Ink,theme:RoomArt,x:number,foot:number,side:number,dimensional=false) {
  const m=material[theme],style=detail(theme),h=style==='archive'?79:style==='market'?52:65;
  const top=foot-h;
  if(!dimensional) oval(c,'#02081190',x+side*3,foot,19,7);
  box(c,m.dark,x-13,top+9,26,h-9); box(c,m.mid,x-11,top+6,18,h-11);
  box(c,m.top,x-8,top+7,dimensional?4:3,h-14);box(c,m.edge,x+7,top+3,dimensional?7:5,h-4);
  polygon(c,m.top,[[x-15,top+7],[x-10,top],[x+11,top],[x+15,top+6],[x+10,top+12],[x-13,top+12]]);
  box(c,m.trim+'a0',x-10,top+3,20,1);
  for(const yy of [top+16,foot-13,foot-5]) {box(c,m.dark,x-15,yy,30,4);box(c,m.top,x-13,yy,25,1);}
  if(style==='boiler')for(const yy of [top+27,top+42])box(c,m.trim+'80',x-12,yy,24,3);
  if(style==='crypt')for(const xx of [x-8,x,x+6]) box(c,m.trim+'45',xx,top+20,2,h-32);
  if(style==='archive')for(let yy=top+19;yy<foot-14;yy+=12)box(c,m.trim+'75',x-10,yy,13,2);
  const lampX=x-side*6,y=top+20;
  glow(c,lampX,y+5,26,38,m.lamp,'35');box(c,m.dark,lampX-4,y-2,8,10);box(c,m.lamp,lampX-2,y,4,5);
}
function inlay(c:Ink,theme:RoomArt,cx:number,cy:number) {
  const m=material[theme],style=detail(theme);
  c.save();c.translate(cx,cy);c.scale(1,.48);
  c.strokeStyle=m.trim+'3a';c.lineWidth=3;
  if(style==='archive'||style==='foundry'||style==='crypt'){
    c.strokeRect(-76,-60,152,120); c.strokeRect(-64,-48,128,96);
    if(style==='foundry')for(let i=-3;i<=3;i++)box(c,m.edge+'70',i*16-3,-47,5,94);
    else if(style==='crypt'){box(c,m.trim+'48',-3,-39,6,78);box(c,m.trim+'48',-25,-20,50,8);}
    else for(const x of [-45,-20,20,45])box(c,m.edge+'76',x,-33,3,64);
  }else{
    for(const r of [80,64,25]){c.beginPath();c.ellipse(0,0,r,r,0,0,Math.PI*2);c.stroke();}
    if(style==='market'){box(c,m.trim+'60',-43,-2,86,4);box(c,m.trim+'60',-3,-34,6,69);}
    else for(let i=0;i<(style==='cistern'?8:12);i++){
      const t=i*Math.PI*(style==='cistern'?.25:1/6);
      c.save();c.rotate(t);box(c,m.trim+'58',67,-2,9,4);c.restore();
    }
  }
  c.restore();
}
function roomComposition(c:Ink,theme:RoomArt,w:number,h:number,bank:number) {
  const m=material[theme],style=detail(theme),cx=w/2,cy=Math.round(h*.52);
  const inset=cx-bank-25;
  c.save();c.beginPath();c.rect(bank,26,w-bank*2,h-52);c.clip();
  if(style==='market'){
    // A warm worn thoroughfare bounded by the shadows of the outer stalls.
    polygon(c,'#ccb28b14',[[cx-60,37],[cx+33,37],[cx+100,h],[cx-112,h]]);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const y=84+i*h*.29;
      polygon(c,'#221b232e',[[cx+side*inset,y],[cx+side*(inset-74),y+20],[cx+side*(inset-82),y+37],[cx+side*inset,y+28]]);
    }
  }else if(style==='archive'){
    // Sidelight through shelf aisles; broad bands, not noisy litter.
    for(const side of [-1,1]){box(c,'#1e1b3040',cx+side*143-19,54,38,h-89);box(c,'#b7b9db24',cx+side*143-7,54,5,h-89);}
    polygon(c,'#b7b9db19',[[cx-86,35],[cx-59,35],[cx+22,h],[cx-31,h]]);
  }else if(style==='cistern'){
    // A shallow fan of reflected water, deliberately without a collision-like outline.
    for(let i=0;i<5;i++)oval(c,i%2?'#8ab8b116':'#24383b38',cx+24-i*8,cy+(i-2)*24,inset*.83-i*9,14+i*2);
    glow(c,cx,cy+7,inset,129,m.lamp,'2a');
  }else if(style==='foundry'){
    // A casting bed under the overhead crane; the bright heat stays mostly at the banks.
    for(const side of [-1,1]) {
      polygon(c,'#c78e651a',[[cx+side*inset,cy-87],[cx+side*inset,cy+69],[cx+side*55,cy+56],[cx+side*63,cy-56]]);
      box(c,'#23262f48',cx+side*144-13,63,26,h-106);
    }
    for(let i=0;i<7;i++)box(c,'#191e282f',cx-75+i*23,cy+39,8,27);
  }else if(style==='crypt'){
    // Paired window shafts make a quiet nave. No props sit in the lane.
    for(const side of [-1,1]) {
      polygon(c,'#c0b79b18',[[cx+side*inset,65],[cx+side*(inset-29),61],[cx+side*63,cy+68],[cx+side*109,cy+77]]);
      for(let i=0;i<3;i++)oval(c,'#1b242840',cx+side*170,109+i*h*.25,30,10);
    }
  }else{
    // A broad equipment apron under a cross-room pipe shadow.
    for(const side of [-1,1]){
      const py=cy+side*94;box(c,'#263c475b',bank+44,py,w-bank*2-88,15);
      box(c,'#a3c6cc21',bank+52,py+2,w-bank*2-104,2);
      for(let i=0;i<5;i++)box(c,'#92a9aa24',cx-135+i*66,py+7,5,6);
    }
  }
  c.restore();
}

export function paintedRoom(c:Ink,theme:RoomArt,w:number,h:number,bank:number,cover:readonly Rect[],seed:number,dimensional=false,context?:LayoutContext) {
  const plateTheme=(art11||bundledArt)&&art10RoomRole(context?.forge?'forge':theme)?.[0];
  const plate=plateTheme&&art10Image('revision/'+plateTheme+'.png');
  if(plate) {
    c.save();c.imageSmoothingEnabled=false;
    const fitted=(art13||bundledArt)&&theme!=='descent';
    if(fitted)deck(c,plate,h,bank,plateTheme==='cistern');
    else c.drawImage(plate,0,0,w,h);
    const channel=art10Image('revision/channel.png');
    if(channel&&context)for(const side of [-1,1]) {
      if(!context.forge&&theme===plateTheme&&!context.ports?.some(port=>port.side===side))continue;
      c.save();
      if(side===1){c.translate(w,0);c.scale(-1,1);}
      if(fitted)water(c,channel,h);
      else c.drawImage(channel,0,0,bank,h);
      c.restore();
    }
    if(dimensional) {
      c.beginPath();c.rect(bank,0,w-2*bank,h);c.clip();
      for(const wall of cover) directionalShadow(c,wall,coverRise(wall,theme));
    }
    c.restore();
    if(context&&(context.forge||theme!==plateTheme)) {
      const key=context.forge?'forge':theme;
      paintRoomSetpieces(c,key,w,h,bank,roomSetLayout(key,h,seed,context.ports));
    }
    if(fitted)masonry(c,cover,detail(theme),material[theme]);
    else for(const [i,wall] of cover.entries())dressedCover(c,wall,theme,i,dimensional);
    return;
  }
  const m=material[theme];
  box(c,m.edge,0,0,w,h);box(c,m.ground,bank,0,w-bank*2,h);
  // Larger patches group the play space; small joints never form competing outlines.
  for(let y=0;y<h;y+=32){
    const a=Math.abs((y*539+seed*13)|0), step=56+(a%3)*16;
    for(let x=bank+((a%5)-4)*10;x<w-bank;x+=step){
      const xx=Math.max(x,bank),ww=Math.min(x+step,w-bank)-xx;
      if(ww>8){box(c,a%3?'#20202713':'#b3bbb10c',xx+1,y+1,ww-2,30);box(c,dimensional?'#181e2712':'#181e271f',xx,y+31,ww,1);}
    }
  }
  const role=art10RoomRole(context?.forge?'forge':theme);
  const artTheme=role?.[0];
  if(artTheme)paintArt10RoomTile(c,artTheme+'.floor',bank,0,w-bank*2,h,true,.72);
  const floorShade=c.createLinearGradient(0,0,w,0);
  floorShade.addColorStop(0,'#10141b55');floorShade.addColorStop(.28,'#25232700');
  floorShade.addColorStop(.72,'#25232700');floorShade.addColorStop(1,'#10141b55');
  c.fillStyle=floorShade;c.fillRect(bank,0,w-bank*2,h);
  if(dimensional) {
    const key=c.createLinearGradient(bank+50,0,w-bank-85,h*.84);
    key.addColorStop(0,'#dad7a81c');key.addColorStop(.50,'#bed5c305');key.addColorStop(1,'#0617231f');
    c.fillStyle=key;c.fillRect(bank,0,w-bank*2,h);
  }
  roomComposition(c,theme,w,h,bank);
  const setTheme=context?.forge?"forge":theme;
  const set=context?roomSetLayout(setTheme,h,seed,context.ports):undefined;
  if(set)paintRoomPatina(c,setTheme,w,h,bank,set,cover);
  if(artTheme)paintArt10RoomTile(c,artTheme+'.inlay',w/2-56,(set?.floorY??h*.52)-42,112,84,false,.55);
  if(!set||theme==="bell"||theme==="shrine")inlay(c,theme,w/2,Math.round(h*.52));
  // Each room gets one architectural focal point. The opposite shoulder stays quiet.
  if(set) {
    const x=set.rear<0?bank+84:w-bank-84, other=w-x;
    const archTheme=context?.forge?"foundry":theme;
    const roomTones=material[archTheme];
    glow(c,x,64,147,101,roomTones.lamp,"4d");
    portal(c,archTheme,x,-14,theme==="archive"?112:92,70);
    box(c,roomTones.dark,x-51,49,102,6);box(c,roomTones.trim+"80",x-47,49,94,2);
    box(c,roomTones.edge,other-25,6,50,33);
    for(let dx=-18;dx<21;dx+=8)box(c,roomTones.top+"70",other+dx,9,3,24);
    box(c,roomTones.trim+"52",other-24,36,48,3);
  } else for(const x of [bank+69,w-bank-69]){
    glow(c,x,70,128,105,m.lamp,'43');
    portal(c,theme,x,-9,73,65);
    box(c,m.trim+'76',x-41,58,82,3);
  }
  for(const side of [-1,1]){
    const edge=side<0?bank:w-bank, l=side<0?24:edge, r=side<0?edge:w-24;
    box(c,'#091c26',l,0,r-l,h);box(c,'#132e38',l+4,0,r-l-8,h);
    box(c,'#213d45',side<0?r-9:l,0,9,h);
    if(dimensional) {
      const bankDepth=c.createLinearGradient(l,0,r,0);
      bankDepth.addColorStop(0,side<0?'#06101d7c':'#09121f55');
      bankDepth.addColorStop(.50,'#0716293c');
      bankDepth.addColorStop(1,side<0?'#09121f55':'#06101d7c');
      c.fillStyle=bankDepth;c.fillRect(l,0,r-l,h);
      box(c,'#050b1799',side<0?r-8:l,0,7,h);
    }
    if(artTheme) {
      paintArt10RoomTile(c,artTheme+'.water',l,0,r-l,h,true,.58);
      paintArt10RoomTile(c,artTheme+'.bank',side<0?r-10:l,0,10,h,true,.53);
    }
    const ledge=side<0?edge-5:edge;
    box(c,'#101e29',ledge,0,5,h);box(c,m.trim+'76',side<0?edge:edge-2,0,2,h);
    for(let yy=14;yy<h;yy+=32)box(c,'#677c7770',ledge,yy,5,1);
    // Channel pillars support the ceiling; their bases never reach the traversal plane.
    const px=side<0?47:w-47;
    for(let yy=87;yy<h-20;yy+=Math.min(210,Math.max(142,h*.40))){
      const atY=Math.round(yy);
      if(dimensional) {
        c.save();c.beginPath();c.rect(l,0,r-l,h);c.clip();
        directionalShadow(c,{x:px-13,y:atY-8,w:26,h:8},48,.39);
        c.restore();
      }
      pillar(c,theme,px,atY,side,dimensional);
      if(artTheme)paintArt10RoomTile(c,artTheme+'.sconce',px-16,atY-39,32,32,false,.85);
      glow(c,edge+side*(-15),atY+26,69,50,m.lamp,'24');
      box(c,m.trim+'45',px-4,atY+10,8,2);
    }
    box(c,'#1a2832',side<0?0:w-24,0,24,h);
  }
  if(dimensional) {
    c.save();c.beginPath();c.rect(bank,0,w-2*bank,h);c.clip();
    for(const wall of cover) directionalShadow(c,wall,coverRise(wall,theme));
    c.restore();
  }
  if(set)paintRoomSetpieces(c,setTheme,w,h,bank,set);
  for(const [i,wall] of cover.entries())dressedCover(c,wall,theme,i,dimensional);
}
/** Live water and foreground scroll at different rates, but only inside the channels. */
export function canalDepth(c:Ink,top:number,h:number,w:number,bank:number,cameraY:number,time:number,dimensional=false,motion=false) {
  if(dimensional) { parallaxCanal(c,top,h,w,bank,cameraY,time,motion); return; }
  const start=Math.max(top,cameraY-16),end=Math.min(top+h,cameraY+470);
  for(const side of [0,1]){
    const a=side?w-bank:24,b=side?w-24:bank;const centre=(a+b)/2;
    c.save();c.beginPath();c.rect(a,top,b-a,h);c.clip();
    const drift=Math.floor(time*21), layer=time>0?Math.floor(cameraY*.12):0;
    for(let base=Math.floor((start-drift)/26)*26;base<end+30-drift;base+=26){
      const i=Math.round(base/26),x=centre+(side?-16:16)+((i*29%17+17)%17)-8;
      box(c,i%4?'#5a97975a':'#a5bbae53',x,base+drift,5+(i%3+3)%3*4,i%4?1:2);
    }
    // Near lintel slats shift against the distant reflections as the camera tracks north.
    c.beginPath();c.rect(side?b-11:a,top,11,h);c.clip();
    for(let yy=Math.floor((start+layer)/60)*60;yy<end+layer+60;yy+=60)
      box(c,'#0814218f',side?b-11:a,yy-layer,11,9);
    c.restore();
  }
}
