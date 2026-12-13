import type { Rect } from './planner.ts';
import type { StripTheme } from './art.ts';

type Ink=CanvasRenderingContext2D;
export const rise=14;

// Keep the banks, instruments and floor seal at native resolution. Add quiet
// courses at both ends of tall rooms, separated by recessed drainage grilles.
export function deck(c:Ink,plate:HTMLImageElement,h:number,bank:number,cistern:boolean) {
  const extra=(h-plate.height)/2,w=plate.width;
  c.drawImage(plate,0,extra);
  if(extra<=0)return;
  for(const bottom of [false,true]) {
    c.save();
    if(bottom){c.translate(w,h);c.rotate(Math.PI);}
    for(let y=0;y<extra;y+=48) {
      const length=Math.min(48,extra-y);
      c.drawImage(plate,110,63,w-220,length,110,y,w-220,length);
    }
    for(const right of [false,true]) {
      c.save();
      if(right){c.translate(w,0);c.scale(-1,1);}
      c.fillStyle='#10212b';c.fillRect(0,0,110,extra);
      for(let y=0;y<extra;y+=6){
        c.fillStyle='#244047';c.fillRect(18+y%13,y,30+y%26,1);
      }
      for(const x of [7,bank-6]) {
        c.fillStyle='#0a131e';c.fillRect(x-4,0,15,extra);
        c.fillStyle='#635043';c.fillRect(x,0,7,extra);
        c.fillStyle='#ac8051';c.fillRect(x+1,0,2,extra);
        for(let y=10;y<extra-6;y+=44){
          c.fillStyle='#3b5354';c.fillRect(x-3,y,13,6);
          c.fillStyle='#a69b7b';c.fillRect(x-3,y,13,1);
        }
      }
      c.restore();
    }
    c.fillStyle='#101b23';c.fillRect(0,extra-7,w,7);
    c.fillStyle='#655a49';c.fillRect(0,extra-7,w,1);
    for(let x=0;x<w;x+=7)c.fillRect(x,extra-5,2,4);
    // The Cistern plate has a horizontal perimeter pipe. Keep it against
    // the gate seam rather than bisecting the extended playable floor.
    if(cistern){
      c.drawImage(plate,110,72,w-220,38,110,extra-7,w-220,38);
      c.drawImage(plate,110,0,w-220,24,110,0,w-220,24);
    }
    c.restore();
  }
}

export function water(c:Ink,channel:HTMLImageElement,h:number) {
  c.drawImage(channel,0,0,95,24,0,0,95,24);
  for(let y=24;y<h-24;y+=126){
    const n=Math.min(126,h-24-y);
    c.drawImage(channel,0,n<80?110:34,95,n,0,y,95,n);
  }
  c.drawImage(channel,0,424,95,24,0,h-24,95,24);
}

// Extrude the union once. Both elbows and overlapping planner/motif pieces
// share a single exposed face, even when a wall is completely nested.
export function masonry(c:Ink,walls:readonly Rect[],theme:StripTheme,m:{dark:string;mid:string;top:string;trim:string}) {
  if(!walls.length)return;
  const ink='#0e1922',brass='#b08958';
  const paint=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  const slab=(color:string,up:number,inset=0)=>{
    const path=new Path2D();
    for(const {x,y,w,h} of walls)path.rect(x+inset,y-rise+inset,w-2*inset,h+rise-up-2*inset);
    c.fillStyle=color;c.fill(path);
  };
  slab(ink,0);slab(m.dark,2,1);slab(m.mid,5,2);
  for(const {x,y,w,h} of walls) {
    const base=y+h;
    for(let i=4;i<w-3;i+=12){
      paint(m.dark,x+i,base-16,3,11);
      paint(m.top,x+i,base-14,1,7);
    }
  }
  slab(ink,10);slab(m.top,12,1);slab(m.trim,13,2);slab(m.mid,14,3);
  const used:Rect[]=[];
  for(const {x,y,w,h} of walls) {
    const left=x+5,top=y-rise+5,a=w-10,b=h-10;
    c.save();
    const cut=new Path2D();cut.rect(left,top,a,b);c.clip(cut);
    // Exclude prior top panels so a crossing has no doubled ornaments.
    for(const prior of used){
      const mask=new Path2D();mask.rect(0,0,800,896);
      mask.rect(prior.x,prior.y-rise,prior.w,prior.h);c.clip(mask,'evenodd');
    }
    paint(m.dark,left,top,a,b);
    const vertical=b>a;
    c.translate(left,top);
    if(vertical){c.translate(a,0);c.rotate(Math.PI/2);}
    const l=Math.max(a,b),s=Math.min(a,b);
    if(theme==='boiler'||theme==='foundry'){
      const pipes=Math.max(1,Math.floor(s/10)),step=Math.floor(s/pipes);
      for(let j=0;j<pipes;j++){
        const y=j*step;
        paint(theme==='boiler'?'#76523c':'#423537',0,y+1,l,step-2);
        paint(theme==='boiler'?'#ce9256':'#ab7453',0,y+2,l,2);
        paint(ink,0,y+step-2,l,1);
      }
      for(let i=4;i<l-3;i+=31){paint(ink,i,0,6,s);paint(m.top,i+1,0,4,s);paint(m.trim,i+1,0,1,s);}
    } else if(theme==='archive'||theme==='market'){
      const books=theme==='archive';
      for(let i=1;i<l;i+=books?6:11){
        const size=books?5:10;
        paint([m.mid,m.top,'#865846','#756147'][i%4],i,1,size,s-2);
        paint('#d0ab76',i,2,size,1);
        if(books)paint(brass,i,s-4,size,1);
      }
      for(const i of [2,l-5])paint(ink,i,0,3,s);
    } else {
      for(let y=1;y<s;y+=15)for(let x=1-(y%2)*12;x<l;x+=26){
        paint(m.mid,x,y,24,13);paint(m.top,x,y,24,1);
      }
      for(const end of [1,l-4]){
        paint(m.dark,end,0,3,s);
        paint(brass,end,1,2,Math.min(3,s-2));
        if(s>10)paint(brass,end,s-4,2,3);
      }
      if(s>=17){
        const x=Math.floor(l/2),y=Math.floor(s/2);
        if(theme==='crypt'){
          for(let i=-7;i<=7;i++)paint(Math.abs(i)<4?m.trim:m.dark,x-7+Math.abs(i),y+i,15-2*Math.abs(i),1);
        }else{
          const radius=Math.min(17,Math.floor((s-1)/2));
          for(const [r,color] of [[radius,ink],[radius-2,brass],[radius-4,m.dark]] as const){
            c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
          }
          paint(brass,x-radius+1,y-1,2*radius-2,2);paint(brass,x-1,y-radius+1,2,2*radius-2);
          if(radius>10){
            paint(ink,x-5,y-5,10,10);paint(m.trim,x-3,y-3,6,6);
          }
        }
      }
    }
    c.restore();
    used.push({x,y,w,h});
  }
}
