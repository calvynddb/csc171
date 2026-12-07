// Cistern-only sheet. Integer clusters and the master ramps; no shared tile rebuild.
import { Img, hex, noise, savePng } from '../paint.mjs';

const ink=hex('#232b2c'), seam=hex('#232b2c'), stone=['#42504d','#465250','#4a5654'].map(hex);
const wet=['#0c2d35','#134650','#1f6b6e'].map(hex);
const sheet=new Img(256,96);
for(let f=0;f<8;f++) {
  for(let y=0;y<32;y++) for(let x=0;x<32;x++) {
    const row=y>>4, u=(x+(row?16:0))%32;
    let c=stone[Math.min(2,Math.floor(noise(f,row,5)*3))];
    if(y%16===15||u===31) c=seam;
    else if(y%16===0&&u>1&&u<29) c=hex('#53605b');
    else if(y%16===14&&u>2&&u<30) c=hex('#3d4946');
    else if(u===0&&y%16>1&&y%16<13) c=stone[2];
    sheet.set(f*32+x,y,c);
    const by=y%12, bx=(x+((y/12|0)%2)*16)%32;
    let wall=by===11||bx===31?ink:by<2?stone[2]:by>8?stone[0]:stone[1];
    if(y>22+(f%3)*2) wall=by===11||bx===31?wet[0]:wet[1];
    sheet.set(f*32+x,32+y,wall);
    // Horizontal connected ripple clusters, two tones over deep water.
    let water=wet[0];
    const phase=(x+f*2+(y>>3)*11)%32;
    if(y%9===3&&phase>3&&phase<19) water=wet[2];
    if(y%13===8&&phase>11&&phase<22) water=hex('#3a9a8f');
    sheet.set(f*32+x,64+y,water);
  }
}
savePng(sheet,'public/sprites/tiles-cistern.png');
console.log('cistern tiles written');
