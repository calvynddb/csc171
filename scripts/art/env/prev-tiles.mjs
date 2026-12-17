import { Img, savePng, upscale, sheet } from '../paint.mjs';
import { dungeonSheet, waterSheet } from './tiles.mjs';
const out = process.argv[2];
const d = sheet(32,32,[8,8,8,4,0,0].map(n=>n),(c,r,f)=>{ if(r<4) dungeonSheet(c,r,f); });
const w = sheet(32,32,[4,4,4,4,4],(c,r,f)=>waterSheet(c,r,f));
// 8x6 floor mosaic using puddlesAndWalls frames 3-7, plus wall block and water strip
const m = new Img(256, 192+64);
for (let y=0;y<6;y++) for (let x=0;x<8;x++){ const f=3+(x+y*3)%5; const c=new Img(32,32); dungeonSheet(c,1,f); m.blit(c,x*32,y*32); }
for (let x=0;x<8;x++){ const c=new Img(32,32); dungeonSheet(c,2,x); m.blit(c,x*32,192); }
for (let x=0;x<8;x++){ const c=new Img(32,32); waterSheet(c,x<4?0:1,x%4); m.blit(c,x*32,224); }
savePng(upscale(m,3), out+'/floor.png'); savePng(upscale(d,3), out+'/dsheet.png');
const wb=new Img(256,96); for(let x=0;x<4;x++){const e=new Img(32,32); waterSheet(e,2,x); wb.blit(e,x*32,0); const g=new Img(32,32); waterSheet(g,3,x); wb.blit(g,128+ x*0,0);} 
for(let x=0;x<4;x++){const e=new Img(32,32); waterSheet(e,4,x); wb.blit(e,x*32,32);}
savePng(upscale(wb,4), out+'/wedge.png');
