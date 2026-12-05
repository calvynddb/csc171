/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import { WIDTH, HEIGHT, planStretch, requestKey, PREDICTOR_COEFFICIENTS, PREDICTOR_FEATURES } from './planner.ts';
import { SETTINGS } from './difficulty.ts';
import type { Planner, Shell, StretchPlan } from './planner.ts';
import { createGame, step, restart, equipWeapon, DT, DODGE_COOLDOWN, prompt, planRequest, stateHash } from './simulation.ts';
import type { RoomLog } from './simulation.ts';
import { UPGRADES, bank, buy, earnings, parseMeta } from './meta.ts';
import type { Meta, Upgrade } from './meta.ts';
import { WEAPONS, PERKS, ITEMS } from './content.ts';
import type { Perk } from './content.ts';
import type { GameEvent } from './combat.ts';
import type { BossAction } from './champion.ts';
import { tacticWeights } from './profile.ts';
import { glyph, drawGallery } from './art.ts';
import type { Glyph } from './art.ts';
import { makeRenderer, nearbyRack, rewardName } from './render.ts';
import type { RenderSettings } from './render.ts';
import StripPlay from './StripPlay.tsx';
import './crawler.css';

const combatTitles = ['Flooded Passage','Lower Gallery','Belfry Approach'];
const shortTitles = ['Landing','Passage','Gallery','Shrine','Approach','Chamber'];
const shellNames: Partial<Record<Shell,string>> = { elbow:'Crooked gallery', court:'Pillar court', market:'Market aisles' };
const actionNames: Partial<Record<BossAction,string>> = { pulse:'Radial pulse', shield:'Shielded approach', charge:'Charge', hold:'Reposition' };
const bossNames = { keeper:'Bell Keeper', matron:'Matron', choir:'Choir' };
const query=new URLSearchParams(location.search);
const seedText=query.get('seed') ?? '';
const seed=/^\d{1,10}$/.test(seedText) ? Number(seedText)>>>0 : 171;
const inspect=import.meta.env.DEV && query.has('inspect');
const gallery=import.meta.env.DEV && query.has('gallery');
const BEST_KEY='below-the-bell:best-depth';
const META_KEY='below-the-bell:meta';
function bestDepth() { try { return Number(localStorage.getItem(BEST_KEY))||0; } catch { return 0; } }
function loadMeta():Meta { let text:string|null=null; try { text=localStorage.getItem(META_KEY); } catch { /* Storage is optional. */ } return parseMeta(text); }
function saveMeta(meta:Meta) { try { localStorage.setItem(META_KEY,JSON.stringify(meta)); } catch { /* Storage is optional. */ } }
// Room rows from finished runs, kept so human play can be scored against the predictor.
const LOG_KEY='btb-room-log';
function storedRooms():RoomLog[] { try { const rows=JSON.parse(localStorage.getItem(LOG_KEY)??'[]'); return Array.isArray(rows)?rows:[]; } catch { return []; } }
function downloadRooms(current:RoomLog[]) {
  const data={version:1,contentVersion:SETTINGS.contentVersion,featureNames:PREDICTOR_FEATURES,coefficients:PREDICTOR_COEFFICIENTS,rooms:[...storedRooms(),...current]};
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.href=url; link.download='below-the-bell-rooms.json'; link.click(); URL.revokeObjectURL(url);
}
function deathText(row:RoomLog):string {
  const d=row.death;
  if(!d) return '';
  const perks=(Object.entries(d.perks) as [Perk,number][]).map(([perk,stacks])=>PERKS[perk].name+(stacks>1?` ×${stacks}`:''));
  return [
    `Depth ${row.depth}, ${d.room==='boss'?'Bell':`room ${row.slot+1}`}`,
    `killed by ${d.killedBy}${d.attack?` (${d.attack})`:''}`,
    `${WEAPONS[d.weapon].name}${perks.length?`, ${perks.join(', ')}`:''}${d.item?`, ${ITEMS[d.item].name}`:''}`,
    `enemies ${d.enemies.join(', ')||'—'}`,
    `counters ${row.counters.join(', ')||'—'}`,
    `target ${row.target.toFixed(2)}, predicted ${row.predicted.toFixed(2)}`,
    `${row.time.toFixed(1)}s`,
    `${Math.round(d.damageTaken)} damage`,
    `seed ${d.seed}`,
  ].join(' · ');
}
function Shop({meta,onBuy}:{meta:Meta;onBuy:(id:Upgrade)=>void}) {
  return <div className="shop">
    <p>{meta.shards} shards</p>
    {(Object.keys(UPGRADES) as Upgrade[]).map(id=>{
      const def=UPGRADES[id], level=meta.upgrades[id], capped=level>=def.costs.length, cost=def.costs[level];
      const label=capped?`${def.name} ${level}/${def.costs.length} · max`:`${def.name} ${level}/${def.costs.length} · ${cost} shards`;
      return <button key={id} type="button" disabled={capped||meta.shards<cost} onClick={()=>onBuy(id)} aria-label={`${label}, ${def.effect}`}>{label}</button>;
    })}
  </div>;
}

function Icon({id,size=28}:{id:Glyph;size?:number}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current?.getContext('2d'); if(!c) return;
    c.clearRect(0,0,32,32); glyph(c,id,16,16);
  },[id]);
  return <canvas ref={ref} width={32} height={32} style={{width:size,height:size}} className="glyph" aria-hidden="true"/>;
}
function Key({children}:{children:string}) { return <kbd>{children}</kbd>; }
function Gallery() {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{ const c=ref.current?.getContext('2d'); if(c) drawGallery(c); },[]);
  return <main className="crawler"><canvas ref={ref} width={800} height={784} className="gallery" aria-label="Sprite gallery"/></main>;
}

export default function Crawler() { return gallery ? <Gallery/> : query.get('mode')==='strip' ? <StripPlay seed={seed} tide={query.get('tide')!=='0'} memory={query.get('memory')!=='0'}/> : <Play/>; }
function Play() {
  const planCache=useRef<{key:string;plan:StretchPlan}|null>(null), pending=useRef('');
  const settings=useRef<RenderSettings>({flash:true,motion:!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
  // Uses the worker's plan when its key matches the request; otherwise plans synchronously.
  const planner:Planner=req=>{ const key=requestKey(req); return planCache.current?.key===key ? planCache.current.plan : planStretch(req); };
  const [meta]=useState(loadMeta);
  const metaRef=useRef(meta);
  const [game]=useState(()=>createGame(seed,planner,{},meta));
  const canvas=useRef<HTMLCanvasElement>(null), audio=useRef<AudioContext|null>(null);
  const quiet=useRef(false);
  const [,refresh]=useState(0);
  const repaint=()=>refresh(n=>n+1);
  const clearInput=useRef(()=>{});
  function togglePause() {
    if(game.status==='dead') return;
    game.paused=!game.paused;
    clearInput.current(); repaint();
  }
  function resumeAudio() {
    if(quiet.current || !window.AudioContext) return;
    try {
      audio.current ??= new AudioContext();
      if(audio.current.state==='suspended') void audio.current.resume().catch(()=>{});
    } catch { /* Audio output is optional. */ }
  }
  function toggleAudio() {
    quiet.current=!quiet.current;
    if(!quiet.current) resumeAudio();
    repaint();
  }

  useEffect(()=>{
    const surface=canvas.current!, draw=makeRenderer(surface,settings.current);
    const keys=new Set<string>(), tapped=new Set<string>();
    let mouseDown=false, aimX:number|undefined, aimY:number|undefined;
    let previous={x:game.player.x,y:game.player.y}, last=performance.now(), debt=0, frame=0, lastHud=0;
    let shrineSeen=game.shrineUsed, recorded=false;
    let worker:Worker|null=null;
    try {
      worker=new Worker(new URL('./planning.worker.ts',import.meta.url),{type:'module'});
      worker.onmessage=({data}:MessageEvent<{key:string;plan:StretchPlan}>)=>{ if(data.key===pending.current) planCache.current=data; };
    } catch { worker=null; }
    // Plans the next stretch off the main thread. Stale keys never match the planner's cache.
    function prefetch() {
      const req=planRequest(game);
      if(!req||!worker) return;
      pending.current=requestKey(req); worker.postMessage({req});
    }
    function tone(freq:number,duration:number,type:OscillatorType='sine',gain=0.055) {
      const ctx=audio.current;
      if(!ctx||ctx.state!=='running'||quiet.current) return;
      const at=ctx.currentTime, osc=ctx.createOscillator(), volume=ctx.createGain();
      osc.type=type; osc.frequency.setValueAtTime(freq,at);
      osc.frequency.exponentialRampToValueAtTime(freq*0.73,at+duration);
      volume.gain.setValueAtTime(0.001,at); volume.gain.linearRampToValueAtTime(gain,at+0.012);
      volume.gain.exponentialRampToValueAtTime(0.001,at+duration);
      osc.connect(volume); volume.connect(ctx.destination); osc.start(at); osc.stop(at+duration);
    }
    // Sound follows game.events, one fixed step at a time.
    function sound(ev:GameEvent) {
      const weapon=game.player.build?.weapon;
      if(ev.type==='shot' && ev.tag==='player') tone(weapon==='echo'?440:weapon==='reed'?225:weapon==='fan'?300:weapon==='lance'?180:weapon==='mortar'?130:260,0.09,'triangle',0.035);
      else if(ev.type==='telegraph') tone(ev.tag==='caster'?540:ev.tag==='warden'?195:140,0.21,'triangle');
      else if(ev.type==='hit') tone(330,0.05,'square',0.02);
      else if(ev.type==='death') tone(160,0.3,'sawtooth',0.03);
      else if(ev.type==='playerHit') tone(90,0.2,'sawtooth',0.05);
      else if(ev.type==='block') tone(700,0.08,'square',0.02);
      else if(ev.type==='reflect') tone(1200,0.12,'sine',0.03);
      else if(ev.type==='wave') tone(240,0.2,'triangle',0.03);
      else if(ev.type==='decision') tone(108,0.45,'triangle');
      else if(ev.type==='item') tone(480,0.3,'sine',0.04);
      else if(ev.type==='clear'||ev.type==='depth') { tone(660,0.8); tone(998,0.5); }
    }
    const clear=()=>{ keys.clear(); tapped.clear(); mouseDown=false; };
    clearInput.current=clear;
    const autoPause=()=>{
      clear(); debt=0; last=performance.now();
      if(game.status!=='dead' && !game.paused) { game.paused=true; repaint(); }
    };
    const visibility=()=>{ if(document.hidden) autoPause(); };
    function down(e:KeyboardEvent) {
      if(e.ctrlKey||e.metaKey||e.altKey) return;
      if(e.code==='Escape'||e.code==='KeyP') {
        e.preventDefault(); if(!e.repeat) togglePause(); return;
      }
      if(!['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','Space'].includes(e.code)) return;
      if(game.paused||game.status==='dead') return;
      e.preventDefault(); resumeAudio();
      if(!keys.has(e.code) && !e.repeat) tapped.add(e.code);
      keys.add(e.code);
    }
    function up(e:KeyboardEvent) { keys.delete(e.code); }
    function aim(e:PointerEvent) {
      const bounds=surface.getBoundingClientRect();
      aimX=(e.clientX-bounds.left)*WIDTH/bounds.width; aimY=(e.clientY-bounds.top)*HEIGHT/bounds.height;
    }
    function press(e:PointerEvent) {
      if(e.button!==0 || game.paused || game.status==='dead') return;
      aim(e); resumeAudio(); mouseDown=true; surface.focus({preventScroll:true});
      surface.setPointerCapture(e.pointerId);
    }
    function release() { mouseDown=false; }
    function loop(now:number) {
      const elapsed=Math.min(0.1,Math.max(0,(now-last)/1000)); debt+=elapsed; last=now;
      const frameEvents:GameEvent[]=[];
      while(debt>=DT) {
        previous={x:game.player.x,y:game.player.y};
        step(game,{
          moveX:Number(keys.has('KeyD'))-Number(keys.has('KeyA')),moveY:Number(keys.has('KeyS'))-Number(keys.has('KeyW')),
          aimX,aimY,fire:mouseDown,dodge:tapped.has('Space'),interact:tapped.has('KeyE'),item:tapped.has('KeyQ'),
        });
        tapped.clear(); debt-=DT;
        for(const ev of game.events) { sound(ev); frameEvents.push(ev); }
        if(game.effects.some(e=>e.kind==='bell'&&e.life>e.maxLife-2*DT)) { tone(660,0.8); tone(998,0.5); }
        if(game.events.some(e=>e.type==='clear')) prefetch();
        if(game.shrineUsed!==shrineSeen) { shrineSeen=game.shrineUsed; if(shrineSeen) prefetch(); }
        if(game.status==='dead' && !recorded) {
          recorded=true;
          try { localStorage.setItem(BEST_KEY,String(Math.max(game.depth,bestDepth()))); } catch { /* Storage is optional. */ }
          metaRef.current=bank(metaRef.current,game); saveMeta(metaRef.current);
        }
        if(game.status!=='dead') recorded=false;
      }
      draw(game,previous,debt/DT,frameEvents,elapsed);
      if(now-lastHud>80) {
        lastHud=now; repaint();
        if(inspect) {
          const p=game.plan;
          surface.dataset.state=JSON.stringify({room:game.room,status:game.status,paused:game.paused,seed:game.seed,
            player:game.player,enemies:game.enemies,boss:game.boss,walls:game.walls,bellHits:game.bellHits,
            doorOpen:game.doorOpen,plan:p && [p.shell,p.cover,...p.waves.flatMap(w=>w.spawns.map(s=>[s.kind,s.x,s.y]))],tick:game.tick,
            depth:game.depth,slot:game.slot,stateHash:stateHash(game),planKey:game.stretch?.key??null});
        }
      }
      frame=requestAnimationFrame(loop);
    }
    window.addEventListener('keydown',down); window.addEventListener('keyup',up);
    surface.addEventListener('pointermove',aim); surface.addEventListener('pointerdown',press);
    surface.addEventListener('lostpointercapture',release); window.addEventListener('pointerup',release);
    window.addEventListener('blur',autoPause); document.addEventListener('visibilitychange',visibility);
    frame=requestAnimationFrame(loop);
    return ()=>{
      cancelAnimationFrame(frame); clear(); clearInput.current=()=>{};
      window.removeEventListener('keydown',down); window.removeEventListener('keyup',up);
      surface.removeEventListener('pointermove',aim); surface.removeEventListener('pointerdown',press);
      surface.removeEventListener('lostpointercapture',release); window.removeEventListener('pointerup',release);
      window.removeEventListener('blur',autoPause); document.removeEventListener('visibilitychange',visibility);
      worker?.terminate(); worker=null;
      void audio.current?.close().catch(()=>{}); audio.current=null;
    };
  },[game]);

  const p=game.player, room=game.room, focus=nearbyRack(game), boss=game.boss;
  const weapon=p.build?.weapon, item=p.build?.item, perks=Object.entries(p.build?.perks??{}) as [Perk,number][];
  const combat=room==='combat'||room==='boss';
  const count=game.enemies.length, current=room==='combat'?[1,2,4][game.slot]:room==='landing'?0:room==='shrine'?3:5;
  const title=room==='combat'?combatTitles[game.slot]:room==='landing'?'Lantern Landing':room==='shrine'?'Tide Shrine':'Bell Chamber';
  const mode=boss && boss.hp>0?'Champion':combat?(game.doorOpen?'Passage clear':`${count} ${count===1?'enemy':'enemies'}`):'Sanctuary';
  const objective=prompt(game);
  const note=room==='landing'?(focus?WEAPONS[focus.weapon].description:weapon?'Aim at the bell to try your weapon.':'Choose a starter. The arch seals your choice.') :
    room==='shrine'?'Take one offering and restore 25% of your max health.':game.plan&&!game.doorOpen?game.plan.opportunity:game.message;
  const learned=game.profile.rooms>0&&p.build
    ? Object.entries(tacticWeights(game.profile,p.build)).sort((a,b)=>b[1]-a[1]).slice(0,2).map(([tactic])=>tactic).join(', ')
    : '';
  const counters=game.status==='dead'?[...new Set(game.rooms.flatMap(r=>r.counters).concat(game.plan?.counters??[]))]:[];
  function startAgain() { try { localStorage.setItem(LOG_KEY,JSON.stringify([...storedRooms(),...game.rooms])); } catch { /* Storage is optional. */ } clearInput.current(); restart(game,metaRef.current); repaint(); canvas.current?.focus(); }
  function purchase(id:Upgrade) {
    const next=buy(metaRef.current,id); if(!next) return;
    metaRef.current=next; game.carry=next; saveMeta(next);
    if(game.room==='landing' && game.player.build) equipWeapon(game,game.player.build.weapon);
    repaint();
  }
  return <main className="crawler">
    <header className="mast">
      <div className="identity"><span className="seal"><Icon id="bell" size={33}/></span><h1>Below the Bell</h1><span className="edition">Depth {game.depth}</span></div>
      <div className="actions">
        <button onClick={toggleAudio} aria-pressed={!quiet.current} aria-label={quiet.current?'Turn sound on':'Mute sound'} title={quiet.current?'Turn sound on':'Mute sound'}><span aria-hidden="true">{quiet.current?'♩':'♫'}</span><span>Sound {quiet.current?'off':'on'}</span></button>
        <button onClick={()=>{ settings.current.flash=!settings.current.flash; repaint(); }} aria-pressed={settings.current.flash}>Flashing {settings.current.flash?'on':'off'}</button>
        <button onClick={togglePause} disabled={game.status==='dead'}><span aria-hidden="true">{game.paused?'▷':'Ⅱ'}</span>{game.paused?'Resume':'Pause'}</button>
      </div>
    </header>
    <div className="play-layout">
      <section className="play-area" aria-label="Dungeon">
        <div className="room-heading"><div><Icon id="lantern" size={28}/><h2>{title}</h2></div><span className="pips" aria-label={`Room ${game.slot+1} of 3`}>{[0,1,2].map(i=><i key={i} className={combat&&i<=game.slot?'on':''}/>)}</span><span className={'room-mode'+(combat&&!game.doorOpen?' hostile':'')}><i/>{mode}</span></div>
        <div className="viewport">
          <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label={`${title} game area. Move with WASD, aim with the mouse, hold to fire, Space to dodge, E to interact, Q to use item, Escape to pause.`}/>
          {boss && boss.hp>0 && <div className="boss-bar"><strong>{bossNames[boss.id]}</strong><span>{boss.phase==='recover'?'Recovering':actionNames[boss.action]??boss.action}</span><meter min={0} max={boss.maxHp} value={boss.hp} aria-label={`${bossNames[boss.id]} health`}/>{boss.bodies.length>0 && <span className="bodies" aria-label="Bodies">{boss.bodies.map((b,i)=><i key={i} className={b.hp>0?'live':''} title={`Body ${i+1}: ${Math.ceil(b.hp)} HP`}/>)}</span>}</div>}
          {(game.paused||game.status==='dead') && <div className="veil"><div role="dialog" aria-modal="true" aria-label={game.paused?'Paused':'Descent ended'} className="dialog">
            <Icon id="bell" size={44}/><h2>{game.paused?'Paused':'The bell falls silent'}</h2>
            <p>{game.paused?title:`Depth ${game.depth} · ${game.kills} defeated`}</p>
            {game.status==='dead' && <p>Learned tactics {learned||'—'} · Counters {counters.join(', ')||'—'} · Best depth {Math.max(bestDepth(),game.depth)}</p>}
            {game.status==='dead' && game.rooms.length>0 && <table className="rooms"><thead><tr><th>Depth</th><th>Room</th><th>Target</th><th>Predicted</th><th>Observed</th><th>Result</th><th>Time</th></tr></thead>
              <tbody>{game.rooms.map((r,i)=><tr key={i}><td>{r.depth}</td><td>{r.death?.room==='boss'?'Bell':r.slot+1}</td><td>{r.target.toFixed(2)}</td><td>{r.predicted.toFixed(2)}</td><td>{r.observed.toFixed(2)}</td><td>{r.cleared?'Cleared':'Fell'}</td><td>{r.time.toFixed(1)}s</td></tr>)}</tbody></table>}
            {game.status==='dead' && metaRef.current.death && <div className="fall"><p><b>This fall</b> · +{earnings(game)} shards</p><p>{deathText(metaRef.current.death)}</p></div>}
            {game.status==='dead' && <Shop meta={metaRef.current} onBuy={purchase}/>}
            {game.status==='dead' && <button type="button" onClick={()=>downloadRooms(game.rooms)}>Download room log (JSON)</button>}
            <button className="primary" autoFocus onClick={game.paused?togglePause:startAgain}>{game.paused?'Resume descent':'Restart at landing'}</button>
          </div></div>}
        </div>
        <div className="instruction"><span className="marker" aria-hidden="true">◇</span><div><strong>{objective}</strong><p>{note}</p></div></div>
        <nav className="route" aria-label="Descent progress">{shortTitles.map((name,i)=><span key={name} className={i===current?'here':i<current?'passed':''} aria-current={i===current?'step':undefined}><i/>{name}</span>)}</nav>
      </section>
      <aside className="kit" aria-label="Player status">
        <h2>Field kit</h2>
        <div className="vitals">
          <div className="stat"><Icon id="heart" size={19}/><span>Health</span><b>{Math.ceil(p.hp)}<small> / {p.maxHp}</small></b></div>
          <div className="meter health" role="meter" aria-label="Health" aria-valuenow={p.hp} aria-valuemin={0} aria-valuemax={p.maxHp}><i style={{width:`${p.hp/p.maxHp*100}%`}}/></div>
          <div className="stat"><Icon id="dodge" size={19}/><span>Dodge</span><b className="ready">{p.dodgeCooldown>0?`${p.dodgeCooldown.toFixed(1)}s`:'Ready'}</b></div>
          <div className="meter dodge"><i style={{width:`${100*(1-p.dodgeCooldown/(DODGE_COOLDOWN*(p.build?.perks.undertow?0.65:1)*(1-0.08*(game.carry?.upgrades.stride??0))))}%`}}/></div>
        </div>
        <div className="item"><div className="category">Weapon</div><div className="item-title"><span className="socket"><Icon id={weapon??'empty'} size={31}/></span><strong>{weapon?WEAPONS[weapon].name:'Unarmed'}</strong></div><p>{weapon?WEAPONS[weapon].description:'Visit a rack to equip a weapon.'}</p></div>
        <div className="item"><div className="category">Perks</div>{perks.length?perks.map(([perk,stacks])=><div key={perk} className="item-title"><span className="socket"><Icon id={perk} size={29}/></span><strong>{PERKS[perk].name}{stacks>1?` ×${stacks}`:''}</strong></div>):<p>Choose an offering at the Tide Shrine.</p>}</div>
        {item && <div className="item"><div className="category">Active item</div><p>{ITEMS[item].name} · {p.itemCooldown>0?`${p.itemCooldown.toFixed(1)}s`:'Q ready'}</p></div>}
        {room==='shrine'&&!game.shrineUsed && <div className="offers">{game.stretch?.offers.map((offer,i)=><p key={i}><b>{rewardName(offer)}</b> {offer.type==='perk'?PERKS[offer.perk].description:offer.type==='item'?ITEMS[offer.item].description:''}</p>)}</div>}
        {game.plan && <div className="formation"><span className="category">Room</span><strong>{shellNames[game.plan.shell]??game.plan.shell}</strong></div>}
        {room==='landing' && <div className="item"><div className="category">Upgrades</div><Shop meta={metaRef.current} onBuy={purchase}/>{metaRef.current.death && <p>Last fall: {deathText(metaRef.current.death)}</p>}</div>}
        {learned && <p className="learned">The deep has learned: {[game.counterNote,learned].filter(Boolean).join(' · ')}</p>}
      </aside>
    </div>
    <footer className="controls" aria-label="Controls"><span><Key>W A S D</Key>Move</span><span><Key>Mouse</Key>Aim</span><span><Key>Hold LMB</Key>Fire</span><span><Key>Space</Key>Dodge</span><span><Key>E</Key>Interact</span><span><Key>Q</Key>Item</span><span><Key>Esc</Key>Pause</span></footer>
  </main>;
}
