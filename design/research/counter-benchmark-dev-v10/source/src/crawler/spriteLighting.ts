import type { BodyLight } from './roomLighting.ts';
type Ink=CanvasRenderingContext2D;
const active=new WeakMap<Ink,BodyLight>();
let work:HTMLCanvasElement|undefined;

export function setSpriteLight(c:Ink,value?:BodyLight) {
  if(value)active.set(c,value);else active.delete(c);
}
export function spriteLight(c:Ink):BodyLight|undefined{return active.get(c);}

export function spriteLightAxis(light:BodyLight,flip=false){
  const x=light.x*(flip?-1:1),y=light.y*.51-.57;
  const n=Math.max(.3,Math.hypot(x,y));
  return [x/n,y/n] as const;
}
/** Small alpha-clipped sprite light. The original art, alpha and hit-flash remain untouched. */
export function relitFrame(source:CanvasImageSource,sx:number,sy:number,w:number,h:number,light:BodyLight,flip:boolean):CanvasImageSource {
  if(!work){work=document.createElement('canvas');work.width=256;work.height=256;}
  if(work.width<w)work.width=w;if(work.height<h)work.height=h;
  const ctx=work.getContext('2d')!;
  ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=false;ctx.globalCompositeOperation='source-over';
  ctx.drawImage(source,sx,sy,w,h,0,0,w,h);
  ctx.globalCompositeOperation='source-atop';
  const [x,y]=spriteLightAxis(light,flip), cx=w*.5,cy=h*.54;
  const across=ctx.createLinearGradient(cx+x*w*.45,cy+y*h*.42,cx-x*w*.45,cy-y*h*.42);
  const channel='rgb('+light.color.join(' ')+' / ';
  const lit=light.strength;
  across.addColorStop(0,channel+(.13+lit*.33)+')');
  across.addColorStop(.38,channel+(.035+lit*.17)+')');
  across.addColorStop(.54,'rgb(16 27 38 / '+(light.ambient*.60)+')');
  across.addColorStop(1,'rgb(6 12 23 / '+Math.min(.42,light.ambient+.10+lit*.12)+')');
  ctx.fillStyle=across;ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  return work;
}
