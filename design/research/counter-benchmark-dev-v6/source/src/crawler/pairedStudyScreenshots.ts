export const MAX_PAIRED_SCREENSHOTS=5;
export const MAX_PAIRED_SCREENSHOT_SIDE=960;
/* Keeps both stages plus the active pointer/checkpoint comfortably under a typical local quota. */
export const MAX_PAIRED_SCREENSHOT_BYTES=80*1024;
export const PAIRED_SCREENSHOT_MOMENTS=['opening','first-clear','reinforcement-warning','reinforcement-spawn','run-end'] as const;
export type PairedScreenshotMoment=typeof PAIRED_SCREENSHOT_MOMENTS[number];
export interface PairedScreenshot {
  moment:PairedScreenshotMoment;
  tick:number;
  chunk:number;
  width:number;
  height:number;
  dataUrl:string;
}

const validInt=(n:unknown,min:number,max=Number.MAX_SAFE_INTEGER):n is number =>
  typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
const maximumEncoded=4*Math.ceil(MAX_PAIRED_SCREENSHOT_BYTES/3);
const imageDataUrl=/^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/;

function dimensions(mime:string,bytes:string):[number,number]|null {
  const at=(n:number)=>bytes.charCodeAt(n), u16=(n:number)=>at(n)|at(n+1)<<8, u24=(n:number)=>u16(n)|at(n+2)<<16;
  const u32=(n:number)=>((at(n)<<24)|(at(n+1)<<16)|(at(n+2)<<8)|at(n+3))>>>0;
  const be16=(n:number)=>at(n)<<8|at(n+1);
  if(mime==='png') {
    return bytes.length>=45&&bytes.startsWith('\x89PNG\r\n\x1a\n')&&u32(8)===13&&bytes.slice(12,16)==='IHDR'
      &&bytes.slice(-8,-4)==='IEND'?[u32(16),u32(20)]:null;
  }
  if(mime==='webp') {
    if(bytes.length<30||!bytes.startsWith('RIFF')||bytes.slice(8,12)!=='WEBP'||
      ((u24(4)+at(7)*16777216)+8)!==bytes.length) return null;
    switch(bytes.slice(12,16)) {
      case 'VP8X': return [u24(24)+1,u24(27)+1];
      case 'VP8L': return at(20)===0x2f?[1+(at(21)|((at(22)&63)<<8)),1+((at(22)>>6)|(at(23)<<2)|((at(24)&15)<<10))]:null;
      case 'VP8 ': return bytes.slice(23,26)==='\x9d\x01\x2a'?[u16(26)&16383,u16(28)&16383]:null;
      default: return null;
    }
  }
  if(!bytes.startsWith('\xff\xd8')||!bytes.endsWith('\xff\xd9')) return null;
  let pos=2;
  while(pos+7<bytes.length&&at(pos)===255) {
    while(at(pos)===255) pos++;
    if(pos+7>=bytes.length) return null;
    const marker=at(pos++), span=be16(pos);
    if(span<2||pos+span>bytes.length||marker===0xda) return null;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))
      return span>=8?[be16(pos+5),be16(pos+3)]:null;
    pos+=span;
  }
  return null;
}

/** Accept only bounded raster image payloads with matching header dimensions. SVG and external URLs are never copied. */
export function validatePairedScreenshot(input:unknown):PairedScreenshot|null {
  if(!input||typeof input!=='object') return null;
  const {moment,tick,chunk,width,height,dataUrl}=input as Partial<PairedScreenshot>;
  if(!moment||!PAIRED_SCREENSHOT_MOMENTS.includes(moment)||!validInt(tick,0)||!validInt(chunk,-1)||
    !validInt(width,1,MAX_PAIRED_SCREENSHOT_SIDE)||!validInt(height,1,MAX_PAIRED_SCREENSHOT_SIDE)||
    typeof dataUrl!=='string'||dataUrl.length>maximumEncoded+32) return null;
  const parsed=imageDataUrl.exec(dataUrl);
  if(!parsed||parsed[2].length%4!==0||parsed[2].length>maximumEncoded) return null;
  try {
    const bytes=atob(parsed[2]);
    const size=bytes.length<=MAX_PAIRED_SCREENSHOT_BYTES?dimensions(parsed[1],bytes):null;
    if(!size||size[0]!==width||size[1]!==height) return null;
  } catch {return null;}
  return {moment,tick,chunk,width,height,dataUrl};
}

/** Keep the first valid image per documented moment; malformed or excessive entries are dropped. */
export function pairedScreenshotList(input:unknown):PairedScreenshot[] {
  if(!Array.isArray(input)) return [];
  const found:PairedScreenshot[]=[];
  for(const candidate of input.slice(0,64)) {
    if(found.length>=MAX_PAIRED_SCREENSHOTS) break;
    const image=validatePairedScreenshot(candidate);
    if(image&&!found.some(saved=>saved.moment===image.moment)) found.push(image);
  }
  return found;
}

/** Copy the existing game-canvas pixels only. No DOM, overlays, or screen capture. */
export function capturePairedScreenshot(
  canvas:HTMLCanvasElement,moment:PairedScreenshotMoment,tick:number,chunk:number,
):PairedScreenshot|null {
  if(!PAIRED_SCREENSHOT_MOMENTS.includes(moment)||!validInt(tick,0)||!validInt(chunk,-1)||
    !validInt(canvas.width,1)||!validInt(canvas.height,1)) return null;
  try {
    const copy=canvas.ownerDocument.createElement('canvas'), context=copy.getContext('2d');
    if(!context) return null;
    const underlying=Math.max(canvas.width,canvas.height);
    for(const maxSide of [MAX_PAIRED_SCREENSHOT_SIDE,720,540,400]) {
      const scale=Math.min(1,maxSide/underlying);
      const width=Math.max(1,Math.round(canvas.width*scale)),height=Math.max(1,Math.round(canvas.height*scale));
      copy.width=width; copy.height=height;
      context.imageSmoothingEnabled=false;
      context.drawImage(canvas,0,0,width,height);
      for(const [format,quality] of [['webp',.72],['webp',.5],['jpeg',.66],['jpeg',.46],['png',undefined]] as const) {
        let url:string;
        try {url=copy.toDataURL('image/'+format,quality);} catch {continue;}
        // Unsupported encoders default to PNG. Defer PNG to the last attempt at this resolution.
        if(!url.startsWith('data:image/'+format+';base64,')) continue;
        const image=validatePairedScreenshot({moment,tick,chunk,width,height,dataUrl:url});
        if(image) return image;
      }
      if(scale===1&&underlying<=400) break;
    }
    return null;
  } catch {return null;}
}
