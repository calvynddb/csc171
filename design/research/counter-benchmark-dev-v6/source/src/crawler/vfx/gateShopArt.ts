import type {Rect} from '../planner.ts';
import {FX_PALETTE,pixelArt} from './pixelArt.ts';

export interface GateVisual { open:boolean; tick:number }
export const GATE_FX_TICKS=42;

/** Synchronizing with an already-open gate must not invent another opening. */
export function observeGate(previous:GateVisual|undefined,open:boolean,tick:number):GateVisual {
  return !previous ? {open,tick:-Infinity} : previous.open===open ? previous : {open,tick};
}
export function gateOpeningAge(gate:GateVisual|undefined,tick:number):number|undefined {
  const age=tick-(gate?.tick??-Infinity);
  return gate?.open&&age>=0&&age<GATE_FX_TICKS ? age : undefined;
}

export function paintGateOpening(c:CanvasRenderingContext2D,gate:Rect,age:number,motion:boolean,flash:boolean) {
  const seconds=age/60, base=gate.y+gate.h;
  for(const side of [-1,1]) {
    const edge=side<0?gate.x:gate.x+gate.w, x=edge+side*8;
    c.save(); c.beginPath();
    // Art, dust and lighting never cover an inch of the open walkable threshold.
    c.rect(side<0?edge-88:edge,base-79,88,102); c.clip();
    if(!motion) {
      c.fillStyle='#e3c498'; c.fillRect(x-2,base-32,4,7);
      c.fillStyle='#fff2ce'; c.fillRect(x-1,base-32,2,2);
    } else {
      const spark=seconds-(side<0?0:.085);
      const lift=Math.min(28,Math.round(seconds*94));
      if(spark>=0&&spark<.40) {
        c.globalAlpha=flash ? .9 : .5;
        pixelArt(c,'hitSpark',x,base-9-lift,spark+(flash?0:.095),.42,FX_PALETTE.gold,0,{height:7,aim:side<0?-2.70:-.44});
      }
      const dust=seconds-.12;
      if(dust>=0) {
        c.globalAlpha=.60*(1-seconds/.72);
        pixelArt(c,'poof',x+side*7,base+1,dust+.16,.42,FX_PALETTE.smoke,0,{stars:FX_PALETTE.smoke});
      }
    }
    c.restore();
  }
}

export const DESCENT_TOLL_TICKS=106, DESCENT_STRIKE=9;
export function descentBellFrame(age:number,motion:boolean) {
  if(!motion)return 0;
  if(age<DESCENT_STRIKE)return age<5?0:1;
  if(age<19)return 3;
  if(age<29)return 2;
  if(age<41)return 0;
  return age<54?1:0;
}
export function paintDescentToll(c:CanvasRenderingContext2D,x:number,y:number,age:number,flash:boolean) {
  const t=age-DESCENT_STRIKE;
  if(t<0||age>=DESCENT_TOLL_TICKS)return;
  c.save();c.fillStyle=flash?'#f2c777':'#b5a786';
  for(let wave=0;wave<3;wave++) {
    const p=(t-13*wave)/67;
    if(p<0||p>=1)continue;
    c.globalAlpha=(1-p)**1.5*(wave===0?.58:.31);
    for(let mark=0;mark<52;mark++) {
      const angle=mark*Math.PI/26,rx=16+148*p,ry=4+43*p;
      const px=Math.round((x+rx*Math.cos(angle))/2)*2, py=Math.round((y+10+ry*Math.sin(angle))/2)*2;
      c.fillRect(px,py,mark%4===0 ? 5:3,2);
    }
  }
  if(t<28) {
    c.globalAlpha=(1-t/28)*(flash?.54:.27);
    for(let i=0;i<9;i++) {
      const side=i%2?1:-1,speed=.6+(i%5)*.19;
      c.fillRect(Math.round(x+side*(16+t*speed)),Math.round(y-17+((i*7)%19)-t*.55),i%3?2:4,2);
    }
  }
  c.restore();
}

export const SHOP_FX_SECONDS=.88;
export function paintShopPurchase(c:CanvasRenderingContext2D,w:number,h:number,seconds:number,flash:boolean) {
  c.clearRect(0,0,w,h);
  c.save();
  c.globalAlpha=flash ? .90 : .63;
  pixelArt(c,'collectBurst',w*.58,h*.47+28,seconds+(flash?0:.115),.46,FX_PALETTE.gold);
  c.restore();
}
