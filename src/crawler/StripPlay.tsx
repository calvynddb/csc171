/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { WIDTH, HEIGHT } from './planner.ts';
import type { Point, Trap } from './planner.ts';
import type { StripTheme } from './art.ts';
import { trapState } from './traps.ts';
import { DT, SHRINE_POINTS } from './simulation.ts';
import type { GameEvent } from './combat.ts';
import type { PlanWorker, StripController } from './stripPlanning.ts';
import { recordStrip, STRIP_CONTENT } from './stripReplay.ts';
import { favouredSide, freshMemory, parseStripMemory, rememberRun, MEMORY_KEY } from './stripMemory.ts';
import { SHRINE_REACH, chunkAt, chunkIndexAt, roomHeight, roomTop, roomPoint } from './strip.ts';
import type { StripRun, WindowLog } from './strip.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { PREDICTOR2_FEATURES } from './planner.ts';
import { backingPoint, descentPrompt, makeStripRenderer, rewardName, screenToWorld, stripCamera } from './render.ts';
import type { RenderSettings } from './render.ts';
import { WEAPONS, PERKS, ITEMS } from './content.ts';
import { MODS } from './mods.ts';
import type { BossId, Kind, Perk, Weapon } from './content.ts';
import { spawnBoss } from './bosses.ts';
import type { BossAction } from './champion.ts';
import { canvasViewport } from './viewport.ts';
import { bankDescent, createDescent, DESCENT_GATE, DESCENT_RACKS, DESCENT_SHOP, nearbyDescent,
  purchaseDescent, startDescent, stepDescent, stripEarnings } from './descent.ts';
import type { Descent, DescentTarget } from './descent.ts';
import { loadMeta, saveMeta, UPGRADES } from './meta.ts';
import type { Meta, Upgrade } from './meta.ts';
import { createSessionLog, recordRoom, serializeLog } from './sessionLog.ts';
import type { SessionLog } from './sessionLog.ts';
import { sessionDirector } from './studyOrder.ts';
import { describeRead, habitReason, KIND_NAMES } from './readout.ts';
import TitleScreen from './TitleScreen.tsx';

export function GameMenu({label,children}:{label:string;children:ReactNode}) {
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const before=document.activeElement as HTMLElement|null;
    const menu=panel.current!;
    const controls=()=>Array.from(menu.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, [tabindex="0"]')).filter(el=>el.getClientRects().length>0);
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

function downloadLog(log:SessionLog) {
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([serializeLog(log)],{type:'application/json'}));
  link.href=url; link.download=`below-the-bell-session-${log.meta.sessionId}.json`; link.click(); URL.revokeObjectURL(url);
}

function persistLog(log:SessionLog) {
  try { localStorage.setItem(`btb-session-${log.meta.sessionId}`,serializeLog(log)); } catch { /* Storage is optional. */ }
}

interface StudySession { playerId:string; sessionIndex:0|1|2 }
function studyFromUrl():StudySession|null {
  const query=new URLSearchParams(location.search), id=query.get('player')?.trim() || 'test', number=query.get('session') ?? '1';
  return id && number && /^[1-3]$/.test(number) ? {playerId:id,sessionIndex:(Number(number)-1) as 0|1|2} : null;
}

function StudySetup({onStart,onCancel}:{onStart:(study:StudySession)=>void;onCancel:()=>void}) {
  const [id,setId]=useState(''), [number,setNumber]=useState('1');
  return <GameMenu label="Study session">
    <h2>Study session</h2>
    <p>Play until eight fight rooms close, or your descent ends. Then answer two questions.</p>
    <form className="study-form" onSubmit={event=>{ event.preventDefault(); if(id.trim()) onStart({playerId:id.trim(),sessionIndex:(Number(number)-1) as 0|1|2}); }}>
      <label>Player id<input required value={id} onChange={event=>setId(event.target.value)} autoComplete="off"/></label>
      <label>Session number<select value={number} onChange={event=>setNumber(event.target.value)}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
      <button className="primary" disabled={!id.trim()} type="submit">Start session</button>
    </form>
    <button onClick={onCancel}>Cancel</button>
  </GameMenu>;
}

function StudySurvey({onSubmit}:{onSubmit:(survey:NonNullable<SessionLog['survey']>)=>void}) {
  const [adapted,setAdapted]=useState(0), [fair,setFair]=useState(0);
  return <GameMenu label="Session survey">
    <h2>Session survey</h2>
    <p>1 = strongly disagree · 5 = strongly agree</p>
    {([{question:'The dungeon felt like it adapted to how I play',value:adapted,set:setAdapted},
      {question:'The fights felt fair',value:fair,set:setFair}]).map(({question,value,set})=><fieldset className="survey-question" key={question}>
      <legend>{question}</legend>
      <div className="survey-ratings">{[1,2,3,4,5].map(rating=><button key={rating} aria-pressed={value===rating} onClick={()=>set(rating)}>{rating}</button>)}</div>
    </fieldset>)}
    <button className="primary" disabled={!adapted||!fair} onClick={()=>onSubmit({adapted,fair})}>Save answers</button>
  </GameMenu>;
}

function playerId():string {
  let id:string|null=null;
  try { id=localStorage.getItem('btb-player-id'); } catch { /* Storage is optional. */ }
  if (id) return id;
  id=crypto.randomUUID();
  try { localStorage.setItem('btb-player-id',id); } catch { /* Storage is optional. */ }
  return id;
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
  lobby:Descent; controller:StripController|null; bossWon:boolean; log:SessionLog|null; studySetup:boolean; studyEnded:boolean;
  readout?:{description:ReturnType<typeof describeRead>;until:number;changed:string};
  togglePause():void; leaveShop():void; purchase(id:Upgrade):void; descendAgain():void; continueNorth():void;
  pickMod(index:0|1):void; openStudy():void; closeStudy():void; submitSurvey(survey:NonNullable<SessionLog['survey']>):void; returnToDescent():void;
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

type StripPlayProps = {seed:number;tide:boolean;memory:boolean;settings:RenderSettings;reduced:boolean};

export default function StripPlay(props:StripPlayProps) {
  const [started,setStarted]=useState(false);
  return started ? <StripSession {...props}/> : <TitleScreen reduced={props.reduced} onStart={()=>setStarted(true)}/>;
}

function StripSession({seed,tide,memory,settings,reduced}:StripPlayProps) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const viewport=useRef<HTMLDivElement>(null), host=useRef<HTMLElement>(null);
  const current=useRef<PlaySession|null>(null), carried=useRef<Meta|null>(null);
  const [attempt,setAttempt]=useState(0);
  const [study,setStudy]=useState<StudySession|null>(studyFromUrl);
  const [,refresh]=useState(0);
  const lastOffer=useRef<{name:string;text:string}|null>(null), usedPrev=useRef(false), toastRef=useRef<{name:string;text:string;until:number}|null>(null);

  useEffect(()=>{
    const surface=canvas.current!;
    let stored:string|null=null;
    try { stored=localStorage.getItem(MEMORY_KEY); } catch { /* Storage is optional. */ }
    const director=study ? sessionDirector(study.playerId,study.sessionIndex) : 'adaptive';
    const options={tide,living:true,gated:true,mods:true as const,memory:memory && !study ? parseStripMemory(stored) ?? freshMemory() : null,
      ...(study ? {director} : {})};
    const lobby=createDescent(seed,carried.current??loadMeta());
    let saved=false;
    const draw=makeStripRenderer(surface,settings);
    const keys=new Set<string>(), tapped=new Set<string>();
    let mouseDown=false, pointer:Point|undefined, walk:WalkTarget|undefined, modOpen=false;
    let last=performance.now(), debt=0, frame=0, lastHud=0, readIndex=-1, readGate=false, renderTick=0;
    let previousKinds:Kind[]=[];
    const session:PlaySession={lobby,controller:null,bossWon:false,log:null,studySetup:false,studyEnded:false,togglePause,leaveShop,
      purchase(id) { if(purchaseDescent(lobby,id)) { carried.current=lobby.meta; repaint(); } },
      descendAgain() { saveRun(); setAttempt(n=>n+1); },
      continueNorth() { session.bossWon=false; togglePause(); },
      pickMod(index) { if(session.controller?.run.modChoice) { session.controller.step({pick:index}); mouseDown=false; repaint(); } },
      openStudy() { if(!active().paused) togglePause(); session.studySetup=true; repaint(); },
      closeStudy() { session.studySetup=false; repaint(); },
      submitSurvey(survey) { session.log={...session.log!,survey:{...survey}}; persistLog(session.log); repaint(); },
      returnToDescent() { saveRun(); setStudy(null); setAttempt(n=>n+1); },
    };
    const active=()=>session.controller?.run.game??lobby.game;
    const over=()=>session.studyEnded||active().status==='dead'||!!session.controller?.run.finished;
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
    const evCount:Record<string,number>={};
    let visualPreview:StripRun|undefined,visualSerial=0,visualTick=120,visualStep=0;
    const visualEvents:GameEvent[]=[];
    // DEV-only screenshot-script hook (scripts/screenshot.ts). state() is read-only; dev.* mutate the sim and are for capture scripts only.
    if(import.meta.env.DEV) (window as any).__btb={
      evCount,
      state() {
        const g=active(), p=g.player, r=session.controller?.run, index=r?chunkIndexAt(p.y,true,r.chunks):-1, ch=r?chunkAt(r,index):undefined;
        const cam=stripCamera(p.y,true,surface.width/WIDTH,true), b=surface.getBoundingClientRect();
        const toScreen=(x:number,y:number)=>({x:b.left+(x-cam.x)*b.width/WIDTH,y:b.top+(y-cam.y)*b.height/HEIGHT});
        return {lobby:!r,paused:g.paused,status:g.status,weapon:p.build?.weapon??null,x:p.x,y:p.y,hp:p.hp,tick:g.tick,
          room:index,landmark:ch?.landmark??null,gateOpen:ch?.gateOpen??null,used:ch?.used??null,rooms:g.profile.rooms,
          roomTop:ch?roomTop(ch):null,roomHeight:ch?roomHeight(ch):null,roomWalls:ch?.plan.walls.map(w=>({...w}))??[],
          theme:ch?.plan.theme??null,quirk:ch?.plan.quirk??null,traps:ch?.plan.traps?.map(t=>({...t}))??[],trapTicks:[...(ch?.trapTicks??[])],
          windows:r?.windowsClosed??0,chunks:r?.chunks.length??0,shrinePoints:SHRINE_POINTS.map(pt=>ch?roomPoint(ch,pt):pt),
          enemies:g.enemies.filter(e=>e.hp>0).map(e=>({x:e.x,y:e.y,hp:e.hp,kind:e.kind,screen:toScreen(e.x,e.y)})),events:{...evCount}};
      },
      dev:{
        /** A frozen render-only copy. Neither fixtures nor drawing write back into the run. */
        visualFixture(theme:StripTheme,kind?:Trap['kind'],state:'warn'|'active'='warn',quirk?:'dark'|'lowTide'|'echo') {
          const r=session.controller?.run,ch=r&&chunkAt(r,chunkIndexAt(r.game.player.y,true,r.chunks));
          if(!r||!ch) return false;
          const tick=120,top=roomTop(ch),traps:Trap[]=[]; let stored=0;
          if(kind) {
            const trap:Trap=kind==='jet'?{kind,x:60,y:245,phase:0,side:'west'}:{kind,x:400,y:245,phase:0};
            if(kind==='clapper') trap.phase=0.2-tick*DT*STRIP_SETTINGS.traps.clapper.speed;
            else if(kind==='crumble') stored=tick-Math.round((state==='warn'?STRIP_SETTINGS.traps.crumble.crack/2:STRIP_SETTINGS.traps.crumble.crack+0.6)/DT)+1;
            else {
              const timing=STRIP_SETTINGS.traps[kind];
              trap.phase=-tick+Math.round((state==='warn'?timing.warn/2:timing.warn+timing.active/2)/DT);
            }
            traps.push(trap);
          }
          const enemies=([{kind:'harrier',x:540,y:160},{kind:'snapjaw',x:270,y:315}] as const).map((enemy,id)=>({
            ...enemy,y:enemy.y+top,id:900+id,affix:null,hp:40,maxHp:40,phase:quirk==='echo'?'idle' as const:'telegraph' as const,timer:0.25,
            angle:Math.atan2(224-enemy.y,400-enemy.x),aimX:400,aimY:224+top,lock:0.2,
            hit:false,vx:0,vy:0,hitFlash:0,stun:0,slow:0,marked:0,scratch:0,born:0,
          }));
          const game={...r.game,seed:r.game.seed+(++visualSerial),runId:r.game.runId+visualSerial,tick,time:2,roomTime:2,boss:null,enemies,message:'',
            walls:[],zones:[],effects:[],events:[],
            player:{...r.game.player,x:400,y:224+top,vx:0,vy:0,hitFlash:0,dodgeTime:0},
            projectiles:[{id:999,x:490,y:290+top,vx:-160,vy:0,life:1,bounces:0,bounced:false,damage:0,
              owner:'enemy' as const,source:'harrier' as const,motion:'shot' as const,pierce:0,hitIds:[]}],
          };
          visualPreview={...r,game,notice:undefined,tideY:quirk==='lowTide'?top+350:top+roomHeight(ch)*2,chunks:[{...ch,landmark:undefined,
            encounterTicks:0,gateOpen:false,plan:{...ch.plan,theme,quirk,traps,walls:[]},trapTicks:traps.map(()=>stored)}]};
          visualTick=tick; visualStep=0; visualEvents.length=0;
          if(quirk==='echo') visualEvents.push({type:'shot',x:400,y:224+top,tag:'reed'});
          return {kind:kind??null,requested:state,states:traps.map(t=>trapState(t,tick,t.kind==='crumble'?stored-1:undefined)),simulationTick:r.game.tick};
        },
        /** Exercise the real rendering paths using only the frozen fixture copy. */
        effectFixture(kind:string,detail='echo') {
          const result=(window as any).__btb.dev.visualFixture('cistern');
          if(!result||!visualPreview) return false;
          const g=visualPreview.game,p=g.player,top=roomTop(visualPreview.chunks[0]);
          g.enemies=[]; g.projectiles=[]; g.effects=[]; g.time=0.25;
          visualStep=kind==='weapon'?DT:kind==='item'?0.5:kind==='clear'?1.4:0.12;
          if(kind==='weapon') {
            p.build={...p.build!,weapon:detail as Weapon}; p.angle=-0.35; p.shotCooldown=0.1; p.shots++;
            visualEvents.push({type:'shot',x:p.x,y:p.y,tag:'player'});
            g.projectiles=[{id:998,x:520,y:180+top,vx:300,vy:-110,life:1,bounces:0,bounced:false,damage:0,
              owner:'player',source:detail as Weapon,motion:detail==='chakram'?'boomerang':detail==='mortar'?'lob':'shot',pierce:0,hitIds:[],
              ...(detail==='mortar'?{t:0.2,flight:0.5,tx:600,ty:150+top,radius:40}:{})}];
          } else if(kind==='item') visualEvents.push({type:'item',x:p.x,y:p.y,tag:detail});
          else if(kind==='impact') {
            visualEvents.push({type:'hit',x:300,y:200+top,tag:'warden',amount:14},{type:'hit',x:510,y:200+top,tag:'warden',amount:40},
              {type:'reflect',x:400,y:300+top});
            g.effects=[{kind:'wake',x:280,y:290+top,radius:40,life:0.25,maxLife:0.3},{kind:'wake',x:530,y:290+top,radius:74,life:0.25,maxLife:0.45}];
          } else if(kind==='death') visualEvents.push({type:'death',x:400,y:200+top,tag:detail});
          else if(kind==='clear') visualEvents.push({type:'clear',x:p.x,y:p.y});
          else if(kind==='entry') {
            const e={...session.controller!.run.game.enemies[0]};
            Object.assign(e,{id:999,kind:'warden',x:270,y:230+top,hp:40,maxHp:40,phase:'idle',timer:1,vx:0,vy:0,hitFlash:0,affix:null,
              entry:{tick:detail==='land'?50:8,side:'left'}});
            g.enemies=[e];
          } else if(kind==='boss') {
            const boss=spawnBoss(detail==='riptide'||detail==='spit'?'matron':detail==='chord'||detail==='canon'?'choir':'keeper',1);
            Object.assign(boss,{x:400,y:180+top,action:detail as BossAction,phase:'active',timer:0.2,angle:Math.PI/2,aimX:400,aimY:330+top});
            boss.bodies=boss.bodies.map((b,i)=>({...b,x:260+i*140,y:180+top})); g.boss=boss;
          } else if(kind==='bossDeath') visualEvents.push({type:'death',x:400,y:220+top,tag:detail as BossId});
          return result;
        },
        endVisualFixture() { visualPreview=undefined; visualEvents.length=0; debt=0; },
        setRooms(n:number) { active().profile.rooms=n; },
        goto(i:number) {
          const r=session.controller?.run, ch=r&&Number.isInteger(i)?chunkAt(r,i):undefined;
          if(!r||!ch) return false;
          Object.assign(r.game.player,roomPoint(ch,{x:400,y:386+roomHeight(ch)-HEIGHT}),{vx:0,vy:0,invulnerable:1,dodgeTime:0});
          return true;
        },
        /** Marks the current fight room's waves spawned and its enemies dead so the gate opens. */
        clearRoom() {
          const r=session.controller?.run; if(!r) return;
          const ch=chunkAt(r,chunkIndexAt(r.game.player.y,true,r.chunks)); if(!ch||ch.landmark) return;
          ch.plan.waves.forEach((w,i)=>{ ch.cursors[i]=w.spawns.length; ch.activated[i]=true; });
          for(const e of [...r.game.enemies,...r.parked]) e.hp=0;
        },
      },
    };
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
      if(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || session.studySetup || session.studyEnded) return;
      if(e.code==='Escape'||e.code==='KeyP') {
        e.preventDefault();
        if(!e.repeat) {
          if(lobby.shopOpen && e.code==='Escape') leaveShop();
          else togglePause();
        }
        return;
      }
      if(session.controller?.run.modChoice) {
        const slot=e.code==='Digit1'||e.code==='Numpad1' ? 0 : e.code==='Digit2'||e.code==='Numpad2' ? 1 : -1;
        if(slot>=0) { e.preventDefault(); session.pickMod(slot as 0|1); }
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
      if(import.meta.env.DEV&&visualPreview) {
        let previewEvents=visualEvents.splice(0);
        debt=0;
        // Sample a fixed cosmetic age, then hold it for capture. The live run is never stepped.
        while(visualStep>1e-8) {
          const step=Math.min(DT,visualStep); draw(lobby,visualPreview,previewEvents,step,visualTick++);
          previewEvents=[]; visualStep-=step;
        }
        draw(lobby,visualPreview,previewEvents,0,visualTick);
        // Hold a readable effect age regardless of screenshot latency or monitor refresh rate.
        if(previewEvents.length) visualTick+=12;
        frame=requestAnimationFrame(loop); return;
      }
      const events:GameEvent[]=[];
      while(debt>=DT) {
        if(!active().paused && !lobby.shopOpen && !session.studyEnded) renderTick++;
        // Resolved against this step's camera, so a still mouse keeps its screen position.
        const world=pointer&&worldPoint(pointer), controller=session.controller;
        if(controller && !session.studyEnded) {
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
        } else if(!controller) {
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
            if(session.controller) {
              session.log=createSessionLog({sessionId:crypto.randomUUID(),playerId:study?.playerId ?? playerId(),director,
                weapon:session.controller.run.game.player.build!.weapon,seed,contentVersion:STRIP_CONTENT,startedAt:Date.now()});
              persistLog(session.log);
              session.controller.onRoom=entry=>{
                session.log=recordRoom(session.log!,entry);
                persistLog(session.log);
                if(study && (entry.died || session.log.rooms.length>=8)) { session.studyEnded=true; clear(); saveRun(); repaint(); }
              };
            }
          }
          if(session.controller && !walk?.throughGate) walk=undefined;
          if(session.controller||lobby.shopOpen!==wasShop||lobby.game.player.build?.weapon!==wasWeapon) repaint();
        }
        tapped.clear(); debt-=DT;
      }
      const controller=session.controller, run=controller?.run, game=active();
      if(!!run?.modChoice!==modOpen) { modOpen=!!run?.modChoice; if(modOpen) { mouseDown=false; keys.clear(); } repaint(); }
      if(import.meta.env.DEV) for(const ev of events) evCount[ev.type]=(evCount[ev.type]??0)+1;
      draw(lobby,run,events,game.paused||lobby.shopOpen?0:elapsed,renderTick);
      if(study&&over()) session.studyEnded=true;
      if(session.controller && director==='adaptive') {
        const {run}=session.controller,here=chunkAt(run,chunkIndexAt(run.game.player.y,true,run.chunks));
        if(here && (here.index!==readIndex || (here.gateOpen===true&&!readGate))) {
          const kinds=[...new Set(here.plan.waves.flatMap(wave=>wave.spawns.map(spawn=>spawn.kind)))];
          const changedKinds=[...kinds.filter(kind=>!previousKinds.includes(kind)),...previousKinds.filter(kind=>!kinds.includes(kind))];
          const changed=here.index!==readIndex ? (readIndex<0||here.landmark?'':changedKinds.map(kind=>KIND_NAMES[kind]).join(', ')) : session.readout?.changed??'';
          session.readout={description:describeRead(run.game.profile,run.game.player.build!,here.plan),until:now+STRIP_SETTINGS.director.readoutMs,changed};
          if(here.index!==readIndex && !here.landmark) previousKinds=kinds;
          readIndex=here.index;
          repaint();
        }
        readGate=here?.gateOpen===true;
      }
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
  },[seed,tide,memory,attempt,study]);

  const session=current.current, controller=session?.controller, run=controller?.run;
  const lobby=session?.lobby, game=run?.game??lobby?.game, p=game?.player;
  const over=!!run && (run.finished || run.game.status==='dead'), bossWon=!!session?.bossWon;
  const result=over||bossWon||!!session?.studyEnded, shopping=!!lobby?.shopOpen;
  const side=favouredSide(controller?.options.memory ?? null);
  const here=run && p ? chunkAt(run,chunkIndexAt(p.y,true,run.chunks)) : undefined;
  const near=here?.landmark==='shrine' && !here.used ? SHRINE_POINTS.findIndex(point=>{ const at=roomPoint(here,point); return Math.hypot(at.x-p!.x,at.y-p!.y)<SHRINE_REACH; }) : -1;
  const build=p?.build;
  const showRead=!!run&&!study;
  const read=showRead&&here&&build ? describeRead(game!.profile,build,here.plan) : null;
  const nearOffer=near>=0?here!.offers![near]:null;
  const rewardText=(o:NonNullable<typeof nearOffer>)=>o.type==='perk'?PERKS[o.perk].description:o.type==='item'?ITEMS[o.item].description:'Restore health.';
  if(nearOffer) lastOffer.current={name:rewardName(nearOffer),text:rewardText(nearOffer)};
  const usedNow=!!here?.used&&here.landmark==='shrine';
  if(usedNow&&!usedPrev.current&&lastOffer.current) toastRef.current={...lastOffer.current,until:performance.now()+4500};
  usedPrev.current=usedNow;
  const toast=toastRef.current;
  const card=showRead&&!here?.landmark&&session?.readout&&session.readout.description.read!=='LEARNING YOU...'&&session.readout.until>performance.now() ? session.readout : null;
  return <main ref={host} className="crawler"><div ref={viewport} className="viewport strip-viewport">
    <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label={run
      ?'Northbound descent. WASD to move, mouse to aim and fire, Space to dodge, E to take an offering, Q to use item, Escape to pause.'
      :'Descent room. WASD or click to move. Walk up and press E or click to speak to the shopkeeper and equip weapons.'}/>
    {game&&!game.paused&&!result&&!shopping && <button className="pause-button" onClick={session?.togglePause}><span aria-hidden="true">Ⅱ</span> Pause <kbd>Esc</kbd></button>}
    {session&&!run&&!game?.paused&&!shopping && <button className="pause-button study-button" onClick={session.openStudy}>Study session</button>}
    {read&&read.read!=='LEARNING YOU...'&&!card&&!game?.paused&&!result && <aside className="habit-chip" aria-label="Dungeon habits">
      {read.weights.slice(0,2).map(({tactic,weight})=><label key={tactic}>{tactic}<meter min="0" max="1" value={weight}/></label>)}
      {session?.readout?.changed&&<small>adapted: {session.readout.changed}</small>}
    </aside>}
    {card&&!game?.paused&&!result && <aside className="dungeon-read" role="status">
      <p>{card.description.read==='LEARNING YOU...'?'The dungeon is learning you...':`The dungeon reads you: ${card.description.read}`}</p>
      {card.description.read!=='LEARNING YOU...'&&<p>Answer: {card.description.answer}</p>}
      {card.description.hunter&&<p>{card.description.hunter}</p>}
    </aside>}
    {nearOffer&&!game?.paused&&!result && <aside className="offer-card" role="status">
      <h3>{rewardName(nearOffer)}</h3>
      <p>{rewardText(nearOffer)}</p>
      {showRead&&build&&<small>{habitReason(game!.profile,build)}</small>}
      <kbd>E</kbd> take
    </aside>}
    {toast&&toast.until>performance.now()&&!game?.paused&&!result && <aside className="pick-toast" role="status">
      <h3>{toast.name}</h3><p>{toast.text}</p>
    </aside>}
    {run?.modChoice&&!game?.paused&&!result && <div className="mod-pick" role="dialog" aria-label="Choose a weapon mod">
      <h2>{WEAPONS[build!.weapon].name} · choose a mod</h2>
      <div className="mod-cards">{run.modChoice.choices.map((mod,i)=><button key={mod} className="mod-card" onClick={()=>session!.pickMod(i as 0|1)}>
        <kbd>{i+1}</kbd><h3>{MODS[mod].name}</h3><p>{MODS[mod].description}</p>
      </button>)}</div>
    </div>}
    <p className="sr-only" role="status">{run
      ? `Health ${Math.ceil(p!.hp)} of ${p!.maxHp}. Passage ${chunkIndexAt(p!.y,true,run.chunks)+1}. ${here?.gateOpen===false?'Clear every wave to open the north gate.':here?.gateOpen===true?'North gate open.':''} ${near>=0?`E to take ${rewardName(here!.offers![near])} and heal`:`A Bell Keeper every ${STRIP_SETTINGS.rooms.bossEvery} rooms.`}`
      : lobby&&`${lobby.meta.shards} shards. ${build?WEAPONS[build.weapon].name+' equipped.':'Unarmed.'} ${descentPrompt(lobby)}.`}</p>
    {session&&shopping && <DescentShop session={session}/>}
    {session?.studySetup && <StudySetup onStart={next=>{ setStudy(next); setAttempt(n=>n+1); }} onCancel={session.closeStudy}/>}
    {session?.studyEnded && !session.log?.survey && <StudySurvey onSubmit={session.submitSurvey}/>}
    {session?.studyEnded && session.log?.survey && <GameMenu label="Study session complete">
      <h2>Session complete</h2>
      <p>Your answers are saved. Export your log before leaving.</p>
      <button className="primary" onClick={()=>downloadLog(session.log!)}>Export log</button>
      <button onClick={session.returnToDescent}>Return to descent</button>
    </GameMenu>}
    {session&&game&&!shopping&&!session.studySetup&&!session.studyEnded&&(game.paused||result) && <GameMenu label={bossWon?'Bell Keeper defeated':over?'Run ended':'Paused'}>
      <h2>{bossWon?'Bell Keeper defeated':run?.finished?'The bell is silent':over?'The bell falls silent':'Paused'}</h2>
      <p>{result?`Passage ${run!.furthestChunk+1} · ${game.kills} defeated · ${stripEarnings(run!)} shards earned this run`:run?'The tide waits.':'Descent room'}</p>
      <button className="primary" onClick={bossWon?session.continueNorth:over?session.descendAgain:session.togglePause}>{bossWon?'Continue north':over?'Descend again':'Resume'}</button>
      {bossWon && <button onClick={session.descendAgain}>Descend again</button>}
      {session.log && <button onClick={()=>downloadLog(session.log!)}>Export log</button>}
      {!run && <button onClick={session.openStudy}>Study session</button>}
      {!result && <div className="settings" aria-label="Game settings">
        <button onClick={()=>{ settings.flash=!settings.flash; refresh(n=>n+1); }} aria-pressed={settings.flash}>Flashing {settings.flash?'on':'off'}</button>
        <button disabled={reduced} onClick={()=>{ settings.motion=!settings.motion; refresh(n=>n+1); }} aria-pressed={settings.motion}>Motion {settings.motion?'on':'off'}</button>
      </div>}
      {reduced&&!result && <p className="menu-note">Reduced motion follows your device setting.</p>}
      {!result && <details className="field-kit"><summary>Field kit & controls</summary>
        <p>{build?WEAPONS[build.weapon].name:'Unarmed'} · {build?WEAPONS[build.weapon].description:''}</p>
        {(Object.entries(build?.perks??{}) as [Perk,number][]).map(([perk,stacks])=><p key={perk}>{PERKS[perk].name}{stacks>1?` ×${stacks}`:''} · {PERKS[perk].description}</p>)}
        {build?.item && <p>{ITEMS[build.item].name} · {p!.itemCooldown>0?`${p!.itemCooldown.toFixed(1)}s`:'Q ready'}</p>}
        {here?.landmark==='shrine'&&!here.used && here.offers?.map((offer,i)=><p key={i}>{rewardName(offer)} · {offer.type==='perk'?PERKS[offer.perk].description:offer.type==='item'?ITEMS[offer.item].description:'Restore health'}{showRead&&build&&<small>{habitReason(game!.profile,build)}</small>}</p>)}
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
