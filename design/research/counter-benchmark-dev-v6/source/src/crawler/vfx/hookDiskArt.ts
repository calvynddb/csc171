import {drawRenewedWeapon} from '../art.ts';
import type {WeaponMod} from '../mods.ts';
import type {Point} from '../planner.ts';
import {pixelArt,FX_PALETTE} from './pixelArt.ts';

interface DiskFlight extends Point { phase:'outbound'|'return'; releaseTick:number; phaseTick:number; angle:number }
const BLADE_FROM_GRIP=13;
const blend=(a:number,b:number,u:number)=>a+(b-a)*u;
const unit=(u:number)=>Math.min(1,Math.max(0,u));

/** The same held prop leaves the palm; a brief perspective correction falls back onto collision space. */
export function hookDiskFlightPose(disk:DiskFlight,tick:number,motion:boolean,palm?:Point) {
  const age=Math.max(0,tick-disk.releaseTick), bankAge=Math.max(0,tick-disk.phaseTick);
  const inbound=disk.phase==='return', bank=inbound?unit(bankAge/9):0;
  const lift=motion ? blend(12+5*unit(age/8),9,bank) : 12;
  // A pure perspective correction for the first four ticks. Never steer the collision disk.
  const follow=palm?1-(1-unit(age/4))**2:1;
  const axis=disk.angle+blend(.12,-.50,bank);
  return {
    x:palm?blend(palm.x,disk.x,follow):disk.x,
    y:palm?blend(palm.y,disk.y-lift,follow):disk.y-lift,
    lift,
    axis,
    tilt:motion?blend(.79,.56,bank):.75,
    spin:motion?Math.floor(age/2)*Math.PI/3.6:0,
  };
}

export function paintHookDisk(c:CanvasRenderingContext2D,disk:DiskFlight,tick:number,motion:boolean,palm:Point|undefined,mods:readonly WeaponMod[]) {
  const pose=hookDiskFlightPose(disk,tick,motion,palm);
  c.save();
  // Fixed world-foot XY: the lifted blade and its ground shadow follow the exact collision center.
  c.fillStyle='#09131ba6'; c.beginPath();
  c.ellipse(Math.round(disk.x),Math.round(disk.y+5),15,4,0,0,Math.PI*2); c.fill();
  c.translate(Math.round(pose.x),Math.round(pose.y));
  c.rotate(pose.axis); c.scale(1,pose.tilt); c.rotate(pose.spin);
  // Copied from no projectile sheet: explicitly paint the same blade and mod layers as the carried model.
  const scale=1.22;
  drawRenewedWeapon(c,'chakram',-BLADE_FROM_GRIP*scale,0,scale,mods);
  c.restore();
}

export function paintDiskContact(c:CanvasRenderingContext2D,x:number,y:number,age:number,kind:'bank'|'catch',aim:number,motion:boolean,flash:boolean) {
  c.save();
  if(motion) {
    c.globalAlpha=flash ? .82 : .55;
    pixelArt(c,kind==='bank'?'hitSpark':'ricochet',x,y,age+(flash?0:.09),
      kind==='bank'?.34:.28,kind==='bank'?FX_PALETTE.gold:FX_PALETTE.mint,0,{height:0,aim});
  } else {
    // Static ticks at the contact rather than a screen flash or particle animation.
    c.fillStyle=kind==='bank'?'#ebc991':'#c6ebdc';
    for(const side of [-1,1]) c.fillRect(Math.round(x+side*6)-1,Math.round(y)-1,3,3);
  }
  c.restore();
}
