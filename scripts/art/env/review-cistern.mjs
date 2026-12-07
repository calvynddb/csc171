// Run against `npm run dev`: node scripts/art/env/review-cistern.mjs [dev URL] [output directory] [--player]
// An isolated render fixture: never steps a game or consumes either simulation RNG.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const out=process.argv[3]??'production/qa/evidence/sprites';
const executablePath=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const browser=await chromium.launch({executablePath,headless:true});
try {
  const page=await browser.newPage({viewport:{width:1600,height:896}});
  page.on('pageerror',error=>console.error(error.message));
  await page.goto(process.argv[2]??'http://127.0.0.1:3000');
  await page.evaluate(async()=>{
    const [{createGame},{parseMeta,upgradedBuild},{spawnBoss},{makeStripRenderer},{loadSpriteManifest}]=await Promise.all([
      import('/src/crawler/simulation.ts'),import('/src/crawler/meta.ts'),import('/src/crawler/bosses.ts'),
      import('/src/crawler/render.ts'),import('/src/crawler/art.ts')]);
    await loadSpriteManifest();
    const game=createGame(171),top=0;
    const failRng=()=>{throw new Error('renderer consumed simulation RNG');};
    Object.assign(game,{time:2,tick:120,liveKit:true,rushOn:true,room:'combat',combatRng:failRng,decorationRng:failRng});
    Object.assign(game.player,{x:400,y:224,build:upgradedBuild('reed'),angle:-0.8});
    game.enemies=[{kind:'warden',x:278,y:290,id:900,affix:null,hp:40,maxHp:40,phase:'telegraph',timer:0.3,
      angle:-0.5,aimX:400,aimY:224,hit:false,vx:0,vy:0,hitFlash:0,stun:0,slow:0,marked:0,scratch:0,born:0}];
    game.boss=Object.assign(spawnBoss('keeper',1),{x:540,y:174,action:'charge',phase:'telegraph',timer:0.35,angle:2.2,aimX:400,aimY:330});
    game.projectiles=[{id:999,x:485,y:309,vx:-160,vy:0,life:1,bounces:0,bounced:false,damage:0,
      owner:'enemy',source:'harrier',motion:'shot',pierce:0,hitIds:[]}];
    const walls=[{x:176,y:110,w:150,h:40},{x:548,y:270,w:100,h:38}];
    const plan={shell:'pillars',cover:0,walls,waves:[],budget:0,target:0,opportunity:'',counters:[],predictedLoss:0,score:0,fallback:false,theme:'cistern'};
    const chunk={index:0,top,plan,entered:true,encounterTicks:500,cursors:[],activated:[],gateOpen:false};
    const run={game,chunks:[chunk],parked:[],furthestChunk:0,windowsClosed:0,windows:[],finished:false,
      options:{gated:true,tide:false,living:false,memory:null},tideY:900,furthestY:224,sideTicks:{west:0,east:0},dormant:[]};
    const lobby={game,meta:parseMeta(null),gateOpen:false,shopOpen:false};
    const canvas=document.createElement('canvas'); canvas.width=1600; canvas.height=896;
    document.body.replaceChildren(canvas); document.body.style.cssText='margin:0;background:#0b0a12';
    canvas.style.cssText='display:block;width:1600px;height:896px;image-rendering:pixelated';
    const draw=makeStripRenderer(canvas,{motion:true,flash:true});
    const snapshot=JSON.stringify(game);
    for(let i=0;i<12;i++) { draw(lobby,run,[],0,120); await new Promise(r=>setTimeout(r,50)); }
    if(JSON.stringify(game)!==snapshot) throw new Error('render fixture changed game state');
    const samples=[];
    for(let i=0;i<60;i++) { const t=performance.now(); draw(lobby,run,[],0,120); samples.push(performance.now()-t); }
    samples.sort((a,b)=>a-b);
    window.cisternReview={canvas,draw,lobby,run,snapshot,medianMs:samples[30],p95Ms:samples[57]};
  });
  mkdirSync(out,{recursive:true});
  await page.locator('canvas').screenshot({path:`${out}/slice-cistern.png`});
  console.log(await page.evaluate(()=>({medianMs:window.cisternReview.medianMs,p95Ms:window.cisternReview.p95Ms,simulationUnchanged:JSON.stringify(window.cisternReview.run.game)===window.cisternReview.snapshot})));
  console.log(JSON.stringify(await page.evaluate(async()=>{
    const image=new Image(); image.src='/sprites/tiles-cistern.png'; await image.decode();
    const floor=document.createElement('canvas'); floor.width=256; floor.height=32;
    const c=floor.getContext('2d'); c.drawImage(image,0,0);
    c.globalCompositeOperation='multiply'; c.fillStyle='#9aa6a8'; c.fillRect(0,0,256,32);
    const lightness=rgb=>{
      const linear=rgb.map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;});
      const y=linear[0]*0.2126+linear[1]*0.7152+linear[2]*0.0722;
      return 116*(y>216/24389?Math.cbrt(y):(24389/27*y+16)/116)-16;
    };
    const values=[];
    for(let frame=0;frame<8;frame++) for(const y of [5,21])
      values.push(lightness(Array.from(c.getImageData(frame*32+8,y,1,1).data).slice(0,3)));
    const min=Math.min(...values),max=Math.max(...values);
    if(min<20||max>24) throw new Error(`unlit cistern stone outside L*20–24: ${min}–${max}`);
    const checkComposedFloor=()=>{
      const final=window.cisternReview.canvas.getContext('2d');
      // Finished-image dry stone, outside actors, contact shadows, props and torch pools.
      // The first two points reproduce the vignette-floor regression found in visual review.
      const points=[[416,778],[320,746],[480,730],[992,778],[352,762],[448,794],
        [1280,820],[1300,820],[1320,820]];
      const samples=points.map(([x,y])=>{
        const rgb=Array.from(final.getImageData(x,y,1,1).data).slice(0,3),l=lightness(rgb);
        if(l<18) throw new Error(`composed cistern floor below L*18 at ${x},${y}: ${rgb} = ${l}`);
        return {x,y,rgb,lStar:+l.toFixed(2)};
      });
      return {min:Math.min(...samples.map(s=>s.lStar)),max:Math.max(...samples.map(s=>s.lStar)),samples};
    };
    window.cisternReview.checkComposedFloor=checkComposedFloor;
    return {unlitStoneLStar:{min:+min.toFixed(1),max:+max.toFixed(1)},composedFloorLStar:checkComposedFloor()};
  }),null,2));
  await page.emulateMedia({reducedMotion:'reduce'});
  console.log(await page.evaluate(async()=>{
    const {canvas,draw,lobby,run}=window.cisternReview,c=canvas.getContext('2d');
    const sample=()=>JSON.stringify(Array.from(c.getImageData(80,380,42,80).data));
    const torchSample=()=>JSON.stringify(Array.from(c.getImageData(480,250,42,70).data));
    run.game.time=1; draw(lobby,run,[],0,120); const still=sample(),torchStill=torchSample();
    run.game.time=5; draw(lobby,run,[],0,120);
    if(sample()!==still) throw new Error('cistern water moved with reduced motion');
    if(torchSample()!==torchStill) throw new Error('cistern torch moved with reduced motion');
    run.game.time=2;
    const {cisternLightMask}=await import('/src/crawler/art.ts');
    const mask=document.createElement('canvas'),rooms=[{top:0,h:224,dark:false,walls:[]}];
    cisternLightMask(mask,rooms,{x:0,y:0},{x:0,y:0},0);
    const m=mask.getContext('2d'),outside=Array.from(m.getImageData(400,300,1,1).data);
    if(outside.slice(0,3).some(v=>v!==255)) throw new Error('cistern mask changed neighbouring theme');
    return {reducedMotionWaterHeld:true,reducedMotionTorchHeld:true,neighbouringThemeMaskWhite:true};
  }));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{
    const {draw,lobby,run}=window.cisternReview; run.chunks[0].plan.quirk='dark'; draw(lobby,run,[],0,120);
  });
  await page.locator('canvas').screenshot({path:`${out}/slice-cistern-dark.png`});
  console.log(JSON.stringify(await page.evaluate(()=>({darkComposedFloorLStar:window.cisternReview.checkComposedFloor()})),null,2));
  if(process.argv.includes('--player')) {
    const capture=async(name,weapon,pose,frame=5,flip=false)=>{
      const result=await page.evaluate(async({weapon,pose,frame,flip})=>{
        const [{upgradedBuild},{weaponTable}]=await Promise.all([import('/src/crawler/meta.ts'),import('/src/crawler/content.ts')]);
        const {draw,lobby,run}=window.cisternReview,game=run.game,p=game.player;
        Object.assign(p,{build:upgradedBuild(weapon),angle:flip?Math.PI:0,vx:0,vy:0,dodgeTime:0,shots:0});
        game.status='playing';game.time=2;draw(lobby,run,[],0,120);
        if(pose==='walk') {p.vx=80;game.time=(frame+.1)/12/1.4;}
        if(pose==='idle') game.time=(frame+.1)/12/.7;
        if(pose==='fire') {p.shots=1;p.shotCooldown=weaponTable(true)[weapon].cooldown-(frame+.1)/12*.1;}
        if(pose==='dodge') p.dodgeTime=.18*(1-(frame+.1)/12);
        if(pose==='death') {game.status='dead';draw(lobby,run,[],0,120);}
        const snapshot=JSON.stringify(game);
        for(let i=0;i<3;i++) {draw(lobby,run,[],0,pose==='death'?120+frame*5:120);await new Promise(r=>setTimeout(r,30));}
        if(JSON.stringify(game)!==snapshot) throw new Error('player render changed simulation fixture');
        return {weapon,pose,frame,flip,simulationUnchanged:true};
      },{weapon,pose,frame,flip});
      await page.locator('canvas').screenshot({path:`${out}/${name}.png`});console.log(JSON.stringify(result));
    };
    for(const weapon of ['echo','reed','fan','lance','mortar','chakram']) for(const flip of [false,true])
      await capture(`weapon-${weapon}-${flip?'left':'right'}`,weapon,'fire',5,flip);
    for(const [pose,frame] of [['idle',0],['walk',1],['walk',4],['dodge',1],['dodge',5],['dodge',10],['death',2],['death',5],['death',11]])
      await capture(`pose-${pose}-${frame}`,'reed',pose,frame);
    const contact=await page.evaluate(async out=>{
      const canvas=document.createElement('canvas');canvas.width=2280;canvas.height=580;
      const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
      for(const [i,name] of ['echo','reed','fan','lance','mortar','chakram'].entries()) for(const [j,face] of ['right','left'].entries()) {
        const image=new Image();image.src=`/${out}/weapon-${name}-${face}.png`;await image.decode();
        c.drawImage(image,700,345,190,145,i*380,j*290,380,290);
      }
      return canvas.toDataURL();
    },out);
    writeFileSync(`${out}/weapons-4x.png`,Buffer.from(contact.split(',')[1],'base64'));
  }
} finally { await browser.close(); }
