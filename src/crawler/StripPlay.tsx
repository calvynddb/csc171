/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { WIDTH, HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import { DT, SHRINE_POINTS } from './simulation.ts';
import type { GameEvent } from './combat.ts';
import { createStripController } from './stripPlanning.ts';
import type { PlanWorker, StripController } from './stripPlanning.ts';
import { recordStrip } from './stripReplay.ts';
import { favouredSide, freshMemory, parseStripMemory, rememberRun, MEMORY_KEY } from './stripMemory.ts';
import { SHRINE_REACH, chunkAt, chunkIndexAt, toWorld } from './strip.ts';
import type { StripRun, WindowLog } from './strip.ts';
import { STRIP_CONTENT } from './stripReplay.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { PREDICTOR2_FEATURES } from './planner.ts';
import { backingPoint, makeStripRenderer, rewardName, screenToWorld, stripCamera } from './render.ts';
import type { RenderSettings } from './render.ts';
import { WEAPONS, PERKS, ITEMS } from './content.ts';
import type { Perk } from './content.ts';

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

export default function StripPlay({seed,tide,memory,settings,reduced,onTitle}:{seed:number;tide:boolean;memory:boolean;settings:RenderSettings;reduced:boolean;onTitle:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const current=useRef<StripController|null>(null), togglePause=useRef(()=>{});
  const [attempt,setAttempt]=useState(0);
  const [,refresh]=useState(0);

  useEffect(()=>{
    const surface=canvas.current!;
    let stored:string|null=null;
    try { stored=localStorage.getItem(MEMORY_KEY); } catch { /* Storage is optional. */ }
    const options={tide,living:true,gated:true,memory:memory ? parseStripMemory(stored) ?? freshMemory() : null};
    let saved=false;
    const controller=createStripController(seed,()=>new Worker(new URL('./planning.worker.ts',import.meta.url),{type:'module'}) as unknown as PlanWorker,undefined,options);
    const run=controller.run, game=run.game;
    const draw=makeStripRenderer(surface,settings);
    const keys=new Set<string>(), tapped=new Set<string>();
    let mouseDown=false, pointer:Point|undefined, last=performance.now(), debt=0, frame=0, lastHud=0;
    current.current=controller;
    const repaint=()=>refresh(n=>n+1);
    const clear=()=>{ keys.clear(); tapped.clear(); mouseDown=false; };
    // Pause goes through recorded inputs, never a direct write, so playback sees it.
    togglePause.current=()=>{
      if(game.status==='dead'||run.finished) return;
      clear(); controller.step({pause:true}); repaint();
    };
    const autoPause=()=>{ clear(); debt=0; last=performance.now(); if(!game.paused) togglePause.current(); };
    const visibility=()=>{ if(document.hidden) autoPause(); };
    function down(e:KeyboardEvent) {
      if(e.ctrlKey||e.metaKey||e.altKey) return;
      if(e.code==='Escape'||e.code==='KeyP') { e.preventDefault(); if(!e.repeat) togglePause.current(); return; }
      if(!['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','Space'].includes(e.code)) return;
      if(game.paused||game.status==='dead'||run.finished) return;
      e.preventDefault();
      if(!keys.has(e.code) && !e.repeat) tapped.add(e.code);
      keys.add(e.code);
    }
    function up(e:KeyboardEvent) { keys.delete(e.code); }
    function aim(e:PointerEvent) { pointer=backingPoint(e.clientX,e.clientY,surface.getBoundingClientRect()); }
    function press(e:PointerEvent) {
      if(e.button!==0 || game.paused || game.status==='dead' || run.finished) return;
      aim(e); mouseDown=true; surface.focus({preventScroll:true});
      surface.setPointerCapture(e.pointerId);
    }
    function release() { mouseDown=false; }
    function loop(now:number) {
      const elapsed=Math.min(0.1,Math.max(0,(now-last)/1000)); debt+=elapsed; last=now;
      const events:GameEvent[]=[];
      while(debt>=DT) {
        // Resolved against this step's camera, so a still mouse keeps its screen position.
        const world=pointer && screenToWorld(pointer,stripCamera(game.player.y,true));
        const recorded=controller.inputCount;
        controller.step({
          moveX:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),moveY:Number(keys.has('KeyS'))-Number(keys.has('KeyW')),
          aimX:world?.x,aimY:world?.y,fire:mouseDown,dodge:tapped.has('Space'),interact:tapped.has('KeyE')||keys.has('KeyE'),item:tapped.has('KeyQ'),
        });
        tapped.clear(); debt-=DT;
        // A finished or dead run records nothing, so its last events are not replayed here.
        if(controller.inputCount>recorded) events.push(...game.events);
      }
      draw(run,events,game.paused?0:elapsed);
      if(!saved && (run.finished||game.status==='dead')) {
        saved=true;
        if(options.memory) try { localStorage.setItem(MEMORY_KEY,JSON.stringify(rememberRun(options.memory,run))); } catch { /* Storage is optional. */ }
        try { localStorage.setItem(WINDOW_KEY,JSON.stringify([...storedWindows(),...run.windows].slice(-STRIP_SETTINGS.stream.windowLogs))); logged.add(run); } catch { /* Storage is optional. */ }
      }
      if(now-lastHud>80) {
        lastHud=now; repaint();
        if(import.meta.env.DEV) surface.dataset.state=JSON.stringify({status:game.status,paused:game.paused,finished:run.finished,
          x:game.player.x,y:game.player.y,chunks:run.chunks.length,windows:run.windowsClosed,tick:game.tick,commits:controller.commits.length});
      }
      frame=requestAnimationFrame(loop);
    }
    window.addEventListener('keydown',down); window.addEventListener('keyup',up);
    surface.addEventListener('pointermove',aim); surface.addEventListener('pointerdown',press);
    surface.addEventListener('lostpointercapture',release); window.addEventListener('pointerup',release);
    window.addEventListener('blur',autoPause); document.addEventListener('visibilitychange',visibility);
    draw(run,[],0);
    repaint();
    surface.focus({preventScroll:true});
    frame=requestAnimationFrame(loop);
    return ()=>{
      cancelAnimationFrame(frame); clear(); togglePause.current=()=>{};
      window.removeEventListener('keydown',down); window.removeEventListener('keyup',up);
      surface.removeEventListener('pointermove',aim); surface.removeEventListener('pointerdown',press);
      surface.removeEventListener('lostpointercapture',release); window.removeEventListener('pointerup',release);
      window.removeEventListener('blur',autoPause); document.removeEventListener('visibilitychange',visibility);
      controller.dispose(); current.current=null;
    };
  },[seed,tide,memory,attempt]);

  const controller=current.current, run=controller?.run, game=run?.game, p=game?.player;
  const over=!!run && (run.finished || run.game.status==='dead');
  const side=favouredSide(controller?.options.memory ?? null);
  const here=run && p ? chunkAt(run,chunkIndexAt(p.y,true)) : undefined;
  const near=here?.landmark==='shrine' && !here.used ? SHRINE_POINTS.findIndex(point=>{ const at=toWorld(here.index,point); return Math.hypot(at.x-p!.x,at.y-p!.y)<SHRINE_REACH; }) : -1;
  const build=p?.build;
  return <main className="crawler"><div className="viewport">
    <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label="Northbound descent. Move with WASD, aim with the mouse, hold to fire, Space to dodge, E to take an offering, Q to use item, Escape to pause."/>
    {!run && <div className="veil"><p role="status">Charting the passage…</p></div>}
    {run&&!game?.paused&&!over && <button className="pause-button" onClick={()=>togglePause.current()}><span aria-hidden="true">Ⅱ</span> Pause <kbd>Esc</kbd></button>}
    <p className="sr-only" role="status">Health {Math.ceil(p?.hp??0)} of {p?.maxHp??100}. Passage {p?chunkIndexAt(p.y,true)+1:1}. {here?.gateOpen===false?'Clear every wave to open the north gate.':here?.gateOpen===true?'North gate open.':''} {near>=0?`E to take ${rewardName(here!.offers![near])} and heal`:`A Bell Keeper every ${STRIP_SETTINGS.rooms.bossEvery} rooms.`}</p>
    {game&&(game.paused||over) && <GameMenu label={over?'Run ended':'Paused'}>
      <h2>{run!.finished?'The bell is silent':game.status==='dead'?'The bell falls silent':'Paused'}</h2>
      <p>{over?`${game.message} Passage ${run!.furthestChunk+1} · ${game.kills} defeated`:'The tide waits.'}</p>
      <button className="primary" onClick={over?()=>setAttempt(n=>n+1):()=>togglePause.current()}>{over?'Descend again':'Resume descent'}</button>
      {!over && <div className="settings" aria-label="Game settings">
        <button onClick={()=>{ settings.flash=!settings.flash; refresh(n=>n+1); }} aria-pressed={settings.flash}>Flashing {settings.flash?'on':'off'}</button>
        <button disabled={reduced} onClick={()=>{ settings.motion=!settings.motion; refresh(n=>n+1); }} aria-pressed={settings.motion}>Motion {settings.motion?'on':'off'}</button>
      </div>}
      {reduced&&!over && <p className="menu-note">Reduced motion follows your device setting.</p>}
      {!over && <details className="field-kit"><summary>Field kit & controls</summary>
        <p>{build?WEAPONS[build.weapon].name:'Unarmed'} · {build?WEAPONS[build.weapon].description:''}</p>
        {(Object.entries(build?.perks??{}) as [Perk,number][]).map(([perk,stacks])=><p key={perk}>{PERKS[perk].name}{stacks>1?` ×${stacks}`:''} · {PERKS[perk].description}</p>)}
        {build?.item && <p>{ITEMS[build.item].name} · {p!.itemCooldown>0?`${p!.itemCooldown.toFixed(1)}s`:'Q ready'}</p>}
        {here?.landmark==='shrine'&&!here.used && here.offers?.map((offer,i)=><p key={i}>{rewardName(offer)} · {offer.type==='perk'?PERKS[offer.perk].description:offer.type==='item'?ITEMS[offer.item].description:'Restore health'}</p>)}
        <p>WASD move · Mouse aim & fire · Space dodge · E interact · Q item · Esc pause</p>
        {side && <p>The dungeon remembers the {side} lane.</p>}
      </details>}
      {over && <details className="run-report"><summary>Run record</summary>
        {controller!.replayAvailable ? <button onClick={()=>download(controller!)}>Download replay</button> : <p>Replay recording limit reached.</p>}
        <button onClick={()=>downloadWindows(run!)}>Download window log</button>
      </details>}
      <button className="text-button" onClick={onTitle}>Return to title</button>
    </GameMenu>}
  </div></main>;
}
