import type { Weapon } from '../content.ts';
import { ATTACK_CLIPS, pikeChargeSeconds } from '../weaponMotion.ts';
import { FX_PALETTE, pixelArt } from './pixelArt.ts';

interface ChargeInput {
  weapon:Weapon; tick:number; releaseTick?:number; charge:number; spin?:number;
  held:boolean; renewed?:boolean; channelBeam:boolean; active:boolean;
}
export interface WeaponCharge { weapon:Weapon; progress:number; stage:'gather'|'build'|'ready'; windup:boolean }

/** Read the weapon's actual state; a choreographed wind-up is never shown as a held, ready charge. */
export function weaponCharge(s:ChargeInput):WeaponCharge|undefined {
  if(!s.active) return;
  const windup=ATTACK_CLIPS[s.weapon].windup;
  let fraction=0;
  if(s.held && s.weapon==='lance') fraction=s.charge/pikeChargeSeconds(s.channelBeam,s.renewed);
  else if(s.held && s.weapon==='reed') fraction=s.spin??0;
  else if(windup && s.releaseTick!==undefined) fraction=Math.max(.15,1-(s.releaseTick-s.tick)/windup);
  else return;
  const progress=Math.min(1,Math.max(0,fraction));
  if(progress<=0) return;
  const preparing=windup>0;
  return {weapon:s.weapon,progress,windup:preparing,
    stage:!preparing&&progress>=1-1e-8?'ready':progress>=.46?'build':'gather'};
}

const lake=['#111b26','#25334d','#3d5378','#6888ab','#92bde1','#aad5f7','#d4efff','#edf8ff'];
const violet=['#211f32','#3b3255','#544876','#7863a2','#a787dc','#c1a5f3','#dccafd','#f9eaff'];
const ART:Record<Weapon,{palette:readonly string[];reach:number; lift:number;marks:number}>={
  lance:{palette:lake,reach:27,lift:11,marks:4},
  reed:{palette:FX_PALETTE.mint,reach:23,lift:10,marks:4},
  echo:{palette:FX_PALETTE.gold,reach:13,lift:16,marks:2},
  fan:{palette:FX_PALETTE.gold,reach:21,lift:13,marks:3},
  mortar:{palette:FX_PALETTE.danger,reach:9,lift:24,marks:2},
  chakram:{palette:violet,reach:16,lift:16,marks:3},
};

export function drawWeaponCharge(c:CanvasRenderingContext2D,at:{x:number;y:number},angle:number,charge:WeaponCharge,
  time:number,motion:boolean,pixels:boolean,flash:boolean) {
  const {palette,reach,lift,marks}=ART[charge.weapon];
  const {stage,progress,windup}=charge;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const x=Math.round(at.x+dx*reach),y=Math.round(at.y-lift+dy*reach*.67);
  const ready=stage==='ready';
  if(pixels&&motion&&stage!=='gather') {
    // Vendor hand center is (+15,-22) from its plate origin. Re-anchor at the weapon.
    const scale=windup ? .13+progress*.06 : .14+progress*.11;
    c.save(); c.globalAlpha*=ready?(flash?.66:.45):.43;
    pixelArt(c,'spellCharge',x-30*scale,y+44*scale,flash?time:.5,scale,palette);
    c.restore();
  }
  // Steady silhouettes and a segment counter provide the same information without any time-based motion.
  c.save(); c.translate(x,y); c.rotate(angle);
  const lit=Math.ceil(progress*marks);
  const spread=windup?3:4;
  for(let i=0;i<marks;i++) {
    const advance=-5-i*spread, width=ready?4:3;
    c.fillStyle='#101921'; c.fillRect(advance-1,-3,width+2,6);
    c.fillStyle=i<lit?palette[ready?7:5]:palette[2];
    c.fillRect(advance,-1,width,2);
  }
  const radius=ready?6:stage==='build'?4:2;
  c.beginPath(); c.moveTo(radius,0); c.lineTo(0,-radius*.72); c.lineTo(-radius,0); c.lineTo(0,radius*.72); c.closePath();
  c.strokeStyle='#111923'; c.lineWidth=3; c.stroke();
  c.strokeStyle=palette[ready?7:5]; c.lineWidth=1.5; c.stroke();
  if(ready) { c.fillStyle=palette[6]; c.fillRect(-1,-1,2,2); }
  c.restore();
}

