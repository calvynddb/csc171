// Adapter for the vendored Sprite Fusion VFX (MIT, see CREDITS.md and each effect file).
// Effects draw into two ABGR Uint32Array buffers (color, light) at ART-pixel resolution.
// WORLD UNITS: effect options (x, y, distances, ground, area...) are in world units,
// 2 world units per art pixel. Pass art-pixel coordinates * 2.
import bubbles from "./bubbles.ts";
import fog from "./fog.ts";
import heal from "./heal.ts";
import holyLight from "./holy-light.ts";
import impact from "./impact.ts";
import dash from "./movement.ts";
import muzzleFlash from "./muzzle-flash.ts";
import pickup from "./pickup.ts";
import powerUp from "./power-up.ts";
import shield from "./shield.ts";
import sparkle from "./sparkle.ts";
import { createPixelFx, PFX } from "../pixelfx/index.ts";
import type { PixelFxName } from "../pixelfx/index.ts";

export type Layer = "back" | "front";
export interface VfxFrame { w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array }
/** Shape every vendored effect returns. `stop` exists on looping effects (bubbles, fog). */
export interface VfxEffect { update(dt: number): void; draw(f: VfxFrame, layer?: Layer): void; done(): boolean; stop?(): void }

/** Registry. Defaults (when option omitted) noted per effect; x/y are world units. */
export const VFX = {
  impact, // {kind:"hit", x:760, y:600, angle:0.2, size:1, seed:1}; one-shot, ends ~0.3-1.4 s
  muzzleFlash, // {x:620, y:600, angle, size, sparks, casing, smoke}; one-shot
  pickup, // {x:780, item:"gem"|"orb"|"coin", magnet, wait}; one-shot
  sparkle, // {x:740, y:480, size:19 (art px), flares:11}; one-shot ~2.5 s
  bubbles, // {area, density, vents, surface, caustics, tint, specks}; LOOPS until stop()
  fog, // {area, density:1, wind, layers}; LOOPS until stop() (done() when faded out)
  shield, // {x, y, radius, hold, hits:[{t,lon,lat}]}; one-shot, actor optional
  dash, // movement.ts: {kind:"dash"|"blink", x, y, facing, distance, time}; one-shot
  heal, // {kind:"heal"|"mana", x:640, y:600, count:18 (mana 14)}; one-shot ~2.8 s
  powerUp, // {x, y, size, palette}; one-shot
  holyLight, // {x, y, hold, width}; one-shot
} as const;
export type VfxName = keyof typeof VFX;
const pixelFrames=new Map<number,VfxFrame>();
/** World-space placement, with optional native art-pixel `scale` (the vendor has no scale option). */
export const PX = (name: PixelFxName) => (o: Record<string, unknown> & { seed?: number }):VfxEffect => {
  const effect=createPixelFx(name,{...o,x:0,y:0}), {size,origin}=PFX[name].meta;
  const scale=typeof o.scale==='number'&&o.scale>0 ? o.scale : 1;
  // Metadata bounds describe the default aim. Preserve every corner when aim/angle turns the effect.
  const radius=Math.ceil(Math.hypot(Math.max(origin[0],size[0]-origin[0]),Math.max(origin[1],size[1]-origin[1])));
  const w=radius*2, h=w, ox=-radius, oy=ox;
  let elapsed=0;
  return {
    update:dt=>{ elapsed+=dt; effect.update(dt); if(typeof o.lifetime==='number'&&elapsed>=o.lifetime) effect.stop(); }, done:()=>effect.done(), stop:()=>effect.stop(),
    draw(f,layer) {
      // Draws are sequential: all instances of a native size can share their scratch buffers.
      let frame=pixelFrames.get(w);
      if(!frame) { frame={w,h,ox,oy,color:new Uint32Array(w*h),light:new Uint32Array(w*h)}; pixelFrames.set(w,frame); }
      frame.color.fill(0); frame.light.fill(0); effect.draw(frame,layer);
      const left=Math.round(Number(o.x??0)/2+ox*scale)-f.ox, top=Math.round(Number(o.y??0)/2+oy*scale)-f.oy;
      for(let y=Math.max(0,-top);y<Math.min(Math.ceil(h*scale),f.h-top);y++) {
        for(let x=Math.max(0,-left);x<Math.min(Math.ceil(w*scale),f.w-left);x++) {
          const src=Math.min(h-1,Math.floor(y/scale))*w+Math.min(w-1,Math.floor(x/scale)), dst=(y+top)*f.w+x+left;
          const color=frame.color[src], light=frame.light[src];
          if(color) f.color[dst]=color;
          if(light) {
            const prev=f.light[dst];
            f.light[dst]=(255<<24)|(Math.min(255,((prev>>>16)&255)+((light>>>16)&255))<<16)|
              (Math.min(255,((prev>>>8)&255)+((light>>>8)&255))<<8)|Math.min(255,(prev&255)+(light&255));
          }
        }
      }
    },
  };
};

/**
 * Create a layer. Buffers are artW*artH. Deterministic: no Math.random; effects spawned
 * without a `seed` get one from an internal counter (baseSeed + n).
 * Usage: const v = createVfxLayer({artW:320,artH:200});
 *   v.spawn(VFX.impact, {x: px*2, y: py*2, angle: 0.3});  // each frame: v.update(dt); v.draw(ctx,0,0,3)
 */
export function createVfxLayer(opts: { artW: number; artH: number; baseSeed?: number }) {
  const { artW, artH } = opts;
  const color = new Uint32Array(artW * artH);
  const light = new Uint32Array(artW * artH);
  const frame: VfxFrame = { w: artW, h: artH, ox: 0, oy: 0, color, light };
  const mk = (): { c: HTMLCanvasElement | OffscreenCanvas; x: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D } => {
    const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(artW, artH) : Object.assign(document.createElement("canvas"), { width: artW, height: artH });
    return { c, x: c.getContext("2d") as CanvasRenderingContext2D };
  };
  let cc: ReturnType<typeof mk> | null = null, lc: ReturnType<typeof mk> | null = null;
  let seed = opts.baseSeed ?? 1;
  const active: VfxEffect[] = [];
  /** Effects that ride on a moving target: drawn shifted by how far it has moved since spawn. */
  const follows = new Map<VfxEffect, { at: () => { x: number; y: number }; x0: number; y0: number }>();

  const images=new WeakMap<object,ImageData>();
  const blit = (buf: Uint32Array, tgt: ReturnType<typeof mk>) => {
    let img=images.get(tgt);
    if(!img) { img=tgt.x.createImageData(artW,artH); images.set(tgt,img); }
    new Uint32Array(img.data.buffer).set(buf);
    tgt.x.putImageData(img, 0, 0);
  };
  return {
    /** Start an effect. Options get an auto seed unless `seed` is given. Returns the effect (call .stop() on loops). */
    spawn<O extends { seed?: number }, E extends VfxEffect>(factory: (o: O) => E, options?: O, follow?: () => { x: number; y: number }): E {
      const fx = factory({ ...(options ?? {}), seed: options?.seed ?? seed++ } as O);
      active.push(fx);
      if (follow) { const p = follow(); follows.set(fx, { at: follow, x0: p.x, y0: p.y }); }
      return fx;
    },
    update(dt: number) {
      for (const fx of active) fx.update(dt);
      for (let i = active.length - 1; i >= 0; i--) if (active[i]!.done()) { follows.delete(active[i]!); active.splice(i, 1); }
    },
    /** Draw at (dx,dy) on ctx, each art pixel scaled by `scale`. `origin` = camera in world units: effects scroll with the world. */
    draw(ctx: CanvasRenderingContext2D, dx: number, dy: number, scale: number, origin?: { x: number; y: number }) {
      frame.ox = origin ? Math.floor(origin.x / 2) : 0;
      frame.oy = origin ? Math.floor(origin.y / 2) : 0;
      if (origin) { dx -= origin.x - frame.ox * 2; dy -= origin.y - frame.oy * 2; } // sub-pixel remainder
      color.fill(0);
      light.fill(0);
      const drawAll = (pass: Layer) => {
        for (const fx of active) {
          const f = follows.get(fx);
          if (f) { const p = f.at(); frame.ox -= Math.round((p.x - f.x0) / 2); frame.oy -= Math.round((p.y - f.y0) / 2); }
          fx.draw(frame, pass);
          if (f) { frame.ox = origin ? Math.floor(origin.x / 2) : 0; frame.oy = origin ? Math.floor(origin.y / 2) : 0; }
        }
      };
      drawAll("back");
      drawAll("front");
      cc ??= mk();
      lc ??= mk();
      blit(color, cc);
      blit(light, lc);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(lc.c as CanvasImageSource, dx, dy, artW * scale, artH * scale);
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(cc.c as CanvasImageSource, dx, dy, artW * scale, artH * scale);
      ctx.restore();
    },
    /** Raw buffers + frame, for tests/hashing. */
    frame,
    get count() { return active.length; },
    clear() { active.length = 0; follows.clear(); },
  };
}
