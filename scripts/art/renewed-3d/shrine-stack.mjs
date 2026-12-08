// Authored top-down slices of the Tide Shrine bell house: one 24x24 slice per art px of height, ground slice left.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const SIZE=24, COUNT=20;
const stone=[88,112,110], stoneLight=[132,158,148], wood=[116,82,58], bronze=[190,134,70], gold=[240,196,116], roof=[62,128,122];
function voxel(z,x,y) {
  const r=Math.hypot(x,y), box=Math.max(Math.abs(x),Math.abs(y)), oct=Math.max(box,(Math.abs(x)+Math.abs(y))*.72);
  if(z<3) return oct<11 ? (z===2&&oct>9 ? stoneLight : stone) : null;
  if(z<5) return oct<9 ? (z===4&&oct>7 ? stoneLight : stone) : null;
  if(z<14 && Math.abs(Math.abs(x)-6.5)<1 && Math.abs(Math.abs(y)-6.5)<1) return wood;
  if(z>=6 && z<=11 && r<[5,4.6,4,3.6,3,2][z-6]) return z===6 ? gold : bronze;
  if(z===12 && r<1.2) return gold;
  if(z>=14 && z<18) return box<[10,8,6,4][z-14] ? (box>[10,8,6,4][z-14]-1.2 ? gold : roof) : null;
  if(z>=18) return box<1.2 ? gold : null;
  return null;
}
const width=SIZE*COUNT, raw=Buffer.alloc((width*4+1)*SIZE);
for(let z=0;z<COUNT;z++) for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
  const color=voxel(z,x+.5-SIZE/2,y+.5-SIZE/2);
  if(color) raw.set([...color,255],y*(width*4+1)+1+(z*SIZE+x)*4);
}
const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
const crc=buf=>{let c=0xffffffff;for(const b of buf)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;};
const chunk=(type,data)=>{const name=Buffer.from(type),size=Buffer.alloc(4),sum=Buffer.alloc(4);size.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([name,data])));return Buffer.concat([size,name,data,sum]);};
const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(SIZE,4);header[8]=8;header[9]=6;
writeFileSync('public/sprites/renewed/shrine-stack.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
console.log(`shrine stack ${COUNT} slices of ${SIZE}x${SIZE}`);
