import type { Rect } from './planner.ts';
import type { StripTheme } from './art.ts';

export type SetTheme=StripTheme|'descent'|'shrine'|'bell'|'forge';
type Side=-1|1;
type Ink=CanvasRenderingContext2D;
type Spot={side:Side;y:number;length:number};
type Accent={side:Side;y:number};
export interface RoomSet {hero:Spot;accent:Spot;rear:Side;floorY:number}
export interface LayoutContext {ports?:readonly Accent[];forge?:true}

const composition:Record<SetTheme,{side:Side;y:number;length:number;rear:Side;floor:number}>={
  market:{side:-1,y:.59,length:112,rear:1,floor:.67},
  archive:{side:1,y:.35,length:113,rear:-1,floor:.49},
  cistern:{side:-1,y:.31,length:112,rear:-1,floor:.40},
  foundry:{side:1,y:.61,length:116,rear:1,floor:.68},
  crypt:{side:-1,y:.57,length:90,rear:1,floor:.55},
  boiler:{side:1,y:.28,length:108,rear:-1,floor:.46},
  descent:{side:-1,y:.49,length:100,rear:1,floor:.48},
  shrine:{side:1,y:.45,length:108,rear:-1,floor:.54},
  bell:{side:-1,y:.40,length:100,rear:1,floor:.45},
  forge:{side:1,y:.43,length:116,rear:1,floor:.61},
};
const hash=(value:number)=>(Math.imul(value^0x9e3779b9,1664525)>>>0);
const snap=(v:number)=>Math.round(v/2)*2;

/** Composition uses only the art seed. Nothing is added to the encounter plan or collider. */
export function roomSetLayout(theme:SetTheme,h:number,seed:number,ports:readonly Accent[]=[]):RoomSet {
  const t=composition[theme],v=hash(seed), flip=(v%4===0&&theme!=='descent'&&theme!=='bell')?-1:1;
  const side=(t.side*flip) as Side, ref=t.y*h+((v>>>12)%29-14);
  const inRoom=(y:number,l:number)=>snap(Math.max(50+l/2,Math.min(h-44-l/2,y)));
  const lampRise=theme==='market'||theme==='descent'?52:theme==='archive'?79:65;
  const lamps:number[]=[];
  for(let foot=87;foot<h-20;foot+=Math.min(210,Math.max(142,h*.40)))lamps.push(Math.round(foot)-lampRise+20);
  const search=(preferred:Side,y:number,length:number,hero?:Spot)=>{
    for(const side of [preferred,-preferred as Side])for(const offset of [0,32,-32,48,-48,74,-74,96,-96,150,-150,195,-195]) {
      const at=inRoom(y+offset,length);
      if(ports.some(port=>port.side===side&&Math.abs(port.y-at)<length/2+29))continue;
      if(lamps.some(lamp=>Math.abs(lamp-at)<length/2+13))continue;
      if(hero?.length&&side===hero.side&&Math.abs(hero.y-at)<(hero.length+length)/2+11)continue;
      return {side,y:at,length};
    }
    return {side:preferred,y:inRoom(y,0),length:0};
  };
  const hero=search(side,ref,t.length);
  const accent=search(-hero.side as Side,h*(1-t.y)+33,44,hero);
  return {hero,accent,rear:(t.rear*flip) as Side,floorY:snap(h*t.floor)};
}

const draw=(c:Ink,fill:string,x:number,y:number,w:number,h:number)=>{
  if(w<=0||h<=0)return;
  c.fillStyle=fill;c.fillRect(snap(x),snap(y),Math.max(1,snap(w)),Math.max(1,snap(h)));
};
const poly=(c:Ink,fill:string,pts:number[][])=>{
  c.fillStyle=fill;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(snap(x),snap(y)):c.moveTo(snap(x),snap(y)));c.closePath();c.fill();
};

function facet(c:Ink,x:number,y:number,w:number,h:number,top:string,front:string,side:string,rise=5) {
  draw(c,'#0a151b76',x+4,y+h-2,w+3,5);
  poly(c,side,[[x+w-3,y],[x+w+1,y-rise],[x+w+1,y+h-4],[x+w-3,y+h]]);
  draw(c,front,x,y,w-2,h);
  poly(c,top,[[x,y],[x+5,y-rise],[x+w+1,y-rise],[x+w-3,y]]);
}
function metal(c:Ink,x:number,y:number,w:number,h:number,color:string) {
  draw(c,'#0d1a25',x-2,y,w+4,h);
  draw(c,color,x,y,w,h);
  draw(c,'#b4beb138',x+2,y,2,h);
  draw(c,'#07172095',x+w-2,y,2,h);
}
function grate(c:Ink,x:number,y:number,w:number,h:number,color:string) {
  draw(c,'#091823',x,y,w,h);
  for(let i=3;i<w-2;i+=5)draw(c,color,x+i,y+2,2,h-4);
  draw(c,color,x,y,w,2);draw(c,color,x,y+h-2,w,2);
}
function barrel(c:Ink,x:number,y:number,size:number,at='#906546') {
  facet(c,x,y,size,size,at,'#533e36','#271e25',5);
  for(const yy of [y+3,y+size-4])draw(c,'#958378',x,yy,size,2);
  draw(c,'#af8b664d',x+3,y,2,size-2);
}
function flame(c:Ink,x:number,y:number) {
  poly(c,'#f9c27d22',[[x-9,y+3],[x-4,y-13],[x+5,y-17],[x+10,y+3],[x,y+10]]);
  draw(c,'#b2855c',x-1,y,3,6);
  draw(c,'#ffb661',x-1,y-4,3,5);draw(c,'#ffe4a4',x,y-3,1,3);
}
function paintBoat(c:Ink,y:number) {
  poly(c,'#47777a57',[[10,y+31],[25,y+45],[64,y+58],[43,y+48],[56,y+49],[21,y+34]]);
  poly(c,'#070f19b0',[[12,y-30],[34,y-61],[61,y-35],[64,y+25],[45,y+58],[19,y+44]]);
  poly(c,'#795746',[[11,y-35],[31,y-62],[54,y-38],[57,y+22],[40,y+52],[17,y+35]]);
  poly(c,'#272b32',[[17,y-32],[32,y-54],[49,y-33],[52,y+20],[39,y+45],[23,y+32]]);
  for(const yy of [-33,-11,13,33]){draw(c,'#91705b',20,y+yy,29,4);draw(c,'#b6916c',23,y+yy,23,2);}
  barrel(c,25,y+3,16); barrel(c,25,y-20,12,'#a58459');
  poly(c,'#b16858',[[17,y-38],[51,y-31],[54,y-19],[20,y-25]]);
  draw(c,'#d59a78',20,y-33,27,2);draw(c,'#ada18a88',44,y-50,13,2);
  draw(c,'#7a6a5e',55,y-47,2,21);
}
function paintStacks(c:Ink,y:number) {
  facet(c,5,y-44,59,96,'#81768a','#292636','#1a1b31',7);
  for(let shelf=0;shelf<5;shelf++) {
    const yy=y-42+shelf*18;
    draw(c,'#141827',11,yy,47,14);
    for(let k=0;k<10;k++) {
      const h=5+(k*7+shelf*3)%8,px=13+k*4;
      if((k+shelf*3)%6===0)continue;
      draw(c,['#897d98','#627481','#9b775f','#a59189'][(k+shelf)%4],px,yy+13-h,3,h);
      draw(c,'#b8a99488',px,yy+15-h,3,1);
    }
    draw(c,'#62556e',8,yy+13,50,3);
  }
  for(const x of [8,56]) {draw(c,'#786b81',x,y-46,4,95);draw(c,'#b3a4b474',x,y-38,1,78);}
  poly(c,'#72828984',[[16,y+54],[40,y+48],[52,y+57],[45,y+66],[19,y+64]]);
  draw(c,'#c1b4a1',29,y+53,13,7);draw(c,'#73656f',34,y+55,2,4);
}
function paintSpillway(c:Ink,y:number) {
  facet(c,3,y-35,62,42,'#6e9590','#385d61','#152d39',9);
  grate(c,10,y-28,47,29,'#648380');
  draw(c,'#1b313b',4,y-1,59,5);
  poly(c,'#55898380',[[10,y+1],[50,y+1],[62,y+37],[55,y+48],[12,y+47],[5,y+27]]);
  for(let i=0;i<13;i++) {
    const xx=10+i*3,dy=(i*7)%29;
    draw(c,i%3===0?'#9ad3be8f':'#65aaa19e',xx,y+4+dy,2,6+i%4*3);
  }
  for(const [i,xx] of [9,20,38,47].entries()) {
    draw(c,'#a9d1b781',xx,y+42+i%2*5,14,2);
    draw(c,'#6cafad32',xx-3,y+50+i%2*6,20,2);
  }
  for(const x of [7,55])facet(c,x,y-54,6,65,'#8b9988','#456667','#18303b',6);
}
function paintGantry(c:Ink,y:number) {
  poly(c,'#080e19a3',[[10,y-39],[60,y-39],[64,y+42],[51,y+55],[15,y+46]]);
  poly(c,'#814f3d',[[10,y+1],[43,y-11],[63,y+12],[56,y+49],[42,y+55],[18,y+44]]);
  poly(c,'#33242b',[[15,y+6],[43,y-4],[57,y+14],[48,y+49],[19,y+38]]);
  poly(c,'#a5593b9b',[[25,y+12],[46,y+8],[46,y+20],[40,y+25],[40,y+38],[26,y+34]]);
  for(let i=0;i<6;i++)draw(c,i%2?'#e79458':'#bd6946',26+(i*7)%18,y+13+i*4,4+i%2*3,2);
  for(const x of [6,54]) facet(c,x,y-56,8,111,'#a87d62','#6f4b42','#412e37',6);
  facet(c,5,y-56,58,13,'#b98a68','#71504a','#321e2a',7);
  for(let i=0;i<7;i++) {
    const yy=y-42+i*6;
    draw(c,i%2?'#8d7767':'#c1a189',30-(i%2)*2,yy,4+i%2*4,3);
  }
  poly(c,'#ab8a75',[[32,y-5],[38,y-3],[41,y+5],[36,y+11],[28,y+9],[26,y+4],[30,y+3],[32,y+7],[35,y+5],[33,y]]);
}
function paintVotive(c:Ink,y:number,shrine=false) {
  const face=shrine?'#406865':'#48584a',top=shrine?'#8d9e83':'#99987a';
  for(let i=0;i<4;i++)facet(c,10+i*4,y+39-i*5,44-i*8,10,top,face,'#202e31',4);
  facet(c,11,y-37,43,68,top,face,'#293537',7);
  poly(c,'#142628',[[19,y+26],[19,y-18],[33,y-34],[48,y-17],[48,y+26]]);
  facet(c,24,y+3,18,21,top,face,'#27373b',5);
  draw(c,shrine?'#8ecdb1':'#bdb39b',30,y-9,4,11);
  draw(c,shrine?'#8ecdb1':'#bdb39b',26,y-6,12,3);
  for(const [x,dy] of [[16,16],[47,19],[28,35],[39,36]])flame(c,x,y+dy);
  for(const xx of [11,49])draw(c,'#7c8e5b9c',xx,y+33,6,4);
}
function paintManifold(c:Ink,y:number) {
  facet(c,5,y-44,56,86,'#73878e','#2d4757','#132639',7);
  for(const [i,x] of [12,28,43].entries()) {
    const yy=y-47+i*9;
    metal(c,x,yy,9,83-i*6,['#68878b','#8b6d53','#476875'][i]);
    for(const dy of [3,22,57]){draw(c,'#203642',x-2,yy+dy,14,5);draw(c,'#8da0aa',x-1,yy+dy,12,2);}
  }
  facet(c,6,y-11,56,14,'#8d9e99','#586e79','#142a38',6);
  for(const x of [18,46]){
    poly(c,'#bf9064',[[x-6,y-17],[x+4,y-17],[x+8,y-12],[x+4,y-7],[x-6,y-7],[x-8,y-12]]);
    draw(c,'#314650',x-4,y-14,8,5);draw(c,'#cab685',x-1,y-17,2,10);
  }
  for(let i=0;i<4;i++)draw(c,'#74a8a776',15+i*9,y+45+(i%2)*5,7,2);
}

/** Confine raised decoration to the water lanes outside the main combat floor. */
function sideRoom(c:Ink,side:Side,w:number,h:number,bank:number,paint:()=>void) {
  c.save();c.beginPath();c.rect(side<0?24:w-bank,0,bank-24,h);c.clip();
  if(side<0)c.translate(24,0);
  else {c.translate(w-24,0);c.scale(-1,1);}
  c.scale((bank-24)/70,1);paint();c.restore();
}

const PIGMENT:Record<SetTheme,string>={market:'#b88e62',archive:'#ac9cbf',cistern:'#8cb9a6',foundry:'#c47e55',crypt:'#a1aa8d',boiler:'#8db0ba',descent:'#b99a74',shrine:'#90b99c',bell:'#b19470',forge:'#c78955'};

/** All floor marks are flat and below actor silhouettes. No fluorescent edge, no false hazard. */
export function paintRoomPatina(c:Ink,theme:SetTheme,w:number,h:number,bank:number,set:RoomSet,cover:readonly Rect[]) {
  const left=set.hero.side<0, edge=left?bank:w-bank,dir=left?1:-1,y=set.floorY,p=PIGMENT[theme];
  c.save();c.beginPath();c.rect(bank,36,w-bank*2,h-72);c.clip();
  const quiet=[y-25,y+24,y+55];
  for(const [i,yy] of quiet.entries()) {
    const near=edge+dir*(12+i*11),far=edge+dir*(107-i*17);
    poly(c, i%2?p+'13':'#151a1f22', [[edge,yy-13],[near,yy-25],[far,yy-6],[far-dir*15,yy+15],[edge,yy+24]]);
    for(let j=0;j<4;j++) {
      const x=edge+dir*(19+j*16+i*3),v=yy+((j*13+i*4)%22)-10;
      if(cover.some(a=>x>a.x-8&&x<a.x+a.w+8&&v>a.y-8&&v<a.y+a.h+8))continue;
      draw(c,p+'2a',x,v,j%2?7:3,2);
      if(theme==='archive'||theme==='market')draw(c,p+'23',x+2,v-4,5,4);
    }
  }
  if(theme==='foundry'||theme==='boiler'||theme==='forge') {
    for(const t of [0,26]) {
      const x=Math.min(edge,edge+dir*155);
      draw(c,'#121c282c',x,y+t,155,8);
      for(let i=7;i<155;i+=16)draw(c,p+'27',x+i,y+t+3,5,2);
    }
  } else if(theme==='crypt'||theme==='bell'||theme==='shrine'){
    const x=w/2;
    poly(c,p+'1a',[[x-48,40],[x+48,40],[x+75,h-44],[x-75,h-44]]);
    for(const sign of [-1,1])for(let j=0;j<5;j++) {
      const k=x+sign*(52+j*4);draw(c,p+'20',k,78+j*(h-132)/5,3,25);
    }
  }
  c.restore();
}

import {art10RoomRole,paintArt10RoomObject} from './art10.ts';

export function paintRoomSetpieces(c:Ink,theme:SetTheme,w:number,h:number,bank:number,set:RoomSet) {
  const {hero,accent}=set;
  const art=art10RoomRole(theme);
  if(hero.length)sideRoom(c,hero.side,w,h,bank,()=>{
    if(art&&paintArt10RoomObject(c,art[1],35,hero.y+hero.length/2,62,hero.length,true)) return;
    if(theme==='market'||theme==='descent')paintBoat(c,hero.y);
    else if(theme==='archive')paintStacks(c,hero.y);
    else if(theme==='cistern')paintSpillway(c,hero.y);
    else if(theme==='foundry'||theme==='forge')paintGantry(c,hero.y);
    else if(theme==='boiler')paintManifold(c,hero.y);
    else paintVotive(c,hero.y,theme==='shrine');
  });
  if(accent.length)sideRoom(c,accent.side,w,h,bank,()=>{
    const y=accent.y;
    if(art&&paintArt10RoomObject(c,art[2],35,y+accent.length/2,56,accent.length,true)) return;
    if(theme==='market'||theme==='descent'){
      barrel(c,12,y,15);barrel(c,33,y+14,18);barrel(c,47,y-5,13);
      poly(c,'#7e66629c',[[9,y+30],[23,y+25],[55,y+28],[55,y+37],[14,y+37]]);
    }else if(theme==='foundry'||theme==='boiler'||theme==='forge'){
      facet(c,13,y,41,25,'#829280','#4d5856','#26343d',5);grate(c,19,y+3,28,17,'#8d8670');
      draw(c,'#b68d61',26,y+23,12,2);
    }else if(theme==='cistern'){
      draw(c,'#3c5860',14,y,41,23);grate(c,20,y+3,35,17,'#597d7c');
      for(let i=0;i<4;i++)draw(c,'#5b999080',15+i*10,y+24+i%2*4,13,2);
    }else{
      facet(c,13,y,39,22,'#787e69','#40514b','#263339',5);
      for(const x of [18,30,45])flame(c,x,y+2);
    }
  });
}
