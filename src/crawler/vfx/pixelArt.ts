// Render-only, shared 12 fps plates. Many bullets/traps reuse a plate instead of simulating particles each draw.
import { composite, createPixelFx, PFX } from '../pixelfx/index.ts';
import type { PixelFxName, PixelFx } from '../pixelfx/index.ts';
import type { VfxFrame } from './index.ts';

export const FX_PALETTE={
  gold:['#171c23','#51453d','#87735a','#c5a574','#f3cb86','#ffe0a0','#fff1cd','#ffffff'],
  mint:['#102530','#263f46','#356b70','#568c85','#77b5a7','#a4ebce','#cdf3ea','#fff1cd'],
  danger:['#241d27','#623c3c','#99534b','#bf7061','#e68878','#ff967a','#ffd0a8','#fff1cd'],
  smoke:['#171c23','#263039','#414b50','#657b79','#91a49a','#c5c8b2'],
};
interface Plate { canvas:HTMLCanvasElement; x:number; y:number }
interface Atlas { fx:PixelFx; time:number }
const atlases=new Map<string,Atlas>(), plates=new Map<string,Plate>();
const scratch=new Map<string,VfxFrame>();
const FPS=12, CAP=384;

/** Position/rotation/scale are applied after caching; no simulation object or RNG is accepted. */
export function pixelArt(c:CanvasRenderingContext2D,name:PixelFxName,x:number,y:number,time:number,
  scale=1,palette:readonly string[]=FX_PALETTE.gold,angle=0,options:Record<string,unknown>={}) {
  const meta=PFX[name].meta, duration=meta.duration;
  const frame=Math.floor(Math.max(0,meta.loop?time%duration:Math.min(time,duration-1/FPS))*FPS);
  const key=JSON.stringify([name,palette,options]), id=key+':'+frame;
  let plate=plates.get(id);
  if(!plate) {
    let atlas=atlases.get(key);
    if(!atlas||frame/FPS<atlas.time) {
      atlas={fx:createPixelFx(name,{seed:17,palette,light:0.2,...options,x:0,y:0}),time:0};
      atlases.set(key,atlas);
    }
    // Fixed small steps preserve the vendor's particle timing when a cached frame is skipped.
    while(atlas.time+1e-8<frame/FPS) {
      const dt=Math.min(1/60,frame/FPS-atlas.time); atlas.fx.update(dt); atlas.time+=dt;
    }
    const [w,h]=meta.size, [ox,oy]=meta.origin, shape=w+':'+h;
    let f=scratch.get(shape);
    if(!f) { f={w,h,ox:-ox,oy:-oy,color:new Uint32Array(w*h),light:new Uint32Array(w*h)}; scratch.set(shape,f); }
    f.ox=-ox; f.oy=-oy; f.color.fill(0); f.light.fill(0);
    atlas.fx.draw(f,'back'); atlas.fx.draw(f,'front');
    const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
    const ctx=canvas.getContext('2d')!, img=ctx.createImageData(w,h);
    composite(f,img.data); ctx.putImageData(img,0,0);
    plate={canvas,x:-ox,y:-oy}; plates.set(id,plate);
    if(plates.size>CAP) {
      const oldest=plates.keys().next().value!; plates.get(oldest)!.canvas.width=0; plates.delete(oldest);
    }
  }
  c.save(); c.translate(Math.round(x),Math.round(y)); c.rotate(angle); c.scale(scale*2,scale*2);
  c.imageSmoothingEnabled=false; c.drawImage(plate.canvas,plate.x,plate.y); c.restore();
}
