import type { Point } from '../planner.ts';

/** A short architectural response at the threshold, not a targeting circle or enemy warning. */
export function paintAdaptationStone(c:CanvasRenderingContext2D,at:Point,ageMs:number,motion:boolean) {
  const age=Math.max(0,ageMs);
  const alpha=Math.min(1,Math.max(0,1-age/1200));
  if(alpha<=0) return;
  const y=Math.round(at.y), spread=motion?Math.floor(Math.min(12,age*.018)):0;
  c.save(); c.globalAlpha*=alpha;
  for(const side of [-1,1]) {
    const x=Math.round(at.x+side*(27+spread));
    c.fillStyle='#152427'; c.fillRect(x-2,y-2,5,17);
    c.fillStyle='#8ac9ad'; c.fillRect(x,y,2,11);
    c.fillStyle='#c1e5bc'; c.fillRect(x-1,y-1,4,2);
    c.fillStyle='#739b86'; c.fillRect(x-4*side,y+4,3,2);
  }
  c.restore();
}

