// Render authored Three.js weapon meshes orthographically, then quantize to 48px sprites.
import * as THREE from 'three';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { renderWeapon, slingPart, weapons, mods } from './weapons.js';

const OUT='public/sprites/renewed';
const QA='production/qa/evidence/sprites/renewed-3d';
mkdirSync(OUT,{recursive:true}); mkdirSync(QA,{recursive:true});
const MOD_WEAPON={ricochetStorm:'echo',tollWave:'echo',twinBells:'echo',heavyClapper:'echo',bankRunner:'echo',
  featherFletch:'reed',splitBamboo:'reed',breathNotch:'reed',ironDart:'reed',longTube:'reed',
  wideFan:'fan',shellBurst:'fan',razorEdge:'fan',chokeRake:'fan',shuckShot:'fan',
  trident:'lance',channelBeam:'lance',harpoon:'lance',pikeCollar:'lance',deepSluice:'lance',
  tarPit:'mortar',mineShells:'mortar',tidalSlam:'mortar',lowArch:'mortar',hardKiln:'mortar',
  twinRings:'chakram',recall:'chakram',hookWeight:'chakram',returnWire:'chakram',shortHook:'chakram'};
const FIT={reed:{scale:.9,grip:19},fan:{scale:.64,grip:21},
  lance:{scale:.76,grip:21},mortar:{scale:.9,grip:15},chakram:{scale:.9,grip:16}};
const W=48,H=48,PIXEL=1.5;
const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(buf){let c=0xffffffff;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([size,name,data,crc]);}
function shadeColor(color,amount){return [0,1,2].map(i=>Math.max(0,Math.min(255,Math.round(color[i]*amount/24)*24)));}
function render(group){
  group.updateMatrixWorld(true);
  const rgba=new Uint8ClampedArray(W*H*4),depth=new Float32Array(W*H);depth.fill(-Infinity);
  const light=new THREE.Vector3(-.42,.58,.72).normalize();
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geo=mesh.geometry,pos=geo.attributes.position,indices=geo.index;
    const colorHex=mesh.material.color.getHex(THREE.SRGBColorSpace);
    const baseColor=[(colorHex>>16)&255,(colorHex>>8)&255,colorHex&255];
    const v=(i)=>new THREE.Vector3(pos.getX(i),pos.getY(i),pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
    const count=indices?indices.count:pos.count;
    for(let i=0;i<count;i+=3){
      const ia=indices?indices.getX(i):i,ib=indices?indices.getX(i+1):i+1,ic=indices?indices.getX(i+2):i+2;
      const a=v(ia),b=v(ib),c=v(ic),normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if(normal.z<0)normal.negate();
      const lighting=.58+.42*Math.max(0,normal.dot(light));
      const rgb=shadeColor(baseColor,lighting),alpha=mesh.userData.mask?0:255;
      const sx=[24+a.x/PIXEL,24+b.x/PIXEL,24+c.x/PIXEL],sy=[24-a.y/PIXEL,24-b.y/PIXEL,24-c.y/PIXEL];
      const minX=Math.max(0,Math.floor(Math.min(...sx))),maxX=Math.min(W-1,Math.ceil(Math.max(...sx)));
      const minY=Math.max(0,Math.floor(Math.min(...sy))),maxY=Math.min(H-1,Math.ceil(Math.max(...sy)));
      const den=(sy[1]-sy[2])*(sx[0]-sx[2])+(sx[2]-sx[1])*(sy[0]-sy[2]);if(Math.abs(den)<1e-7)continue;
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
        const px=x+.5,py=y+.5;
        const u=((sy[1]-sy[2])*(px-sx[2])+(sx[2]-sx[1])*(py-sy[2]))/den;
        const v=((sy[2]-sy[0])*(px-sx[2])+(sx[0]-sx[2])*(py-sy[2]))/den;
        const w=1-u-v;if(u<-.001||v<-.001||w<-.001)continue;
        const z=u*a.z+v*b.z+w*c.z,at=y*W+x;if(z<depth[at])continue;depth[at]=z;
        const q=at*4;rgba[q]=rgb[0];rgba[q+1]=rgb[1];rgba[q+2]=rgb[2];rgba[q+3]=alpha;
      }
    }
  });
  const original=new Uint8ClampedArray(rgba);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const at=(y*W+x)*4;if(original[at+3])continue;
    if((x>0&&original[at-1])||(x<W-1&&original[at+7])||(y>0&&original[at-W*4+3])||(y<H-1&&original[at+W*4+3])){
      rgba[at]=32;rgba[at+1]=36;rgba[at+2]=43;rgba[at+3]=255;
    }
  }
  return {data:rgba};
}
function dispose(group){group.traverse(mesh=>mesh.geometry?.dispose?.());}
function checked(id,image){
  const alphaX=[],alphaY=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(image.data[(y*W+x)*4+3]){alphaX.push(x);alphaY.push(y);}
  const bounds=[Math.min(...alphaX),Math.min(...alphaY),Math.max(...alphaX),Math.max(...alphaY)];
  if(bounds[0]<2||bounds[1]<2||bounds[2]>45||bounds[3]>45)throw new Error(`${id} touches sprite edge: ${bounds.join(',')}`);
  return image;
}
const rendered={};
// Bell Sling: eight headings per layer, rig3d's 32 degree camera, one art px = 1.5 logical px.
// A mod layer is hidden where the part it sits on is nearer, so layers stack without a depth buffer.
const SLING={echo:null,'echo-bell':null,ricochetStorm:'echo-bell',tollWave:'echo-bell',twinBells:'echo-bell',
  heavyClapper:'echo-bell',bankRunner:'echo'};
const sling={};
for(const [id,under] of Object.entries(SLING)){
  sling[id]=Array.from({length:8},(_,dir)=>{
    const view=new THREE.Group(),turn=new THREE.Group();
    view.rotation.x=THREE.MathUtils.degToRad(32);turn.rotation.y=-dir*Math.PI/4;view.add(turn);
    turn.add(slingPart(id));
    if(under){const mask=slingPart(under);mask.traverse(mesh=>{mesh.userData.mask=true;});turn.add(mask);}
    const image=checked(`${id} dir ${dir}`,render(view));dispose(view);return image;
  });
  const sheet=new Uint8ClampedArray(8*W*H*4);
  sling[id].forEach((image,dir)=>{for(let y=0;y<H;y++)sheet.set(image.data.subarray(y*W*4,(y+1)*W*4),(y*8*W+dir*W)*4);});
  writeFileSync(`${OUT}/${id}.png`,pngSized({data:sheet},8*W,H));
}
rendered.echo={data:new Uint8ClampedArray(sling.echo[0].data)};
const over=(to,from)=>{for(let q=0;q<from.length;q+=4)if(from[q+3])to.set(from.subarray(q,q+4),q);};
over(rendered.echo.data,sling['echo-bell'][0].data);
for(const id of Object.keys(SLING).slice(2))rendered[id]=sling[id][0];
// Sling review: rows are loaded base, each mod, all mods, then released; columns are the eight headings.
{
  const layers=[[],...Object.keys(SLING).slice(2).map(id=>[id]),Object.keys(SLING).slice(2),null];
  const S=3,width=8*W*S,height=layers.length*H*S,data=new Uint8ClampedArray(width*height*4);
  for(let q=0;q<data.length;q+=4)data.set([62,78,82,255],q);
  layers.forEach((extra,row)=>{for(let dir=0;dir<8;dir++){
    const stack=extra?['echo','echo-bell',...extra]:['echo'];
    for(const id of stack)for(let y=0;y<H*S;y++)for(let x=0;x<W*S;x++){
      const src=sling[id][dir].data,from=(Math.floor(y/S)*W+Math.floor(x/S))*4;
      if(src[from+3])data.set(src.subarray(from,from+4),((row*H*S+y)*width+dir*W*S+x)*4);
    }
  }});
  writeFileSync(`${QA}/sling-preview.png`,pngSized({data},width,height));
}
for(const id of [...weapons,...mods]){
  if(id in rendered)continue;
  const weapon=MOD_WEAPON[id]??id,fit=FIT[weapon],group=renderWeapon(weapon,mods.includes(id)?id:null);
  group.scale.setScalar(fit.scale);group.position.x=(fit.grip-24)*PIXEL;
  rendered[id]=render(group);dispose(group);
  checked(id,rendered[id]);writeFileSync(`${OUT}/${id}.png`,pngSized(rendered[id],W,H));
}
// Review contact sheet: first column is each base weapon; five following cells show its mods composed on it.
const REVIEW_SCALE=3;
const preview={data:new Uint8ClampedArray(6*W*REVIEW_SCALE*6*H*REVIEW_SCALE*4),width:6*W*REVIEW_SCALE,height:6*H*REVIEW_SCALE};
const modSets=[['ricochetStorm','tollWave','twinBells','heavyClapper','bankRunner'],['featherFletch','splitBamboo','breathNotch','ironDart','longTube'],
  ['wideFan','shellBurst','razorEdge','chokeRake','shuckShot'],['trident','channelBeam','harpoon','pikeCollar','deepSluice'],
  ['tarPit','mineShells','tidalSlam','lowArch','hardKiln'],['twinRings','recall','hookWeight','returnWire','shortHook']];
for(let row=0;row<6;row++)for(let col=0;col<6;col++){
  const baseId=weapons[row],layer=col?rendered[modSets[row][col-1]]:null,baseImg=rendered[baseId];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const from=(y*W+x)*4,top=layer?.data[from+3]?layer.data:baseImg.data;
    for(let sy=0;sy<REVIEW_SCALE;sy++)for(let sx=0;sx<REVIEW_SCALE;sx++){
      const to=(((row*H+y)*REVIEW_SCALE+sy)*preview.width+(col*W+x)*REVIEW_SCALE+sx)*4;
      preview.data.set(top.subarray(from,from+4),to);
    }
  }
}
function pngSized(image,width,height){
  const raw=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++){const at=y*(width*4+1);raw[at]=0;Buffer.from(image.data.buffer,image.data.byteOffset+y*width*4,width*4).copy(raw,at+1);}
  const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
writeFileSync(`${QA}/weapons-preview.png`,pngSized(preview,preview.width,preview.height));
console.log(`built ${weapons.length} weapons and ${mods.length} mod parts; preview ${QA}/weapons-preview.png`);
