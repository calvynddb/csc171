import { artVersion, glyph } from '../art.ts';
import type { Glyph } from '../art.ts';
import { RELICS, SIMPLE_RELICS } from '../relicCatalog.ts';
import type { RelicId, SimpleRelicId } from '../relicCatalog.ts';
import { paintRelicIcon } from './relicArt.ts';
type OfferingIcon=Glyph|RelicId|SimpleRelicId;
const shrineArt={...RELICS,...SIMPLE_RELICS};
function offerGlyph(c:CanvasRenderingContext2D,id:OfferingIcon,x:number,y:number,scale:number) {
  if(Object.hasOwn(shrineArt,id)) paintRelicIcon(c,id,x,y,scale,shrineArt[id as RelicId|SimpleRelicId]);
  else glyph(c,id as Glyph,x,y,scale);
}
import { FX_PALETTE, pixelArt } from './pixelArt.ts';

export const SHRINE_REVEAL_MS=760;
const DURATION=980, SIZE=48, TILE=4;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const noise=(n:number)=>((Math.imul(n^71,0x45d9f3b)>>>0)%1021)/1021;
const glyphs=new Map<OfferingIcon,{sprite:HTMLCanvasElement;tiles:[number,number][];version:number}>();

function offeringPlate(id:OfferingIcon) {
  const version=artVersion(), stored=glyphs.get(id);
  if(stored?.version===version) return stored;
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=SIZE;
  const c=sprite.getContext('2d')!;
  c.imageSmoothingEnabled=false;
  offerGlyph(c,id,SIZE/2,SIZE/2,1.08);
  const rgba=c.getImageData(0,0,SIZE,SIZE).data, tiles:[number,number][]=[];
  for(let v=0;v<SIZE;v+=TILE) for(let u=0;u<SIZE;u+=TILE) {
    let opaque=false;
    for(let y=v;y<v+TILE&&!opaque;y++) for(let x=u;x<u+TILE;x++) if(rgba[(y*SIZE+x)*4+3]) { opaque=true; break; }
    if(opaque) tiles.push([u,v]);
  }
  const result={sprite,tiles,version}; glyphs.set(id,result);
  return result;
}

/** Split the actual offering glyph, not a generic character or dust sprite. */
export function offeringFragment(column:number,row:number,slot:number,age:number) {
  const seed=1+column+row*12+slot*181;
  const starts=25+noise(seed)*170+row*8;
  const t=clamp((age-starts)/440);
  const direction=(column-5.5)*2+(noise(seed+13)-.5)*22+(slot===0?-8:slot===2?8:0);
  return {x:Math.round(direction*t),y:Math.round(-7*t+40*t*t),alpha:1-t};
}

export function drawShrineOffer(c:CanvasRenderingContext2D,id:OfferingIcon,x:number,y:number,slot:number,selected:number,age:number,motion:boolean) {
  if(age<0||age>=DURATION) return;
  c.save();
  c.imageSmoothingEnabled=false;
  if(slot===selected) {
    const height=motion?Math.round(164*clamp(age/100)):104;
    const fade=1-clamp((age-590)/(DURATION-590));
    const baseAlpha=motion ? .7+.3*clamp(age/160) : .7;
    c.globalAlpha=fade*baseAlpha;
    c.fillStyle='#e3ffd42c'; c.fillRect(x-13,y-height,26,height+7);
    c.fillStyle='#c6f8b460'; c.fillRect(x-7,y-height,14,height+6);
    c.fillStyle='#fff1ad'; c.fillRect(x-2,y-height,4,height+5);
    c.fillStyle='#fff8da'; c.fillRect(x-1,y-height,2,height+5);
    if(motion) {
      pixelArt(c,'collectBurst',x,y+4,age/1000,.53,FX_PALETTE.gold);
      c.fillStyle='#fff5c7';
      for(let i=0;i<15;i++) {
        const h=(noise(i)*height+age*.115)%Math.max(1,height);
        const side=(i%2?1:-1)*(5+Math.round(noise(i+8)*11));
        c.fillRect(x+side,y-Math.floor(h),i%4?2:3,i%3?2:4);
      }
    }
    const lift=motion?Math.round(clamp(age/650)*32):5;
    offerGlyph(c,id,x,y-lift,1.12);
  } else if(motion) {
    const {sprite,tiles}=offeringPlate(id);
    for(const [u,v] of tiles) {
      const part=offeringFragment(u/TILE,v/TILE,slot,age);
      if(part.alpha<=0) continue;
      c.globalAlpha=part.alpha;
      c.drawImage(sprite,u,v,TILE,TILE,x-SIZE/2+u+part.x,y-SIZE/2+v+part.y,TILE,TILE);
    }
    if(age>=120 && age<550) {
      c.globalAlpha=.46*(1-clamp((age-170)/380));
      pixelArt(c,'poof',x,y+9,(age-120)/1000,.32,FX_PALETTE.smoke);
    }
  }
  c.restore();
}

