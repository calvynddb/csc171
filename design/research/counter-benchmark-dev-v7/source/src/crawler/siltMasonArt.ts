import type { Enemy, Game } from './simulation.ts';

type Ink=CanvasRenderingContext2D;
const px=(ctx:Ink,x:number,y:number,w:number,h:number,color:string)=>{
  ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);
};
/** Distinct muddy-brass trowel badge on the reused bruiser rig. */
export function paintMasonBadge(c:Ink,e:Enemy):void {
  if(!e.siltMason)return;
  const x=e.x+10,y=e.y-24;
  px(c,x-6,y-10,4,15,'#1a252b');
  px(c,x-5,y-9,3,11,'#e4aa69');
  px(c,x-8,y,10,6,'#322b31');
  px(c,x-6,y+1,6,3,'#a47b67');
  px(c,x-4,y+4,4,3,'#65493d');
}
export function paintSiltMason(c:Ink,game:Game,e:Enemy,motion=true):void {
  const s=e.siltMason;if(!s||e.hp<=0)return;
  const {x,y,w,h}=s.rect;
  if(s.stage==='windup'){
    const t=Math.min(1,Math.max(0,(game.tick-(s.warnTick??game.tick))/Math.max(1,s.until-(s.warnTick??game.tick))));
    const p=motion?t:Math.floor(t*4)/4;
    px(c,x,y,w,h,'#ef90672f');
    px(c,x,y,w*p,h,'#ffc58661');
    for(let i=0;i<w;i+=8){px(c,x+i,y,5,2,'#ffc688');px(c,x+i,y+h-2,5,2,'#ffc688');}
    for(let i=0;i<h;i+=8){px(c,x,y+i,2,5,'#ffc688');px(c,x+w-2,y+i,2,5,'#ffc688');}
    return;
  }
  if(s.zoneId===undefined||s.hp<=0||!game.zones.some(z=>z.id===s.zoneId&&z.life>0))return;
  px(c,x+2,y+3,w,h,'#121621a0');
  px(c,x,y-6,w,h+6,'#272f30');px(c,x+2,y-5,w-4,h+1,'#635747');
  px(c,x+2,y-5,w-4,3,'#a38a68');px(c,x+2,y+h-2,w-4,3,'#4b4038');
  for(let row=0;row<h;row+=8)for(let i=0;i<w;i+=13){
    const bw=Math.min(9,w-i-3);if(bw<2)continue;
    const a=x+i+2,b=y+row-2;
    px(c,a,b,bw,3,(row/8+i/13)%3===0?'#b59e79':'#8d785c');
    px(c,a+1,b+3,bw-1,2,'#554738');
  }
  const cx=x+w*.5;
  px(c,cx-13,y-13,26,3,'#141b20');
  px(c,cx-12,y-12,24*s.hp/42,1,'#eab677');
}
