import { art10Image } from './art10.ts';

// Sprite stacking: a strip of top-down slices (ground slice left) drawn bottom-up, each rotated and
// lifted one art px. Finished headings are baked once and then drawn like any plain sprite.
const HEADINGS=32, WIDE=36, TALL=48, FOOT=34, SQUASH=0.75;
let strip:HTMLImageElement|undefined;
const baked:(HTMLCanvasElement|undefined)[]=[];
const previewBaked:(HTMLCanvasElement|undefined)[]=[];

/** Slice count of a square-sliced horizontal strip, or 0 when the sheet is malformed. */
export function sliceCount(width:number,height:number):number { return height>0 && width%height===0 ? width/height : 0; }

function bake(image:HTMLImageElement,heading:number):HTMLCanvasElement|undefined {
  const size=image.naturalHeight, count=sliceCount(image.naturalWidth,size);
  const canvas=document.createElement('canvas'); canvas.width=WIDE; canvas.height=TALL;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  if(!c || !count) return;
  c.imageSmoothingEnabled=false;
  for(let z=0;z<count;z++) {
    c.save();
    c.translate(WIDE/2,FOOT-z); c.scale(1,SQUASH); c.rotate(heading*Math.PI*2/HEADINGS);
    c.drawImage(image,z*size,0,size,size,-size/2,-size/2,size,size);
    c.restore();
  }
  // Harden rotation fringes, then outline the finished stack once (never per slice).
  const data=c.getImageData(0,0,WIDE,TALL), px=data.data;
  for(let i=3;i<px.length;i+=4) px[i]=px[i]>127 ? 255 : 0;
  const solid=px.slice();
  for(let y=0;y<TALL;y++) for(let x=0;x<WIDE;x++) {
    const i=(y*WIDE+x)*4;
    if(solid[i+3]) continue;
    if((x>0&&solid[i-1])||(x<WIDE-1&&solid[i+7])||(y>0&&solid[i-WIDE*4+3])||(y<TALL-1&&solid[i+WIDE*4+3])) px.set([32,36,43,255],i);
  }
  c.putImageData(data,0,0);
  return canvas;
}

/** Draws the shrine bell house with its ground centre at x,y. `turn` is in full revolutions. */
export function drawShrineStack(c:CanvasRenderingContext2D,x:number,y:number,turn=0,scale=1.5):void {
  if(typeof Image==='undefined') return;
  if(!strip) { strip=new Image(); strip.src=(import.meta.env?.BASE_URL??'/')+'sprites/renewed/shrine-stack.png'; }
  if(!strip.complete || !strip.naturalWidth) return;
  const heading=((Math.floor(turn*HEADINGS)%HEADINGS)+HEADINGS)%HEADINGS;
  const preview=art10Image('interface/shrine-stack.png');
  const cache=preview?previewBaked:baked;
  const sprite=cache[heading]??=bake(preview??strip,heading);
  if(!sprite) return;
  c.save(); c.imageSmoothingEnabled=false;
  c.drawImage(sprite,Math.round(x-WIDE/2*scale),Math.round(y-FOOT*scale),WIDE*scale,TALL*scale);
  c.restore();
}
