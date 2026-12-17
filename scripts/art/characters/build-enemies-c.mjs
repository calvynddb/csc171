// New live roster. Same 64px foot anchor, eight rows and twelve frames as the original sheets.
// Run: node scripts/art/characters/build-enemies-c.mjs
import { Img, Mask, hex, ramp, shade, fill, sheet, savePng, noise } from '../paint.mjs';
import { pose, finish } from './enemy-common.mjs';

const rows=['idle','walk','telegraph','active','recover','death','hop','land'];
const bone=ramp('#d7c9a0'), brass=ramp('#b49456'), iron=ramp('#5c7181');
const ink=hex('#161424'), eye=hex('#fff2c5'), hot=hex('#ff967a');
const texture=(x,y)=>noise(x>>1,y>>1,7)>.84?-1:0;

function painter(kind,img,row,f,n) {
  const p=pose(row,f,n),body=new Img(64,64),y=44+p.bob+p.slump*2;
  const part=(color,draw,tex)=>{ const m=new Mask(64,64); draw(m); shade(body,m,color,tex); return m; };
  const flat=(color,draw)=>{ const m=new Mask(64,64); draw(m); fill(body,m,color); };
  const glint=(x,yy)=>{ body.set(x,yy,eye); body.set(x+1,yy,eye); body.set(x+1,yy+1,p.wind>.4?hot:ink); };
  if(kind==='barbel') {
    // Catfish brawler: long feelers and a wide ring of barbed fins advertise its radial swipe.
    const skin=ramp('#72957b'),fin=ramp('#447877'),x=29-p.wind*3+p.strike*3;
    part(fin,m=>m.poly([[x-12,y-5],[x-24,y-11+p.step*2],[x-21,y+2],[x-25,y+10],[x-11,y+7]]));
    for(const side of [-1,1]) part(bone,m=>m.poly([[x-5,y+side*6],[x+3,y+side*(16+p.wind*4)],[x+10,y+side*6]]));
    part(fin,m=>m.poly([[x-9,y-6],[x-6,y-19],[x-1,y-14],[x+5,y-20],[x+9,y-7]]));
    part(skin,m=>m.ellipse(x,y,17,10).ellipse(x+12,y-1,11,9),texture);
    part(bone,m=>m.ellipse(x+7,y+5,15,4));
    const spread=7+p.wind*5+p.strike*6;
    for(const side of [-1,1]) part(brass,m=>m.line(x+17,y+side*3,x+27,y+side*spread,1).line(x+8,y+side*6,x+14,y+side*(spread+2),.8));
    flat(ink,m=>m.line(x+13,y+2,x+22,y+1,.7)); glint(x+13,y-6); glint(x+19,y-4);
    for(let i=0;i<5;i++) body.set(x-10+i*5,y-3+(i%2)*3,fin[0]);
    if(p.strike>.3) part(bone,m=>m.poly([[x-17,y-15],[x-22,y-18],[x-16,y-20]]));
  } else if(kind==='harrier') {
    // Lean flying hunter, split swept fins and three snout barrels for its aimed fan volley.
    const skin=ramp('#7388b2'),wing=ramp('#53648b'),x=28+p.strike*3,hy=y-11-p.wind*2;
    for(const side of [-1,1]) {
      const flap=p.step*4+p.breath*2;
      part(wing,m=>m.poly([[x-5,hy+4],[x-20,hy-13+side*flap],[x-12,hy+7],[x-22,hy+17+side*flap],[x+2,hy+9]]));
      part(bone,m=>m.line(x-5,hy+5,x-17,hy-7+side*flap,.7));
    }
    part(skin,m=>m.ellipse(x,hy+5,10,13).ellipse(x+8,hy+2,9,7),texture);
    part(brass,m=>m.poly([[x-1,hy-5],[x+2,hy-18],[x+6,hy-5]]));
    part(bone,m=>m.poly([[x-5,hy+15],[x-10,hy+22],[x-2,hy+18],[x+3,hy+24],[x+5,hy+14]]));
    for(let i=0;i<3;i++) {
      const by=hy-2+i*5;
      part(iron,m=>m.rect(x+12,by-2,x+23+p.strike*3,by+2));
      flat(p.strike>.2?eye:ink,m=>m.rect(x+21+p.strike*3,by-1,x+24+p.strike*3,by+2));
    }
    glint(x+9,hy-4); body.set(x+6,hy-7,bone[4]);
  } else if(kind==='snapjaw') {
    // Alligator trapper: enormous open tooth jaws, low body and spring-loaded rear legs.
    const skin=ramp('#a57961'),scale=ramp('#755258'),x=25-p.wind*2+p.strike*5,gape=3+p.wind*8-p.strike*3;
    part(scale,m=>m.poly([[x-9,y],[x-21,y-7],[x-16,y+7],[x-6,y+8]]));
    for(const side of [-1,1]) part(skin,m=>m.limb(x-8+side*5,y+2,4,x-12+side*8+p.step*2,55,3).ellipse(x-9+side*9,56,6,2));
    part(skin,m=>m.ellipse(x,y,14,9),texture);
    for(let i=0;i<4;i++) part(bone,m=>m.poly([[x-10+i*6,y-7],[x-7+i*6,y-14],[x-4+i*6,y-7]]));
    flat(ink,m=>m.poly([[x+4,y-8-gape],[x+28,y-5-gape],[x+29,y+8+gape*.2],[x+5,y+8]]));
    part(skin,m=>m.poly([[x+1,y-9-gape],[x+23,y-9-gape],[x+29,y-3-gape],[x+5,y-2-gape]]));
    part(skin,m=>m.poly([[x+4,y+4],[x+29,y+4+gape*.2],[x+24,y+10+gape*.2],[x+3,y+10]]));
    for(let i=0;i<5;i++) {
      part(bone,m=>m.poly([[x+7+i*4,y-3-gape],[x+9+i*4,y+2-gape],[x+11+i*4,y-3-gape]]));
      part(bone,m=>m.poly([[x+8+i*4,y+5],[x+10+i*4,y],[x+12+i*4,y+5]]));
    }
    glint(x+7,y-13-gape); glint(x+12,y-12-gape);
  } else if(kind==='bellows') {
    // Armoured pressure vessel: ribbed bellows, eight radial ports and a swollen warning core.
    const shell=ramp('#a28c54'),sac=ramp('#aa7768'),x=31,cy=y-5,puff=p.wind*3+p.strike*4;
    for(const side of [-1,1]) part(iron,m=>m.limb(x+side*10,y+6,3,x+side*17+p.step*2,56,2).ellipse(x+side*17,57,5,2));
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);
      part(iron,m=>m.limb(x+dx*13,cy+dy*12,3,x+dx*(23+puff),cy+dy*(21+puff),3));
      flat(p.strike>.2?hot:ink,m=>m.ellipse(x+dx*(23+puff),cy+dy*(21+puff),2,2));
    }
    part(sac,m=>m.ellipse(x,cy,19+puff,18+puff),texture);
    for(let k=-12;k<=12;k+=6) part(brass,m=>m.ellipse(x,cy+k,Math.sqrt(Math.max(0,20*20-k*k))+puff,2));
    part(shell,m=>m.ellipse(x-4,cy-2,12,15));
    part(iron,m=>m.ellipse(x-4,cy-2,7,10));
    flat(p.wind>.4?hot:eye,m=>m.rect(x-8,cy-7,x+1,cy-4));
    part(brass,m=>m.rect(x-6,cy+2,x-2,cy+9));
  } else {
    // Stationary siege drake: broad layered shell, squat feet and three upward mortar tubes.
    const shell=ramp('#708f9b'),skin=ramp('#9f9872'),x=30,cy=y-1;
    for(const side of [-1,1]) part(skin,m=>m.limb(x+side*12,cy+4,4,x+side*18,56,3).ellipse(x+side*18,57,5,2));
    part(skin,m=>m.poly([[x-17,cy+2],[x-27,cy+8],[x-19,cy+10],[x-7,cy+5]]));
    part(shell,m=>m.ellipse(x,cy-1,22,15),texture);
    part(brass,m=>m.ellipse(x,cy+7,24,5));
    for(let i=0;i<3;i++) {
      const tx=x-11+i*10,recoil=row==='active'?Math.max(0,p.strike-i*.15)*4:0,ty=cy-14-i%2*4+recoil;
      part(iron,m=>m.poly([[tx-4,cy-7],[tx-4,ty-9],[tx+2,ty-13],[tx+5,ty-9],[tx+5,cy-7]]));
      part(brass,m=>m.rect(tx-5,ty-11,tx+6,ty-7));
      flat(p.strike>.25?hot:ink,m=>m.ellipse(tx,ty-10,3,2));
    }
    part(shell,m=>m.poly([[x-18,cy-5],[x-12,cy-14],[x-3,cy-10],[x+3,cy-3],[x+15,cy-10],[x+21,cy+1]]));
    for(let i=0;i<4;i++) part(bone,m=>m.line(x-15+i*9,cy-3,x-10+i*9,cy+5,.6));
    part(skin,m=>m.ellipse(x+20,cy+4,9,6));
    flat(ink,m=>m.line(x+22,cy+7,x+29,cy+6,.7)); glint(x+22,cy);
  }
  finish(img,body,p,{shadowRx:kind==='bellows'||kind==='shellDrake'?20:16,riseScale:kind==='shellDrake'?.55:1});
}

for(const kind of ['barbel','harrier','snapjaw','bellows','shellDrake']) {
  savePng(sheet(64,64,rows.map(()=>12),(img,r,f,n)=>painter(kind,img,rows[r],f,n)),`public/sprites/${kind}.png`);
}
console.log('wrote barbel, harrier, snapjaw, bellows, shellDrake');
