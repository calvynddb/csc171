import { useEffect, useRef, useState } from 'react';
import { createDescent } from '../descent.ts';
import { parseMeta } from '../meta.ts';
import { keyboardMovement } from '../movementKeys.ts';
import { HEIGHT, WIDTH } from '../planner.ts';
import { makeStripRenderer } from '../render.ts';
import type { RenderSettings } from '../render.ts';
import { DT } from '../simulation.ts';
import { createStrip, stepStrip } from '../strip.ts';
import { canvasViewport } from '../viewport.ts';
import { loadReed } from './reedModel.ts';

const MOVEMENT_KEYS=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
const PRACTICE_SEED=1001;

export default function ReedDemo({settings}:{settings:RenderSettings}) {
  const canvas=useRef<HTMLCanvasElement>(null), viewport=useRef<HTMLDivElement>(null);
  const [status,setStatus]=useState<'loading'|'ready'|'fallback'>('loading');
  const [paused,setPaused]=useState(false);
  const resume=useRef<()=>void>(()=>{});

  useEffect(()=>{
    const surface=canvas.current!, host=viewport.current!;
    const lobby=createDescent(PRACTICE_SEED,parseMeta(null));
    const run=createStrip(PRACTICE_SEED,[{index:0,key:'reed-demo',plan:{
      shell:'cistern',theme:'cistern',cover:1,walls:[{x:465,y:240,w:67,h:99},{x:270,y:126,w:60,h:94}],
      waves:[],budget:0,target:0,opportunity:'',counters:[],predictedLoss:0,score:0,fallback:false,
    }}],{tide:false,dryRun:true,living:true,memory:null,weapon:'reed',gated:true,simpleKit:true});
    const player=run.game.player, keys=new Set<string>();
    const model=loadReed(setStatus);
    const draw=makeStripRenderer(surface,settings,true,model?.paint);
    let frame=0, last=performance.now(), debt=0;

    function resize() {
      const box=host.getBoundingClientRect();
      const size=canvasViewport(box.width,box.height,window.devicePixelRatio);
      if(size.scale<=0) return;
      if(surface.width!==size.pixelWidth) surface.width=size.pixelWidth;
      if(surface.height!==size.pixelHeight) surface.height=size.pixelHeight;
    }
    const observer=new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener('resize',resize);
    resize();

    function pause(value:boolean) {
      if(value===run.game.paused) return;
      keys.clear();
      debt=0;
      stepStrip(run,{pause:true});
      setPaused(value);
      if(!value) surface.focus();
    }
    resume.current=()=>pause(false);
    function down(event:KeyboardEvent) {
      if(event.code==='Escape'&&!event.repeat) {
        event.preventDefault();
        pause(!run.game.paused);
      } else if(MOVEMENT_KEYS.has(event.code)&&!run.game.paused&&!event.altKey&&!event.ctrlKey&&!event.metaKey) {
        event.preventDefault();
        keys.add(event.code);
      }
    }
    const up=(event:KeyboardEvent)=>keys.delete(event.code);
    const blur=()=>pause(true);
    const visibility=()=>{ if(document.hidden) blur(); };
    window.addEventListener('keydown',down);
    window.addEventListener('keyup',up);
    window.addEventListener('blur',blur);
    document.addEventListener('visibilitychange',visibility);
    surface.focus();

    function drawFrame(now:number) {
      const elapsed=Math.min(.1,Math.max(0,(now-last)/1000));
      last=now;
      const dt=run.game.paused?0:elapsed;
      debt+=dt;
      while(debt>=DT) {
        stepStrip(run,keyboardMovement(keys));
        debt-=DT;
      }
      model?.update(player.vx,player.vy,dt);
      draw(lobby,run,[],dt);
      surface.dataset.reed=JSON.stringify({
        x:player.x,y:player.y,vx:player.vx,vy:player.vy,tick:run.game.tick,paused:run.game.paused,...model?.state,
      });
      frame=requestAnimationFrame(drawFrame);
    }
    frame=requestAnimationFrame(drawFrame);
    return ()=>{
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize',resize);
      window.removeEventListener('keydown',down);
      window.removeEventListener('keyup',up);
      window.removeEventListener('blur',blur);
      document.removeEventListener('visibilitychange',visibility);
      draw.dispose();
      model?.dispose();
    };
  },[settings]);

  return <main className="crawler">
    <div ref={viewport} className="viewport strip-viewport">
      <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label="Reed movement demo. WASD or arrows to move. Escape to pause."/>
      <div style={{position:'absolute',top:'4%',left:'4%',padding:'.55em .75em',background:'#101d22ed',fontSize:'clamp(11px, 1.55cqw, 16px)',maxWidth:'92%'}}>
        <p>Reed 3D Demo</p>
        <p>WASD or arrows to move · Esc to pause</p>
        <div role="status">
          {status==='loading'?'Loading 3D Reed…':status==='fallback'?'3D unavailable. Using Reed’s sprite.':null}
        </div>
        {paused&&<button type="button" onClick={()=>resume.current()}>Resume</button>}
      </div>
    </div>
  </main>;
}
