import { WIDTH, HEIGHT } from './planner.ts';

// Whole-pixel enlargement stays below a 3840 x 2160 backing-store budget.
export const MAX_BACKING_SCALE = 4;

/** Fit the logical field into CSS space using physical pixels, with centered bars. */
export function canvasViewport(width:number,height:number,density=1) {
  const dpr=Number.isFinite(density) && density>0 ? density : 1;
  const availableWidth=Math.max(0,Number.isFinite(width)?Math.floor(width*dpr):0);
  const availableHeight=Math.max(0,Number.isFinite(height)?Math.floor(height*dpr):0);
  const fit=Math.min(availableWidth/WIDTH,availableHeight/HEIGHT,MAX_BACKING_SCALE);
  // 800:448 reduces to 25:14. Fractional fits retain exactly the same aspect ratio.
  const scale=fit>=1 ? Math.floor(fit) : Math.floor(fit*32)/32;
  const pixelWidth=WIDTH*scale, pixelHeight=HEIGHT*scale;
  return {scale,pixelWidth,pixelHeight,width:pixelWidth/dpr,height:pixelHeight/dpr,
    left:Math.floor((availableWidth-pixelWidth)/2)/dpr,top:Math.floor((availableHeight-pixelHeight)/2)/dpr};
}
