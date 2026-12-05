/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import { WIDTH, HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import { DT, DODGE_COOLDOWN, SHRINE_POINTS } from './simulation.ts';
import type { GameEvent } from './combat.ts';
import { createStripController } from './stripPlanning.ts';
import type { PlanWorker, StripController } from './stripPlanning.ts';
import { recordStrip } from './stripReplay.ts';
import { favouredSide, freshMemory, parseStripMemory, rememberRun, MEMORY_KEY } from './stripMemory.ts';
import { STRIP_CHUNKS, SHRINE_REACH, chunkIndexAt, toWorld } from './strip.ts';
import type { StripRun, WindowLog } from './strip.ts';
import { STRIP_CONTENT } from './stripReplay.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { PREDICTOR2_FEATURES } from './planner.ts';
import { backingPoint, makeStripRenderer, rewardName, screenToWorld, stripCamera } from './render.ts';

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

export default function StripPlay({seed,tide,memory}:{seed:number;tide:boolean;memory:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const current=useRef<StripController|null>(null), togglePause=useRef(()=>{});
  const [attempt,setAttempt]=useState(0);
  const [,refresh]=useState(0);

  useEffect(()=>{
    const surface=canvas.current!;
    let stored:string|null=null;
    try { stored=localStorage.getItem(MEMORY_KEY); } catch { /* Storage is optional. */ }
    const options={tide,living:true,memory:memory ? parseStripMemory(stored) ?? freshMemory() : null};
    let saved=false;
    const controller=createStripController(seed,()=>new Worker(new URL('./planning.worker.ts',import.meta.url),{type:'module'}) as unknown as PlanWorker,undefined,options);
    const run=controller.run, game=run.game;
    const draw=makeStripRenderer(surface,{flash:true,motion:false});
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
      if(!['KeyW','KeyA','KeyS','KeyD','KeyE','Space'].includes(e.code)) return;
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
        const world=pointer && screenToWorld(pointer,stripCamera(game.player.y));
        const recorded=controller.inputs.length;
        controller.step({
          moveX:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),moveY:Number(keys.has('KeyS'))-Number(keys.has('KeyW')),
          aimX:world?.x,aimY:world?.y,fire:mouseDown,dodge:tapped.has('Space'),interact:tapped.has('KeyE')||keys.has('KeyE'),
        });
        tapped.clear(); debt-=DT;
        // A finished or dead run records nothing, so its last events are not replayed here.
        if(controller.inputs.length>recorded) events.push(...game.events);
      }
      draw(run,events,game.paused?0:elapsed);
      if(!saved && (run.finished||game.status==='dead')) {
        saved=true;
        if(options.memory) try { localStorage.setItem(MEMORY_KEY,JSON.stringify(rememberRun(options.memory,run))); } catch { /* Storage is optional. */ }
        try { localStorage.setItem(WINDOW_KEY,JSON.stringify([...storedWindows(),...run.windows])); logged.add(run); } catch { /* Storage is optional. */ }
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
  const here=run && p ? run.chunks[chunkIndexAt(p.y)] : undefined;
  const near=here?.landmark==='shrine' && !here.used ? SHRINE_POINTS.findIndex(point=>{ const at=toWorld(here.index,point); return Math.hypot(at.x-p!.x,at.y-p!.y)<SHRINE_REACH; }) : -1;
  return <main className="crawler">
    <header className="mast">
      <div className="identity"><h1>Below the Bell</h1><span className="edition">Northbound strip</span></div>
      <div className="actions">
        <button onClick={()=>togglePause.current()} disabled={!run||over}>{game?.paused?'Resume':'Pause'}</button>
        <button onClick={()=>setAttempt(n=>n+1)}>Restart</button>
      </div>
    </header>
    <div className="play-layout">
      <section className="play-area" aria-label="Dungeon">
        <div className="viewport">
          <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label="Strip game area. Move with WASD, aim with the mouse, hold to fire, Space to dodge, Escape to pause."/>
          {!run && <div className="veil"><p role="status">Charting the passage…</p></div>}
          {game && (game.paused||over) && <div className="veil"><div role="dialog" aria-modal="true" aria-label={over?'Run ended':'Paused'} className="dialog">
            <h2>{run!.finished?(game.boss?'The bell falls':'North marker reached'):game.status==='dead'?'The bell falls silent':'Paused'}</h2>
            <p>{over?`${game.message} Chunk ${run!.furthestChunk+1} of ${STRIP_CHUNKS} · ${game.kills} defeated`:'The tide waits.'}</p>
            {over && <button type="button" onClick={()=>download(controller!)}>Download replay (JSON)</button>}
            {over && <button type="button" onClick={()=>downloadWindows(run!)}>Download window log (JSON)</button>}
            <button className="primary" autoFocus onClick={over?()=>setAttempt(n=>n+1):()=>togglePause.current()}>{over?'Restart':'Resume'}</button>
          </div></div>}
        </div>
        <div className="instruction"><div><strong>{near>=0 ? `E · Take ${rewardName(here!.offers![near])} + heal` : 'Reach the north marker'}</strong><p>You can continue north while enemies are alive, or turn back.</p>{side && <p>The dungeon remembers: the {side} lane is fortified.</p>}</div></div>
      </section>
      <aside className="kit" aria-label="Player status">
        <h2>Field kit</h2>
        {p && <div className="vitals">
          <div className="stat"><span>Health</span><b>{Math.ceil(p.hp)}<small> / {p.maxHp}</small></b></div>
          <div className="meter health" role="meter" aria-label="Health" aria-valuenow={p.hp} aria-valuemin={0} aria-valuemax={p.maxHp}><i style={{width:`${p.hp/p.maxHp*100}%`}}/></div>
          <div className="stat"><span>Dodge</span><b className="ready">{p.dodgeCooldown>0?`${p.dodgeCooldown.toFixed(1)}s`:'Ready'}</b></div>
          <div className="meter dodge"><i style={{width:`${100*(1-p.dodgeCooldown/DODGE_COOLDOWN)}%`}}/></div>
          <div className="stat"><span>Progress</span><b>{chunkIndexAt(p.y)+1}<small> / {STRIP_CHUNKS}</small></b></div>
          <progress aria-label="Progress north" max={STRIP_CHUNKS} value={chunkIndexAt(p.y)+1}/>
          {tide && <div className="stat"><span>Water behind</span><b>{Math.max(0,Math.round(run!.tideY-p.y))}<small> px</small></b></div>}
        </div>}
        <div className="item"><div className="category">Weapon</div><p>Echo Bell</p></div>
      </aside>
    </div>
    <footer className="controls" aria-label="Controls"><span><kbd>W A S D</kbd>Move</span><span><kbd>Mouse</kbd>Aim</span><span><kbd>Hold LMB</kbd>Fire</span><span><kbd>Space</kbd>Dodge</span><span><kbd>E</kbd>Take offering</span><span><kbd>Esc</kbd>Pause</span></footer>
  </main>;
}
