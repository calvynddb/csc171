/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { WIDTH, HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import { DT, SHRINE_POINTS } from './simulation.ts';
import type { GameEvent } from './combat.ts';
import type { PlanWorker, StripController } from './stripPlanning.ts';
import { recordStrip, STRIP_CONTENT } from './stripReplay.ts';
import { favouredSide, freshMemory, parseStripMemory, rememberRun, MEMORY_KEY } from './stripMemory.ts';
import { SHRINE_REACH, chunkAt, chunkIndexAt, toWorld } from './strip.ts';
import type { StripRun, WindowLog } from './strip.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { PREDICTOR2_FEATURES } from './planner.ts';
import { backingPoint, descentPrompt, makeStripRenderer, rewardName, screenToWorld, stripCamera } from './render.ts';
import type { RenderSettings } from './render.ts';
import { WEAPONS, PERKS, ITEMS } from './content.ts';
import type { Perk } from './content.ts';
import { canvasViewport } from './viewport.ts';
import { bankDescent, createDescent, DESCENT_GATE, DESCENT_RACKS, DESCENT_SHOP, nearbyDescent,
  purchaseDescent, startDescent, stepDescent, stripEarnings } from './descent.ts';
import type { Descent, DescentTarget } from './descent.ts';
import { loadMeta, saveMeta, UPGRADES } from './meta.ts';
import type { Meta, Upgrade } from './meta.ts';

export function GameMenu({label,children}:{label:string;children:ReactNode}) {
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const before=document.activeElement as HTMLElement|null;
    const menu=panel.current!;
    const controls=()=>Array.from(menu.querySelectorAll<HTMLElement>('button:not(:disabled), summary, [tabindex="0"]')).filter(el=>el.getClientRects().length>0);
    controls()[0]?.focus({preventScroll:true});
    const trap=(event:KeyboardEvent)=>{
      if(event.key!=='Tab') return;
      const available=controls(), first=available[0], last=available[available.length-1];
      if(event.shiftKey&&document.activeElement===first) { event.preventDefault(); last?.focus(); }
      else if(!event.shiftKey&&document.activeElement===last) { event.preventDefault(); first?.focus(); }
    };
    menu.addEventListener('keydown',trap);
    return ()=>{ menu.removeEventListener('keydown',trap); if(before?.isConnected) before.focus({preventScroll:true}); };
  },[]);
  return <div className="veil"><div ref={panel} role="dialog" aria-modal="true" aria-label={label} className="dialog">{children}</div></div>;
}

function download(controller:StripController) {
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(recordStrip(controller))],{type:'application/json'}));
  link.href=url; link.download='below-the-bell-strip-replay.json'; link.click(); URL.revokeObjectURL(url);
}

// Window rows from finished runs, kept so human play can be scored against the predictor.
const WINDOW_KEY='btb-strip-windows';
const logged=new WeakSet<StripRun>();
function storedWindows():WindowLog[] { try { const rows=JSON.parse(localStorage.getItem(WINDOW_KEY)??'[]'); return Array.isArray(rows)?rows:[]; } catch { return []; } }
function downloadWindows(run:StripRun) {
  const data={version:1,strip:STRIP_CONTENT,predictor:STRIP_SETTINGS.version,featureNames:PREDICTOR2_FEATURES,
    coefficients:STRIP_SETTINGS.predictor,windows:[...storedWindows(),...(logged.has(run)?[]:run.windows)]};
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.href=url; link.download='below-the-bell-windows.json'; link.click(); URL.revokeObjectURL(url);
}

const stations:DescentTarget[] = [
  {...DESCENT_SHOP,type:'shop'},...DESCENT_RACKS.map(point=>({...point,type:'weapon' as const})),
];
interface WalkTarget { at:Point; station?:DescentTarget; throughGate?:boolean }

function clickedDestination(world:Point, armed:boolean):WalkTarget {
  const station=stations.find(({x,y})=>Math.abs(world.x-x)<=48 && world.y>=y-36 && world.y<=y+31);
  if(station) return {at:station,station};
  if(Math.abs(world.x-DESCENT_GATE.x)<=56 && world.y>=HEIGHT-24 && world.y<=DESCENT_GATE.y+40) {
    return {at:{x:DESCENT_GATE.x,y:armed?HEIGHT-48:DESCENT_GATE.y+34},throughGate:armed};
  }
  return {at:{x:Math.min(WIDTH-36,Math.max(36,world.x)),y:Math.min(2*HEIGHT-36,Math.max(HEIGHT+36,world.y))}};
}

interface PlaySession {
  lobby:Descent; controller:StripController|null; bossWon:boolean;
  togglePause():void; leaveShop():void; purchase(id:Upgrade):void; descendAgain():void; continueNorth():void;
}

function DescentShop({session}:{session:PlaySession}) {
  const {lobby:{meta},leaveShop,purchase}=session;
  return <GameMenu label="Shopkeeper">
    <div className="shop-heading"><h2>Shopkeeper</h2><p role="status">{meta.shards} shards</p></div>
    <div className="shop descent-shop">
      {(Object.keys(UPGRADES) as Upgrade[]).map(id=>{
        const {name,effect,costs}=UPGRADES[id], level=meta.upgrades[id], cost=costs[level];
        const unavailable=cost===undefined||meta.shards<cost;
        return <button key={id} type="button" aria-disabled={unavailable} onClick={()=>purchase(id)}>
          <span><strong>{name}</strong><small>{effect}</small></span>
          <span>{level}/{costs.length} owned<small>{cost===undefined?'Max level':`${cost} shards`}</small></span>
        </button>;
      })}
    </div>
    <button className="primary" onClick={leaveShop}>Leave shop <kbd>Esc</kbd></button>
  </GameMenu>;
}

export default function StripPlay({seed,tide,memory,settings,reduced}:{seed:number;tide:boolean;memory:boolean;settings:RenderSettings;reduced:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const viewport=useRef<HTMLDivElement>(null), host=useRef<HTMLElement>(null);
  const current=useRef<PlaySession|null>(null), carried=useRef<Meta|null>(null);
  const [attempt,setAttempt]=useState(0);
  const [,refresh]=useState(0);

  useEffect(()=>{
    const surface=canvas.current!;
    let stored:string|null=null;
    try { stored=localStorage.getItem(MEMORY_KEY); } catch { /* Storage is optional. */ }
    const options={tide,living:true,gated:true,memory:memory ? parseStripMemory(stored) ?? freshMemory() : null};
    const lobby=createDescent(seed,carried.current??loadMeta());
    let saved=false;
    const draw=makeStripRenderer(surface,settings);
    const keys=new Set<string>(), tapped=new Set<string>();
    let mouseDown=false, pointer:Point|undefined, walk:WalkTarget|undefined;
    let last=performance.now(), debt=0, frame=0, lastHud=0;
    const session:PlaySession={lobby,controller:null,bossWon:false,togglePause,leaveShop,
      purchase(id) { if(purchaseDescent(lobby,id)) { carried.current=lobby.meta; repaint(); } },
      descendAgain() { saveRun(); setAttempt(n=>n+1); },
      continueNorth() { session.bossWon=false; togglePause(); },
    };
    const active=()=>session.controller?.run.game??lobby.game;
    const over=()=>active().status==='dead'||!!session.controller?.run.finished;
    let bounds=surface.getBoundingClientRect(), density=window.devicePixelRatio;
    function resize() {
      const available=host.current!.getBoundingClientRect();
      density=window.devicePixelRatio;
      const size=canvasViewport(available.width,available.height,density);
      if(size.scale>0) {
        const stage=viewport.current!;
        stage.style.width=`${size.width}px`; stage.style.height=`${size.height}px`;
        stage.style.left=`${size.left}px`; stage.style.top=`${size.top}px`;
        if(surface.width!==size.pixelWidth) surface.width=size.pixelWidth;
        if(surface.height!==size.pixelHeight) surface.height=size.pixelHeight;
        bounds=surface.getBoundingClientRect();
      }
    }
    const observer=new ResizeObserver(resize);
    observer.observe(host.current!);
    window.addEventListener('resize',resize);
    resize();
    current.current=session;
    const repaint=()=>refresh(n=>n+1);
    const clear=()=>{ keys.clear(); tapped.clear(); mouseDown=false; walk=undefined; };
    function creditRun(run:StripRun) {
      carried.current=lobby.meta=bankDescent(lobby.meta,run);
      saveMeta(lobby.meta);
    }
    function saveRun() {
      const controller=session.controller;
      if(saved||!controller) return;
      saved=true;
      const {run,options}=controller;
      creditRun(run);
      if(options.memory) try { localStorage.setItem(MEMORY_KEY,JSON.stringify(rememberRun(options.memory,run))); } catch { /* Storage is optional. */ }
      try { localStorage.setItem(WINDOW_KEY,JSON.stringify([...storedWindows(),...run.windows].slice(-STRIP_SETTINGS.stream.windowLogs))); logged.add(run); } catch { /* Storage is optional. */ }
    }
    function leaveShop() {
      lobby.shopOpen=false; clear(); repaint();
    }
    // Pause goes through recorded inputs, never a direct write, so playback sees it.
    function togglePause() {
      if(over()||lobby.shopOpen||session.bossWon) return;
      clear();
      if(session.controller) session.controller.step({pause:true});
      else stepDescent(lobby,{pause:true});
      repaint();
    }
    const autoPause=()=>{ clear(); debt=0; last=performance.now(); if(!active().paused) togglePause(); };
    const visibility=()=>{ if(document.hidden) autoPause(); };
    function down(e:KeyboardEvent) {
      if(e.ctrlKey||e.metaKey||e.altKey) return;
      if(e.code==='Escape'||e.code==='KeyP') {
        e.preventDefault();
        if(!e.repeat) {
          if(lobby.shopOpen && e.code==='Escape') leaveShop();
          else togglePause();
        }
        return;
      }
      if(!['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','Space'].includes(e.code)) return;
      if(active().paused||over()||lobby.shopOpen) return;
      if(e.code==='Space' && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if(!keys.has(e.code) && !e.repeat) tapped.add(e.code);
      keys.add(e.code);
    }
    function up(e:KeyboardEvent) { keys.delete(e.code); }
    function aim(e:PointerEvent) { pointer={x:e.clientX,y:e.clientY}; }
    function press(e:PointerEvent) {
      if(e.button!==0||active().paused||over()||lobby.shopOpen) return;
      aim(e); surface.focus({preventScroll:true});
      if(!session.controller) {
        walk=clickedDestination(worldPoint(pointer!),!!lobby.game.player.build);
        return;
      }
      mouseDown=true;
      surface.setPointerCapture(e.pointerId);
    }
    function release() { mouseDown=false; }
    function worldPoint(point:Point) {
      return screenToWorld(backingPoint(point.x,point.y,bounds),stripCamera(active().player.y,true,surface.width/WIDTH,true));
    }
    function movement() {
      const moveX=Number(keys.has('KeyD'))-Number(keys.has('KeyA')), moveY=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
      if(moveX||moveY) walk=undefined;
      if(!walk) return {moveX,moveY};
      const {player}=active(), dx=walk.at.x-player.x, dy=walk.at.y-player.y;
      if(Math.hypot(dx,dy)>=4) return {moveX:dx,moveY:dy};
      walk=undefined;
      return {moveX:0,moveY:0};
    }
    function loop(now:number) {
      if(density!==window.devicePixelRatio) resize();
      const elapsed=Math.min(0.1,Math.max(0,(now-last)/1000)); debt+=elapsed; last=now;
      const events:GameEvent[]=[];
      while(debt>=DT) {
        // Resolved against this step's camera, so a still mouse keeps its screen position.
        const world=pointer&&worldPoint(pointer), controller=session.controller;
        if(controller) {
          const {run,run:{game}}=controller, recorded=controller.inputCount;
          controller.step({...movement(),aimX:world?.x,aimY:world?.y,fire:mouseDown,
            dodge:tapped.has('Space'),interact:tapped.has('KeyE')||keys.has('KeyE'),item:tapped.has('KeyQ')});
          if(controller.inputCount>recorded) {
            events.push(...game.events);
            if(!over()&&game.boss&&game.boss.hp<=0&&game.events.some(event=>event.type==='clear')) {
              creditRun(run);
              togglePause();
              session.bossWon=true;
            }
          }
        } else {
          let interact=tapped.has('KeyE');
          if(walk?.station) {
            const near=nearbyDescent(lobby), target=walk.station;
            if(near?.type===target.type && (near.type==='shop'||(target.type==='weapon'&&target.weapon===near.weapon))) {
              walk=undefined; interact=true;
            }
          }
          const moving=movement();
          const wasShop=lobby.shopOpen, wasWeapon=lobby.game.player.build?.weapon;
          stepDescent(lobby,{...moving,interact,
            aimX:moving.moveX||moving.moveY ? lobby.game.player.x+moving.moveX : undefined,
            aimY:moving.moveX||moving.moveY ? lobby.game.player.y+moving.moveY : undefined});
          if(!wasShop && lobby.shopOpen) clear();
          if(!lobby.gateOpen && !lobby.game.paused && !lobby.shopOpen) {
            session.controller=startDescent(lobby,options,
              ()=>new Worker(new URL('./planning.worker.ts',import.meta.url),{type:'module'}) as unknown as PlanWorker);
          }
          if(session.controller && !walk?.throughGate) walk=undefined;
          if(session.controller||lobby.shopOpen!==wasShop||lobby.game.player.build?.weapon!==wasWeapon) repaint();
        }
        tapped.clear(); debt-=DT;
      }
      const controller=session.controller, run=controller?.run, game=active();
      draw(lobby,run,events,game.paused||lobby.shopOpen?0:elapsed);
      if(!saved&&over()) { saveRun(); repaint(); }
      if(now-lastHud>80) {
        lastHud=now; repaint();
        if(import.meta.env.DEV) surface.dataset.state=JSON.stringify({status:game.status,paused:game.paused,finished:run?.finished??false,
          x:game.player.x,y:game.player.y,chunks:run?.chunks.length??0,windows:run?.windowsClosed??0,tick:game.tick,commits:controller?.commits.length??0,
          lobby:!run,gateOpen:run?.descentOpen??lobby.gateOpen,weapon:game.player.build?.weapon??null,shards:lobby.meta.shards});
      }
      frame=requestAnimationFrame(loop);
    }
    window.addEventListener('keydown',down); window.addEventListener('keyup',up);
    surface.addEventListener('pointermove',aim); surface.addEventListener('pointerdown',press);
    surface.addEventListener('lostpointercapture',release); window.addEventListener('pointerup',release);
    window.addEventListener('blur',autoPause); document.addEventListener('visibilitychange',visibility);
    draw(lobby,undefined,[],0);
    repaint();
    surface.focus({preventScroll:true});
    frame=requestAnimationFrame(loop);
    return ()=>{
      cancelAnimationFrame(frame); clear();
      window.removeEventListener('keydown',down); window.removeEventListener('keyup',up);
      surface.removeEventListener('pointermove',aim); surface.removeEventListener('pointerdown',press);
      surface.removeEventListener('lostpointercapture',release); window.removeEventListener('pointerup',release);
      window.removeEventListener('blur',autoPause); document.removeEventListener('visibilitychange',visibility);
      observer.disconnect(); window.removeEventListener('resize',resize);
      draw.dispose();
      session.controller?.dispose(); current.current=null;
    };
  },[seed,tide,memory,attempt]);

  const session=current.current, controller=session?.controller, run=controller?.run;
  const lobby=session?.lobby, game=run?.game??lobby?.game, p=game?.player;
  const over=!!run && (run.finished || run.game.status==='dead'), bossWon=!!session?.bossWon;
  const result=over||bossWon, shopping=!!lobby?.shopOpen;
  const side=favouredSide(controller?.options.memory ?? null);
  const here=run && p ? chunkAt(run,chunkIndexAt(p.y,true)) : undefined;
  const near=here?.landmark==='shrine' && !here.used ? SHRINE_POINTS.findIndex(point=>{ const at=toWorld(here.index,point); return Math.hypot(at.x-p!.x,at.y-p!.y)<SHRINE_REACH; }) : -1;
  const build=p?.build;
  return <main ref={host} className="crawler"><div ref={viewport} className="viewport strip-viewport">
    <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label={run
      ?'Northbound descent. WASD to move, mouse to aim and fire, Space to dodge, E to take an offering, Q to use item, Escape to pause.'
      :'Descent room. WASD or click to move. Walk up and press E or click to speak to the shopkeeper and equip weapons.'}/>
    {game&&!game.paused&&!result&&!shopping && <button className="pause-button" onClick={session?.togglePause}><span aria-hidden="true">Ⅱ</span> Pause <kbd>Esc</kbd></button>}
    <p className="sr-only" role="status">{run
      ? `Health ${Math.ceil(p!.hp)} of ${p!.maxHp}. Passage ${chunkIndexAt(p!.y,true)+1}. ${here?.gateOpen===false?'Clear every wave to open the north gate.':here?.gateOpen===true?'North gate open.':''} ${near>=0?`E to take ${rewardName(here!.offers![near])} and heal`:`A Bell Keeper every ${STRIP_SETTINGS.rooms.bossEvery} rooms.`}`
      : lobby&&`${lobby.meta.shards} shards. ${build?WEAPONS[build.weapon].name+' equipped.':'Unarmed.'} ${descentPrompt(lobby)}.`}</p>
    {session&&shopping && <DescentShop session={session}/>}
    {session&&game&&!shopping&&(game.paused||result) && <GameMenu label={bossWon?'Bell Keeper defeated':over?'Run ended':'Paused'}>
      <h2>{bossWon?'Bell Keeper defeated':run?.finished?'The bell is silent':over?'The bell falls silent':'Paused'}</h2>
      <p>{result?`Passage ${run!.furthestChunk+1} · ${game.kills} defeated · ${stripEarnings(run!)} shards earned this run`:run?'The tide waits.':'Descent room'}</p>
      <button className="primary" onClick={bossWon?session.continueNorth:over?session.descendAgain:session.togglePause}>{bossWon?'Continue north':over?'Descend again':'Resume'}</button>
      {bossWon && <button onClick={session.descendAgain}>Descend again</button>}
      {!result && <div className="settings" aria-label="Game settings">
        <button onClick={()=>{ settings.flash=!settings.flash; refresh(n=>n+1); }} aria-pressed={settings.flash}>Flashing {settings.flash?'on':'off'}</button>
        <button disabled={reduced} onClick={()=>{ settings.motion=!settings.motion; refresh(n=>n+1); }} aria-pressed={settings.motion}>Motion {settings.motion?'on':'off'}</button>
      </div>}
      {reduced&&!result && <p className="menu-note">Reduced motion follows your device setting.</p>}
      {!result && <details className="field-kit"><summary>Field kit & controls</summary>
        <p>{build?WEAPONS[build.weapon].name:'Unarmed'} · {build?WEAPONS[build.weapon].description:''}</p>
        {(Object.entries(build?.perks??{}) as [Perk,number][]).map(([perk,stacks])=><p key={perk}>{PERKS[perk].name}{stacks>1?` ×${stacks}`:''} · {PERKS[perk].description}</p>)}
        {build?.item && <p>{ITEMS[build.item].name} · {p!.itemCooldown>0?`${p!.itemCooldown.toFixed(1)}s`:'Q ready'}</p>}
        {here?.landmark==='shrine'&&!here.used && here.offers?.map((offer,i)=><p key={i}>{rewardName(offer)} · {offer.type==='perk'?PERKS[offer.perk].description:offer.type==='item'?ITEMS[offer.item].description:'Restore health'}</p>)}
        <p>{run?'WASD move · Mouse aim & fire · Space dodge · E interact · Q item · Esc pause':'WASD or click to move · E or click to interact · Esc pause'}</p>
        {side && <p>The dungeon remembers the {side} lane.</p>}
      </details>}
      {result && <details className="run-report"><summary>Run record</summary>
        {controller!.replayAvailable ? <button onClick={()=>download(controller!)}>Download replay</button> : <p>Replay recording limit reached.</p>}
        <button onClick={()=>downloadWindows(run!)}>Download window log</button>
      </details>}
    </GameMenu>}
  </div></main>;
}
