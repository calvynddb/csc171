// node scripts/art/import-gemini.mjs <id>
// Sources stay untouched; all sampling is from their full-resolution pixels.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Img, savePng, upscale, hex } from './paint.mjs';
import { readPng } from './review-sheet.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
// Leave room to the left of the hood for the launch pose's full trailing cape.
const config={height:52,cell:[96,96],anchor:[60,90]};
// Landmarks in the untouched frame PNGs: eye centres and the forward hand's grip.
// Eye separation is rotation invariant; pose height and cape width are not scale
// references. The last two death poses have no eyes, so use the visible pauldron.
const animations={
  idle:{source:'idle',eyes:[[[232,148],[253,148]],[[233,147],[255,146]],[[216,140],[238,139]],[[235,142],[257,142]]],
    hands:[[311,270],[323,270],[313,247],[326,253]],holds:[0,0,0,1,1,2,2,2,3,3,3,3],seconds:1.2},
  walk:{source:'run',eyes:[[[243,160],[262,161]],[[261,191],[280,191]],[[245,135],[265,135]],[[263,126],[283,126]],[[265,146],[285,146]],[[244,90],[263,90]]],
    hands:[[302,236],[303,265],[294,227],[301,210],[299,226],[306,160]],lift:[0,0,1,0,0,1],holds:[0,0,1,2,2,2,3,3,4,5,5,5],seconds:.6},
  dodge:{source:'dodge',eyes:[[[228,155],[251,156]],[[367,186],[391,189]],[[341,223],[366,232]],[[336,130],[359,131]],[[265,93],[287,93]]],
    hands:[[286,249],[470,270],[314,288],[403,288],[352,200]],floor:[366,366,366,334,334],lift:[0,4,7,3,0],holds:[0,0,1,1,2,2,2,3,3,4,4,4],seconds:.18},
  fire:{source:'aim_fire',eyes:[[[235,296],[258,295]],[[203,294],[227,295]],[[211,286],[233,279]],[[216,305],[239,305]]],
    hands:[[322,359],[306,339],[313,291],[304,392]],holds:[0,0,1,1,1,1,2,2,3,3,3,3],seconds:.28},
  hit:{source:'hit',eyes:[[[177,235],[205,227]],[[153,208],[181,206]],[[255,267],[283,267]],[[207,308],[234,308]]],
    hands:[[338,333],[274,355],[317,370],[310,378]],holds:[0,0,1,1,1,2,2,2,3,3,3,3],seconds:.36},
  death:{source:'death',eyes:[[[170,174],[194,168]],[[193,271],[216,271]],[[209,359],[232,365]],null,null],
    hood:[[182,171],[204,271],[220,362],[227,517],[210,542]],
    shoulders:[null,[107,303],null,[153,490],[128,500]],
    hands:[[290,289],[244,426],[251,506],[257,549],[256,552]],floor:[558,558,558,558,558],
    holds:[0,0,1,1,2,2,2,3,3,4,4,4],seconds:.9},
};
const weaponGrips={echo:[12,25],reed:[12,25],fan:[11,25],lance:[15,25],mortar:[17,35],chakram:[10,25]};
const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
function magenta(r,g,b) {
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
  const hue=d===0?0:((hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360;
  return distance([r,g,b],[255,0,255])<70**2 || (hue>=275&&hue<=335&&d/Math.max(1,hi)>.3);
}
function clean(image,floor=image.h) {
  for(let i=0;i<image.d.length;i+=4) {
    if(Math.floor(i/4/image.w)>=floor || image.d[i+3]<128 || magenta(...image.d.subarray(i,i+3))) image.d.fill(0,i,i+4);
    else image.d[i+3]=255;
  }
  const seen=new Uint8Array(image.w*image.h),components=[];
  for(let y=0;y<image.h;y++) for(let x=0;x<image.w;x++) {
    const start=y*image.w+x;if(seen[start]||!image.has(x,y)) continue;
    const pixels=[start];seen[start]=1;let left=x,right=x,top=y,bottom=y;
    for(let j=0;j<pixels.length;j++) {
      const p=pixels[j],px=p%image.w,py=Math.floor(p/image.w);
      left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        const xx=px+dx,yy=py+dy,n=yy*image.w+xx;
        if(image.has(xx,yy)&&!seen[n]) {seen[n]=1;pixels.push(n);}
      }
    }
    components.push({left,right,top,bottom,pixels});
  }
  components.sort((a,b)=>b.pixels.length-a.pixels.length);
  if(!components.length) throw new Error('Empty player source frame');
  for(const c of components.slice(1)) for(const p of c.pixels) image.d.fill(0,p*4,p*4+4);
  return {...components[0],image};
}
function eyeCentre(image,[cx,cy]) {
  let weight=0,x=0,y=0;
  for(let yy=cy-7;yy<=cy+7;yy++) for(let xx=cx-9;xx<=cx+9;xx++) {
    const c=image.get(xx,yy);
    if(c&&c[1]>145&&c[2]>145&&c[0]<185&&c[1]-c[0]>20) {weight++;x+=xx;y+=yy;}
  }
  if(!weight) throw new Error(`Missing eye landmark at ${cx},${cy}`);
  return [x/weight,y/weight];
}
function pauldronArea(image,[cx,cy]) {
  const metal=(x,y)=>{const c=image.get(x,y);return c&&Math.abs(x-cx)<48&&Math.abs(y-cy)<48&&c[0]>28&&c[2]>=c[0]&&c[2]-c[0]<45&&c[1]>=c[0]-5;};
  const seen=new Set();let largest=0;
  for(let y=cy-47;y<cy+48;y++) for(let x=cx-47;x<cx+48;x++) if(metal(x,y)&&!seen.has(y*image.w+x)) {
    const pixels=[[x,y]];seen.add(y*image.w+x);
    for(let i=0;i<pixels.length;i++) for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const [px,py]=pixels[i],xx=px+dx,yy=py+dy,p=yy*image.w+xx;
      if(metal(xx,yy)&&!seen.has(p)) {seen.add(p);pixels.push([xx,yy]);}
    }
    largest=Math.max(largest,pixels.length);
  }
  if(!largest) throw new Error('Missing pauldron landmark');
  return largest;
}
function paletteFrom(master) {
  const histogram=new Map();
  for(let i=0;i<master.d.length;i+=16) if(master.d[i+3]) {
    const c=Array.from(master.d.subarray(i,i+3)),key=c.map(v=>v>>3).join(',');
    const entry=histogram.get(key);
    if(entry) {entry.n++;for(let k=0;k<3;k++) entry.sum[k]+=c[k];}
    else histogram.set(key,{sum:c.slice(),n:1,c});
  }
  const samples=[...histogram.values()].map(e=>({...e,mean:e.sum.map(v=>v/e.n)}));
  let centers=[samples.reduce((a,b)=>a.n>b.n?a:b).mean];
  while(centers.length<32) centers.push(samples.reduce((a,b)=>{
    const score=p=>Math.min(...centers.map(c=>distance(c,p.mean)))*Math.sqrt(p.n);
    return score(a)>score(b)?a:b;
  }).mean);
  for(let pass=0;pass<16;pass++) {
    const groups=centers.map(()=>({sum:[0,0,0],n:0}));
    for(const p of samples) {
      let at=0;centers.forEach((c,i)=>{if(distance(p.mean,c)<distance(p.mean,centers[at])) at=i;});
      const g=groups[at];g.n+=p.n;for(let k=0;k<3;k++) g.sum[k]+=p.mean[k]*p.n;
    }
    centers=centers.map((c,i)=>groups[i].n?groups[i].sum.map(v=>v/groups[i].n):c);
  }
  // Use actual master colours, rather than introducing new centroid colours.
  return centers.map(c=>[...samples.reduce((a,b)=>distance(a.c,c)<distance(b.c,c)?a:b).c,255]);
}
function samplePose(pose,scale,config,palette) {
  const image=new Img(...config.cell),[ax,ay]=config.anchor,source=pose.image;
  const left=Math.floor(ax+(pose.left-pose.torso)*scale),right=Math.ceil(ax+(pose.right+1-pose.torso)*scale);
  const top=Math.floor(ay-(pose.bottom+1-pose.top)*scale);
  if(left<1||right>=image.w||top<1) throw new Error(`Player frame would clip: ${pose.file}`);
  let drift=0,count=0;
  for(let y=top;y<ay;y++) for(let x=left;x<right;x++) {
    const x0=pose.torso+.5+(x-ax-.5)/scale,x1=x0+1/scale;
    const y0=pose.bottom+1+(y-ay)/scale,y1=y0+1/scale;
    const rgb=[0,0,0];let area=0;
    for(let sy=Math.floor(y0);sy<Math.ceil(y1);sy++) for(let sx=Math.floor(x0);sx<Math.ceil(x1);sx++) {
      const c=source.get(sx,sy);if(!c) continue;
      const a=Math.max(0,Math.min(sx+1,x1)-Math.max(sx,x0))*Math.max(0,Math.min(sy+1,y1)-Math.max(sy,y0));
      area+=a;for(let k=0;k<3;k++) rgb[k]+=c[k]*a;
    }
    if(area*scale*scale<.45) continue;
    for(let k=0;k<3;k++) rgb[k]/=area;
    const color=palette.reduce((a,b)=>distance(a,rgb)<distance(b,rgb)?a:b);
    image.set(x,y,color);drift+=Math.sqrt(distance(color,rgb));count++;
  }
  // Discard single-pixel islands introduced at tiny cape tips, then close the
  // exterior with the master's darkest tone. All exported alpha is binary.
  const copy=image.copy();
  for(let y=0;y<image.h;y++) for(let x=0;x<image.w;x++) if(copy.has(x,y)) {
    let neighbours=0;
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) if((dx||dy)&&copy.has(x+dx,y+dy)) neighbours++;
    if(!neighbours) image.d.fill(0,image.i(x,y),image.i(x,y)+4);
  }
  const dark=palette.reduce((a,b)=>a[0]+a[1]+a[2]<b[0]+b[1]+b[2]?a:b),body=image.copy();
  for(let y=1;y<image.h-1;y++) for(let x=1;x<image.w-1;x++) if(!body.has(x,y)&&
    (body.has(x-1,y)||body.has(x+1,y)||body.has(x,y-1)||body.has(x,y+1))) image.set(x,y,dark);
  let ground=0;
  for(let y=0;y<image.h;y++) for(let x=0;x<image.w;x++) if(image.has(x,y)) ground=Math.max(ground,y);
  const shift=ay-(pose.lift??0)-ground,registered=new Img(image.w,image.h);
  registered.blit(image,0,shift);
  return {image:registered,shift,drift:drift/Math.max(1,count)};
}
function contactSheet(spec,rows,out) {
  const [w,h]=spec.cell,sheet=new Img(w*Math.max(...rows.map(r=>r.length))*4,(h*4+16)*rows.length);
  const glyphs={a:'010101111101101',d:'110101101101110',e:'111100110100111',f:'111100110100100',g:'011100101101011',h:'101101111101101',i:'111010010010111',k:'101101110101101',l:'100100100100111',o:'010101101101010',r:'110101110101101',t:'111010010010010',w:'101101111111101'};
  for(let y=0;y<sheet.h;y++) for(let x=0;x<sheet.w;x++) sheet.set(x,y,hex((Math.floor(x/16)+Math.floor(y/16))%2?'#25363b':'#1b292e'));
  rows.forEach((frames,r)=>{
    [...spec.rows[r]].forEach((letter,j)=>[...glyphs[letter]].forEach((v,i)=>{if(v==='1') sheet.set(4+j*4+i%3,r*(h*4+16)+4+Math.floor(i/3),hex('#c7d6ce'));}));
    frames.forEach((frame,f)=>{
      const x=f*w*4,y=r*(h*4+16)+16;
      for(let xx=0;xx<w*4;xx++) sheet.set(x+xx,y+spec.anchor[1]*4+4,hex('#61706d'));
      for(let yy=0;yy<h*4;yy++) sheet.set(x+spec.anchor[0]*4+2,y+yy,hex('#3d5357'));
      sheet.blit(upscale(frame,4),x,y);
    });
  });
  savePng(sheet,out);
}
function writePreview(spec,out) {
  const player=readFileSync(resolve(out,'player.png')).toString('base64');
  const weapons=readFileSync(resolve(root,'public/sprites/weapons.png')).toString('base64');
  const data=JSON.stringify({spec,animations,weaponGrips});
  writeFileSync(resolve(out,'preview.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><title>Gemini player registration</title>
<style>body{background:#17282e;color:#d9e5dd;font:16px system-ui;margin:24px}h2{margin-top:40px}canvas{image-rendering:pixelated;background:repeating-conic-gradient(#25363b 0% 25%,#1b292e 0% 50%) 0/32px 32px}figure{margin:0}figcaption{padding:8px 0}.bodies,.weapons{display:flex;gap:16px;overflow:auto}.weapons canvas{width:256px;height:192px}.weapons{flex-wrap:wrap}label{margin-right:20px}input[type=range]{width:260px}</style>
<h1>Gemini player · 4× registration preview</h1><p>Every game row, both facings, all six held weapons. Grey line = common ground; cyan cross = per-frame hand. Dodge and death hide the held weapon, matching the renderer. Pause and scrub to inspect each held frame.</p>
<label><input id="pause" type="checkbox"> Pause</label><label>Frame <input id="frame" type="range" min="0" max="11" value="0"><output id="number">0</output></label>
<main></main><script>
const {spec,animations,weaponGrips}=${data},[sourceAnchorX,ay]=spec.anchor,ax=64;
const player=new Image(),weapons=new Image();player.src='data:image/png;base64,${player}';weapons.src='data:image/png;base64,${weapons}';
const cards=[],main=document.querySelector('main'),pause=document.querySelector('#pause'),slider=document.querySelector('#frame');
for(const row of spec.rows){const section=document.createElement('section');section.innerHTML='<h2>'+row+' ← '+animations[row].source+'</h2><p>12 eased holds: '+animations[row].holds.join(' ')+'</p><div class="bodies"></div><div class="weapons"></div>';main.append(section);
 for(const facing of [1,-1])for(const weapon of [null,...Object.keys(weaponGrips)]){const figure=document.createElement('figure'),canvas=document.createElement('canvas'),caption=document.createElement('figcaption');canvas.width=512;canvas.height=384;caption.textContent=(facing===1?'Right':'Left')+' · '+(weapon??'body');figure.append(canvas,caption);section.querySelector(weapon?'.weapons':'.bodies').append(figure);cards.push({row,facing,weapon,canvas,caption});}}
const start=performance.now();function draw(now){const manual=pause.checked||document.activeElement===slider;document.querySelector('#number').value=slider.value;
for(const card of cards){const {row,facing,weapon,canvas}=card,c=canvas.getContext('2d'),loop=row==='idle'||row==='walk',duration=spec.seconds[row]*1000;
 const phase=loop?((now-start)%duration)/duration:Math.min(1,((now-start)%(duration+700))/duration),f=manual?+slider.value:Math.min(11,Math.floor(phase*12)),[hx,hy]=spec.grips[row][f];
 c.setTransform(4,0,0,4,0,0);c.clearRect(0,0,128,96);c.imageSmoothingEnabled=false;c.strokeStyle='#61706d';c.lineWidth=.25;c.beginPath();c.moveTo(0,ay+1);c.lineTo(128,ay+1);c.moveTo(ax+.5,0);c.lineTo(ax+.5,96);c.stroke();
 c.save();c.translate(ax,ay);c.scale(facing,1);c.drawImage(player,f*96,spec.rows.indexOf(row)*96,96,96,-sourceAnchorX,-ay,96,96);c.restore();
 if(weapon&&row!=='death'&&row!=='dodge'){const grip=weaponGrips[weapon],wi=Object.keys(weaponGrips).indexOf(weapon),angle=facing===1?0:Math.PI;c.save();c.translate(ax+hx*facing,ay+hy);c.rotate(angle);if(facing===-1)c.scale(1,-1);
 const x=-Math.round(grip[0]*31/48),y=-Math.round(grip[1]*31/48);c.drawImage(weapons,wi*48,0,48,48,x,y,31,31);c.restore();}
 c.strokeStyle='#73dfd0';c.lineWidth=.5;c.beginPath();c.moveTo(ax-2+hx*facing,ay+hy);c.lineTo(ax+2+hx*facing,ay+hy);c.moveTo(ax+hx*facing,ay-2+hy);c.lineTo(ax+hx*facing,ay+2+hy);c.stroke();card.caption.textContent=(facing===1?'Right':'Left')+' · '+(weapon??'body')+' · source '+(animations[row].holds[f]+1);}
requestAnimationFrame(draw);}Promise.all([player.decode(),weapons.decode()]).then(()=>requestAnimationFrame(draw));
</script></html>`);
}
function importActor(id) {
  if(id!=='player') throw new Error(`Unsupported Gemini actor: ${id??'(missing)'} (available: player)`);
  const base=resolve(root,'design/art/gemini/player'),strips=resolve(base,'strips');
  const sourceManifest=JSON.parse(readFileSync(resolve(strips,'manifest.json'),'utf8')),sources={};
  for(const [row,anim] of Object.entries(animations)) {
    const files=sourceManifest.assets[anim.source].frames;
    if(files.length!==anim.hands.length) throw new Error(`${row}: source frame count changed`);
    sources[row]=files.map((file,i)=>{
      const pose=clean(readPng(resolve(strips,file)),anim.floor?.[i]);
      const eyes=anim.eyes[i]?.map(p=>eyeCentre(pose.image,p));
      return {...pose,file,eyes,torso:eyes?(eyes[0][0]+eyes[1][0])/2:anim.hood[i][0],
        feature:eyes?Math.hypot(eyes[0][0]-eyes[1][0],eyes[0][1]-eyes[1][1]):null,
        lift:anim.lift?.[i]??0};
    });
  }
  const reference=sources.idle[0],commonScale=(config.height-2)/(reference.bottom-reference.top+1),palette=paletteFrom(reference.image);
  const rows={},unique={},grips={},metrics={},holds={};
  const deathReference=sources.death[1],deathArea=pauldronArea(deathReference.image,animations.death.shoulders[1]);
  const round=n=>+n.toFixed(3);
  for(const [row,anim] of Object.entries(animations)) {
    const hands=[];metrics[row]=[];
    unique[row]=sources[row].map((pose,i)=>{
      const correction=pose.feature?reference.feature/pose.feature:
        reference.feature/deathReference.feature*Math.sqrt(deathArea/pauldronArea(pose.image,anim.shoulders[i]));
      const scale=commonScale*correction,sampled=samplePose(pose,scale,config,palette),[hx,hy]=anim.hands[i];
      // At this size an authored eye can cover less than one output pixel. Snap
      // those two light landmarks to the shared palette instead of averaging
      // them away on alternating frames. Dying eyes retain their authored fade.
      if(pose.eyes&&!(row==='death'&&i>=2)) {
        const eyeInk=palette.filter(c=>c[1]>145&&c[2]>145).reduce((a,b)=>b[1]+b[2]-2*b[0]>a[1]+a[2]-2*a[0]?b:a);
        for(const [ex,ey] of pose.eyes) sampled.image.set(Math.round(config.anchor[0]+(ex-pose.torso)*scale),
          Math.round(config.anchor[1]+(ey+.5-pose.bottom-1)*scale-.5+sampled.shift),eyeInk);
      }
      const hand=[Math.round((hx-pose.torso)*scale),Math.round((hy-pose.bottom-1)*scale+sampled.shift)];
      if(!sampled.image.has(config.anchor[0]+hand[0],config.anchor[1]+hand[1])) {
        const nearby=[];
        for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) if(sampled.image.has(config.anchor[0]+hand[0]+dx,config.anchor[1]+hand[1]+dy)) nearby.push([dx,dy]);
        nearby.sort((a,b)=>a[0]**2+a[1]**2-b[0]**2-b[1]**2);
        if(!nearby.length) throw new Error(`Hand landmark missed exported pixels: ${pose.file}`);
        hand[0]+=nearby[0][0];hand[1]+=nearby[0][1];
      }
      hands.push(hand);
      let ground=0,top=config.cell[1];
      for(let y=0;y<sampled.image.h;y++) for(let x=0;x<sampled.image.w;x++) if(sampled.image.has(x,y)) {ground=Math.max(ground,y);top=Math.min(top,y);}
      // Measure exported cyan eyes independently of the source registration.
      const ey=pose.eyes?(pose.eyes[0][1]+pose.eyes[1][1])/2:null;
      const eyeY=ey===null?null:config.anchor[1]+(ey-pose.bottom-1)*scale+sampled.shift;
      const halves=[[],[]];
      if(eyeY!==null) for(let y=Math.floor(eyeY)-3;y<=Math.ceil(eyeY)+3;y++) for(let x=config.anchor[0]-8;x<=config.anchor[0]+8;x++) {
        const c=sampled.image.get(x,y);
        if(c&&c[1]>145&&c[2]>145&&c[1]-c[0]>20) halves[x<config.anchor[0]?0:1].push(x);
      }
      const rasterHoodX=halves.every(h=>h.length)?round(halves.reduce((s,h)=>s+h.reduce((a,b)=>a+b,0)/h.length,0)/2):null;
      metrics[row].push({file:pose.file,sourceGroundY:pose.bottom,sourceHoodX:round(pose.torso),feature:pose.feature?'eye separation':'pauldron area',
        scaleCorrection:round(correction),scale:round(scale),groundY:ground,hoodX:config.anchor[0],rasterEyeCentreX:rasterHoodX,
        height:ground-top+1,lift:pose.lift,hand,handOnBody:sampled.image.has(config.anchor[0]+hand[0],config.anchor[1]+hand[1]),snapDrift:round(sampled.drift)});
      return sampled.image;
    });
    holds[row]=anim.holds;rows[row]=anim.holds.map(i=>unique[row][i]);grips[row]=anim.holds.map(i=>hands[i]);
  }
  const manifestPath=resolve(root,'public/sprites/manifest.json'),manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  const spec={...manifest[id],cell:config.cell,anchor:config.anchor,height:config.height,rows:Object.keys(rows),
    frames:Object.fromEntries(Object.keys(rows).map(row=>[row,12])),seconds:Object.fromEntries(Object.entries(animations).map(([row,anim])=>[row,anim.seconds])),grips};
  const sheet=new Img(config.cell[0]*12,config.cell[1]*spec.rows.length);
  spec.rows.forEach((row,r)=>rows[row].forEach((frame,f)=>sheet.blit(frame,f*config.cell[0],r*config.cell[1])));
  const out=resolve(root,'production/qa/evidence/sprites',`gemini-${id}`);mkdirSync(out,{recursive:true});
  const colors=new Set(),alpha=new Set();let magentaPixels=0;
  for(let i=0;i<sheet.d.length;i+=4) {
    alpha.add(sheet.d[i+3]);
    if(sheet.d[i+3]) {colors.add(sheet.d.subarray(i,i+3).join(','));if(magenta(...sheet.d.subarray(i,i+3))) magentaPixels++;}
  }
  const report={id,commonScale,referenceEyeSeparation:reference.feature,height:config.height,colors:colors.size,alpha:[...alpha].sort((a,b)=>a-b),magentaPixels,poses:metrics,holds,
    registration:'Ground y is measured from exported alpha. Hood x is the source eye-pair midpoint mapped into the atlas; rasterEyeCentreX independently measures the exported cyan eye pixels (null when absent). Only run up poses have a 1px lift; dodge has an explicit 0,4,7,3,0px arc.',
    weaponGrips,weaponChecks:{weapons:Object.keys(weaponGrips),facings:['right','left'],rows:['idle','walk','fire','hit'],
      maxPivotRoundingError:round(Math.max(...Object.values(weaponGrips).flat().map(p=>Math.abs(p*31/48-Math.round(p*31/48))))),preview:'preview.html'},
    warnings:['All six run frames lead with the same leg. A clean opposite step requires repainting; the cycle is retained without mirrored armour.',
      'The source action sheets change body proportions. Eye/pauldron registration preserves these authored poses rather than scaling each pose to a fixed height.']};
  savePng(sheet,resolve(root,'public/sprites',spec.file));manifest[id]=spec;writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  writeFileSync(resolve(base,'frames.json'),JSON.stringify({source:'strips/manifest.json',rows:holds,commonScale},null,2)+'\n');
  contactSheet(spec,Object.values(unique),resolve(out,'contact-sheet-4x.png'));
  savePng(sheet,resolve(out,'player.png'));
  writePreview(spec,out);
  writeFileSync(resolve(out,'import-report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
}
try {if(process.argv.length!==3) throw new Error('Usage: node scripts/art/import-gemini.mjs <id>');importActor(process.argv[2]);}
catch(error) {console.error(error.message);process.exitCode=1;}
