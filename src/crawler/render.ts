import { WIDTH, HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import { WEAPONS, PERKS, ITEMS, ENEMIES, HUNTERS, isHunter } from './content.ts';
import type { Reward, Weapon } from './content.ts';
import { DODGE_COOLDOWN, DT, PLAYER_RADIUS, RACKS, SHRINE_POINTS, PRACTICE_BELL, prompt } from './simulation.ts';
import type { Game, Enemy } from './simulation.ts';
import type { GameEvent, Projectile } from './combat.ts';
import { bossTiming, CHARGE_RADIUS, PULSE_BAND, PULSE_GAP, TOLL_DELAYS, TOLL_TRAVEL, VOLLEY_SPREAD } from './champion.ts';
import { canonTarget, chordGeometry, liveBosses, quakeGeometry, spitGeometry } from './bosses.ts';
import { MIN_RECOVER, MIN_TELEGRAPH, STRIP_SETTINGS, scaleFor } from './difficulty.ts';
import { SHRINE_REACH, STRIP_CHUNKS, chunkAt, chunkIndexAt, roomHeight, roomTop, roomPoint, stripGate } from './strip.ts';
import type { StripRun } from './strip.ts';
import { trapState } from './traps.ts';
import type { Trap } from './traps.ts';
import { DESCENT_GATE, DESCENT_RACKS, DESCENT_SHOP, nearbyDescent } from './descent.ts';
import type { Descent } from './descent.ts';
import { createJuice } from './juiceFx.ts';
import { FX_SCALE } from './juice.ts';
import { reduceMotion } from './juice.ts';
import { pixelArt, FX_PALETTE } from './vfx/pixelArt.ts';
import { scenery, stripScenery, arch, glyph, rack, greatBell, label, shopkeeper, sprite, affixMark,
  animationFrame, artVersion, spriteDirection, waterSurface, STRIP_BANK_X, entrySplash, entryPad, entryDust,
  animatedSprite, drawSprite, spriteSheet, spriteFrameIndex, SPRITE_TICK_RATE, WEAPON_FRAMES, PROJECTILE_ROWS,
  cisternWater, cisternLightMask, cisternLighting, cisternFloorReadability, cisternRoomVignette, cisternFlames } from './art.ts';
import type { SpriteId, SpriteState, CisternRoom } from './art.ts';

type Ink = CanvasRenderingContext2D;
export interface RenderSettings { flash:boolean; motion:boolean }
interface Fx { kind:'dissolve'|'muzzle'|'reflect'|'hit'|'playerHit'|'gate'|'pickup'|'echo'; sprite?:SpriteId; row?:string;
  x:number; y:number; tick:number; duration:number; color:string; scale?:number; angle?:number }
const amber='#f3cb86', danger='#ff967a', mint='#a4ebce', cobalt='#6f8fd6';
const BOSS_NAMES = {keeper:'Bell Keeper',matron:'Matron',choir:'Choir'};
const PLAYER_WEAPON_GRIPS:Record<Weapon,[number,number]>={echo:[12,25],reed:[12,25],fan:[11,25],lance:[15,25],mortar:[17,35],chakram:[10,25]};
const playerDeaths=new WeakMap<Game,{tick:number;time:number}>();
const playerHits=new WeakMap<Game,{tick:number;time:number}>();
const playerShots=new WeakMap<Game,{tick:number;time:number}>();
function playerHand(row:string,frame:number,angle:number) {
  const sheet=spriteSheet('player'),height=sheet?.height??52;
  const held=sheet?.hands?.[row]?.[spriteDirection(angle)]?.[frame];
  if(held) return {x:held[0],y:10+held[1]};
  if(sheet?.dirs) return {x:Math.round(Math.cos(angle)*9),y:-12+Math.round(Math.sin(angle)*5)};
  const grip=sheet?.grips?.[row]?.[frame]??[14,-Math.round(height*.62)];
  return {x:grip[0]*(Math.cos(angle)<0?-1:1),y:10+grip[1]};
}
const facings=new WeakMap<object,number>();
/** Facing with hysteresis: keep the last of 8 directions until the aim is 28 degrees past its centre. */
function steady(actor:object,angle:number) {
  let held=facings.get(actor);
  if(held===undefined||Math.abs(Math.atan2(Math.sin(angle-held),Math.cos(angle-held)))>.49) facings.set(actor,held=Math.round(angle/(Math.PI/4))*Math.PI/4);
  return held;
}
/** Attack rows hold six poses; evenly eased frames read as floaty. */
const holds=(phase:number)=>Math.min(5,Math.floor(phase*6))/5;
const spans=new WeakMap<object,{key:string;total:number}>();
/** Progress through a timed phase, measured against the longest timer seen in it (rush and floors change durations). */
function progressOf(actor:object,key:string,timer:number) {
  let span=spans.get(actor);
  if(!span||span.key!==key||timer>span.total) spans.set(actor,span={key,total:Math.max(timer,.001)});
  return Math.max(0,Math.min(1,1-timer/span.total));
}
const SHOT_SECONDS:Record<string,number|undefined>={echo:.32,reed:.18,fan:.34,lance:.38,mortar:.48,chakram:.42};
/** Held-weapon offset over one shot (t 0..1): turn in radians, push along the aim and drop in px; hidden while thrown. */
function weaponMotion(weapon:string,t:number) {
  const step=(a:number,b:number)=>{ const u=Math.max(0,Math.min(1,(t-a)/(b-a))); return u*u*(3-2*u); };
  const m={turn:0,push:0,drop:0,hidden:false};
  if(weapon==='echo') { const blast=step(.2,.4)-step(.5,1); m.drop=-6*(step(0,.2)-step(.7,1)); m.push=5*blast; m.turn=-.2*blast; }
  else if(weapon==='reed') { m.drop=-9; m.push=4-5*Math.sin(Math.PI*Math.min(1,t*2)); }
  else if(weapon==='fan') m.turn=-1.7*(step(0,.2)-step(.2,.4))+1.6*(step(.2,.45)-step(.65,1));
  else if(weapon==='lance') m.push=-9*(step(0,.25)-step(.25,.4))+18*(step(.25,.42)-step(.6,1));
  else if(weapon==='mortar') { const kick=step(.25,.38)-step(.38,.8); m.drop=5*(step(0,.2)-step(.7,1)); m.push=-11*kick; m.turn=-.45*kick; }
  else if(weapon==='chakram') { m.turn=-2.2*(step(0,.3)-step(.3,.42)); m.hidden=t>.36&&t<.92; }
  return m;
}
/** The projectile already left, so shot animation starts at its strike point, not the wind-up. */
const STRIKE_AT:Record<string,number|undefined>={echo:.35,fan:.35,lance:.38,mortar:.3,chakram:.42};
const struck=(weapon:string|undefined,t:number)=>{ const from=STRIKE_AT[weapon??'']??0; return from+(1-from)*t; };
const THEME_NAMES = {market:'Market',archive:'Archive',cistern:'Cistern',foundry:'Foundry',crypt:'Crypt',boiler:'Boiler'};
let holdFlash=false; // render-only hit-stop: keeps the flash on elites and bosses for 50 ms
const clamp = (n:number) => Math.min(1,Math.max(0,n));
const MUZZLE: Record<Weapon,string> = { echo:amber, reed:mint, fan:danger, lance:'#fff1cd', mortar:amber, chakram:mint };
function ring(c:Ink, p:Point, radius:number, color:string, width=2) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.arc(p.x,p.y,radius,0,Math.PI*2); c.stroke();
}
function arc(c:Ink, p:Point, radius:number, from:number, to:number, color:string, width=3) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.arc(p.x,p.y,radius,from,to); c.stroke();
}
function drawTrap(c:Ink,trap:Trap,state:'idle'|'warn'|'active',tick:number,pixels=false) {
  const settings=STRIP_SETTINGS.traps;
  const color=state==='active'?danger:state==='warn'?'#f3cb86':'#657b79';
  c.save(); c.lineWidth=2; c.strokeStyle=color; c.fillStyle=state==='active'?'#ef8b7550':state==='warn'?'#f3cb8638':'#91bbb330';
  if(state==='warn') c.setLineDash([5,3]);
  if(trap.kind==='spikes') {
    c.fillRect(trap.x-settings.spikes.size/2,trap.y-settings.spikes.size/2,settings.spikes.size,settings.spikes.size);
    c.strokeRect(trap.x-settings.spikes.size/2,trap.y-settings.spikes.size/2,settings.spikes.size,settings.spikes.size);
    c.setLineDash([]); c.fillStyle=state==='active'?'#ffe5c0':'#263039';
    for(let i=0;i<4;i++) {
      const x=trap.x-19+i*11;
      c.fillRect(x,trap.y+9,8,5);
      if(state!=='idle') { c.beginPath(); c.moveTo(x,trap.y+12); c.lineTo(x+4,trap.y-(state==='active'?17:3)); c.lineTo(x+8,trap.y+12); c.fill(); }
    }
  } else if(trap.kind==='steam') {
    c.beginPath(); c.arc(trap.x,trap.y,settings.steam.radius,0,Math.PI*2); c.fill(); c.stroke();
    c.setLineDash([]); c.fillStyle='#172730'; c.fillRect(trap.x-18,trap.y-9,36,18);
    c.fillStyle=color; for(let i=0;i<5;i++) c.fillRect(trap.x-14+i*6,trap.y-6,3,12);
    if(!pixels&&state!=='idle') for(let i=0;i<3;i++) {
      c.globalAlpha=state==='active'?0.8:0.4; c.fillStyle=state==='active'?'#ffe8d4':color;
      c.beginPath(); c.ellipse(trap.x+(i-1)*17,trap.y-16-(i%2)*10,8,state==='active'?18:8,0,0,Math.PI*2); c.fill();
    }
  } else if(trap.kind==='jet') {
    const edge=trap.side==='west'?trap.x+settings.jet.length:trap.x-settings.jet.length;
    c.fillRect(trap.x-8,trap.y-settings.jet.width/2,16,settings.jet.width); c.strokeRect(trap.x-8,trap.y-settings.jet.width/2,16,settings.jet.width);
    c.globalAlpha=state==='active'?1:state==='warn'?0.9:0.2;
    c.fillRect(Math.min(trap.x,edge),trap.y-settings.jet.width/2,settings.jet.length,settings.jet.width);
    c.strokeRect(Math.min(trap.x,edge),trap.y-settings.jet.width/2,settings.jet.length,settings.jet.width);
    c.setLineDash([]); c.fillStyle=state==='active'?'#ffe5c0':color;
    for(let i=0;i<6;i++) {
      const x=trap.x+(trap.side==='west'?1:-1)*(24+i*34),direction=trap.side==='west'?1:-1;
      c.beginPath(); c.moveTo(x-direction*7,trap.y-6); c.lineTo(x,trap.y); c.lineTo(x-direction*7,trap.y+6); c.stroke();
      if(state==='active'&&!pixels) c.fillRect(x-direction*12,trap.y-2,24,4);
    }
  } else if(trap.kind==='clapper') {
    c.setLineDash([5,5]); c.globalAlpha=0.4; ring(c,trap,settings.clapper.arm,color,2); c.globalAlpha=1; c.setLineDash([]);
    const angle=trap.phase+tick*DT*settings.clapper.speed,x=trap.x+Math.cos(angle)*settings.clapper.arm,y=trap.y+Math.sin(angle)*settings.clapper.arm;
    c.lineCap='round'; c.beginPath(); c.moveTo(trap.x,trap.y); c.lineTo(x,y);
    c.strokeStyle='#1a222b'; c.lineWidth=settings.clapper.width+4; c.stroke();
    c.strokeStyle=color; c.lineWidth=settings.clapper.width; c.stroke();
    c.strokeStyle='#ffe5c0'; c.lineWidth=3; c.stroke();
    c.fillStyle='#c3a16f'; c.beginPath(); c.arc(trap.x,trap.y,10,0,Math.PI*2); c.fill();
    c.fillStyle=danger; c.beginPath(); c.arc(x,y,10,0,Math.PI*2); c.fill();
  } else {
    c.fillStyle=state==='active'?'#101d23':'#68786c'; c.fillRect(trap.x-settings.crumble.size/2,trap.y-settings.crumble.size/2,settings.crumble.size,settings.crumble.size);
    c.strokeRect(trap.x-settings.crumble.size/2,trap.y-settings.crumble.size/2,settings.crumble.size,settings.crumble.size);
    c.setLineDash([]);
    if(state!=='idle') { c.lineWidth=3; c.beginPath(); c.moveTo(trap.x-23,trap.y-14); c.lineTo(trap.x-4,trap.y+1); c.lineTo(trap.x+6,trap.y-10); c.lineTo(trap.x+23,trap.y+18); c.stroke(); }
    if(state==='active') { c.fillStyle='#030c14'; c.fillRect(trap.x-23,trap.y-23,46,46); c.strokeStyle='#b56659'; c.lineWidth=2; c.strokeRect(trap.x-25,trap.y-25,50,50); }
  }
  c.restore();
  if(pixels&&state==='active') {
    c.save(); c.beginPath();
    if(trap.kind==='steam') c.arc(trap.x,trap.y,settings.steam.radius-3,0,Math.PI*2);
    else if(trap.kind==='jet') c.rect(trap.side==='west'?trap.x:trap.x-settings.jet.length,trap.y-settings.jet.width/2+3,settings.jet.length,settings.jet.width-6);
    else if(trap.kind==='spikes'||trap.kind==='crumble') {
      const size=trap.kind==='spikes'?settings.spikes.size:settings.crumble.size;
      c.rect(trap.x-size/2+3,trap.y-size/2+3,size-6,size-6);
    }
    c.clip();
    if(trap.kind==='steam') pixelArt(c,'geyser',trap.x,trap.y+18,1.5+(tick%12)/30,0.35,FX_PALETTE.smoke);
    else if(trap.kind==='jet') pixelArt(c,'waterJet',trap.x,trap.y,tick*DT,1,FX_PALETTE.danger,trap.side==='west'?0:Math.PI);
    else if(trap.kind==='crumble') pixelArt(c,'smokeBomb',trap.x,trap.y+12,0.5+(tick%12)/24,0.4,FX_PALETTE.smoke);
    else if(trap.kind==='spikes') pixelArt(c,'groundSlam',trap.x,trap.y+10,0.25+(tick%12)/30,0.3,FX_PALETTE.gold);
    c.restore();
  }
}
function lane(c:Ink,game:Game,p:Point,angle:number,max:number,width:number,color=danger,locked=false) {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  let length=0;
  while(length<max) {
    const x=p.x+length*dx,y=p.y+length*dy;
    // Strip walls already include the perimeter, in world space.
    if((!game.arena&&(x<24||x>WIDTH-24||y<24||y>HEIGHT-24))||game.walls.some(w=>x>w.x&&x<w.x+w.w&&y>w.y&&y<w.y+w.h)) break;
    length+=4;
  }
  c.save(); c.translate(p.x,p.y); c.rotate(angle);
  c.fillStyle=color+'35'; c.fillRect(0,-width/2,length,width);
  c.strokeStyle=color; c.lineWidth=1; c.setLineDash(locked?[]:[6,4]);
  c.beginPath(); c.moveTo(0,-width/2); c.lineTo(length,-width/2);
  c.moveTo(0,width/2); c.lineTo(length,width/2); c.stroke();
  c.restore();
}
// Miniature moving shot traces directly above the inspected rack.
function pattern(c:Ink,p:Point,weapon:Weapon,time:number) {
  c.save(); c.translate(p.x,p.y-63);
  c.fillStyle='#212c2cdd'; c.fillRect(-43,-14,86,29);
  const paths = weapon==='echo' ? [[[-34,8],[-4,-9],[31,9]]] : weapon==='reed' ?
    [[[-34,0],[34,0]]] : [-10,-5,0,5,10].map(dy=>[[-34,0],[30,dy]]);
  for(const path of paths) {
    c.strokeStyle='#879183'; c.setLineDash([2,3]); c.lineWidth=1; c.beginPath();
    path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.stroke();
    const count=weapon==='reed'?4:1;
    for(let shot=0;shot<count;shot++) {
      const beat=((time*0.9+shot/count)%1)*(path.length-1), i=Math.floor(beat), t=beat-i;
      const [x,y]=path[i], [xx,yy]=path[i+1]; c.fillStyle=weapon==='reed'?mint:amber;
      c.fillRect(Math.round(x+(xx-x)*t)-1,Math.round(y+(yy-y)*t)-1,4,3);
    }
  }
  if(weapon==='echo') { c.fillStyle=amber; c.fillRect(-11,-11,15,2); }
  c.restore();
}
// Telegraph art per enemy kind. Each shape shows where and when the damage lands.
function enemyTelegraph(c:Ink,game:Game,e:Enemy,settings:RenderSettings) {
  if(e.hunter && e.hunter.windup>0 && isHunter(e.affix)) {
    const color=HUNTERS[e.affix].color;
    ring(c,e,26+(settings.flash?Math.floor(e.hunter.windup*10)%2*5:0),color,4);
    if(e.affix==='ripple') {
      const target={x:e.hunter.aimX,y:e.hunter.aimY};
      ring(c,target,20,color,2);
      lane(c,game,e,Math.atan2(target.y-e.y,target.x-e.x),950,12,color);
    } else if(e.affix==='shellback') arc(c,e,33,e.angle-1,e.angle+1,color,5);
    return;
  }
  if(game.liveKit && e.lock!==undefined) {
    const live=STRIP_SETTINGS.live,locked=e.lock<=0,color=locked?'#ff5c5c':danger;
    c.save(); c.strokeStyle=color; c.lineWidth=2; c.setLineDash(locked?[]:[6,4]);
    c.beginPath(); c.moveTo(e.x,e.y); c.lineTo(e.aimX,e.aimY); c.stroke();
    if(e.kind==='barbel') ring(c,e,live.barbel.reach,color);
    else if(e.kind==='siltMortar') for(const target of e.landings??[]) ring(c,target,live.lob.radius,color);
    else if(e.kind==='shellDrake') ring(c,{x:e.aimX,y:e.aimY},live.lob.radius,color);
    else if(e.kind==='snapjaw') arc(c,e,live.snapjaw.reach,e.angle-live.snapjaw.cone,e.angle+live.snapjaw.cone,color);
    else if(e.kind==='caster' || e.kind==='harrier') {
      for(const offset of e.kind==='caster'?live.caster.spread:live.harrier.spread) lane(c,game,e,e.angle+offset,950,11,color,locked);
    } else if(e.kind==='diver' || e.kind==='bellows') {
      const rays=e.kind==='bellows'?live.bellows.rays:game.depth>=live.diver.deepAt?live.diver.deepRays:live.diver.rays;
      for(let ray=0;ray<rays;ray++) lane(c,game,e,e.angle+ray*Math.PI*2/rays,950,11,color,locked);
    } else if(e.kind!=='netWeaver') lane(c,game,e,e.angle,e.kind==='acolyte'?live.acolyte.speed*live.acolyte.life:135,27,color,locked);
    c.restore();
    return;
  }
  const progress=clamp(1-e.timer/Math.max(MIN_TELEGRAPH,ENEMIES[e.kind].telegraph*scaleFor(game.depth).telegraph));
  switch(e.kind) {
    case 'warden': ring(c,e,56,danger); break;
    case 'caster': for(const offset of game.depth>=3?[-0.22,0,0.22]:[0]) lane(c,game,e,e.angle+offset,950,11); break;
    case 'siltMortar': ring(c,{x:e.aimX,y:e.aimY},6+progress*40,amber,3); break;
    case 'netWeaver': break; // The committed net zone is drawn at its actual size below the actors.
    case 'mirrorCrab': arc(c,e,26,e.angle-0.6,e.angle+0.6,mint); break;
    case 'diver': for(let i=0;i<3;i++) { const t=((settings.motion?game.time*1.5:0)+i/3)%1; ring(c,{x:e.x+(i-1)*7,y:e.y-t*26},3,mint,1); } break;
    case 'acolyte': ring(c,e,34,amber,2); break;
    default: lane(c,game,e,e.angle,135,27);
  }
  if(e.affix==='vengeful') ring(c,e,40,danger,1);
}
function warning(c:Ink,p:Point,y:number,progress:number) {
  c.fillStyle='#241d27'; c.fillRect(Math.round(p.x)-12,Math.round(p.y)+y,24,5);
  c.fillStyle=danger; c.fillRect(Math.round(p.x)-11,Math.round(p.y)+y+1,Math.max(3,Math.round(22*progress)),3);
  c.fillStyle='#ffe1ad'; c.fillRect(Math.round(p.x)-1,Math.round(p.y)+y-8,2,4);
  c.fillRect(Math.round(p.x)-1,Math.round(p.y)+y-3,2,1);
}
function bossCue(c:Ink,game:Game,boss:NonNullable<Game['boss']>,body:Point,timing:ReturnType<typeof bossTiming>) {
  const angle=body===boss?boss.angle:Math.atan2(boss.aimY-body.y,boss.aimX-body.x);
  const start=angle+(body===boss?0:Math.PI)+PULSE_GAP, end=start+Math.PI*2-PULSE_GAP*2;
  if(liveBosses(game) && boss.phase!=='recover') {
    const live=STRIP_SETTINGS.live.boss,active=boss.phase==='active',elapsed=timing.active-boss.timer;
    const locked=active || boss.timer<=STRIP_SETTINGS.live.lock,color=locked?'#ff5c5c':danger;
    c.save(); c.setLineDash(locked?[]:[6,4]);
    if(boss.action==='quake') for(const [index,point] of quakeGeometry(boss,boss.angle).entries()) {
      const erupt=active && elapsed>=index*live.quake.interval && elapsed<=index*live.quake.interval+live.quake.eruption;
      c.save(); c.translate(point.x,point.y); c.rotate(boss.angle);
      c.fillStyle=color+(erupt?'a0':'25'); c.strokeStyle=color; c.lineWidth=2;
      c.fillRect(-live.quake.length/2,-live.quake.width/2,live.quake.length,live.quake.width);
      c.strokeRect(-live.quake.length/2,-live.quake.width/2,live.quake.length,live.quake.width); c.restore();
    }
    else if(boss.action==='ringIn') {
      const radius=active?Math.max(1,timing.range*boss.timer/timing.active):timing.range;
      arc(c,boss,radius,boss.angle+PULSE_GAP,boss.angle+Math.PI*2-PULSE_GAP,color,active?PULSE_BAND*2:2);
    } else if(boss.action==='spit' && !active) {
      for(const target of spitGeometry(boss,{x:boss.aimX,y:boss.aimY})) ring(c,target,live.spit.radius,color);
    } else if(boss.action==='riptide') {
      ring(c,boss,timing.range,color,active?4:2);
      for(let index=0;index<8;index++) {
        const a=index*Math.PI/4,x=boss.x+Math.cos(a)*(timing.range+30),y=boss.y+Math.sin(a)*(timing.range+30);
        c.strokeStyle=color; c.beginPath(); c.moveTo(x+Math.cos(a)*24,y+Math.sin(a)*24); c.lineTo(x,y);
        c.lineTo(x+Math.cos(a+0.6)*12,y+Math.sin(a+0.6)*12); c.moveTo(x,y);
        c.lineTo(x+Math.cos(a-0.6)*12,y+Math.sin(a-0.6)*12); c.stroke();
      }
    } else if(boss.action==='canon') {
      const shot=active?Math.floor(elapsed/live.canon.interval)+1:0;
      if(shot<live.canon.shots) {
        const target=active?canonTarget(game.player,shot):{x:boss.aimX,y:boss.aimY};
        lane(c,game,body,Math.atan2(target.y-body.y,target.x-body.x),950,6,color,locked);
      }
    } else if(boss.action==='chord' && body===boss.bodies.find(body=>body.hp>0)) {
      c.strokeStyle=color; c.lineWidth=active?live.chord.width:2;
      for(const [from,to] of chordGeometry(boss.bodies.filter(body=>body.hp>0))) {
        if(!active) { c.strokeStyle=color+'35'; c.lineWidth=live.chord.width; c.beginPath(); c.moveTo(from.x,from.y); c.lineTo(to.x,to.y); c.stroke(); }
        c.strokeStyle=color; c.lineWidth=active?live.chord.width:2; c.beginPath(); c.moveTo(from.x,from.y); c.lineTo(to.x,to.y); c.stroke();
      }
    }
    c.restore();
  }
  if(boss.action==='pulse' || boss.action==='toll') {
    if(boss.phase==='telegraph') {
      c.setLineDash([9,5]);
      arc(c,body,timing.range,start,end,danger,2);
      c.setLineDash([]);
      ring(c,body,26,danger);
    } else if(boss.phase==='active') {
      const travel=boss.action==='toll'?TOLL_TRAVEL:timing.active;
      for(const delay of boss.action==='toll'?TOLL_DELAYS:[0]) {
        const age=timing.active-boss.timer-delay;
        if(age>=0 && age<=travel) {
          const radius=Math.max(1,timing.range*age/travel);
          arc(c,body,radius,start,end,danger+'4b',PULSE_BAND*2);
          arc(c,body,radius,start,end,danger,3);
        }
      }
    }
  } else if(boss.phase==='telegraph') {
    if(boss.action==='charge' && (body===boss || (body.x===boss.x && body.y===boss.y)))
      lane(c,game,body,angle,timing.speed*timing.active,CHARGE_RADIUS*2);
    if(boss.action==='volley') for(const offset of VOLLEY_SPREAD) lane(c,game,body,angle+offset,950,3);
    if(boss.action==='sweep') {
      const from=angle-Math.PI/3, to=angle+Math.PI/3;
      c.fillStyle=amber+'40'; c.beginPath(); c.moveTo(body.x,body.y); c.arc(body.x,body.y,timing.range,from,to); c.fill();
      arc(c,body,timing.range,from,to,amber,3);
    }
  }
}
export function nearbyRack(game:Game) {
  return game.room==='landing' ? RACKS.find(r=>Math.hypot(r.x-game.player.x,r.y-game.player.y)<56) : undefined;
}

export function rewardName(reward:Reward) {
  if(reward.type==='perk') return PERKS[reward.perk].name;
  if(reward.type==='item') return ITEMS[reward.item].name;
  return 'Max health';
}

function pushFx(fx:Fx[],game:Game,events:GameEvent[],tick:number,echo=false) {
  for(const ev of events) {
    if(echo&&(ev.type==='wave'||ev.type==='shot'))
      fx.push({kind:'echo',x:ev.x,y:ev.y,tick,duration:Math.round(STRIP_SETTINGS.quirks.echoRingSeconds/DT),color:'#acd9ee'});
    if(ev.type==='death' && ev.tag) {
      const scale=ev.tag in BOSS_NAMES ? 3 : 2;
      fx.push({kind:'dissolve',sprite:ev.tag as SpriteId,x:ev.x,y:ev.y,tick,duration:60,color:'',scale,angle:Math.atan2(game.player.y-ev.y,game.player.x-ev.x)});
    }
    if(ev.type==='reflect') fx.push({kind:'reflect',x:ev.x,y:ev.y,tick,duration:18,color:mint});
    const bodyY=ev.tag && ev.tag in BOSS_NAMES ? FX_SCALE.bossBodyY : FX_SCALE.bodyY;
    if(ev.type==='hit') fx.push({kind:'hit',x:ev.x,y:ev.y+bodyY,tick,duration:20,color:danger});
    if(ev.type==='playerHit') {
      fx.push({kind:'playerHit',x:ev.x,y:ev.y+bodyY,tick,duration:20,color:danger});
      playerHits.set(game,{tick,time:performance.now()});
    }
    if(ev.type==='shot' && ev.tag==='player') {
      playerShots.set(game,{tick,time:performance.now()});
      const player=ev.tag==='player', row=player?game.player.build?.weapon:undefined, a=game.player.angle;
      const hand=playerHand('fire',0,a),grip=PLAYER_WEAPON_GRIPS[row??'echo'];
      const muzzleX=(row==='reed'?46:row==='lance'?47:42)-grip[0],muzzleY=25-grip[1];
      const facing=Math.cos(a)<0?-1:1;
      fx.push({kind:'muzzle',row:row??'echo',tick,duration:15,color:row?MUZZLE[row]:danger,
        x:game.player.x+hand.x+.65*(muzzleX*Math.cos(a)-muzzleY*facing*Math.sin(a)),
        y:game.player.y+hand.y+.65*(muzzleX*Math.sin(a)+muzzleY*facing*Math.cos(a)),
        angle:player?a:undefined});
    }
  }
}

interface GateVisual { open:boolean; tick:number }
interface VisualState { gates:Map<number,GateVisual>; used:Map<number,boolean>; boss:Game['boss']; bossTick:number }
function visualState():VisualState { return {gates:new Map(),used:new Map(),boss:null,bossTick:-120}; }
function gateTransition(state:VisualState,fx:Fx[],index:number,open:boolean,tick:number,x:number,y:number) {
  const previous=state.gates.get(index);
  if(!previous) state.gates.set(index,{open,tick:-60});
  else if(previous.open!==open) {
    previous.open=open; previous.tick=tick;
    if(open) fx.push({kind:'gate',x,y,tick,duration:25,color:amber});
  }
}
function pickupTransition(state:VisualState,fx:Fx[],index:number,used:boolean,tick:number,player:Point) {
  if(used && state.used.get(index)===false) fx.push({kind:'pickup',x:player.x,y:player.y,tick,duration:25,color:mint});
  state.used.set(index,used);
}
function bossPortrait(c:Ink,state:VisualState,game:Game,tick:number,motion:boolean) {
  if(state.boss!==game.boss) { state.boss=game.boss; state.bossTick=tick; }
  const age=tick-state.bossTick;
  if(game.boss && game.boss.hp>0 && age<120)
    drawSprite(c,'boss-portrait-'+game.boss.id,'portrait',0,motion?64-128*(1-clamp(age/18)):64,142,{alpha:clamp((120-age)/18)});
}
function gateFrame(state:GateVisual|undefined,tick:number,open:boolean) {
  if(!state) return open?3:0;
  const frame=Math.min(3,Math.floor(Math.max(0,tick-state.tick)/5));
  return open?frame:3-frame;
}

function projectile(c:Ink,s:Projectile,time:number,motion:boolean,pixels=false,target=true) {
  const row=s.owner==='player'?PROJECTILE_ROWS[s.source as Weapon]:s.motion==='lob'?'enemyLob':s.source==='caster'?'casterBolt':'enemyBolt';
  const lob=s.motion==='lob', k=lob?(s.t??0)/(s.flight??0.6):0, lift=lob?4*30*k*(1-k):0;
  if(pixels&&!lob) pixelArt(c,s.motion==='boomerang'?'energyDisc':'bulletTracer',s.x,s.y,time,
    s.motion==='boomerang'?0.4:0.22,s.owner==='enemy'?FX_PALETTE.danger:FX_PALETTE.mint,Math.atan2(s.vy,s.vx),{length:60});
  if(lob) ellipse(c,Math.round(s.x),Math.round(s.y),6,2,'#10203080');
  c.save(); c.translate(Math.round(s.x),Math.round(s.y-lift));
  c.rotate(lob?time*8:Math.atan2(s.vy,s.vx));
  const tick=motion?Math.round(time*SPRITE_TICK_RATE):0;
  const opts=row==='reedBolt'?{scale:0.8}:undefined;
  const packed=row==='brineLance'
    ? drawSprite(c,'projectiles',row,0,-12,0)&&drawSprite(c,'projectiles',row,1,12,0)
    : animatedSprite(c,'projectiles',row,tick,0,0,opts);
  c.restore();
  if(packed) {
    if(target&&s.motion==='lob' && s.tx!==undefined && s.ty!==undefined) ring(c,{x:s.tx,y:s.ty},s.radius??24,s.owner==='enemy'?danger:amber,2);
    return;
  }
  const color=s.owner==='enemy'?danger:s.source==='reed'?mint:amber;
  const frame=motion?Math.floor(time*16+s.id)%4:0;
  const x=Math.round(s.x),y=Math.round(s.y);
  c.save(); c.translate(x,y);
  if(s.motion==='boomerang') {
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+frame*Math.PI/8;
      c.fillStyle=i%2?color:'#fff1ce';
      c.fillRect(Math.round(Math.cos(a)*6)-2,Math.round(Math.sin(a)*6)-2,4,4);
    }
  } else {
    const speed=Math.hypot(s.vx,s.vy);
    if(speed>0) {
      for(let i=1;i<=3;i++) {
        const distance=i*4+(motion?(frame+i)%3:0);
        c.fillStyle=i===3?color+'50':color;
        c.fillRect(Math.round(-s.vx/speed*distance)-2,Math.round(-s.vy/speed*distance)-1,5-i,4-i);
      }
    }
    const r=s.motion==='lob'?5:s.owner==='enemy'?3:2;
    c.fillStyle='#20202d'; c.fillRect(-r-1,-r-1,r*2+2,r*2+2);
    c.fillStyle=color; c.fillRect(-r,-r,r*2,r*2);
    c.fillStyle='#fff1ce'; c.fillRect(-1,-2,2,3);
  }
  c.restore();
  if(target&&s.motion==='lob' && s.tx!==undefined && s.ty!==undefined) ring(c,{x:s.tx,y:s.ty},s.radius??24,color,2);
}
/** Draw the strip entrance from fixed simulation ticks. Returns true on touchdown. */
function enteringEnemy(c:Ink,e:Enemy,settings:RenderSettings,recoil:Point,pixels=false,shadow=true) {
  const {tick,side}=e.entry!;
  const {splashTicks,hopTicks,landingTicks,edgeX}=STRIP_SETTINGS.entry;
  const right=side==='right', startX=right ? WIDTH-edgeX : edgeX;
  const flight=(tick-splashTicks)/hopTicks;
  if(flight>=1) {
    const phase=(tick-splashTicks-hopTicks)/landingTicks;
    if(shadow) ellipse(c,e.x,e.y+10,12,4,'#101a24a0');
    if(pixels) pixelArt(c,'groundSlam',e.x,e.y+8,phase*0.65,0.35,FX_PALETTE.gold);
    else entryDust(c,e.x,e.y+8,phase,settings.motion);
    c.save(); c.translate(recoil.x,recoil.y);
    sprite(c,e.kind,'land',animationFrame('land',phase,settings.motion),e.x,e.y,isHunter(e.affix)?2.5:2,e.hitFlash>0&&settings.flash,right,settings.motion?tick-splashTicks-hopTicks:0,undefined,settings.motion?phase:0);
    c.restore();
    return true;
  }
  entryPad(c,e.x,e.y+10);
  const foam=flight<0 ? 0.35*tick/splashTicks : 0.35+flight*0.9;
  if(foam<1) {
    if(pixels) pixelArt(c,'splash',startX,e.y+7,foam*0.9,0.4,FX_PALETTE.mint);
    else entrySplash(c,startX,e.y,foam,right?-1:1,settings.motion);
  }
  if(flight<0) return false;

  const x=startX+(e.x-startX)*flight;
  const lift=4*(settings.motion?42:18)*flight*(1-flight);
  const shadowX=right ? Math.min(WIDTH-STRIP_BANK_X,x) : Math.max(STRIP_BANK_X,x);
  if(shadow&&!animatedSprite(c,'fx-hop-shadow','play',settings.motion?tick-splashTicks:0,shadowX,e.y+10))
    ellipse(c,shadowX,e.y+10,12-lift*0.08,4-lift*0.035,'#101a24a0');
  sprite(c,e.kind,'hop',animationFrame('hop',flight,settings.motion),x,e.y-lift,isHunter(e.affix)?2.5:2,false,right,settings.motion?tick-splashTicks:0,undefined,settings.motion?flight:0);
  if(isHunter(e.affix)) {
    const hunter=HUNTERS[e.affix];
    ring(c,{x,y:e.y-lift},22,hunter.color,3);
    label(c,x,e.y-lift-64,hunter.name,true);
  }
  return false;
}

/** Untinted contact shadows sit under the bodies, with width equal to the collision diameter. */
function cisternActorShadows(c:Ink,game:Game,rooms:CisternRoom[]) {
  c.save(); c.beginPath();
  for(const room of rooms) c.rect(0,room.top,WIDTH,room.h);
  c.clip();
  const boss=game.boss;
  if(boss&&boss.hp>0) for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss])
    ellipse(c,body.x,body.y+14,25,8,'#00000073');
  for(const enemy of game.enemies) {
    let x=enemy.x;
    if(enemy.entry) {
      const {splashTicks,hopTicks,edgeX}=STRIP_SETTINGS.entry,flight=(enemy.entry.tick-splashTicks)/hopTicks;
      if(flight<0) continue;
      const start=enemy.entry.side==='right'?WIDTH-edgeX:edgeX;
      x=start+(enemy.x-start)*Math.min(1,flight);
      x=Math.max(STRIP_BANK_X,Math.min(WIDTH-STRIP_BANK_X,x));
    }
    ellipse(c,x,enemy.y+10,ENEMIES[enemy.kind].radius,4,'#00000073');
  }
  ellipse(c,game.player.x,game.player.y+10,PLAYER_RADIUS,5,'#00000073');
  c.restore();
}

/** World-space entities shared by rooms and the strip. */
function actors(c:Ink,game:Game,settings:RenderSettings,at:Point,fx:Fx[],renderTick:number,juice:ReturnType<typeof createJuice>,poseTime=game.time,pixels=false,pass:'all'|'bodies'|'emissive'|'telegraphs'|'projectiles'='all',cisternRooms:CisternRoom[]=[]) {
  const tick=settings.motion?Math.round(poseTime*SPRITE_TICK_RATE):0;
  const cisternBody=(y:number)=>pass==='bodies'&&cisternRooms.some(room=>y>=room.top&&y<room.top+room.h);
  if(pass==='projectiles') {
    for(const s of game.projectiles) projectile(c,s,game.time,settings.motion,pixels,false);
    return;
  }
  const bodies=pass==='all'||pass==='bodies',cues=pass==='all'||pass==='telegraphs',emission=pass==='all'||pass==='emissive';
  if(cues) {
  if(pass==='telegraphs') for(const shot of game.projectiles) if(shot.motion==='lob'&&shot.tx!==undefined&&shot.ty!==undefined)
    ring(c,{x:shot.tx,y:shot.ty},shot.radius??24,shot.owner==='enemy'?danger:amber,2);
  for(const zone of game.zones) {
    const color=zone.owner==='enemy'?danger:zone.armIn>0?amber:mint;
    if(zone.w && zone.h) {
      c.save(); c.translate(zone.x,zone.y); c.rotate(zone.angle??0);
      c.fillStyle=color+'25'; c.fillRect(-zone.w/2,-zone.h/2,zone.w,zone.h);
      c.strokeStyle=color; c.lineWidth=1; c.strokeRect(-zone.w/2,-zone.h/2,zone.w,zone.h);
      c.restore();
    } else {
      ring(c,zone,zone.r,color+'82',zone.kind==='aura'?1:2);
    }
  }
  for(const e of game.enemies) if(e.phase==='telegraph' || (e.hunter?.windup ?? 0)>0) {
    enemyTelegraph(c,game,e,settings);
    if(pass==='telegraphs') warning(c,e,-25,clamp(1-e.timer/Math.max(MIN_TELEGRAPH,ENEMIES[e.kind].telegraph*scaleFor(game.depth).telegraph)));
  }
  }
  if(emission&&pixels) for(const e of game.enemies) if(e.phase==='telegraph'||(e.hunter?.windup??0)>0)
    pixelArt(c,'spellCharge',e.x-9,e.y-4,poseTime,0.3,FX_PALETTE.danger);
  const boss=game.boss;
  if(boss && boss.hp>0) {
    const timing=bossTiming(boss.action,game.depth);
    const progress=progressOf(boss,boss.phase+boss.action,boss.timer);
    const pose:SpriteState=boss.action==='hold' && boss.phase!=='telegraph' ? boss.phase==='active'?'walk':'idle' : boss.phase;
    const phase=pose==='walk' || pose==='idle' ? (game.time*(pose==='walk'?1.1:.6))%1 : progress;
    const frame=animationFrame(pose,phase,settings.motion);
    const flip=Math.cos(boss.angle)<0;
    const bodies=boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss];
    if(cues||emission) for(const body of bodies) {
      if(emission&&pixels&&boss.phase==='telegraph') pixelArt(c,'spellCharge',body.x-15,body.y,poseTime,0.5,FX_PALETTE.danger);
      if(emission&&pixels&&boss.phase==='active') {
        const age=timing.active-boss.timer;
        if(boss.action==='riptide'||boss.action==='flood') pixelArt(c,'whirlpool',body.x,body.y,age,0.6,FX_PALETTE.mint);
        else if(boss.action==='quake') for(const point of quakeGeometry(boss,boss.angle)) pixelArt(c,'groundSlam',point.x,point.y,age,0.45,FX_PALETTE.gold);
        else if(boss.action==='charge'||boss.action==='chord') pixelArt(c,'thrust',body.x,body.y,age,0.45,FX_PALETTE.danger,boss.angle);
        else if(boss.action==='pulse'||boss.action==='ringIn'||boss.action==='toll') pixelArt(c,'ripples',body.x,body.y,age,0.65,FX_PALETTE.gold);
        else if(boss.action==='canon'||boss.action==='volley'||boss.action==='spit') pixelArt(c,'muzzleShotgun',body.x,body.y,age,0.5,FX_PALETTE.danger,boss.angle,{height:0});
      }
      if(cues) bossCue(c,game,boss,body,timing);
      if(pass==='telegraphs'&&boss.phase==='telegraph') warning(c,body,-29,progress);
    }
    const recoil=settings.motion?juice.recoilFor(boss.id):{x:0,y:0};
    if(pass==='all'||pass==='bodies') for(const body of bodies) {
      if(!cisternBody(body.y)) ellipse(c,body.x,body.y+14,25,8,'#101722b0');
      c.save(); c.translate(recoil.x,recoil.y);
      sprite(c,boss.id,pose,frame,body.x,body.y,3,(boss.hitFlash>0||holdFlash)&&settings.flash,flip,tick,steady(boss,boss.angle),settings.motion?pose==='walk'||pose==='idle'?phase:holds(phase):0);
      c.restore();
      if(pass==='all'&&boss.phase==='telegraph') warning(c,body,-29,progress);
    }
    if(emission&&boss.action==='shield' && boss.phase!=='recover') arc(c,boss,28,boss.angle-1,boss.angle+1,amber,4);
  }
  if(bodies) {
  for(const e of game.enemies) {
    const recoil=settings.motion?juice.recoilFor(e.id):{x:0,y:0};
    if(e.entry && !enteringEnemy(c,e,settings,recoil,pixels,!cisternBody(e.y))) continue;
    const spec=ENEMIES[e.kind], scale=scaleFor(game.depth);
    const state:SpriteState = e.phase==='idle'||e.phase==='reveal'||e.phase==='submerged'
      ? Math.hypot(e.vx,e.vy)>8?'walk':'idle' : e.phase;
    const cycle=game.time+e.id*0.031;
    const phase=state==='telegraph'||state==='active'||state==='recover'?progressOf(e,state,e.timer):(cycle*(state==='walk'?Math.max(.9,Math.min(2.2,spec.speed/70)):.8))%1;
    if(!e.entry) {
      c.save();
      if(e.phase==='submerged') c.globalAlpha=0.38;
      else if(e.phase==='reveal') c.globalAlpha=0.72;
      if(!cisternBody(e.y)) ellipse(c,e.x,e.y+10,12,4,'#101a24a0');
      c.translate(recoil.x,recoil.y);
      sprite(c,e.kind,state,animationFrame(state,phase,settings.motion),e.x,e.y,isHunter(e.affix)?2.5:2,(e.hitFlash>0||(holdFlash&&isHunter(e.affix)))&&settings.flash,Math.cos(e.angle)<0,tick,steady(e,e.angle),settings.motion?state==='walk'||state==='idle'?phase:holds(phase):0);
      c.restore();
    }
    if(e.affix) affixMark(c,e.x,e.y,e.affix);
    if(isHunter(e.affix)) {
      const hunter=HUNTERS[e.affix];
      ring(c,e,22,hunter.color,3);
      label(c,e.x,e.y-64,hunter.name+(e.hunter && e.hunter.opening>0?' · OPEN':''),true);
    }
    if(e.phase==='reveal') ring(c,e,19,'#fff0c990',1);
    if(e.phase==='telegraph'&&pass==='all') warning(c,e,-25,clamp(phase));
    else if(e.hp<e.maxHp) {
      c.fillStyle='#181e2b'; c.fillRect(Math.round(e.x)-13,Math.round(e.y)-21,26,4);
      c.fillStyle=amber; c.fillRect(Math.round(e.x)-12,Math.round(e.y)-20,Math.round(24*e.hp/e.maxHp),2);
    }
  }
  const p=game.player, weapon=p.build?.weapon;
  const shot=playerShots.get(game),shotAge=shot?Math.max((renderTick-shot.tick)*DT,(performance.now()-shot.time)/1000):Infinity;
  const timing=spriteSheet('player')?.seconds;
  const hit=playerHits.get(game),hitAge=hit?Math.max((renderTick-hit.tick)*DT,(performance.now()-hit.time)/1000):Infinity;
  const pose:SpriteState = game.status==='dead' ? 'death' : p.dodgeTime>0 ? 'dodge' :
    Math.hypot(p.vx,p.vy)>8 ? 'walk' : hitAge<(timing?.hit??.36) ? 'hit' : p.shots>0 && shotAge<(SHOT_SECONDS[weapon??'']??.28) ? 'fire' : 'idle';
  if(pose!=='death') playerDeaths.delete(game);
  else if(!playerDeaths.has(game)) playerDeaths.set(game,{tick:renderTick,time:performance.now()});
  const death=playerDeaths.get(game);
  const playerPhase=pose==='death'?Math.max((renderTick-death!.tick)*DT,(performance.now()-death!.time)/1000)/(timing?.death??.9):pose==='dodge'?1-p.dodgeTime/0.18:
    pose==='hit'?hitAge/(timing?.hit??.36):pose==='fire'?struck(weapon,shotAge/(SHOT_SECONDS[weapon??'']??.28)):
    pose==='walk'&&Math.cos(Math.atan2(p.vy,p.vx)-p.angle)<0?1-(poseTime/.4)%1:(poseTime/(timing?.[pose]??(pose==='walk'?.4:1.2)))%1;
  const playerFrame=settings.motion?Math.min(11,Math.floor(clamp(playerPhase)*12)):pose==='death'?11:pose==='dodge'?5:pose==='fire'?4:0;
  if(!cisternBody(at.y)) ellipse(c,at.x,at.y+10,17,5,'#102030ac');
  ellipse(c,at.x,at.y+10,12,2,'#080e13b8');
  const flip=Math.cos(p.angle)<0;
  const facing=steady(p,pose==='dodge'&&Math.hypot(p.vx,p.vy)>0?Math.atan2(p.vy,p.vx):p.angle);
  // Aiming away from the camera puts the weapon behind the body.
  const behind=!!spriteSheet('player')?.dirs&&Math.sin(p.angle)<-.3;
  const row=pose==='fire'&&weapon&&spriteSheet('player')?.frames['fire_'+weapon]?'fire_'+weapon:pose;
  const drawBody=()=>{
    if(!drawSprite(c,'player',row,playerFrame,at.x,at.y+10,{flip,rim:true,angle:facing}))
    sprite(c,'player',pose,animationFrame(pose,playerPhase,settings.motion),at.x,at.y,2,false,flip,playerFrame*5); };
  if(!behind) drawBody();
  const swing=weapon&&settings.motion&&shotAge<(SHOT_SECONDS[weapon]??.28)?weaponMotion(weapon,struck(weapon,shotAge/(SHOT_SECONDS[weapon]??.28))):undefined;
  if(weapon && pose!=='death' && pose!=='dodge' && !swing?.hidden) {
    const hand=playerHand(row,playerFrame,facing),grip=PLAYER_WEAPON_GRIPS[weapon];
    const weaponScale=.65,weaponSize=Math.round(48*weaponScale),weaponOrigin=Math.round(24*weaponScale);
    c.save(); c.translate(Math.round(at.x+hand.x),Math.round(at.y+hand.y)); c.translate(0,swing?.drop??0); c.rotate(p.angle+(swing?.turn??0)*(Math.cos(p.angle)<0?-1:1)); c.translate(swing?.push??0,0);
    if(Math.cos(p.angle)<0) c.scale(1,-1);
    drawSprite(c,'weapons','held',WEAPON_FRAMES[weapon],weaponOrigin-Math.round(grip[0]*weaponSize/48),
      weaponOrigin-Math.round(grip[1]*weaponSize/48),{scale:weaponScale}); c.restore();
  }
  if(behind) drawBody();
  }
  if(!emission) return;
  if(pass==='all') for(const s of game.projectiles) projectile(c,s,game.time,settings.motion,pixels);
  for(const effect of game.effects) {
    const phase=1-effect.life/effect.maxLife;
    c.globalAlpha=Math.min(1,1.4*(1-phase));
    if(pixels) {
      if(effect.kind==='wake') pixelArt(c,effect.radius<70?'mortarBurst':'ripples',effect.x,effect.y,phase*0.75,effect.radius<70?0.4:0.6,FX_PALETTE.mint);
      else if(effect.kind==='bell') pixelArt(c,'ripples',effect.x,effect.y,phase*1.5,Math.min(1,effect.radius/100),FX_PALETTE.gold);
      else if(effect.kind==='block') pixelArt(c,'shieldBlock',effect.x,effect.y,phase*0.4,0.4,FX_PALETTE.mint);
    } else ring(c,effect,5+(settings.motion?phase:0.5)*effect.radius,effect.kind==='hit'?danger:effect.kind==='wake'?mint:amber);
  }
  c.globalAlpha=1;
  for(let i=fx.length-1;i>=0;i--) {
    const f=fx[i], age=renderTick-f.tick;
    if(age>=f.duration) { fx.splice(i,1); continue; }
    const phase=age/f.duration;
    if(pixels) {
      if(f.kind==='dissolve'&&f.sprite) sprite(c,f.sprite,'death',animationFrame('death',phase,settings.motion),f.x,f.y,f.scale??2,false,false,age,f.angle,settings.motion?phase:1);
      else if(f.kind==='muzzle') {
        const aim=f.angle??0,lance=f.row==='lance';
        // Thrust is drawn at the vendor actor's hand (9,-20), unlike the origin-based gun flashes.
        const x=f.x+(lance?-6*Math.cos(aim)-14*Math.sin(aim):0),y=f.y+(lance?-6*Math.sin(aim)+14*Math.cos(aim):0);
        pixelArt(c,f.row==='fan'?'muzzleShotgun':f.row==='reed'?'muzzleSmg':lance?'thrust':f.row==='chakram'?'energyDisc':'muzzlePistol',x,y,
          Math.min(age*DT,0.22),lance?0.35:0.45,f.row==='fan'?FX_PALETTE.danger:f.row==='reed'||f.row==='chakram'?FX_PALETTE.mint:FX_PALETTE.gold,aim,{height:0,smoke:FX_PALETTE.smoke,brass:FX_PALETTE.gold});
      }
      else if(f.kind==='reflect') pixelArt(c,'ricochet',f.x,f.y,age*DT,0.4,FX_PALETTE.mint);
      else if(f.kind==='gate') pixelArt(c,'collectBurst',f.x,f.y+18,age*DT,0.55,FX_PALETTE.gold);
      else if(f.kind==='playerHit') pixelArt(c,'bluntHit',f.x,f.y,age*DT,0.35,FX_PALETTE.danger);
      else if(f.kind==='echo') { c.globalAlpha=0.45*(1-phase); ring(c,f,12+phase*STRIP_SETTINGS.quirks.echoRingRadius,f.color,2); c.globalAlpha=1; }
      continue;
    }
    if(f.kind==='dissolve' && f.sprite) {
      sprite(c,f.sprite,'death',animationFrame('death',phase,settings.motion),f.x,f.y,f.scale??2,false,false,settings.motion?age:55,f.angle,settings.motion?phase:1);
      drawSprite(c,'fx-dissolve','play',spriteFrameIndex(settings.motion?age:0,6,12,false),f.x,f.y+10);
    } else if(f.kind==='echo') {
      c.globalAlpha=0.45*(1-phase); ring(c,f,12+phase*STRIP_SETTINGS.quirks.echoRingRadius,f.color,2); c.globalAlpha=1;
    } else if(f.kind==='muzzle') {
      c.save(); c.translate(f.x,f.y); c.rotate(f.angle??0);
      const drawn=drawSprite(c,'fx-muzzle',f.row??'echo',spriteFrameIndex(settings.motion?age:0,3,12,false),0,0);
      c.restore();
      if(drawn) continue;
      const size=settings.motion?Math.max(2,8-Math.floor(phase*7)):5;
      c.fillStyle=f.color; c.fillRect(Math.round(f.x)-size,Math.round(f.y)-1,size*2,3);
      c.fillStyle='#fff1cb'; c.fillRect(Math.round(f.x)-1,Math.round(f.y)-size,3,size*2);
    } else {
      const sheet=f.kind==='hit'?'fx-hit-spark':f.kind==='playerHit'?'fx-hit-player':f.kind==='gate'?'fx-gate-open':f.kind==='pickup'?'fx-pickup':undefined;
      // A pickup glow rides on the player's body instead of hanging where it was taken.
      if(f.kind==='pickup') { f.x=game.player.x; f.y=game.player.y+FX_SCALE.bodyY; }
      if(!sheet || !animatedSprite(c,sheet,'play',settings.motion?age:0,f.x,f.y,{scale:f.kind==='hit'?FX_SCALE.hitSpark:f.kind==='gate'?FX_SCALE.gateOpen:1})) ring(c,f,6+(settings.motion?phase:0.5)*16,f.color,2);
    }
  }
}
function pedestals(c:Ink,origin:Point,offers:Reward[]|undefined,used:boolean,player:Point,time:number) {
  SHRINE_POINTS.forEach((local,i)=>{
    const offer=offers?.[i];
    if(!offer) return;
    const x=origin.x+local.x,y=origin.y+local.y;
    const nearest=!used && Math.hypot(player.x-x,player.y-y)<SHRINE_REACH;
    const frame=used?0:Math.floor(time*6+i)%4;
    c.save();
    c.globalAlpha=used?0.52:1;
    c.fillStyle='#192c35'; c.fillRect(x-26,y-14,52,41);
    c.fillStyle='#617471'; c.fillRect(x-28,y-18,56,31);
    c.fillStyle='#2b4e4f'; c.fillRect(x-22,y-12,44,21);
    c.fillStyle=nearest?'#f4ce83':'#77b5a7'; c.fillRect(x-26,y+13,52,3);
    c.fillStyle='#314d55'; c.fillRect(x-24,y+19,48,4);
    for(let spark=0;spark<4;spark++) {
      const xx=x-25+spark*16, yy=y-10-((spark+frame)%4)*5;
      c.fillStyle=spark%2?mint:amber; c.fillRect(xx,yy,2,2);
    }
    if(!used) animatedSprite(c,'pedestal-glow','pulse',Math.round(time*SPRITE_TICK_RATE),x,y+7,{scale:1.6});
    glyph(c,offer.type==='perk'?offer.perk:offer.type==='item'?offer.item:'heart',x,y-9-[0,2,4,2][frame],1.05);
    label(c,x,y+36,rewardName(offer),nearest);
    c.restore();
  });
}
export function stripCamera(playerY:number,endless=false,pixelScale?:number,descent=false): Point {
  const y=Math.max(endless ? -Infinity : -(STRIP_CHUNKS-1)*HEIGHT,Math.min(descent?HEIGHT:0,playerY-HEIGHT/2));
  // The renderer and input use the same camera snapped to a physical pixel.
  return {x:0,y:pixelScale && pixelScale>0 ? Math.round(y*pixelScale)/pixelScale : y};
}
export function screenToWorld(screen:Point,camera:Point): Point { return {x:screen.x+camera.x,y:screen.y+camera.y}; }
/** CSS client coordinates inside the rendered canvas to logical 800 x 448 coordinates. */
export function backingPoint(clientX:number,clientY:number,bounds:{left:number;top:number;width:number;height:number}): Point {
  return {x:(clientX-bounds.left)*WIDTH/bounds.width,y:(clientY-bounds.top)*HEIGHT/bounds.height};
}

function panel(c:Ink,x:number,y:number,w:number,h:number) {
  c.fillStyle='#0e1a25f5'; c.fillRect(x,y,w,h);
  c.strokeStyle='#4e6a70'; c.lineWidth=1; c.strokeRect(x+0.5,y+0.5,w-1,h-1);
  c.fillStyle='#a18462';
  for(const [xx,yy] of [[x,y],[x+w-4,y],[x,y+h-4],[x+w-4,y+h-4]]) c.fillRect(xx,yy,4,4);
}
function hudText(c:Ink,text:string,x:number,y:number,color='#eee1bb',size=12,align:CanvasTextAlign='left') {
  c.font=`bold ${size}px monospace`; c.textAlign=align; c.textBaseline='middle';
  c.fillStyle=color; c.fillText(text,x,y);
}
function meter(c:Ink,x:number,y:number,width:number,height:number,value:number,color:string,segments:number) {
  c.fillStyle='#263941'; c.fillRect(x,y,width,height);
  c.fillStyle=color; c.fillRect(x,y,Math.round(width*clamp(value)),height);
  c.fillStyle='#101a256f';
  for(let i=1;i<segments;i++) c.fillRect(Math.round(x+width*i/segments),y,2,height);
}
export function descentPrompt(descent:Descent):string {
  const near=nearbyDescent(descent);
  if(near?.type==='shop') return 'E / Click · Talk to the shopkeeper';
  if(near?.type==='weapon') return `E / Click · Equip ${WEAPONS[near.weapon].name}`;
  return descent.game.player.build?'Approach the north gate':'Choose a weapon at a rack';
}

function hud(c:Ink,game:Game,run?:StripRun,lobby?:Descent) {
  const p=game.player,build=p.build;
  panel(c,12,12,180,72);
  glyph(c,'heart',27,29,0.42);
  hudText(c,'VITALS',39,27,'#eccac0',11);
  hudText(c,`${Math.ceil(p.hp)} / ${p.maxHp}`,181,27,'#fff0d6',11,'right');
  meter(c,21,36,162,7,p.hp/p.maxHp,'#e68878',10);
  glyph(c,build?.weapon??'empty',27,61,0.46);
  hudText(c,build?WEAPONS[build.weapon].name:'Unarmed',40,60);
  if(!lobby) {
    const dodgeMax=DODGE_COOLDOWN*(build?.perks.undertow?0.65:1)*(1-0.08*(game.carry?.upgrades.stride??0));
    hudText(c,'SPACE',181,58,mint,9,'right');
    meter(c,151,65,32,4,1-p.dodgeCooldown/dodgeMax,'#7dcbb5',4);
  }
  if(build?.item) {
    panel(c,12,91,180,26);
    glyph(c,build.item,26,104,0.40);
    hudText(c,ITEMS[build.item].name,39,104,'#d0e1d7',10);
    hudText(c,p.itemCooldown>0?`${p.itemCooldown.toFixed(1)}s`:'Q ready',181,104,mint,10,'right');
  }
  panel(c,624,12,164,72);
  const lead=run ? Math.max(0,Math.round(run.tideY-p.y)) : 0;
  const chamber=game.room==='boss'?BOSS_NAMES[game.boss?.id??'keeper']:game.room==='shrine'?'Tide Shrine':
    game.room==='landing'?'Lantern Landing':`Passage ${game.slot+1} / 3`;
  if(lobby) {
    hudText(c,'DESCENT ROOM',635,27,amber,11);
    hudText(c,`${lobby.meta.shards} shards`,635,47,'#fff0d6',12);
    hudText(c,'WASD / click to move',635,66,'#aacecc',10);
  } else if(run) {
    hudText(c,'NORTHBOUND',635,26,mint,10);
    const room=chunkIndexAt(p.y,!!run.options.gated,run.chunks)+1, interval=run.options.gated ? STRIP_SETTINGS.rooms.bossEvery : STRIP_CHUNKS;
    hudText(c,run.options.gated ? `${room}` : `${room}/${STRIP_CHUNKS}`,777,26,'#fff0d6',12,'right');
    meter(c,635,36,142,6,run.options.gated ? ((room-1)%interval+1)/interval : room/interval,'#91c7b8',interval);
    const close=run.options.gated && !run.options.experiment && run.tideY-p.y<STRIP_SETTINGS.tide.warning;
    const tideText=close?'The tide is close':lead>0?`Tide ${lead} behind`:'In the tide';
    hudText(c,run.options.tide?tideText:'Tide off',635,60,lead===0&&run.options.tide?danger:'#aacecc',11);
  } else {
    hudText(c,`DEPTH ${game.depth}`,635,26,mint,11);
    hudText(c,chamber,635,48,'#fff0d6',12);
    hudText(c,game.room==='landing'?'Esc · upgrades':`${game.kills} defeated`,635,67,'#aacecc',10);
  }
  const boss=game.boss;
  if(boss && boss.hp>0) {
    panel(c,260,12,280,46);
    hudText(c,BOSS_NAMES[boss.id],400,26,amber,14,'center');
    meter(c,272,38,256,8,boss.hp/boss.maxHp,'#d88075',12);
  }
  if(game.status==='dead' || run?.finished) return;
  if(run?.notice && game.time<run.notice.until) {
    const text=run.notice.text, width=Math.ceil(c.measureText(text).width)+38;
    panel(c,Math.floor((WIDTH-width)/2),373,width,27);
    hudText(c,text,WIDTH/2,387,mint,12,'center');
  }
  let objective=lobby?descentPrompt(lobby):run?'Continue north':prompt(game);
  if(run) {
    if(!run.options.gated) objective='Head north to the Bell Chamber';
    const here=chunkAt(run,chunkIndexAt(p.y,!!run.options.gated,run.chunks));
    if(here?.gateOpen===false) objective='Clear every wave to open the north gate';
    if(here?.landmark==='bell') objective=here.gateOpen===true?'Continue north':'Defeat the Bell Keeper';
    if(here?.landmark==='shrine' && !here.used) {
      const index=SHRINE_POINTS.findIndex(point=>{ const offer=roomPoint(here,point); return Math.hypot(p.x-offer.x,p.y-offer.y)<SHRINE_REACH; });
      const reward=here.offers?.[index];
      objective=reward?`E · Take ${rewardName(reward)} + heal`:'Approach a tide offering';
    }
  }
  c.font='bold 12px monospace';
  const w=Math.ceil(c.measureText(objective).width)+38;
  panel(c,Math.floor((WIDTH-w)/2),409,w,27);
  hudText(c,objective,WIDTH/2,423,amber,12,'center');
}

function drawStripGate(c:Ink,index:number,open=false,frame=open?3:0,top?:number) {
  const gate=stripGate(index,top);
  if(drawSprite(c,'gate','states',frame,gate.x+gate.w/2,gate.y+gate.h,{scale:1.5}) || open) return;
  c.fillStyle='#171e22'; c.fillRect(gate.x,gate.y,gate.w,gate.h);
  c.fillStyle='#99896b';
  for(let x=gate.x+4;x<gate.x+gate.w;x+=8) c.fillRect(x,gate.y,2,gate.h);
  c.fillStyle='#a78358'; c.fillRect(gate.x,gate.y+gate.h/2,gate.w,3);
}

/** No strip shake or interpolation, so drawing and aiming share the same transform. */
export function makeStripRenderer(canvas:HTMLCanvasElement, settings:RenderSettings) {
  const c=canvas.getContext('2d')!;
  const layers=new Map<number,HTMLCanvasElement>(), fx:Fx[]=[],darkCanvas=document.createElement('canvas'),darkContext=darkCanvas.getContext('2d')!;
  const cisternMask=document.createElement('canvas'),actorLayer=document.createElement('canvas'),actorContext=actorLayer.getContext('2d')!;
  let version=-1, first=-1, width=0, height=0, seed=-1,fxRun=-1;
  const visual=visualState(), juice=createJuice(settings);
  function release(index:number) {
    const layer=layers.get(index);
    if(layer) { layer.width=0; layer.height=0; layers.delete(index); }
  }
  const clearLayers=()=>{ for(const index of layers.keys()) release(index); };
  const dispose=()=>{ clearLayers(); cisternMask.width=actorLayer.width=0; fx.length=0; juice.dispose(); };
  const draw=(lobby:Descent, run:StripRun|undefined, events:GameEvent[], dt:number,renderTick=run?.game.tick??0) => {
    const scale=canvas.width/WIDTH;
    const game=run?.game??lobby.game, camera=stripCamera(game.player.y,true,scale,true);
    const time=settings.motion?game.time:0, pixels=!!run&&!!game.liveKit&&!run.options.experiment&&settings.motion&&!reduceMotion();
    if(game.liveKit&&!run?.options.experiment&&game.runId!==fxRun) { fxRun=game.runId; fx.length=0; }
    const chunks=run?.chunks??[];
    const room=run&&chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks));
    const cisternRooms=chunks.filter(chunk=>chunk.plan.theme==='cistern'&&roomTop(chunk)<camera.y+HEIGHT&&roomTop(chunk)+roomHeight(chunk)>camera.y)
      .map(chunk=>({top:roomTop(chunk),h:roomHeight(chunk),dark:chunk.plan.quirk==='dark',walls:chunk.plan.walls}));
    const cistern=cisternRooms.length>0,environmentTime=settings.motion&&!reduceMotion()?time:0;
    const firstChunk=chunks[0]?.index??-1;
    const lobbyVisible=camera.y+HEIGHT>HEIGHT && firstChunk<=0;
    if(version!==artVersion() || width!==canvas.width || height!==canvas.height || seed!==game.seed) {
      clearLayers(); version=artVersion(); width=canvas.width; height=canvas.height; seed=game.seed;
    }
    if(first!==firstChunk) {
      first=firstChunk;
      release(first);
    }
    // A logical-height viewport intersects at most two chunks. Evict before baking replacements.
    for(const index of layers.keys()) {
      const chunk=run&&chunkAt(run,index), top=chunk ? roomTop(chunk) : -HEIGHT*index;
      const visible=index===-1 ? lobbyVisible : !!chunk&&top<camera.y+HEIGHT&&top+roomHeight(chunk)>camera.y;
      if(!visible) release(index);
    }
    pushFx(fx,game,events,renderTick,!!game.liveKit&&room?.plan.quirk==='echo');
    gateTransition(visual,fx,-1,run?!!run.descentOpen:lobby.gateOpen,renderTick,DESCENT_GATE.x,DESCENT_GATE.y);
    for(const chunk of chunks) {
      if(chunk.gateOpen!==undefined) {
        const gate=stripGate(chunk.index,roomTop(chunk));
        gateTransition(visual,fx,chunk.index,chunk.gateOpen,renderTick,gate.x+gate.w/2,gate.y+gate.h/2);
      }
      if(chunk.landmark==='shrine') pickupTransition(visual,fx,chunk.index,!!chunk.used,renderTick,game.player);
    }
    for(const index of visual.gates.keys()) if(index!==-1 && index<firstChunk) { visual.gates.delete(index); visual.used.delete(index); }
    juice.frame(game,run,events,fx,camera,run?chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks)):undefined,dt);
    holdFlash=juice.holdFlash();
    const shake=juice.shakeOffset();
    c.setTransform(scale,0,0,canvas.height/HEIGHT,0,0);
    c.clearRect(0,0,WIDTH,HEIGHT);
    c.save(); c.imageSmoothingEnabled=false; c.translate(-camera.x+shake.x,-camera.y+shake.y);
    if(lobbyVisible) {
      let layer=layers.get(-1);
      if(!layer) layers.set(-1,layer=stripScenery(game.seed,-1,-1,Infinity,[],'descent',scale));
      c.drawImage(layer,0,HEIGHT,WIDTH,HEIGHT);
    }
    for(const chunk of chunks) {
      const top=roomTop(chunk), h=roomHeight(chunk);
      if(top>=camera.y+HEIGHT || top+h<=camera.y) continue;
      let layer=layers.get(chunk.index);
      const south=first===0?-1:first;
      if(!layer) layers.set(chunk.index,layer=stripScenery(game.seed,chunk.index,south,-1,chunk.plan.walls,chunk.landmark,scale,chunk.plan.theme,h));
      c.drawImage(layer,0,top,WIDTH,h);
      if(pixels) {
        if(chunk.plan.theme!=='cistern') for(const x of [60,740]) pixelArt(c,'ripples',x,camera.y+HEIGHT*0.7,time,0.35,FX_PALETTE.mint);
        if(chunk.landmark==='shrine'&&!chunk.used) for(const point of SHRINE_POINTS) pixelArt(c,'blessing',point.x,point.y+top+12,time,0.45,FX_PALETTE.mint);
      }
    }
    if(cistern) cisternWater(c,cisternRooms,environmentTime);
    const waterBottom=Math.min(camera.y+HEIGHT,HEIGHT);
    if(run?.options.tide && run.tideY<waterBottom) {
      const cisternTide=room?.plan.theme==='cistern';
      waterSurface(c,Math.max(run.tideY,camera.y-1),waterBottom,cisternTide?environmentTime:time,scale>=1,cisternTide);
      if(pixels&&run.tideY>=camera.y-32) for(let x=80;x<WIDTH;x+=160) {
        c.save(); c.beginPath(); c.rect(0,run.tideY,WIDTH,Math.max(0,waterBottom-run.tideY)); c.clip();
        pixelArt(c,'waveCrash',x,run.tideY+16,time%2,0.6,FX_PALETTE.mint); c.restore();
      }
    }
    if(lobbyVisible) {
      const near=run?undefined:nearbyDescent(lobby);
      const open=run?!!run.descentOpen:lobby.gateOpen;
      drawStripGate(c,-1,open,gateFrame(visual.gates.get(-1),renderTick,open));
      if(!run) label(c,DESCENT_GATE.x,DESCENT_GATE.y+22,'North Gate',!!game.player.build);
      shopkeeper(c,DESCENT_SHOP,near?.type==='shop',settings.motion?renderTick:0);
      if(!animatedSprite(c,'lobby-bell','sway',settings.motion?renderTick:0,400,HEIGHT+142))
        greatBell(c,400,HEIGHT+142,false);
      drawSprite(c,'lobby-boat','static',0,695,HEIGHT+360);
      label(c,DESCENT_SHOP.x,DESCENT_SHOP.y+22,'Shopkeeper',near?.type==='shop');
      for(const station of DESCENT_RACKS) {
        const selected=game.player.build?.weapon===station.weapon;
        rack(c,station,station.weapon,selected,settings.motion?renderTick:0);
        label(c,station.x,station.y+20,WEAPONS[station.weapon].name,selected||(near?.type==='weapon'&&near.weapon===station.weapon));
      }
    }
    for(const chunk of chunks) {
      const top=roomTop(chunk);
      if(top>=camera.y+HEIGHT || top+roomHeight(chunk)<=camera.y) continue;
      if(chunk.gateOpen!==undefined) drawStripGate(c,chunk.index,chunk.gateOpen,gateFrame(visual.gates.get(chunk.index),renderTick,chunk.gateOpen),top);
      if(chunk.landmark==='shrine')
        pedestals(c,{x:0,y:top},chunk.offers,!!chunk.used,game.player,time);
      for(let i=0;i<(chunk.plan.traps?.length??0);i++) {
        const trap=chunk.plan.traps![i],tick=chunk.trapTicks?.[i]??(trap.kind==='crumble'?-1:0);
        const started=trap.kind==='crumble'&&tick>=0?tick-1:undefined;
        const state=trapState(trap,game.tick,started),world={...trap,y:trap.y+top} as Trap;
        drawTrap(c,world,state,game.tick,pixels);
      }
    }
    if(cistern) {
      if(actorLayer.width!==canvas.width||actorLayer.height!==canvas.height) { actorLayer.width=canvas.width; actorLayer.height=canvas.height; }
      actorContext.setTransform(scale,0,0,canvas.height/HEIGHT,0,0); actorContext.clearRect(0,0,WIDTH,HEIGHT);
      actorContext.save(); actorContext.imageSmoothingEnabled=false; actorContext.translate(-camera.x+shake.x,-camera.y+shake.y);
      actors(actorContext,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'bodies',cisternRooms);
      actorContext.restore();
    } else actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels);
    c.restore();
    if(cistern) {
      cisternLightMask(cisternMask,cisternRooms,camera,shake,environmentTime);
      c.save(); c.globalCompositeOperation='multiply'; c.drawImage(cisternMask,0,0,WIDTH,HEIGHT); c.restore();
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      cisternLighting(c,cisternRooms,environmentTime); c.restore();
      cisternFloorReadability(c,cisternRooms,camera,shake);
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      cisternActorShadows(c,game,cisternRooms); c.restore();
      // Ambient tint changes body colour by 20% while source-atop preserves its authored alpha.
      actorContext.save(); actorContext.globalCompositeOperation='source-atop'; actorContext.globalAlpha=0.20;
      actorContext.fillStyle='#9aa6a8';
      for(const room of cisternRooms) actorContext.fillRect(0,room.top-camera.y+shake.y,WIDTH,room.h);
      actorContext.restore();
      c.drawImage(actorLayer,0,0,WIDTH,HEIGHT);
    }
    juice.draw(c,shake,camera);
    // Decorative plates never cover an attack footprint, committed aim line or hazard boundary.
    if(pixels&&!cistern) {
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      for(const zone of game.zones) {
        const color=zone.owner==='enemy'?danger:zone.armIn>0?amber:mint;
        if(zone.w&&zone.h) {
          c.save(); c.translate(zone.x,zone.y); c.rotate(zone.angle??0); c.strokeStyle=color; c.lineWidth=1;
          c.strokeRect(-zone.w/2,-zone.h/2,zone.w,zone.h); c.restore();
        } else ring(c,zone,zone.r,color+'82',zone.kind==='aura'?1:2);
      }
      for(const shot of game.projectiles) if(shot.motion==='lob'&&shot.tx!==undefined&&shot.ty!==undefined)
        ring(c,{x:shot.tx,y:shot.ty},shot.radius??24,shot.owner==='enemy'?danger:amber,2);
      for(const chunk of chunks) for(const [i,trap] of (chunk.plan.traps??[]).entries()) {
        const stored=chunk.trapTicks?.[i]??(trap.kind==='crumble'?-1:0);
        const state=trapState(trap,game.tick,trap.kind==='crumble'&&stored>=0?stored-1:undefined);
        if(state==='idle'||trap.kind==='clapper') continue;
        const color=state==='active'?danger:amber;
        const at={x:trap.x,y:trap.y+roomTop(chunk)};
        c.save(); c.strokeStyle=color; c.lineWidth=2; c.setLineDash(state==='warn'?[5,3]:[]);
        if(trap.kind==='steam') ring(c,at,STRIP_SETTINGS.traps.steam.radius,color,2);
        else if(trap.kind==='jet') c.strokeRect(trap.side==='west'?at.x:at.x-STRIP_SETTINGS.traps.jet.length,at.y-STRIP_SETTINGS.traps.jet.width/2,STRIP_SETTINGS.traps.jet.length,STRIP_SETTINGS.traps.jet.width);
        else if(trap.kind==='spikes'||trap.kind==='crumble') {
          const size=trap.kind==='spikes'?STRIP_SETTINGS.traps.spikes.size:STRIP_SETTINGS.traps.crumble.size;
          c.strokeRect(at.x-size/2,at.y-size/2,size,size);
        }
        c.restore();
      }
      for(const enemy of game.enemies) if(enemy.hp>0&&(enemy.phase==='telegraph'||(enemy.hunter?.windup??0)>0)) enemyTelegraph(c,game,enemy,settings);
      if(game.boss&&game.boss.hp>0) {
        const boss=game.boss,timing=bossTiming(boss.action,game.depth);
        for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss]) bossCue(c,game,boss,body,timing);
      }
      c.restore();
    }
    if(run?.options.gated && !run.options.experiment && run.options.tide && run.tideY-game.player.y<STRIP_SETTINGS.tide.warning) {
      const {tintWidth,tintAlpha}=STRIP_SETTINGS.tide;
      c.save(); c.globalAlpha=tintAlpha; c.fillStyle=danger;
      c.fillRect(0,0,WIDTH,tintWidth); c.fillRect(0,HEIGHT-tintWidth,WIDTH,tintWidth);
      c.fillRect(0,tintWidth,tintWidth,HEIGHT-2*tintWidth); c.fillRect(WIDTH-tintWidth,tintWidth,tintWidth,HEIGHT-2*tintWidth);
      c.restore();
    }
    if(run?.game.liveKit&&room?.plan.quirk==='dark'&&room.plan.theme!=='cistern') {
      if(darkCanvas.width!==canvas.width||darkCanvas.height!==canvas.height) { darkCanvas.width=canvas.width; darkCanvas.height=canvas.height; }
      darkContext.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
      darkContext.clearRect(0,0,WIDTH,HEIGHT); darkContext.fillStyle='rgba(4,10,17,0.75)'; darkContext.fillRect(0,0,WIDTH,HEIGHT);
      darkContext.globalCompositeOperation='destination-out'; darkContext.fillStyle='#000';
      const hole=(point:Point,radius:number)=>{ darkContext.beginPath(); darkContext.arc(point.x-camera.x+shake.x,point.y-camera.y+shake.y,radius,0,Math.PI*2); darkContext.fill(); };
      hole(game.player,STRIP_SETTINGS.quirks.darkHole);
      for(const enemy of game.enemies) if(enemy.hp>0) hole(enemy,34);
      if(game.boss?.phase==='telegraph') hole({x:game.boss.aimX,y:game.boss.aimY},32);
      for(const projectile of game.projectiles) hole(projectile,20);
      // The hazard art itself cuts through darkness, keeping its full footprint readable.
      darkContext.save(); darkContext.translate(-camera.x+shake.x,-camera.y+shake.y);
      for(const chunk of chunks) for(let i=0;i<(chunk.plan.traps?.length??0);i++) {
        const trap=chunk.plan.traps![i],stored=chunk.trapTicks?.[i]??(trap.kind==='crumble'?-1:0);
        const state=trapState(trap,game.tick,trap.kind==='crumble'&&stored>=0?stored-1:undefined);
        if(state!=='idle') drawTrap(darkContext,{...trap,...roomPoint(chunk,trap)} as Trap,state,game.tick);
      }
      darkContext.restore(); darkContext.globalCompositeOperation='source-over';
      c.drawImage(darkCanvas,0,0,WIDTH,HEIGHT);
      // Telegraphs are emissive and retain the exact attack geometry above the darkness.
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      for(const enemy of game.enemies) if(enemy.hp>0&&(enemy.phase==='telegraph'||(enemy.hunter?.windup??0)>0)) enemyTelegraph(c,game,enemy,settings);
      if(game.boss&&game.boss.hp>0) {
        const boss=game.boss,timing=bossTiming(boss.action,game.depth);
        for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss]) bossCue(c,game,boss,body,timing);
      }
      c.restore();
    }
    if(cistern) {
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      cisternFlames(c,cisternRooms,environmentTime);
      for(const chunk of chunks) for(const [i,trap] of (chunk.plan.traps??[]).entries()) {
        const stored=chunk.trapTicks?.[i]??(trap.kind==='crumble'?-1:0);
        const state=trapState(trap,game.tick,trap.kind==='crumble'&&stored>=0?stored-1:undefined);
        if(state!=='idle') drawTrap(c,{...trap,y:trap.y+roomTop(chunk)} as Trap,state,game.tick,pixels);
      }
      actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'emissive');
      actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'telegraphs');
      actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'projectiles');
      c.restore();
      cisternRoomVignette(c,cisternRooms,camera,shake);
    }
    if(run?.game.liveKit&&room?.plan.theme&&room.encounterTicks*DT<STRIP_SETTINGS.rooms.bannerSeconds) {
      const title=THEME_NAMES[room.plan.theme]+(room.plan.quirk?` · ${room.plan.quirk==='lowTide'?'Low Tide':room.plan.quirk==='dark'?'Dark':'Echo'}`:'');
      panel(c,WIDTH/2-86,12,172,24); hudText(c,title,WIDTH/2,24,amber,10,'center');
    }
    hud(c,game,run,run?undefined:lobby);
    bossPortrait(c,visual,game,renderTick,settings.motion);
  };
  return Object.assign(draw,{dispose});
}

export function makeRenderer(canvas: HTMLCanvasElement, settings:RenderSettings) {
  const c=canvas.getContext('2d')!;
  let layer:HTMLCanvasElement, previousWalls:Game['walls']|undefined;
  let previousRoom='', previousSeed=-1, shake=0, version=-1, runId=-1;
  const fx:Fx[]=[];
  const visual=visualState(), juice=createJuice(settings);
  let previousShrine=false,previousDoor=false,gateTick=-60;
  // events are collected per fixed step by the caller, so several steps per frame are not lost.
  return (game:Game, last:Point, alpha:number, events:GameEvent[], dt:number) => {
    if(previousWalls!==game.walls || previousRoom!==game.room || previousSeed!==game.seed || version!==artVersion()) {
      layer=scenery(game.seed,game.room,game.walls);
      previousWalls=game.walls; previousRoom=game.room; previousSeed=game.seed;
      version=artVersion();
    }
    if(game.runId!==runId) { runId=game.runId; shake=0; fx.length=0; }
    if(game.paused) dt=0;
    pushFx(fx,game,events,game.tick);
    juice.frame(game,undefined,events,fx,{x:0,y:0},undefined,dt);
    holdFlash=juice.holdFlash();
    if(events.some(ev=>ev.type==='playerHit')) shake=0.15;
    shake=Math.max(0,shake-dt);
    const offset=settings.motion && shake>0 ? Math.sin(game.time*90)*4 : 0;
    c.save(); c.translate(offset,0);
    c.imageSmoothingEnabled=false; c.drawImage(layer,0,0);
    const weapon=game.player.build?.weapon??null;
    const door=game.doorOpen && (game.room!=='landing'||weapon!==null) && (game.room!=='shrine'||game.shrineUsed);
    if(door!==previousDoor) {
      gateTick=game.tick;
      if(door) fx.push({kind:'gate',x:400,y:32,tick:game.tick,duration:25,color:amber});
      previousDoor=door;
    }
    if(!drawSprite(c,'gate','states',door?Math.min(3,Math.floor((game.tick-gateTick)/5)):Math.max(0,3-Math.floor((game.tick-gateTick)/5)),400,44,{scale:1.5}))
      arch(c,door,game.room==='boss');
    if(game.shrineUsed && !previousShrine) fx.push({kind:'pickup',x:game.player.x,y:game.player.y,tick:game.tick,duration:25,color:mint});
    previousShrine=game.shrineUsed;
    if(game.room==='landing') {
      label(c,400,65,'Descent arch',door);
      greatBell(c,PRACTICE_BELL.x,PRACTICE_BELL.y,game.effects.some(e=>e.kind==='bell'));
      label(c,400,175,'Practice bell');
      const focus=nearbyRack(game);
      for(const r of RACKS) {
        rack(c,r,r.weapon,r.weapon===weapon,settings.motion?game.tick:0);
        label(c,r.x,r.y+18,WEAPONS[r.weapon].name,r===focus);
        if(r===focus) pattern(c,r,r.weapon,settings.motion?game.time:0);
      }
    }
    if(game.room==='shrine') {
      pedestals(c,{x:0,y:0},game.stretch?.offers,game.shrineUsed,game.player,settings.motion?game.time:0);
    }
    const p=game.player, stable=Math.hypot(last.x-p.x,last.y-p.y)<30;
    const px=stable?last.x+(p.x-last.x)*alpha:p.x, py=stable?last.y+(p.y-last.y)*alpha:p.y;
    actors(c,game,settings,{x:px,y:py},fx,game.tick,juice);
    c.restore();
    juice.draw(c,{x:offset,y:0});
    if(game.room==='boss'&&door) label(c,400,60,'Descent stair',true);
    hud(c,game);
    bossPortrait(c,visual,game,game.tick,settings.motion);
  };
}
function ellipse(c:Ink,x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fill();
}
