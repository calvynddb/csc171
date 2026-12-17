import {useEffect, useRef, useState} from 'react';
import {useGameScore} from '../game/audio/music.ts';
import {createDescent} from './descent.ts';
import {parseMeta} from './meta.ts';
import {keyboardMovement} from './movementKeys.ts';
import {WIDTH, HEIGHT} from './planner.ts';
import {backingPoint,makeStripRenderer,screenToWorld,stripCamera,type RenderSettings} from './render.ts';
import {loadClip} from './simulationClip.ts';
import {stepStrip} from './strip.ts';
import './Simulations.css';

const trials={
  fire:{title:'Firing habits',seconds:8,cases:[[0,'1001'],[1,'1002'],[10,'1011'],[11,'1012'],[108,'1013']],
    reports:{present:'Sustained fire',ordinary:'Ordinary fire'}},
  loss:{title:'Health loss',seconds:20,cases:[[0,'1001 · Reed'],[168,'1001 · Fan'],[1272,'1001 · Echo']],
    reports:{normal:'Normal loss',strong:'Low loss',struggling:'High loss'}}
} as const;
const names={hill:'Hill climbing',rule:'Rules only',depth:'Depth only'};
type Director=keyof typeof names;
type Mode='compare'|'watch'|'play';
type Stat={seconds:number;hp:number;opening:number;cost:number;weapon:string;done:boolean};

export default function Simulations({onBack,settings}:{onBack:()=>void;settings:RenderSettings}) {
  const [test,setTest]=useState<'fire'|'loss'>('fire');
  const [mode,setMode]=useState<Mode>('compare');
  const [director,setDirector]=useState<Director>('hill');
  const [checkpoint,setCheckpoint]=useState(0),[report,setReport]=useState('present');
  const [stats,setStats]=useState<Stat[]>([]),[error,setError]=useState(false);
  const [restart,setRestart]=useState(0),[paused,setPaused]=useState(false);
  const stopped=useRef(false),canvases=useRef<(HTMLCanvasElement|null)[]>([]);
  const trial=trials[test],playing=mode==='play';
  const choices:Director[]=test==='fire'?['hill','rule','depth']:['hill','rule'];
  const selected=mode==='compare'?choices:[director];
  const done=!!stats.length&&stats.every(s=>s.done);
  const ids=selected.map(d=>[test,checkpoint,test==='fire'&&d==='hill'?'variant':d,report].join('-')).join(',');
  useGameScore('combat',paused||done||error);
  useEffect(()=>{stopped.current=paused;},[paused]);
  useEffect(()=>{
    const abort=new AbortController(),keys=new Set<string>();
    let frame=0,fire=false,dodge=false,item=false,aim={x:WIDTH/2,y:HEIGHT/3};
    setStats([]);setError(false);setPaused(playing);
    function clear(){keys.clear();fire=dodge=item=false;}
    function blur(){clear();setPaused(true);}
    function key(e:KeyboardEvent){
      if(e.code==='Escape'){onBack();return;}
      if(e.target instanceof HTMLSelectElement || (e.code==='Space' && e.target instanceof HTMLButtonElement))return;
      if(!playing||!['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyQ','KeyW','KeyA','KeyS','KeyD'].includes(e.code))return;
      e.preventDefault();
      if(e.type==='keyup'){keys.delete(e.code);return;}
      keys.add(e.code);
      if(!e.repeat&&e.code==='Space')dodge=true;
      if(!e.repeat&&e.code==='KeyQ')item=true;
    }
    const opts={signal:abort.signal};
    window.addEventListener('blur',blur,opts);
    window.addEventListener('keydown',key,opts);window.addEventListener('keyup',key,opts);
    window.addEventListener('pointerup',()=>{fire=false;},opts);
    Promise.all(ids.split(',').map(id=>loadClip(id,abort.signal))).then(clips=>{
      if(abort.signal.aborted)return;
      const scenes=clips.map((clip,i)=>{
        const canvas=canvases.current[i]!;
        if(playing){
          function point(e:PointerEvent){aim=backingPoint(e.clientX,e.clientY,canvas.getBoundingClientRect());}
          canvas.addEventListener('pointermove',point,opts);
          canvas.addEventListener('pointerdown',e=>{
            if(e.button!==0)return;
            point(e);fire=true;setPaused(false);canvas.focus();
          },opts);
        }
        return {clip,canvas,lobby:createDescent(clip.seed,parseMeta(null)),draw:makeStripRenderer(canvas,settings,true),
          ticks:0,done:false};
      });
      let last=performance.now(),debt=0,updated=-Infinity,finished=false;
      function loop(now:number){
        const dt=Math.min(.1,(now-last)/1000);last=now;
        if(!stopped.current&&!finished)debt+=dt;
        const steps=Math.floor(debt*60);debt-=steps/60;
        if(!steps&&now-updated<100){frame=requestAnimationFrame(loop);return;}
        for(const scene of scenes){
          const {clip,canvas}=scene,{run,inputs,focus}=clip,g=run.game;
          const events:typeof g.events=[];
          const from=scene.ticks;
          for(let n=0;n<steps&&!scene.done;n++){
            if(playing){
              const target=screenToWorld(aim,stripCamera(g.player.y,true,canvas.width/WIDTH,true));
              stepStrip(run,{...keyboardMovement(keys),aimX:target.x,aimY:target.y,fire,dodge,item,
                sprint:keys.has('ShiftLeft')||keys.has('ShiftRight')});
              dodge=item=false;
            }else stepStrip(run,inputs[scene.ticks]);
            events.push(...g.events);scene.ticks++;
            scene.done=playing ? scene.ticks>=trial.seconds*60||g.status==='dead'||run.finished||
              run.windows.some(w=>w.index===focus) : scene.ticks===inputs.length;
          }
          scene.draw(scene.lobby,run,events,(scene.ticks-from)/60,g.tick);
        }
        const end=scenes.every(s=>s.done);
        if((!finished&&now-updated>=100)||end!==finished){
          setStats(scenes.map(({clip,ticks,done})=>({hp:clip.run.game.player.hp,seconds:ticks/60,
            weapon:clip.weapon,opening:clip.opening,cost:clip.cost,done})));
        }
        if(now-updated>=100)updated=now;
        finished=end;
        if(!finished)frame=requestAnimationFrame(loop);
      }
      frame=requestAnimationFrame(loop);
    }).catch(()=>{if(!abort.signal.aborted)setError(true);});
    return ()=>{abort.abort();cancelAnimationFrame(frame);};
  },[ids,mode,playing,restart,settings,trial,onBack]);

  return <main className="sim-room">
    <div className="sim-inner">
      <header><button type="button" onClick={onBack}>‹ Main menu</button><h1>Simulations</h1><span>Study archive</span></header>
      <div className="sim-controls">
        <label>Test<select value={test} onChange={e=>{
          const t=e.target.value==='fire'?'fire':'loss';
          setTest(t);setReport(t==='fire'?'present':'normal');setCheckpoint(0);setDirector('hill');
        }}><option value="fire">Firing habits</option><option value="loss">Health loss</option></select></label>
        <label>Checkpoint<select value={checkpoint} onChange={e=>setCheckpoint(Number(e.target.value))}>
          {trial.cases.map(([id,label])=><option value={id} key={id}>Seed {label}</option>)}
        </select></label>
        <label>Reported to planner<select value={report} onChange={e=>setReport(e.target.value)}>
          {Object.entries(trial.reports).map(([key,value])=><option value={key} key={key}>{value}</option>)}
        </select></label>
        {mode!=='compare'&&<label>Planner<select value={director} onChange={e=>setDirector(e.target.value as Director)}>
          {choices.map(d=><option value={d} key={d}>{names[d]}</option>)}
        </select></label>}
      </div>
      <div className="sim-bar">
        <div>{(['compare','watch','play'] as const).map((m,i)=>
          <button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{['Compare bots','Watch one','Play yourself'][i]}</button>)}</div>
        <div><button disabled={!stats.length||done} onClick={()=>setPaused(!paused)}>{done?'Finished':paused?'Resume':'Pause'}</button>
          <button onClick={()=>setRestart(x=>x+1)}>Restart</button></div>
      </div>
      {error&&<p role="alert">Couldn’t load this checkpoint. Select Restart to retry.</p>}
      <div className={'sim-boards '+(mode==='compare'?'':'sim-single')}>
        {selected.map((d,i)=>{
          const s=stats[i];
          return <article key={d}>
            <div><h2>{names[d]}</h2><span>{s?s.seconds.toFixed(1)+' / '+trial.seconds+' s':'Loading…'}</span></div>
            <div className="sim-stage">
              <canvas width={WIDTH} height={HEIGHT} ref={node=>{canvases.current[i]=node;}} tabIndex={playing?0:-1}
                aria-label={names[d]+' encounter'} style={{cursor:playing?'crosshair':'default'}}/>
              {s&&(paused||s.done)&&<strong>{s.done?'Trial finished':playing?'Click to play':'Paused'}</strong>}
            </div>
            <progress value={s?.seconds??0} max={trial.seconds}/>
            <footer>{s&&<><b>{s.weapon} · {Math.ceil(s.hp)} HP</b><span>Opening {s.opening} pts{test==='loss'&&!playing?' · Total '+s.cost+' pts':''}</span></>}</footer>
          </article>;
        })}
      </div>
      <section>
        {playing?<p>Click inside the room to start. Move with WASD, aim with the mouse, hold to fire and press Space to dodge. Your run stays separate from the study.</p>:
          <p>Reconstructed bot runs from selected study checkpoints. Each bot starts from the same player state and reacts to its own encounter.</p>}
        <p>{test==='fire'?'The planner receives a different firing report at the same opening cost. Watch the first eight seconds of combat.':
          'The planner can vary spending after a health-loss report. The bot total counts points spent through clear, defeat or 20 seconds.'}</p>
      </section>
    </div>
  </main>;
}
