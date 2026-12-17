import { procession } from './bossFootwork.ts';
import type { SpriteManifest } from './art.ts';
import type { Game } from './simulation.ts';

const preview = import.meta.env?.DEV && typeof location !== 'undefined' && location.pathname === '/' ? location.search : '';
export const practiceBoss=procession.find(name=>preview==='?art=14&boss='+name);
export const art14 = preview==='?art=14'||!!practiceBoss;
export const botCalibration = new URLSearchParams(preview).get('botCalibration') === '1';
export const botTriplet = preview === '?botTriplet=1';
export const art13 = art14 || preview === '?art=13' || botCalibration || botTriplet;
export const art12 = art13 || preview === '?art=12';
export const art11 = art12 || preview === '?art=11';
export const art10 = art11 || preview === '?art=10';
export const bundledArt = !art10 && typeof location!=='undefined' && !new URLSearchParams(location.search).has('art');
export const art10Root = '/cistern/';
export const art10Url = (file:string) => art10Root + file;

interface Index {
  version:number;
  sprites:SpriteManifest;
  renewed:Record<string,string>;
  files:string[];
}

let index:Index|undefined;
let pending:Promise<void>|undefined;
export function loadArt10(loadStock:()=>Promise<unknown>) {
  if(!pending) pending=Promise.all([loadStock(),readJson<Index>('index10.json')]).then(([,value])=>{
    if(value.version!==10||!value.files.length) throw new Error('Invalid Art 10 index');
    const plates=art11||bundledArt?['cistern','market','archive','foundry','crypt','boiler'].flatMap(name=>[
      'revision/'+name+'.png','revision/'+name+'-cover.png',
    ]):[];
    if(art11||bundledArt)plates.push('revision/channel.png');
    value.files.push(...plates);
    if(art12||bundledArt) {
      // Let the original animated masonry and bell use their own frame anchors.
      delete value.sprites.gate;
      delete value.sprites['lobby-bell'];
    }
    index=value;
    return Promise.all([
      readJson<RoomKit>('rooms/rooms.json').then(kit=>{rooms=kit;}),
      ...['rooms/objects.png','rooms/tiles.png',...plates].map(file=>{
        art10Image(file);
        return images.get(file)?.decode();
      }),
    ]).then(()=>{});
  }).catch(error=>{index=undefined;pending=undefined;throw error;});
  return pending;
}
export const art10Index=()=>art10||bundledArt ? index : undefined;

async function readJson<T>(file:string):Promise<T> {
  const response=await fetch(art10Url(file));
  if(!response.ok) throw new Error(file+' returned '+response.status);
  return response.json() as Promise<T>;
}

const images=new Map<string,HTMLImageElement>();
export function art10Image(file:string,max=10) {
  const active=art10Index();
  const glow=art14&&file.startsWith('glow14/');
  if(!active||(!glow&&!file.startsWith('rows/')&&!active.files.includes(file))) return;
  let image=images.get(file);
  if(!image) {
    image=new Image();
    image.src=glow?'/src/crawler/'+file:art10Url(file);
  }
  images.delete(file);
  images.set(file,image);
  if(file.startsWith('rows/')) {
    const rows=[...images.keys()].filter(key=>key.startsWith('rows/'));
    if(rows.length>18) images.delete(rows[0]);
  }
  if(glow||file.startsWith('motion/')||file.startsWith('layers/')||file.startsWith('retained/banks/')) {
    const motion=[...images.keys()].filter(key=>key.startsWith('glow14/')||key.startsWith('motion/')||key.startsWith('layers/')||key.startsWith('retained/banks/'));
    if(motion.length>max) images.delete(motion[0]);
  }
  return image.complete&&image.naturalWidth>0 ? image : undefined;
}

const metadata=new Map<string,unknown>();
export function art10Data<T>(file:string):T|undefined {
  if(!art10Index()?.files.includes(file)) return;
  if(!metadata.has(file)) {
    metadata.set(file,null);
    void readJson<T>(file).then(value=>metadata.set(file,value)).catch(error=>console.error(error));
  }
  return (metadata.get(file)??undefined) as T|undefined;
}

type Ink=CanvasRenderingContext2D;
const heading=(angle:number)=>(Math.round(angle*4/Math.PI)+8)%8;
const wrap=(value:number)=>value%1;
type Pin=[number,number];
type MotionData={pins:Pin[]};
interface Stride {x:number;y:number;tick:number;phase:number;speed:number;dir:number;stopped?:number}
const strides=new WeakMap<Game,Stride>();

function part(c:Ink,image:HTMLImageElement,row:number,col:number,x:number,y:number,dx=0,dy=0) {
  c.drawImage(image,col*110,row*110,110,110,x+(dx-55)*1.2,y+(dy-77.5)*1.2,132,132);
}

// Pivot on the waist pin while the lower bank follows travel.
function commitPose(c:Ink,game:Game,row:number,aim:number,x:number,y:number,age:number) {
  const p=game.player,side=Math.cos(aim)<0?-1:1,kick=Math.max(0,1-age/.14);
  let push=0,lift=0,turn=0,reach=1;
  switch(p.build!.weapon) {
    case 'lance': {
      const thrust=Math.max(0,Math.min(1,(.23-age)/.15));
      push=5*thrust-4*Math.min(1,p.charge/.63);
      reach+=.19*thrust;
      break;
    }
    case 'echo': turn=row<8?.36*row/8:-.24*kick;lift=-2*Math.sin(row*Math.PI/8);break;
    case 'reed': push=2*(p.spin??0)-4*kick;turn=-.10*kick;break;
    case 'fan': turn=row<6?-.26*row/6:.14*kick;push=-4*kick;break;
    case 'mortar': lift=row<7?-5*row/7:3*kick;turn=row<7?-.23*row/7:.18*kick;break;
    case 'chakram': turn=row<6?.42*row/6:-.32*kick;push=row<6?-row*.55:4*kick;break;
  }
  c.translate(x,y+lift);
  c.rotate(aim);c.translate(push,0);c.scale(reach,1);c.rotate(-aim+side*turn);
  c.translate(-x,-y);
}

export function paintArt10Player(c:Ink,game:Game,x:number,y:number,pose:string,discOut:boolean,
                                 action:number|undefined,aim:number,catching:boolean,motion:boolean,age=Infinity,charge=0) {
  const p=game.player, weapon=p.build?.weapon;
  if(!art10Index()||!weapon||(!motion&&!(art14&&charge>0))) return false;
  const speed=Math.hypot(p.vx,p.vy),moving=motion&&speed>8&&(pose==='walk'||pose==='fire');
  const previous=strides.get(game),distance=previous?Math.hypot(x-previous.x,y-previous.y):0;
  const stride:Stride|undefined=moving ? {
    x,y,tick:game.tick,speed,dir:heading(Math.atan2(p.vy,p.vx)),
    phase:wrap((previous?.phase??0)+(distance<50?distance/(speed>167?64.5:166*22/60):0)),
  } : previous ? {...previous,x,y,tick:game.tick,stopped:previous.stopped??game.tick} : undefined;
  if(stride) strides.set(game,stride);
  const aimed=art14&&pose==='fire'&&!catching&&!discOut&&action!==undefined;
  const mask=art14&&!discOut&&!catching ? art10Image('glow14/'+weapon+'-'+(moving&&speed>167?'Sprint215':'Dash166')+'-'+heading(aim)+'.png') : undefined;
  if(!stride&&!aimed) return false;
  const sprint=(moving||!aimed)&&(stride?.speed??0)>167,bank=sprint?'Sprint215':'Dash166',cols=sprint?18:22;
  const aimDir=heading(aim),col=moving||!aimed?Math.round(stride!.phase*cols)%cols:0,dir=moving||!aimed?stride!.dir:aimDir;
  const empty=discOut?'empty':weapon;
  if(!moving&&!aimed&&stride) {
    const stop=stride.stopped===undefined?6:game.tick-stride.stopped;
    if(pose!=='idle'||stop>=6) return false;
    const image=art10Image('layers/stop-'+empty+'-'+bank+'.png');
    if(!image) return false;
    part(c,image,8*(Math.round(stride.phase*4)%4)+dir,stop,x,y);
    return true;
  }
  if(pose==='fire'&&action!==undefined&&(!discOut||catching||weapon==='chakram'&&action>=6)) {
    if(dir===aimDir&&!catching&&!aimed) {
      const image=art10Image('motion/'+weapon+'-'+bank+'-'+dir+'.png');
      if(image) {part(c,image,action,col,x,y);return true;}
    } else {
      const lower='layers/stride-'+bank;
      const upper=catching?'layers/catch-'+bank:'layers/'+weapon+'-'+bank+'-'+aimDir;
      const row=catching?8*(action<=1?0:action===2?1:action<=6?2:3)+aimDir:action;
      const lowerImage=art10Image(lower+'.png'),upperImage=art10Image(upper+'.png');
      const lo=art10Data<MotionData>(lower+'.json')?.pins[dir*cols+col];
      const hi=art10Data<MotionData>(upper+'.json')?.pins[row*cols+col];
      if(lowerImage&&upperImage&&lo&&hi) {
        part(c,lowerImage,dir,col,x,y);
        if(aimed) {
          c.save();
          commitPose(c,game,row,aim,x+(lo[0]-55)*1.2,y+(lo[1]-77.5)*1.2,age);
        }
        part(c,upperImage,row,col,x,y,lo[0]-hi[0],lo[1]-hi[1]);
        if(aimed&&charge>0&&mask) {
          c.globalCompositeOperation='lighter';
          c.globalAlpha*=.15+.62*charge;
          part(c,mask,row,col,x,y,lo[0]-hi[0],lo[1]-hi[1]);
        }
        if(aimed)c.restore();
        return true;
      }
    }
    return false;
  }
  if(pose!=='walk'&&!(pose==='fire'&&discOut)) return false;
  const image=art10Image('retained/banks/'+empty+'.png');
  if(!image) return false;
  part(c,image,dir+(sprint?8:0),col,x,y);
  return true;
}


type Box=[number,number,number,number];
interface RoomKit {
  cells:Record<string,{cell:Box;ink:Box}>;
  tiles:Record<string,Box>;
  roles:Record<string,[string,string,string]>;
}
let rooms:RoomKit|undefined;
export const art10RoomRole=(role:string)=>rooms?.roles[role];

export function paintArt10RoomTile(c:Ink,key:string,x:number,y:number,w:number,h:number,repeat=false,alpha=1) {
  const cell=rooms?.tiles[key],image=art10Image('rooms/tiles.png');
  if(!cell||!image||w<=0||h<=0)return false;
  c.save(); c.imageSmoothingEnabled=false; c.globalAlpha*=alpha;
  if(repeat) { c.beginPath(); c.rect(x,y,w,h); c.clip(); }
  const dw=repeat?cell[2]/2:w,dh=repeat?cell[3]/2:h;
  for(let dy=y;dy<y+h;dy+=dh)
    for(let dx=x;dx<x+w;dx+=dw) c.drawImage(image,...cell,dx,dy,dw,dh);
  c.restore();
  return true;
}

export function paintArt10RoomObject(c:Ink,key:string,x:number,bottom:number,w:number,h:number,fit=false) {
  if((art12||bundledArt)&&(key.endsWith('.jamb')||key==='shared.open'))return false;
  const object=rooms?.cells[key],image=art10Image('rooms/objects.png');
  if(!object||!image||w<=0||h<=0)return false;
  const [left,top,right,base]=object.ink,sw=right-left,sh=base-top;
  if(fit) { const scale=Math.min(w/sw,h/sh);w=sw*scale;h=sh*scale; }
  c.save(); c.imageSmoothingEnabled=false;
  c.drawImage(image,object.cell[0]+left,object.cell[1]+top,sw,sh,x-w/2,bottom-h,w,h);
  c.restore();
  return true;
}

const weaponOrder=['echo','reed','fan','lance','mortar','chakram'];
export function paintArt10Base(c:Ink,weapon:string,x:number,y:number) {
  const col=weaponOrder.indexOf(weapon),image=art10Image('retained/base/ground.png');
  if(!image||col<0)return false;
  c.drawImage(image,col*48,0,48,48,x-21,y-21,42,42);
  return true;
}
interface EquipmentMap<V> {weapons:string[];variants:V[][]}
export function art10EquipmentHud(weapon:string,form?:string,tune?:string) {
  if(!art10Index())return;
  const col=weaponOrder.indexOf(weapon);
  if(col<0)return;
  const paired=art10Data<EquipmentMap<[string,string]>>('equipment/paired.json');
  const single=art10Data<EquipmentMap<string>>('equipment/map.json');
  const pair=paired?.variants[col]?.findIndex(ids=>ids[0]===form&&ids[1]===tune)??-1;
  const variant=single?.variants[col]?.findIndex(id=>id===(tune??form))??-1;
  return {
    path:pair>=0?'equipment/paired-hud.png':variant>=0?'equipment/hud.png':'retained/base/hud.png',
    column:col,row:pair>=0?pair:Math.max(variant,0),
  };
}

export function paintArt10Keeper(c:Ink,x:number,y:number,tick:number) {
  const image=art10Image('equipment/keeper.png');
  if(!image)return false;
  c.drawImage(image,(Math.floor(tick/7)%12)*96,96,96,96,x-41,y-67.5,82,82);
  return true;
}

export function paintArt10Flight(c:Ink,weapon:string,angle:number,time:number,motion:boolean) {
  const row=weaponOrder.indexOf(weapon),image=art10Image('equipment/flight.png');
  if(row<0||!image)return false;
  const spin=row===0||row>=4;
  const col=spin?(motion?Math.floor(time*(row===5?24:14))%8:0):heading(angle);
  const size=[30,23,19,31,28,30][row];
  c.drawImage(image,col*48,row*48,48,48,-size/2,-size/2,size,size);
  return true;
}