import type {Point} from '../planner.ts';

export interface RepulseCue extends Point { phase:'brace'|'release'|'recover'; since:number; until:number }
export const REPULSE_ROWS={brace:'burstBrace',release:'burstBreak',recover:'burstSettle'} as const;
const TAU=Math.PI*2, limit=(u:number)=>Math.max(0,Math.min(1,u));
export function repulseProgress(cue:RepulseCue,tick:number) { return limit((tick-cue.since)/Math.max(1,cue.until-cue.since)); }

export function repulseSpritePhase(cue:RepulseCue,tick:number,motion:boolean) {
  const progress=repulseProgress(cue,tick);
  if(!motion) return cue.phase==='brace'?.94:cue.phase==='release'?.39:progress<.75?.23:.94;
  // Physics resolves at the release onset: show impact, not a late second anticipation.
  return cue.phase==='release' ? .20+.80*progress : progress;
}

function circle(c:CanvasRenderingContext2D,pt:Point,r:number) {
  c.beginPath(); c.arc(pt.x,pt.y,Math.max(0,r),0,TAU);
}

/** A measured world circle, not a decorative perspective ellipse. Shape expresses phase in grayscale. */
export function paintRepulseGround(c:CanvasRenderingContext2D,cue:RepulseCue,radius:number,tick:number,motion:boolean,red=false) {
  const p=repulseProgress(cue,tick);
  c.save();
  if(cue.phase==='brace') {
    // Steady outer range from frame one; the inner fill reaches it at the release.
    circle(c,cue,radius); c.fillStyle=red?'#ff554432':'#673a2333'; c.fill();
    const progress=motion?p:Math.floor(p*4)/4;
    const frontier=radius*Math.sqrt(.015+.985*progress);
    circle(c,cue,frontier); c.fillStyle=red?'#ff554460':'#d0864143'; c.fill();
    c.setLineDash([4,5]); c.strokeStyle=red?'#ff6b629d':'#ffcb7b9d'; c.lineWidth=1.5; c.stroke(); c.setLineDash([]);
    if(!red)for(let i=0;i<8;i++){
      const a=i*TAU/8, x=Math.cos(a), y=Math.sin(a), r=radius-2;
      const inset=7+10*progress;
      c.beginPath();c.moveTo(cue.x+x*r-y*5,cue.y+y*r+x*5);
      c.lineTo(cue.x+x*(r-inset),cue.y+y*(r-inset));
      c.lineTo(cue.x+x*r+y*5,cue.y+y*r-x*5);
      c.lineWidth=2;c.strokeStyle='#edbc7f';c.stroke();
    }
  } else if(cue.phase==='release') {
    // The entire radial hit resolves at once; show that exact front on contact.
    const fade=motion?1-p*.75:1;
    c.globalAlpha=fade;
    circle(c,cue,radius); c.fillStyle=red?'#ff554460':'#a5553425'; c.fill();
    if(motion) for(let i=0;i<24;i++){
      const a=i*TAU/24, r=radius*(.61+.34*limit(p*2))-(i%3)*3;
      c.fillStyle=i%3===0?'#f5cb91':'#b7916a';
      c.fillRect(Math.round(cue.x+Math.cos(a)*r)-2,Math.round(cue.y+Math.sin(a)*r)-1,3+i%2,2);
    }
  } else if(motion&&p<.24) {
    // Dust after impact has no outline and cannot be mistaken for a live radius.
    c.globalAlpha=(1-p/.24)*.48;
    for(let i=0;i<16;i++) {
      const a=i*TAU/16,r=radius*(.76+(i%5)*.034);
      c.fillStyle=i%2?'#cab48a':'#928976';
      c.fillRect(Math.round(cue.x+Math.cos(a)*r)-2,Math.round(cue.y+Math.sin(a)*r),5,2);
    }
  }
  c.restore();
}

/** Render above floor lighting so the collision edge stays visible even in a dark room. */
export function paintRepulseEdge(c:CanvasRenderingContext2D,cue:RepulseCue,radius:number,tick:number,motion:boolean,red=false) {
  if(cue.phase==='recover') return;
  const p=repulseProgress(cue,tick), live=cue.phase==='release';
  c.save(); c.globalAlpha=live&&motion?1-p*.72:1;
  if(live&&motion&&p>.30) c.setLineDash([11,5]);
  circle(c,cue,radius);
  c.strokeStyle='#201816'; c.lineWidth=live?8:5; c.stroke();
  c.strokeStyle=red?(live?'#ff8478':'#ff6b62'):(live?'#f8b381':'#ffcc88'); c.lineWidth=live?4:2; c.stroke();
  c.restore();
}
