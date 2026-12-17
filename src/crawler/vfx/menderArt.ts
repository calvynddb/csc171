/** The field is support, never a red attack lane. Keep the timed mark on the actual radius. */
type Ink=CanvasRenderingContext2D;
interface Point { x:number; y:number }
const INK='#122e2b', TEAL='#68d9b4', PALE='#c9ffe7';

function chip(c:Ink,x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color;
  c.fillRect(Math.round(x-w/2),Math.round(y-h/2),w,h);
}

export function paintMendWarning(c:Ink,source:Point,target:Point,radius:number,progress:number,motion:boolean) {
  c.save();
  c.globalAlpha=.16;
  c.fillStyle='#429a7a';
  c.beginPath(); c.arc(target.x,target.y,radius,0,Math.PI*2); c.fill();
  c.globalAlpha=.72;
  const count=48;
  for(let i=0;i<count;i++) {
    const angle=i*Math.PI*2/count;
    const x=target.x+Math.cos(angle)*radius,y=target.y+Math.sin(angle)*radius;
    const ready=i/count<=progress || !motion;
    chip(c,x,y,ready?7:4,ready?4:2,INK);
    chip(c,x,y,ready?5:3,ready?2:1,ready?TEAL:'#539a86');
  }
  if(Math.hypot(source.x-target.x,source.y-target.y)>14) {
    c.globalAlpha=.46;
    c.strokeStyle=TEAL; c.lineWidth=1.5; c.setLineDash([2,9]);
    c.beginPath(); c.moveTo(source.x,source.y); c.lineTo(target.x,target.y); c.stroke();
  }
  c.restore();
}

/** The ally's visible benefit starts at the actual heal; only the cosmetic drops travel. */
export function paintMendBurst(c:Ink,from:Point,at:Point,phase:number,motion:boolean) {
  const p=Math.max(0,phase), f=Math.max(0,1-p);
  c.save();
  if(motion && p<.53 && Math.hypot(from.x-at.x,from.y-at.y)>12) {
    c.globalAlpha=Math.min(1,f*1.5);
    for(let i=3;i>=0;i--) {
      const t=Math.max(0,Math.min(1,p/.49-i*.085));
      const x=from.x+(at.x-from.x)*t,y=from.y-30+(at.y-from.y+14)*t-39*t*(1-t);
      chip(c,x,y,7-i,5-i,i===0?TEAL:'#4d9d86');
      if(i===0) chip(c,x,y,3,3,PALE);
    }
  }
  const lift=motion ? p*21 : 7;
  const x=at.x,y=at.y-29-lift;
  c.globalAlpha=Math.min(1,f*1.65);
  chip(c,x,y,14,6,INK); chip(c,x,y,6,14,INK);
  chip(c,x,y,10,3,PALE); chip(c,x,y,3,10,PALE);
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4,r=motion?10+p*21:19;
    chip(c,at.x+Math.cos(a)*r,at.y+Math.sin(a)*r*.47+8,5,2,TEAL);
    if(motion&&i%2===0) chip(c,at.x+Math.cos(a)*(r-3),at.y-13-p*28+Math.sin(a)*5,2,3,PALE);
  }
  c.restore();
}

