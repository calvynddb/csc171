/** Pure telegraph fill; use fixed-phase remaining ticks rather than a render clock. */
export function warningBarFill(remaining:number,total:number,motion=true):number {
  if(total<=0) return 0;
  const progress=Math.max(0,Math.min(1,1-remaining/total));
  return motion ? progress : Math.floor(progress*4)/4;
}

export function paintFootWarning(c:CanvasRenderingContext2D,x:number,y:number,spriteWidth:number,spriteBottom:number,progress:number,locked:boolean,support=false,boss=false) {
  const width=Math.floor(Math.min(boss?28:22,spriteWidth*.56));
  if(width<5)return;
  const left=Math.round(x-width/2), top=Math.ceil(Math.max(y+14,spriteBottom+4)), inner=width-4;
  c.save();
  c.fillStyle='#1b151e'; c.fillRect(left,top,width,6);
  c.fillStyle=support?'#3e6158':'#674b46'; c.fillRect(left+1,top+1,width-2,4);
  c.fillStyle='#271e24'; c.fillRect(left+2,top+2,inner,2);
  const fill=Math.round(warningFront(inner,progress));
  if(fill>0) {
    c.fillStyle=support?'#9bf4ce':locked?'#ff786b':'#ffcb83';
    c.fillRect(left+2,top+2,fill,2);
  }
  c.restore();
}

/** World-space fills use the existing threat geometry. */
export function warningFront(span:number,progress:number):number {
  const extent=Number.isFinite(span)?Math.max(0,span):0;
  return extent*(Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):0);
}

export function paintWarningLaneFill(c:CanvasRenderingContext2D,x:number,y:number,length:number,width:number,progress:number,locked:boolean) {
  const front=warningFront(length,progress);
  if(front<=0||width<=0)return;
  c.save();
  c.fillStyle=locked?'#ff795f73':'#f7b96465';
  c.fillRect(x,y,front,width);
  const head=Math.min(front,4);
  c.fillStyle=locked?'#fff0bd':'#ffdfa0';
  c.fillRect(x+front-head,y,head,width);
  c.restore();
}

export function paintWarningRadiusFill(c:CanvasRenderingContext2D,at:{x:number;y:number},radius:number,progress:number,locked:boolean,from=0,to=2*Math.PI,support=false) {
  const front=warningFront(radius,progress);
  if(front<=0||to<=from)return;
  c.save();c.setLineDash([]);
  c.fillStyle=support?'#65dcb56b':locked?'#ff795f73':'#f7b96465';
  c.beginPath();
  if(to-from<2*Math.PI-.001)c.moveTo(at.x,at.y);
  c.arc(at.x,at.y,front,from,to);
  c.closePath();c.fill();
  c.beginPath();c.arc(at.x,at.y,Math.max(.1,front-1),from,to);
  c.lineWidth=Math.min(3,front);
  c.strokeStyle=support?'#c4ffe7':'#ffdfa0';c.stroke();
  c.restore();
}

export function paintWarningBandFill(c:CanvasRenderingContext2D,at:{x:number;y:number},radius:number,from:number,to:number,progress:number,locked:boolean) {
  const angle=warningFront(to-from,progress);
  if(angle<=0)return;
  c.save();c.setLineDash([]);
  c.beginPath();c.arc(at.x,at.y,radius,from,from+angle);
  c.lineWidth=locked?6:5;
  c.strokeStyle=locked?'#ff795f':'#f2b66f';c.stroke();
  c.beginPath();c.arc(at.x,at.y,radius,from+Math.max(0,angle-.06),from+angle);
  c.lineWidth=4;c.strokeStyle='#ffdfa0';c.stroke();
  c.restore();
}
