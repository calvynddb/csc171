import { useEffect, useRef, useState } from 'react';
import { prepareArtPreview, shopkeeper } from '../art.ts';
import type { SpriteManifest } from '../art.ts';
import type { GameEvent } from '../combat.ts';
import { ENEMIES, RENEWED_WEAPONS } from '../content.ts';
import type { Weapon } from '../content.ts';
import { createDescent } from '../descent.ts';
import { parseMeta } from '../meta.ts';
import { keyboardMovement } from '../movementKeys.ts';
import { HEIGHT, WIDTH } from '../planner.ts';
import { backingPoint, makeStripRenderer } from '../render.ts';
import type { RenderSettings } from '../render.ts';
import { DT } from '../simulation.ts';
import { buildStripArena, createStrip, stepStrip } from '../strip.ts';
import { canvasViewport } from '../viewport.ts';
import manifestV1 from './cistern-art/sprites/manifest.json';
import manifestV2 from './cistern-art-v2/sprites/manifest.json';
import layout from './cistern-art-v2/room/layout.json';
import { loadReedMovementArt, reedMovementArt } from './reedMovementArt.ts';

import { cisternTravelArt } from './cisternTravelArt.ts';
import mudskipperV7 from './cistern-art-v7/mudskipper.png?url';

import shopV8 from './cistern-art-v8/shop.png?url';
import hudV8 from './cistern-art-v8/hud.png?url';

const useV9=new URLSearchParams(location.search).get('art')==='v9';
const useV8=useV9||new URLSearchParams(location.search).get('art')==='v8';
const useV7=useV8||new URLSearchParams(location.search).get('art')==='v7';
const useV2=new URLSearchParams(location.search).get('art')!=='v1';
const useV6=new URLSearchParams(location.search).get('art')==='v6';
const useV3=useV7||useV6||new URLSearchParams(location.search).get('art')==='v3';
const sources=Object.fromEntries(Object.entries(import.meta.glob<string>([
  './cistern-art/sprites/**/*.png','./cistern-art-v2/sprites/**/*.png',
],{
  eager:true,import:'default',query:'?url',
})).filter(([path])=>path.startsWith(useV2?'./cistern-art-v2/':'./cistern-art/'))
  .map(([path,url])=>[path.slice(path.indexOf('/sprites/')+1),url]));
if(useV7) sources['sprites/mudskipper.png']=mudskipperV7;
const roomSources=import.meta.glob<string>('./cistern-art-v2/room/*.png',{eager:true,import:'default',query:'?url'});
const [gateX,gateY]=layout.gateClosed;
const shop={x:166,y:110};
const nook={x:208,y:147};
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight',
  'ShiftLeft','ShiftRight','Space']);
const weapons=Object.keys(RENEWED_WEAPONS) as Weapon[];
const equipmentColumns:Record<Weapon,number>={echo:0,reed:1,fan:2,lance:3,mortar:4,chakram:5};

function equipmentIcon(weapon:Weapon,src:string,size:number) {
  return <span aria-hidden="true" style={{display:'inline-block',width:size,height:size,
    backgroundImage:`url(${src})`,backgroundSize:`${size*6}px ${size}px`,
    backgroundPosition:`${-size*equipmentColumns[weapon]}px 0`,imageRendering:'pixelated',
    verticalAlign:'middle',marginRight:4}}/>;
}
type Phase='nook'|'fight'|'cleared'|'defeated';

function cisternRoom(weapon:Weapon,fight:boolean) {
  const run=createStrip(1001,[{index:0,key:'cistern-art',plan:{
    shell:'cistern',theme:'cistern',cover:1,walls:useV2?[...layout.cover].reverse().map(({xywh:[x,y,w,h]})=>({x,y,w,h}))
      :[{x:465,y:240,w:67,h:99},{x:270,y:126,w:60,h:94}],
    waves:fight?[{trigger:'entry',at:0,spawns:[
      {kind:'warden',affix:null,x:484,y:157},{kind:'mudskipper',affix:null,x:590,y:348},
    ],altPads:[]}]:[],
    budget:fight?ENEMIES.warden.cost+ENEMIES.mudskipper.cost:0,
    target:0,opportunity:'',counters:[],predictedLoss:0,score:0,fallback:false,
  }}],{living:true,tide:false,dryRun:true,memory:null,weapon,gated:true,mods:true,
    hookDisk:true,combatPacing:true,warningCleanup:true,entrance:fight?{x:346,y:305}:nook});
  run.descentOpen=false;
  run.game.arena=buildStripArena(run.chunks,true,false);
  run.game.walls=run.game.arena.solids;
  return run;
}

export default function DescentArt({settings}:{settings:RenderSettings}) {
  const canvas=useRef<HTMLCanvasElement>(null), viewport=useRef<HTMLDivElement>(null);
  const controls=useRef<{equip:(weapon:Weapon)=>void; enter:()=>void; restart:()=>void; resume:()=>void; closeShop:()=>void}|undefined>(undefined);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [phase,setPhase]=useState<Phase>('nook');
  const [weapon,setWeapon]=useState<Weapon>('reed');
  const [showShop,setShowShop]=useState(false);
  const [paused,setPaused]=useState(false);
  const [nearShop,setNearShop]=useState(true);

  useEffect(()=>{
    const surface=canvas.current!, host=viewport.current!;
    const lifetime=new AbortController(), keys=new Set<string>();
    const lobby=createDescent(1001,parseMeta(null));
    let currentWeapon:Weapon='reed', currentPhase:Phase='nook';
    let run=cisternRoom(currentWeapon,false);
    let ready=false, stopped=false, browsing=false, nearby=true;
    let pointer:{x:number;y:number}|undefined, firing=false, tapped=false;
    let frame=0, last=performance.now(), debt=0, shots=0, deathTicks=0;
    const roomImages=new Map<string,HTMLImageElement>();
    const reedImage=useV3?new Image():undefined;
    const runImage=useV6?new Image():undefined;
    const newReed=()=>reedImage?reedMovementArt(reedImage,settings.motion,runImage):undefined;
    let reedArt=newReed();
    const travel=useV7?cisternTravelArt(settings.motion,useV9):undefined;
    let previewMuzzle:{x:number;y:number}|undefined;
    const draw=makeStripRenderer(surface,settings,true,useV3?(context,x,y,pose,discOut,actionFrame,aimAngle)=>{
      if(!travel) return reedArt!.paint(context,x,y);
      if(useV9&&pose==='fire'&&actionFrame!==undefined&&travel.paintAttack(context,x,y,actionFrame,aimAngle)) return true;
      if(currentWeapon==='reed'&&pose!=='death'&&pose!=='dodge') {
        const clip=reedArt!.pose().clip;
        if(clip==='Idle'||clip==='Strafe'||clip==='Kick') return reedArt!.paint(context,x,y);
      }
      return pose==='walk'&&!run.game.inputLatch.fire&&travel.paint(context,x,y,discOut);
    }:undefined,
      (context,tick)=>shopkeeper(context,shop,nearby,tick),
      useV2?(context,top,open)=>{
        context.drawImage(roomImages.get('Background.png')!,0,top);
        for(const {file,xywh:[x,y]} of layout.cover) context.drawImage(roomImages.get(file)!,x,top+y);
        if(!open) context.drawImage(roomImages.get('Gate.png')!,gateX,top+gateY);
        context.drawImage(roomImages.get('Foreground.png')!,0,top);
      }:undefined,useV9?()=>previewMuzzle:undefined);

    function resize() {
      const box=host.getBoundingClientRect();
      const size=canvasViewport(box.width,box.height,window.devicePixelRatio);
      if(size.scale<=0) return;
      if(surface.width!==size.pixelWidth) surface.width=size.pixelWidth;
      if(surface.height!==size.pixelHeight) surface.height=size.pixelHeight;
    }
    const observer=new ResizeObserver(resize);
    observer.observe(host);
    resize();

    function clearInput() {
      keys.clear();
      firing=false;
      tapped=false;
      debt=0;
    }
    function toggleShop(open:boolean) {
      browsing=open;
      setShowShop(open);
      clearInput();
      if(!open) surface.focus();
    }
    function pause(value:boolean) {
      stopped=value;
      setPaused(value);
      clearInput();
      if(!value&&!browsing) surface.focus();
    }
    function begin(next:'nook'|'fight') {
      run=cisternRoom(currentWeapon,next==='fight');
      reedArt=newReed();
      travel?.reset();
      currentPhase=next;
      shots=0;
      deathTicks=0;
      setPhase(next);
      toggleShop(false);
      pause(false);
    }
    controls.current={
      equip(next) {
        currentWeapon=next;
        setWeapon(next);
        run=cisternRoom(next,false);
        reedArt=newReed();
        void travel?.equip(next).catch(error=>{
          if(!lifetime.signal.aborted) console.error('Cistern travel art could not load',error);
        });
        clearInput();
      },
      enter:()=>begin('fight'),
      restart:()=>begin('nook'),
      resume:()=>pause(false),
      closeShop:()=>toggleShop(false),
    };

    function down(event:KeyboardEvent) {
      if(!ready||event.altKey||event.ctrlKey||event.metaKey) return;
      if(event.code==='Escape'&&!event.repeat) {
        event.preventDefault();
        if(browsing) toggleShop(false);
        else pause(!stopped);
      } else if(event.code==='KeyE'&&!event.repeat&&!stopped&&currentPhase==='nook'&&nearby) {
        event.preventDefault();
        toggleShop(!browsing);
      } else if(movementKeys.has(event.code)&&!stopped&&!browsing&&document.activeElement===surface) {
        event.preventDefault();
        keys.add(event.code);
      }
    }
    function aim(event:PointerEvent) { pointer={x:event.clientX,y:event.clientY}; }
    function press(event:PointerEvent) {
      if(event.button!==0||!ready||stopped||browsing) return;
      surface.focus();
      aim(event);
      firing=true;
      tapped=true;
    }
    const release=()=>{ firing=false; };
    const up=(event:KeyboardEvent)=>keys.delete(event.code);
    const blur=()=>{ if(ready) pause(true); };
    const visibility=()=>{ if(document.hidden) blur(); };
    window.addEventListener('resize',resize,{signal:lifetime.signal});
    window.addEventListener('keydown',down,{signal:lifetime.signal});
    window.addEventListener('keyup',up,{signal:lifetime.signal});
    window.addEventListener('pointerup',release,{signal:lifetime.signal});
    window.addEventListener('pointercancel',release,{signal:lifetime.signal});
    window.addEventListener('blur',blur,{signal:lifetime.signal});
    document.addEventListener('visibilitychange',visibility,{signal:lifetime.signal});
    surface.addEventListener('pointermove',aim,{signal:lifetime.signal});
    surface.addEventListener('pointerdown',press,{signal:lifetime.signal});

    function frameStep(now:number) {
      const elapsed=Math.min(.1,Math.max(0,(now-last)/1000));
      last=now;
      const player=run.game.player;
      const dt=stopped||browsing?0:elapsed;
      if(useV2&&run.game.status==='dead') deathTicks+=dt/DT;
      else debt+=dt;
      const events:GameEvent[]=[];
      previewMuzzle=undefined;
      if(debt>=DT) {
        const target=pointer?backingPoint(pointer.x,pointer.y,surface.getBoundingClientRect())
          :{x:player.x+100,y:player.y};
        while(debt>=DT) {
          const before=reedArt?{x:player.x,y:player.y,dodging:player.dodgeTime>0}:undefined;
          const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
          stepStrip(run,{...keyboardMovement(keys),aimX:target.x,aimY:target.y,
            fire:firing||tapped,sprint,dodge:keys.has('Space')});
          if(before) {
            reedArt?.sample(run.game,before,!!pointer);
            travel?.sample(player,before,sprint);
          }
          if(useV9&&run.game.events.some(event=>event.type==='shot'&&event.tag==='player')&&
            !events.some(event=>event.type==='shot'&&event.tag==='player')) previewMuzzle=travel?.attackMuzzle(player);
          tapped=false;
          events.push(...run.game.events);
          debt-=DT;
          if(useV2&&run.game.status==='dead') { debt=0; break; }
        }
        shots+=events.filter(event=>event.type==='shot'&&event.tag==='player').length;
      }
      const inReach=Math.hypot(player.x-shop.x,player.y-shop.y)<70;
      if(inReach!==nearby) { nearby=inReach; setNearShop(nearby); }
      if(currentPhase==='fight'&&(player.hp<=0||run.chunks[0].gateOpen)) {
        currentPhase=player.hp<=0?'defeated':'cleared';
        setPhase(currentPhase);
      }
      travel?.clearPose();
      draw(lobby,run,events,dt,run.game.tick+deathTicks);
      surface.dataset.cistern=JSON.stringify({
        phase:currentPhase,weapon:player.build?.weapon,x:player.x,y:player.y,hp:player.hp,
        tick:run.game.tick,shots,paused:stopped,enemies:run.game.enemies.map(({kind,x,y,hp,phase})=>({kind,x,y,hp,phase})),
        ...(travel?{travel:travel.pose()}:{}),
        ...(previewMuzzle?{previewMuzzle}:{}),
        ...(reedArt?{reed:reedArt.pose()}:{}),
      });
      frame=requestAnimationFrame(frameStep);
    }
    const loadRoom=useV2?Object.entries(roomSources).map(async ([path,url])=>{
      const image=new Image();
      image.src=url;
      await image.decode().catch(cause=>{ throw new Error(`Could not decode ${path}`,{cause}); });
      roomImages.set(path.slice(path.lastIndexOf('/')+1),image);
    }):[];
    void Promise.all([
      prepareArtPreview((useV2?manifestV2:manifestV1) as unknown as SpriteManifest,sources,lifetime.signal),
      ...loadRoom,
      ...(travel?[travel.equip(currentWeapon)]:[]),
      ...(reedImage?[loadReedMovementArt(reedImage,runImage)]:[]),
    ]).then(()=>{
      if(lifetime.signal.aborted) return;
      ready=true;
      setStatus('ready');
      surface.focus();
      frame=requestAnimationFrame(frameStep);
    }).catch(error=>{
      if(lifetime.signal.aborted) return;
      console.error('Encounter art could not load',error);
      setStatus('error');
    });
    return ()=>{
      lifetime.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      draw.dispose();
      controls.current=undefined;
    };
  },[settings]);

  return <main className="crawler">
    <div ref={viewport} className="viewport strip-viewport">
      <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label="Cistern encounter. WASD to move, mouse to aim and fire."/>
      {!showShop&&<div style={{position:'absolute',bottom:'3%',left:'3%',padding:'.55em .75em',background:'#101d22ed',fontSize:'clamp(11px, 1.55cqw, 16px)',maxWidth:'94%'}}>
        <strong>Cistern · Art Preview {useV9?'V9':useV8?'V8':useV7?'V7':useV6?'V6 · Reed':useV3?'V3 · Reed':useV2?'V2':'V1'}</strong>
        <p>WASD · Shift sprint · Space dodge · Mouse aim/fire · Esc pause</p>
        {useV9?<p>Equip Reed or Mortar. Hold D and aim right. Click without Shift.</p>:
          useV3&&<p>To try cross-aim, walk right and aim down. Click while walking for recoil.</p>}
        {status==='loading'&&<p role="status">Loading encounter art…</p>}
        {status==='error'&&<p role="alert">Encounter art could not load. Refresh to retry.</p>}
        {status==='ready'&&<p role="status">{paused?'Paused':phase==='nook'
          ? nearShop?'E to talk to the Shopkeeper':'Approach the Shopkeeper'
          : phase==='cleared'?'Room clear':phase==='defeated'?'Defeated':'Room Warden and Mudskipper'}</p>}
        {!showShop&&status==='ready'&&<p>{useV8&&equipmentIcon(weapon,hudV8,24)}{weapon[0].toUpperCase()+weapon.slice(1)} · {RENEWED_WEAPONS[weapon].name}</p>}
      </div>}
      {status==='ready'&&<div style={{position:'absolute',bottom:'4%',right:'4%',display:'flex',gap:'.5em'}}>
        {paused?<button type="button" onClick={()=>controls.current?.resume()}>Resume</button>
          : !showShop&&phase==='nook'?<button type="button" onClick={()=>controls.current?.enter()}>Enter fight</button>:null}
        {!showShop&&phase!=='nook'&&<button type="button" onClick={()=>controls.current?.restart()}>Restart</button>}
      </div>}
      {showShop&&<section aria-label="Shopkeeper loadout" style={{position:'absolute',bottom:'5%',left:'4%',right:'4%',padding:'.75em',background:'#101d22f5',border:'1px solid #8c745c'}}>
        <strong>Shopkeeper · Choose a weapon</strong>
        <div style={{display:'flex',gap:'.4em',flexWrap:'wrap',margin:'.5em 0'}}>
          {weapons.map(id=><button key={id} type="button" aria-pressed={weapon===id} style={weapon===id?{borderColor:'#f2c77a'}:undefined} onClick={()=>controls.current?.equip(id)}>
            {useV8&&equipmentIcon(id,shopV8,32)}{id[0].toUpperCase()+id.slice(1)}
          </button>)}
        </div>
        <p>{RENEWED_WEAPONS[weapon].description}</p>
        <button type="button" onClick={()=>controls.current?.enter()}>Equip and enter fight</button>{' '}
        <button type="button" onClick={()=>controls.current?.closeShop()}>Close</button>
      </section>}
    </div>
  </main>;
}
