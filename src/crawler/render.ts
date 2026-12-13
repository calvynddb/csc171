import { paintSluiceGround, paintTenderCrest } from './sluiceTenderArt.ts';
import { paintChainFerryCrest, paintChainFerryGround } from './chainFerry.ts';
import { paintWickkeeper } from './wickkeeper.ts';
import { paintMasonBadge, paintSiltMason } from './siltMasonArt.ts';
import { playChipCue } from '../game/audio/soundFx.ts';
import { WIDTH, HEIGHT } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import { WEAPONS, RENEWED_WEAPONS, PERKS, ITEMS, ENEMIES, HUNTERS, isHunter } from './content.ts';
import type { Reward, Weapon } from './content.ts';
import { DODGE_COOLDOWN, DT, PLAYER_RADIUS, PLAYER_WALK_SPEED, RACKS, SHRINE_POINTS, PRACTICE_BELL, prompt } from './simulation.ts';
import type { Game, Enemy } from './simulation.ts';
import type { GameEvent, Projectile } from './combat.ts';
import { CHARGE_RADIUS, PULSE_BAND, PULSE_GAP, TOLL_DELAYS, TOLL_TRAVEL, VOLLEY_SPREAD } from './champion.ts';
import type { BossVariant, KeeperEscapeRoute } from './bosses.ts';
import { briskKeeper, guidedToll, liveBossTiming, quakeInterval, slamTravel, TOLL_LANE, TOLL_RECOVERY, BOSS_REPULSE_RADIUS, canonTarget, chordGeometry, liveBosses, quakeGeometry, spitGeometry } from './bosses.ts';
import { MIN_RECOVER, MIN_TELEGRAPH, STRIP_SETTINGS, scaleFor } from './difficulty.ts';
import { SHRINE_REACH, STRIP_CHUNKS, chunkAt, chunkIndexAt, roomHeight, roomTop, roomPoint, stripGate, chosenOffering, isForgeStop, shrineOptions, shrineRelic, tideEnabled } from './strip.ts';
import type { StripRun, StripChunk, StripCommit } from './strip.ts';
import { trapState } from './traps.ts';
import { paintTrapFixture, paintTrapTell } from './vfx/trapModel.ts';
import type { Trap } from './traps.ts';
import { DESCENT_GATE, DESCENT_RACKS, DESCENT_SHOP, nearbyDescent } from './descent.ts';
import type { Descent } from './descent.ts';
import { createJuice } from './juiceFx.ts';
import { barbelReach, MENDER_HEAL_RADIUS } from './enemies.ts';
import { paintMendBurst, paintMendWarning } from './vfx/menderArt.ts';
import { paintWarningLaneFill, paintWarningRadiusFill, paintWarningBandFill, paintFootWarning, warningBarFill } from './vfx/enemyWarning.ts';
import { FX_SCALE, hurtPose } from './juice.ts';
import { reduceMotion } from './juice.ts';
import { pixelArt, FX_PALETTE } from './vfx/pixelArt.ts';
import { paintDiskContact, paintHookDisk } from './vfx/hookDiskArt.ts';
import { paintBorrowedRelicTrap, paintForgeCue, paintFittingCue, paintForgeMooring, paintLineForgeWorld, paintRelicWorld } from './vfx/relicArt.ts';
import { borrowedTrapCycle, borrowedTrapMarked, roomRelicSealHalfLength } from './roomRelics.ts';
import { paintRepulseEdge, paintRepulseGround, repulseSpritePhase, repulseProgress, REPULSE_ROWS } from './vfx/bossRepulseArt.ts';
import { descentBellFrame, DESCENT_TOLL_TICKS, gateOpeningAge, observeGate, paintDescentToll, paintGateOpening } from './vfx/gateShopArt.ts';
import type { GateVisual } from './vfx/gateShopArt.ts';
import type { AdaptationCue } from './adaptationCue.ts';
import { paintAdaptationStone } from './vfx/adaptationStone.ts';
import { drawWeaponCharge, weaponCharge } from './vfx/weaponCharge.ts';
import { FORGE_DEPTH, forgeRank } from './forgePath.ts';
import { paintRelicPedestal } from './vfx/relicArt.ts';
import { drawShrineOffer } from './vfx/shrineOffer.ts';
import { drawShrineStack } from './stack.ts';
import { canalDepth, dressedCoverBounds, paintOpenSill, paintSeamJamb, seamJambBounds, seamJambs, traceDressedCover } from './roomScenography.ts';
import { scenery, stripScenery, arch, glyph, drawRenewedWeapon, slingBell, slingDirection, rack, greatBell, label, shopkeeper, sprite, affixMark,
  animationFrame, artVersion, spriteDirection, playerFacingAngle, waterSurface, stripCoverSilhouette, stripWaterVents, stripFixtureMotion, STRIP_BANK_X, entrySplash, entryPad, entryDust,
  animatedSprite, drawSprite, spriteSheet, spriteFrameIndex, SPRITE_TICK_RATE, WEAPON_FRAMES, PROJECTILE_ROWS,
  cisternWater, cisternLightMask, cisternLighting, cisternFloorReadability, cisternRoomVignette, cisternFlames, hasArtPreviewSprite } from './art.ts';
import type { SpriteId, SpriteState, CisternRoom } from './art.ts';
import { modsFor } from './mods.ts';
import { ATTACK_CLIPS, pikeChargeSeconds } from './weaponMotion.ts';
import { enemyEntryPose, alternateEnemyRow, alternateBossRow } from './enemyEntryArt.ts';

type Ink = CanvasRenderingContext2D;
import { bossPace } from './bossFootwork.ts';
import { art14, paintArt10Flight, paintArt10Player, paintArt10RoomTile } from './art10.ts';

type PaintPlayer = (context:Ink,x:number,footY:number,pose:SpriteState,discOut:boolean,actionFrame:number|undefined,aimAngle:number)=>boolean;
import { setSpriteLight } from './spriteLighting.ts';
import { createRoomLighting, paintGateSpill, paintImpactSpill } from './roomLighting.ts';
import { clipAssemblingMap, createMapAssembly } from './vfx/mapAssembly.ts';
import type { BodyLight, LightingMode } from './roomLighting.ts';

export interface RenderSettings { flash:boolean; motion:boolean; shakeScale?:number; damageNumbers?:boolean; lightingMode?:LightingMode; lightingBrightness?:number }
interface Fx { kind:'dissolve'|'muzzle'|'reflect'|'hit'|'playerHit'|'gate'|'pickup'|'echo'|'discBank'|'discCatch'|'forgeCue'|'mend'; source?:Point; sprite?:SpriteId; variant?:BossVariant; row?:string;
  x:number; y:number; tick:number; duration:number; color:string; scale?:number; angle?:number }
const amber='#f3cb86', danger='#ff967a', mint='#a4ebce', cobalt='#6f8fd6';
const intent='#e4ac72', committed='#ff786b', cueEdge='#291b24';
export const BOSS_NAMES = {keeper:'Bell Keeper',matron:'Matron',choir:'Choir',sluiceRegent:'Sluice Regent',floodSmith:'Flood Smith'};
const PLAYER_WEAPON_GRIPS:Record<Weapon,[number,number]>={echo:[12,25],reed:[12,25],fan:[11,25],lance:[15,25],mortar:[17,35],chakram:[10,25]};
const playerDeaths=new WeakMap<Game,{tick:number;time:number}>();
const playerHits=new WeakMap<Game,{tick:number;time:number}>();
const playerShots=new WeakMap<Game,{tick:number;time:number;weapon?:Weapon;angle:number}>();
const discCatches=new WeakMap<Game,{tick:number;angle:number}>();
const diskPalms=new WeakMap<Game,{tick:number;at:Point}>();
const lastDisk=new WeakMap<Game,Point>();
const ROOMIER_PLAYER_SCALE=.87;
const playerArtY=(offset:number,scale:number)=>10+(offset-10)*scale;
function installedAttackRow(id:string,row:string,fallback:string|undefined) {
  if(!fallback) return;
  const frames=spriteSheet(id)?.frames;
  return frames?.[fallback] ? fallback : frames?.[row+'Alt'] ? row+'Alt' : undefined;
}
function playerHand(row:string,frame:number,angle:number) {
  const sheet=spriteSheet('player'),height=sheet?.height??52;
  const held=sheet?.hands?.[row]?.[spriteDirection(angle)]?.[frame];
  if(held) return {x:held[0],y:10+held[1],angle:held[2],behind:held[3]===undefined ? undefined : held[3]===1};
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
const MUZZLE: Record<Weapon,string> = { echo:amber, reed:mint, fan:'#fff1cd', lance:'#fff1cd', mortar:amber, chakram:mint };
// Warning strokes sit on a dark underlay so they stay legible where they cross creature art.
function ring(c:Ink, p:Point, radius:number, color:string, width=2) {
  c.strokeStyle=cueEdge; c.lineWidth=width+2; c.beginPath(); c.arc(p.x,p.y,radius,0,Math.PI*2); c.stroke();
  c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.arc(p.x,p.y,radius,0,Math.PI*2); c.stroke();
}
function arc(c:Ink, p:Point, radius:number, from:number, to:number, color:string, width=3) {
  c.strokeStyle=cueEdge; c.lineWidth=width+2; c.beginPath(); c.arc(p.x,p.y,radius,from,to); c.stroke();
  c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.arc(p.x,p.y,radius,from,to); c.stroke();
}
function commitMark(c:Ink,at:Point,r:number) {
  const x=Math.round(at.x), y=Math.round(at.y);
  c.fillStyle=danger;
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    c.fillRect(x+sx*r-(sx>0?6:0),y+sy*r-(sy>0?2:0),6,2);
    c.fillRect(x+sx*r-(sx>0?2:0),y+sy*r-(sy>0?6:0),2,6);
  }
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
    // On warning the whole bank lowers to show the stored motion before the spikes release.
    if(state==='warn') {
      c.fillStyle='#e9bc766b'; c.fillRect(trap.x-24,trap.y+15,48,3); c.fillStyle='#354044';
    }
    for(let i=0;i<4;i++) {
      const x=trap.x-19+i*11;
      c.fillRect(x,trap.y+9,8,5);
      if(state!=='idle') { c.beginPath(); c.moveTo(x,trap.y+12); c.lineTo(x+4,trap.y-(state==='active'?17:3)); c.lineTo(x+8,trap.y+12); c.fill(); }
    }
  } else if(trap.kind==='steam') {
    c.beginPath(); c.arc(trap.x,trap.y,settings.steam.radius,0,Math.PI*2); c.fill(); c.stroke();
    c.setLineDash([]); c.fillStyle='#172730'; c.fillRect(trap.x-18,trap.y-9,36,18);
    c.fillStyle=color; for(let i=0;i<5;i++) c.fillRect(trap.x-14+i*6,trap.y-6,3,12);
    if(state==='warn') {
      // Compressed steam sits against the vent, distinct from the extended danger plume.
      c.fillStyle='#f3cb8673'; c.fillRect(trap.x-19,trap.y-12,38,3); c.fillRect(trap.x-13,trap.y-16,26,2);
    }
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
      if(state==='active'&&pixels) {
        // Travel along the live jet; its fixed boundary stays visible between pressure pulses.
        const pulse=trap.x+direction*(8+(i*34+tick*3)%Math.max(1,settings.jet.length-25));
        c.fillRect(Math.min(pulse,pulse+direction*14),trap.y-2,14,4);
      }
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
    if(state==='active') {
      c.fillStyle='#030c14'; c.fillRect(trap.x-23,trap.y-23,46,46);
      c.fillStyle='#273239'; c.fillRect(trap.x-23,trap.y-21,46,5);
      if(pixels) for(let i=0;i<5;i++) {
        const fall=(tick*(1+i%3)+i*13)%31;
        c.fillStyle=i%2?'#9f775f':'#67584f';
        c.fillRect(trap.x-18+i*8,trap.y-16+fall,3,3);
      }
      c.strokeStyle='#b56659'; c.lineWidth=2; c.strokeRect(trap.x-25,trap.y-25,50,50);
    }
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
function lane(c:Ink,game:Game,p:Point,angle:number,max:number,width:number,color=danger,locked=false,polished=false,fill?:number) {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  let length=0;
  while(length<max) {
    const x=p.x+length*dx,y=p.y+length*dy;
    // Strip walls already include the perimeter, in world space.
    if((!game.arena&&(x<24||x>WIDTH-24||y<24||y>HEIGHT-24))||game.walls.some(w=>x>w.x&&x<w.x+w.w&&y>w.y&&y<w.y+w.h)) break;
    length+=4;
  }
  c.save(); c.translate(p.x,p.y); c.rotate(angle);
  if(polished) {
    c.beginPath(); c.rect(0,-width/2,length,width);
    attackFootprint(c,color,locked);
    if(fill!==undefined)paintWarningLaneFill(c,0,-width/2,length,width,fill,locked);
    c.restore();
    return;
  }
  c.fillStyle=color+'35'; c.fillRect(0,-width/2,length,width);
  c.strokeStyle=color; c.lineWidth=1; c.setLineDash(locked?[]:[6,4]);
  c.beginPath(); c.moveTo(0,-width/2); c.lineTo(length,-width/2);
  c.moveTo(0,width/2); c.lineTo(length,width/2); c.stroke();
  c.restore();
}
function attackFootprint(c:Ink,color:string,locked:boolean) {
  c.setLineDash([]);
  c.fillStyle=color+(locked?'25':'12'); c.fill();
  c.strokeStyle=cueEdge; c.lineWidth=3; c.stroke();
  c.setLineDash(locked?[]:[5,4]);
  c.strokeStyle=color; c.lineWidth=locked?1.75:1; c.stroke();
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
function enemyWarningProgress(enemy:Enemy,settings:RenderSettings) {
  const hunter=enemy.hunter, motion=settings.motion&&!reduceMotion();
  if(hunter&&hunter.windup>0)return warningBarFill(hunter.windup,enemy.affix==='ripple'?.8:.6,motion);
  if(enemy.warningDuration)return warningBarFill(enemy.timer,enemy.warningDuration,motion);
  return warningBarFill(1-progressOf(enemy,enemy.phase,enemy.timer),1,motion);
}
function enemyTelegraph(c:Ink,game:Game,e:Enemy,settings:RenderSettings) {
  if(e.sluiceTender?.stage==='windup'||e.chainFerry?.stage==='windup'||e.siltMason?.stage==='windup')return;
  const fill=game.warningCleanup?enemyWarningProgress(e,settings):undefined;
  if(e.kind==='mender' && e.action==='mend') {
    const target={x:e.aimX,y:e.aimY};
    if(fill!==undefined)paintWarningRadiusFill(c,target,MENDER_HEAL_RADIUS,fill,false,0,2*Math.PI,true);
    paintMendWarning(c,e,target,MENDER_HEAL_RADIUS,fill??progressOf(e,e.phase,e.timer),fill!==undefined||settings.motion&&!reduceMotion());
    return;
  }
  const polished=!!game.choreographedKit;
  if(e.hunter && e.hunter.windup>0 && isHunter(e.affix)) {
    const color=HUNTERS[e.affix].color;
    if(!polished) ring(c,e,26+(settings.flash?Math.floor(e.hunter.windup*10)%2*5:0),color,4);
    if(e.affix==='ripple') {
      const target={x:e.hunter.aimX,y:e.hunter.aimY};
      ring(c,target,20,color,2);
      if(fill!==undefined)paintWarningRadiusFill(c,target,20,fill,false);
      lane(c,game,e,Math.atan2(target.y-e.y,target.x-e.x),950,12,color,polished,polished,fill);
    } else if(e.affix==='shellback') {
      arc(c,e,33,e.angle-1,e.angle+1,color,5);
      if(fill!==undefined)paintWarningRadiusFill(c,e,33,fill,false,e.angle-1,e.angle+1);
    }
    return;
  }
  if(game.liveKit && e.lock!==undefined) {
    const live=STRIP_SETTINGS.live,locked=e.lock<=0,color=polished?(locked?committed:intent):locked?'#ff5c5c':danger;
    const paintLane=(angle:number,length:number,width:number)=>lane(c,game,e,angle,length,width,color,locked,polished,fill);
    const paintRing=(at:Point,radius:number)=>{
      if(!polished) { ring(c,at,radius,color); return; }
      c.beginPath(); c.arc(at.x,at.y,radius,0,Math.PI*2); attackFootprint(c,color,locked);
      if(fill!==undefined)paintWarningRadiusFill(c,at,radius,fill,locked);
    };
    const paintCone=(radius:number,half:number)=>{
      if(!polished) { arc(c,e,radius,e.angle-half,e.angle+half,color); return; }
      c.beginPath(); c.moveTo(e.x,e.y); c.arc(e.x,e.y,radius,e.angle-half,e.angle+half); c.closePath();
      attackFootprint(c,color,locked);
      if(fill!==undefined)paintWarningRadiusFill(c,e,radius,fill,locked,e.angle-half,e.angle+half);
    };
    c.save(); c.strokeStyle=color; c.lineWidth=2; c.setLineDash(locked?[]:[6,4]);
    if(!polished || e.kind==='netWeaver') { c.beginPath(); c.moveTo(e.x,e.y); c.lineTo(e.aimX,e.aimY); c.stroke(); }
    if(game.tacticalKit && e.action==='shove') {
      paintCone(STRIP_SETTINGS.tactical.warden.shoveReach,Math.acos(0.35));
    } else if(game.tacticalKit && e.action==='charge') {
      const {chargeSeconds,chargeReach}=STRIP_SETTINGS.tactical.warden;
      paintLane(e.angle,live.guard.dash*chargeSeconds+chargeReach,chargeReach*2);
    } else if(e.kind==='barbel') paintRing(e,barbelReach(e));
    else if(e.kind==='siltMortar') for(const target of e.landings??[]) paintRing(target,live.lob.radius);
    else if(e.kind==='shellDrake') paintRing({x:e.aimX,y:e.aimY},live.lob.radius);
    else if(e.kind==='snapjaw') paintCone(live.snapjaw.reach,live.snapjaw.cone);
    else if(e.kind==='mirrorCrab'&&e.scratch>0&&game.rosterRooms?.[e.homeChunk??-1])
      paintLane(Math.atan2(e.aimY-e.y,e.aimX-e.x),360*2.5,11);
    else if(e.kind==='caster' || e.kind==='harrier') {
      const angles=e.kind==='caster' ? live.caster.spread : game.tacticalKit
        ? e.action==='spread' ? STRIP_SETTINGS.tactical.harrier.spread : [0]
        : live.harrier.spread;
      for(const offset of angles) paintLane(e.angle+offset,950,11);
    } else if(e.kind==='diver' || e.kind==='bellows') {
      const rays=e.kind==='bellows'?live.bellows.rays:game.depth>=live.diver.deepAt?live.diver.deepRays:live.diver.rays;
      const length=e.kind==='bellows'&&game.rosterRooms?.[e.homeChunk??-1]?live.bellows.shotSpeed*2.5:950;
      for(let ray=0;ray<rays;ray++) paintLane(e.angle+ray*Math.PI*2/rays,length,11);
    } else if(e.kind==='mender') paintLane(e.angle,950,9);
    else if(e.kind!=='netWeaver') paintLane(e.angle,e.kind==='acolyte'?live.acolyte.speed*live.acolyte.life:135,27);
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
function attackPip(c:Ink,p:Point,y:number,progress:number,locked:boolean) {
  const x=Math.round(p.x),top=Math.round(p.y)+y;
  c.fillStyle=cueEdge; c.fillRect(x-11,top-1,22,5);
  c.fillStyle='#62504b'; c.fillRect(x-9,top,18,3);
  c.fillStyle=locked?committed:intent;
  c.fillRect(x-9,top,Math.round(18*progress),3);
  if(locked) {
    c.fillStyle='#ffe3c1'; c.fillRect(x-1,top-6,2,3);
  }
}
function escapePad(c:Ink,p:Point) {
  c.save();c.setLineDash([]);
  ellipse(c,p.x,p.y,15,15,'#052721cc');
  ring(c,p,15,'#baffea',2);
  c.strokeStyle='#6fffd6';c.lineWidth=3;
  c.beginPath();c.moveTo(p.x-7,p.y);c.lineTo(p.x-2,p.y+5);c.lineTo(p.x+7,p.y-6);c.stroke();
  c.restore();
}
function keeperEscapeCue(c:Ink,route:KeeperEscapeRoute) {
  const {start,stops,blocked}=route;
  const end=stops.at(-1)??start;
  const color=blocked?'#ffdda4':'#d2fff1';
  c.save();
  c.setLineDash([]);c.lineJoin='round';c.lineCap='round';
  if(stops.length&&!blocked){
    c.beginPath();c.moveTo(start.x,start.y);
    for(const p of stops)c.lineTo(p.x,p.y);
    c.strokeStyle='#07131b';c.lineWidth=10;c.stroke();
    c.strokeStyle=color;c.lineWidth=4;c.stroke();
    let from=start;
    for(const to of stops){
      const angle=Math.atan2(to.y-from.y,to.x-from.x);
      c.save();c.translate((from.x+to.x)/2,(from.y+to.y)/2);c.rotate(angle);
      c.beginPath();c.moveTo(-6,-7);c.lineTo(2,0);c.lineTo(-6,7);
      c.strokeStyle='#07131b';c.lineWidth=8;c.stroke();
      c.strokeStyle=color;c.lineWidth=4;c.stroke();c.restore();
      from=to;
    }
  }
  if(!blocked)escapePad(c,end);
  const label=blocked?'PATH BLOCKED':stops.length?'MOVE HERE':'HOLD HERE';
  const anchor=blocked?start:end,x=Math.max(65,Math.min(WIDTH-65,anchor.x)),y=anchor.y+31;
  c.font='bold 16px system-ui';c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle='#07131b';c.lineWidth=5;c.strokeText(label,x,y);
  c.fillStyle=color;c.fillText(label,x,y);c.restore();
}
function keeperRingCue(c:Ink,boss:NonNullable<Game['boss']>,body:Point,range:number,active:number,start:number,end:number,fill?:number) {
  const inward=boss.action==='ringIn';
  const warning=boss.phase==='telegraph';
  if(warning){
    // Only paint the danger sector. The opening stays clear for the whole pattern.
    c.beginPath();c.moveTo(body.x,body.y);
    c.arc(body.x,body.y,range+PULSE_BAND,start,end);c.closePath();
    c.fillStyle='#ff554432';c.fill();
    c.save();c.clip();
    c.strokeStyle='#ff6b62';c.lineWidth=4;c.stroke();
    c.restore();
  }
  const travel=boss.action==='toll'?TOLL_TRAVEL:active;
  const delays=!warning&&boss.action==='toll'?TOLL_DELAYS:[0];
  for(const delay of delays){
    const fraction=warning?(fill??1-progressOf(boss,boss.phase+boss.action,boss.timer)):(active-boss.timer-delay)/travel;
    if(fraction<0||fraction>1)continue;
    const radius=range*(inward?1-fraction:fraction);
    const outer=radius+PULSE_BAND,inner=Math.max(0,radius-PULSE_BAND);
    c.beginPath();c.arc(body.x,body.y,outer,start,end);
    if(inner>0)c.arc(body.x,body.y,inner,end,start,true);
    else c.lineTo(body.x,body.y);
    c.closePath();c.fillStyle=warning?'#ff554460':'#ff5544a0';c.fill();
    if(radius>0)arc(c,body,radius,start,end,'#ff8478',2);
  }
}

function bossCue(c:Ink,game:Game,boss:NonNullable<Game['boss']>,body:Point,timing:ReturnType<typeof liveBossTiming>,fill?:number) {
  const angle=body===boss?boss.angle:Math.atan2(boss.aimY-body.y,boss.aimX-body.x);
  const toll=guidedToll(game,boss),gap=toll?TOLL_LANE:PULSE_GAP;
  const start=angle+(body===boss?0:Math.PI)+gap, end=start+Math.PI*2-gap*2;
  const guided=game.keeperAreas&&boss.id==='keeper'&&!boss.variant;
  const brisk=briskKeeper(game,boss);
  if((toll||guided&&(boss.action==='pulse'||boss.action==='ringIn'))&&boss.phase!=='recover'){
    if(brisk){keeperRingCue(c,boss,body,timing.range,timing.active,start,end,fill);return;}
    if(guided&&boss.phase==='telegraph'){
      c.save();c.fillStyle='#ff554432';c.beginPath();c.moveTo(body.x,body.y);
      c.arc(body.x,body.y,timing.range+PULSE_BAND,start,end);c.closePath();c.fill();c.restore();
    }
    c.save();c.translate(body.x,body.y);c.rotate(angle);
    c.fillStyle='#60f7d127';c.beginPath();c.moveTo(0,0);c.arc(0,0,timing.range,-gap,gap);c.fill();
    c.strokeStyle='#8dffdb';c.lineWidth=2;
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(28*Math.cos(gap),sign*28*Math.sin(gap));
      c.lineTo(timing.range*Math.cos(gap),sign*timing.range*Math.sin(gap));c.stroke();
    }
    if(boss.action!=='ringIn')for(const x of [54,76,98]){
      c.beginPath();c.moveTo(x-7,-6);c.lineTo(x,0);c.lineTo(x-7,6);c.stroke();
    }
    c.restore();
  }
  const polished=!!game.choreographedKit;
  const locked=toll||!!(guided&&(boss.escape||boss.escapeRoute))||boss.phase==='active'||boss.timer<=STRIP_SETTINGS.live.lock;
  const cue=polished?(locked?committed:intent):danger;
  if(liveBosses(game) && boss.phase!=='recover') {
    const live=STRIP_SETTINGS.live.boss,active=boss.phase==='active',elapsed=timing.active-boss.timer;
    const color=polished?cue:locked?'#ff5c5c':danger;
    c.save(); c.setLineDash(locked?[]:[6,4]);
    if(boss.action==='slam') {
      const target={x:boss.aimX,y:boss.aimY};
      const impact=active && elapsed+DT/2>=slamTravel(game,boss);
      const radius=timing.range+(guided?11:0);
      ellipse(c,target.x,target.y,radius,radius,color+(impact?'50':'21'));
      ring(c,target,radius,color,impact?5:2);
      if(fill!==undefined)paintWarningRadiusFill(c,target,radius,fill,locked);
      if(!active&&!polished) {
        c.strokeStyle=color; c.lineWidth=2;
        c.beginPath(); c.moveTo(body.x,body.y); c.lineTo(target.x,target.y); c.stroke();
      }
    } else if(boss.action==='quake') for(const [index,point] of quakeGeometry(boss,boss.angle).entries()) {
      const erupt=active && elapsed>=index*quakeInterval(game,boss) && elapsed<=index*quakeInterval(game,boss)+live.quake.eruption;
      c.save(); c.translate(point.x,point.y); c.rotate(boss.angle);
      c.fillStyle=color+(erupt?'a0':'25'); c.strokeStyle=color; c.lineWidth=2;
      const length=live.quake.length+(guided?22:0),width=live.quake.width+(guided?22:0);
      c.fillRect(-length/2,-width/2,length,width);
      c.strokeRect(-length/2,-width/2,length,width);
      if(fill!==undefined)paintWarningLaneFill(c,-length/2,-width/2,length,width,fill,locked);
      c.restore();
    }
    else if(boss.action==='ringIn') {
      const radius=active?Math.max(1,timing.range*boss.timer/timing.active):timing.range;
      if(game.keeperToll&&boss.id==='keeper'&&!boss.variant&&radius>42){
        // This is the separate closing ring, never a reversal of Toll.
        c.save();c.translate(boss.x,boss.y);c.rotate(boss.angle);c.strokeStyle=color;c.lineWidth=2;
        for(let i=1;i<8;i++){
          c.rotate(Math.PI/4);
          if(Math.min(i,8-i)*Math.PI/4<=PULSE_GAP)continue;
          const edge=radius+(active?PULSE_BAND:0);
          c.beginPath();c.moveTo(edge+13,-6);c.lineTo(edge+5,0);c.lineTo(edge+13,6);c.stroke();
        }
        c.restore();
      }
      arc(c,boss,radius,boss.angle+PULSE_GAP,boss.angle+Math.PI*2-PULSE_GAP,color,active?PULSE_BAND*2:2);
      if(fill!==undefined)paintWarningBandFill(c,boss,radius,boss.angle+PULSE_GAP,boss.angle+Math.PI*2-PULSE_GAP,fill,locked);
    } else if(boss.action==='spit' && !active) {
      for(const target of spitGeometry(boss,{x:boss.aimX,y:boss.aimY})) {
        ring(c,target,live.spit.radius,color);
        if(fill!==undefined)paintWarningRadiusFill(c,target,live.spit.radius,fill,locked);
      }
    } else if(boss.action==='riptide') {
      ring(c,boss,timing.range,color,active?4:2);
      if(fill!==undefined)paintWarningRadiusFill(c,boss,timing.range,fill,locked);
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
        lane(c,game,body,Math.atan2(target.y-body.y,target.x-body.x),950,6,color,locked,polished,fill);
      }
    } else if(boss.action==='chord' && body===boss.bodies.find(body=>body.hp>0)) {
      c.strokeStyle=color; c.lineWidth=active?live.chord.width:2;
      for(const [from,to] of chordGeometry(boss.bodies.filter(body=>body.hp>0))) {
        if(!active) { c.strokeStyle=color+'35'; c.lineWidth=live.chord.width; c.beginPath(); c.moveTo(from.x,from.y); c.lineTo(to.x,to.y); c.stroke(); }
        c.strokeStyle=color; c.lineWidth=active?live.chord.width:2; c.beginPath(); c.moveTo(from.x,from.y); c.lineTo(to.x,to.y); c.stroke();
        if(fill!==undefined) {
          c.save(); c.translate(from.x,from.y); c.rotate(Math.atan2(to.y-from.y,to.x-from.x));
          paintWarningLaneFill(c,0,-live.chord.width/2,Math.hypot(to.x-from.x,to.y-from.y),live.chord.width,fill,locked);c.restore();
        }
      }
    }
    c.restore();
  }
  if(boss.action==='pulse' || boss.action==='toll') {
    if(boss.phase==='telegraph') {
      c.setLineDash(polished&&locked?[]:[9,5]);
      arc(c,body,timing.range,start,end,cue,2);
      if(fill!==undefined)paintWarningBandFill(c,body,timing.range,start,end,fill,locked);
      c.setLineDash([]);
      if(!polished) ring(c,body,26,danger);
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
  } else if(boss.phase==='telegraph'||(guided&&boss.phase==='active'&&boss.action==='sweep')) {
    if(boss.action==='charge' && (body===boss || (body.x===boss.x && body.y===boss.y)))
      lane(c,game,body,angle,timing.speed*timing.active,CHARGE_RADIUS*2,cue,polished&&locked,polished,fill);
    if(boss.action==='volley') for(const offset of VOLLEY_SPREAD) lane(c,game,body,angle+offset,950,3,cue,polished&&locked,polished,fill);
    if(boss.action==='sweep') {
      const from=angle-Math.PI/3, to=angle+Math.PI/3;
      c.fillStyle=amber+'40'; c.beginPath(); c.moveTo(body.x,body.y); c.arc(body.x,body.y,timing.range,from,to); c.fill();
      arc(c,body,timing.range,from,to,amber,3);
      if(fill!==undefined)paintWarningRadiusFill(c,body,timing.range,fill,locked,from,to);
    }
  }
  if(!brisk&&guided&&boss.escapeRoute&&!boss.repulse)keeperEscapeCue(c,boss.escapeRoute);
  if(!brisk&&guided&&boss.escape&&!boss.repulse&&boss.phase!=='recover')escapePad(c,boss.escape);
}
export function nearbyRack(game:Game) {
  return game.room==='landing' ? RACKS.find(r=>Math.hypot(r.x-game.player.x,r.y-game.player.y)<56) : undefined;
}

export function rewardName(reward:Reward) {
  if(reward.type==='perk') return PERKS[reward.perk].name;
  if(reward.type==='item') return ITEMS[reward.item].name;
  return 'Max health';
}

function pushFx(fx:Fx[],game:Game,events:GameEvent[],tick:number,echo=false,playerScale=1,previewMuzzle?:Point) {
  for(const ev of events) {
    if(echo&&(ev.type==='wave'||ev.type==='shot'))
      fx.push({kind:'echo',x:ev.x,y:ev.y,tick,duration:Math.round(STRIP_SETTINGS.quirks.echoRingSeconds/DT),color:'#acd9ee'});
    if(ev.type==='death' && ev.tag) {
      const scale=ev.tag in BOSS_NAMES ? 3 : 2;
      fx.push({kind:'dissolve',sprite:ev.tag as SpriteId,variant:ev.tag===game.boss?.id?game.boss.variant:undefined,x:ev.x,y:ev.y,tick,duration:60,color:'',scale,angle:Math.atan2(game.player.y-ev.y,game.player.x-ev.x)});
    }
    if(ev.type==='menderHeal' && ev.fromX!==undefined && ev.fromY!==undefined)
      fx.push({kind:'mend',x:ev.x,y:ev.y,source:{x:ev.fromX,y:ev.fromY},tick,duration:40,color:mint});
    if(ev.type==='reflect') fx.push({kind:'reflect',x:ev.x,y:ev.y,tick,duration:18,color:mint});
    if(game.relicKit&&(ev.type==='forgeLatch'||ev.type==='forgeRecall'||ev.type==='forgeLine'))
      fx.push({kind:'forgeCue',x:ev.x,y:ev.y,tick,duration:25,color:amber,row:ev.tag});
    const bodyY=ev.tag && ev.tag in BOSS_NAMES ? FX_SCALE.bossBodyY : FX_SCALE.bodyY;
    if(ev.type==='hit') fx.push({kind:'hit',x:ev.x,y:ev.y+bodyY,tick,duration:20,color:danger});
    if(ev.type==='playerHit') {
      fx.push({kind:'playerHit',x:ev.x,y:ev.y+bodyY,tick,duration:20,color:danger});
      playerHits.set(game,{tick,time:performance.now()});
    }
    if(ev.type==='discThrow' && game.hookDiskKit && game.hookDisc) {
      const a=game.player.angle, hand=playerHand('attack_chakram',ATTACK_CLIPS.chakram.strike,steady(game.player,a));
      const direction=hand.angle??a, reach=11;
      diskPalms.set(game,{tick:game.hookDisc.releaseTick,at:{
        x:game.player.x+(hand.x+reach*Math.cos(direction))*playerScale,
        y:game.player.y+playerArtY(hand.y+reach*Math.sin(direction),playerScale),
      }});
    }
    if(ev.type==='discBank' && game.hookDiskKit)
      fx.push({kind:'discBank',x:ev.x,y:ev.y-7,tick,duration:20,color:amber,angle:game.hookDisc?.angle??0});
    if(ev.type==='discCatch') {
      const from=game.hookDiskKit&&ev.x===game.player.x&&ev.y===game.player.y ? lastDisk.get(game)??ev : ev;
      const angle=Math.atan2(from.y-game.player.y,from.x-game.player.x);
      discCatches.set(game,{tick,angle});
      if(game.hookDiskKit) {
        const hand=playerHand('catch_chakram',0,angle);
        fx.push({kind:'discCatch',x:game.player.x+hand.x*playerScale,y:game.player.y+playerArtY(hand.y,playerScale),
          tick,duration:13,color:mint,angle});
      }
    }
    if(ev.type==='shot' && ev.tag==='player') {
      const row=game.player.build?.weapon, a=game.player.angle;
      if(game.choreographedKit && playerShots.get(game)?.tick===tick) continue;
      playerShots.set(game,{tick,time:performance.now(),weapon:row,angle:a});
      if(game.hookDiskKit&&row==='chakram'||game.relicKit&&(game.player.build?.forgeForm==='wallringer'||game.player.build?.forgeForm==='pendulum')) continue;
      if(game.choreographedKit && row) {
        const hand=playerHand('attack_'+row,ATTACK_CLIPS[row].strike,steady(game.player,a));
        // The pipe and pike emit at their tip. A thrown prop leaves the glove itself.
        const distance=row==='reed'?23:row==='lance'?24:row==='fan'?14:row==='chakram'?11:6;
        let direction=hand.angle??a; const thrown=row==='echo'||row==='mortar'||row==='chakram';
        let reach=distance;
        if(row==='echo') { // leave from the baked bell, not the glove
          const [bx,by]=slingBell(slingDirection(direction));
          direction=Math.atan2(by,bx); reach=Math.hypot(bx,by);
        }
        fx.push({kind:'muzzle',row,tick,duration:thrown?9:15,color:MUZZLE[row],scale:thrown?.25:row==='fan'?.33:undefined,
          x:previewMuzzle?.x??game.player.x+(hand.x+reach*Math.cos(direction))*playerScale,
          y:previewMuzzle?.y??game.player.y+playerArtY(hand.y+reach*Math.sin(direction),playerScale),angle:a});
        continue;
      }
      const fireRow=row&&spriteSheet('player')?.frames['fire_'+row]?'fire_'+row:'fire';
      const hand=playerHand(fireRow,Math.floor(struck(row,0)*12),steady(game.player,a)),grip=PLAYER_WEAPON_GRIPS[row??'echo'];
      const muzzleX=(row==='reed'?46:row==='lance'?47:42)-grip[0],muzzleY=25-grip[1];
      const facing=Math.cos(a)<0?-1:1;
      fx.push({kind:'muzzle',row:row??'echo',tick,duration:15,color:row?MUZZLE[row]:danger,
        x:game.player.x+hand.x+.65*(muzzleX*Math.cos(a)-muzzleY*facing*Math.sin(a)),
        y:game.player.y+hand.y+.65*(muzzleX*Math.sin(a)+muzzleY*facing*Math.cos(a)),
        angle:a});
    }
  }
}

interface VisualState { gates:Map<number,GateVisual>; used:Map<number,boolean>; boss:Game['boss']; bossTick:number }
function visualState():VisualState { return {gates:new Map(),used:new Map(),boss:null,bossTick:-120}; }
function gateTransition(state:VisualState,fx:Fx[],index:number,open:boolean,tick:number,x:number,y:number,stage:boolean,listener:Point,descentToll=false) {
  const previous=state.gates.get(index), next=observeGate(previous,open,tick);
  if(next===previous) return;
  state.gates.set(index,next);
  if(previous&&!previous.open&&open) {
    if(!stage) fx.push({kind:'gate',x,y,tick,duration:25,color:amber});
    else if(Math.hypot(x-listener.x,y-listener.y)<470) playChipCue(descentToll?'descentBell':'gateUnlock');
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
    drawSprite(c,'boss-portrait-'+(game.boss.variant??game.boss.id),'portrait',0,motion?64-128*(1-clamp(age/18)):64,142,{alpha:clamp((120-age)/18)});
}
function gateFrame(state:GateVisual|undefined,tick:number,open:boolean) {
  if(!state) return open?3:0;
  const frame=Math.min(3,Math.floor(Math.max(0,tick-state.tick)/5));
  return open?frame:3-frame;
}

function projectile(c:Ink,s:Projectile,time:number,motion:boolean,pixels=false,target=true,game?:Game,playerScale=1) {
  const row=s.owner==='player'?PROJECTILE_ROWS[s.source as Weapon]:s.motion==='lob'?'enemyLob':s.source==='caster'?'casterBolt':'enemyBolt';
  const lob=s.motion==='lob', k=lob?(s.t??0)/(s.flight??0.6):0, lift=lob?4*30*k*(1-k):0;
  const thrown=s.owner==='player'&&game?.choreographedKit&&
    (s.source==='echo'||s.source==='mortar'||s.source==='chakram') ? s.source : undefined;
  if(pixels&&!lob&&!thrown) pixelArt(c,s.motion==='boomerang'?'energyDisc':'bulletTracer',s.x,s.y,time,
    s.motion==='boomerang'?0.4:0.22,s.owner==='enemy'?FX_PALETTE.danger:FX_PALETTE.mint,Math.atan2(s.vy,s.vx),{length:60});
  if(lob) ellipse(c,Math.round(s.x),Math.round(s.y),6,2,'#10203080');
  const forge=game?.relicKit?s.forgePhase:undefined;
  const grounded=forge==='hung'||forge==='staged';
  if(forge) paintForgeMooring(c,s,forge);
  let drawX=s.x,drawY=s.y-lift,bellDir=0;
  if(thrown==='echo' && game) {
    const release=playerShots.get(game), age=Math.max(0,RENEWED_WEAPONS.echo.life-s.life);
    bellDir=slingDirection(Math.atan2(s.vy,s.vx));
    if(release?.weapon==='echo' && !grounded && !s.bounced && age<.1) {
      // Visually launch at the sling tip, then ease onto the collision path from the player centre.
      const hand=playerHand('attack_echo',ATTACK_CLIPS.echo.strike,steady(game.player,release.angle));
      const [bx,by]=slingBell(slingDirection(hand.angle??release.angle));
      const offset=1-clamp((age-DT)/(.1-DT));
      drawX+=((hand.x+bx)*playerScale-s.vx*DT)*offset;
      drawY+=(playerArtY(hand.y+by,playerScale)-s.vy*DT)*offset;
    }
    if(forge==='hung') bellDir=2;
    else if(motion && age>=.1) bellDir=(bellDir+Math.floor((age-.1)*20))%8;
  }
  c.save(); c.translate(Math.round(drawX),Math.round(drawY));
  const mods=game?.player.build?.weapon===thrown ? game?.player.build?.mods : undefined;
  const newFlight=s.owner==='player'&&!grounded
    && (s.source!=='lance'||s.motion==='pierce')
    && paintArt10Flight(c,s.source,Math.atan2(s.vy,s.vx),time,motion);
  if(!newFlight&&thrown!=='echo'&&!grounded) c.rotate(thrown||lob ? motion ? time*(thrown==='chakram'?19:8) : 0 : Math.atan2(s.vy,s.vx));
  const tick=motion?Math.round(time*SPRITE_TICK_RATE):0;
  const opts=row==='reedBolt'?{scale:0.8}:undefined;
  let packed:boolean;
  if(newFlight) packed=true;
  else if(thrown==='echo') {
    // The bell tumbles through its baked headings instead of rotating its pixels.
    const [bx,by]=slingBell(bellDir);
    drawRenewedWeapon(c,thrown,-bx,-by,1,mods,bellDir,'bell');
    packed=true;
  } else if(thrown) {
    drawRenewedWeapon(c,thrown,-7,0,thrown==='chakram'?.65:.56,mods);
    packed=true;
  } else packed=row==='brineLance'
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
/** Draw a breach, airborne silhouette and grounded landing from the existing entry ticks. */
function enteringEnemy(c:Ink,e:Enemy,settings:RenderSettings,recoil:Point,pixels=false,shadow=true,fieldInterface=false) {
  const {tick,side}=e.entry!;
  const m=enemyEntryPose(e.kind,side,tick,e.x,WIDTH,settings.motion);
  const dir=m.right?-1:1, scale=isHunter(e.affix)?2.5:2;
  if(m.stage==='land') {
    if(shadow) ellipse(c,e.x,e.y+10,15,5,'#101a24b0');
    if(pixels) pixelArt(c,'groundSlam',e.x,e.y+8,m.land*0.65,0.39,FX_PALETTE.gold);
    else entryDust(c,e.x,e.y+8,m.land,settings.motion);
    c.save(); c.translate(recoil.x,recoil.y);
    sprite(c,e.kind,'land',animationFrame('land',m.land,settings.motion),e.x,e.y,scale,e.hitFlash>0&&settings.flash?'hurt':false,m.right,tick,m.facing,settings.motion?m.land:0);
    c.restore();
    return true;
  }
  entryPad(c,e.x,e.y+10);
  if(m.stage==='warn') {
    // The bank bulges where the body is about to break through; the pad stays visible.
    const swell=5+11*m.warning;
    ellipse(c,m.origin,e.y+5,swell,3+m.warning*2,'#203c448e');
    c.save(); c.globalAlpha*=.38+m.warning*.33;
    entrySplash(c,m.origin,e.y,.26*m.warning,dir,settings.motion);
    c.restore();
    return false;
  }

  const shadowX=m.right ? Math.min(WIDTH-STRIP_BANK_X,m.x) : Math.max(STRIP_BANK_X,m.x);
  if(shadow) ellipse(c,shadowX,e.y+10,Math.max(6,15-m.lift*.107),Math.max(2,5-m.lift*.052),'#101a24a0');
  if(m.flight<.48) {
    const fan=m.flight/.48;
    if(pixels) pixelArt(c,'splash',m.origin,e.y+7,.28+fan*.6,.53,FX_PALETTE.mint);
    entrySplash(c,m.origin,e.y,.29+fan*.68,dir,settings.motion);
  }
  if(settings.motion) {
    // Droplets inherit the launched trajectory, then fall away from the body.
    c.save();
    for(let i=1;i<=5;i++) {
      const behind=m.flight-i*.042;
      if(behind<=0) continue;
      const lag=enemyEntryPose(e.kind,side,tick-i*.042*STRIP_SETTINGS.entry.hopTicks,e.x,WIDTH,true);
      c.globalAlpha=(1-m.flight)*(.30+i*.065);
      c.fillStyle=i%2?'#c1ecdd':'#69b6a4';
      c.fillRect(Math.round(lag.x-dir*(5+i)),Math.round(e.y-lag.lift+6+i*i*.65),i>3?3:2,i>3?3:2);
    }
    c.restore();
  }
  sprite(c,e.kind,'hop',animationFrame('hop',m.pose,settings.motion),m.x,e.y-m.lift,scale,false,m.right,tick,m.facing,m.pose);
  if(isHunter(e.affix)) {
    const hunter=HUNTERS[e.affix];
    ring(c,{x:m.x,y:e.y-m.lift},22,hunter.color,3);
    if(!fieldInterface) label(c,m.x,e.y-m.lift-64,hunter.name,true);
  }
  return false;
}

/** Untinted contact shadows: a soft penumbra at collision width plus a tight dark core under the feet.
 * Low creatures get a flatter, darker core; tall bodies a wider, softer spread. */
function contactShadow(c:Ink,x:number,y:number,radius:number,tall:boolean) {
  ellipse(c,x,y,radius+(tall?4:1),tall?7:4,'#00000040');
  ellipse(c,x,y+(tall?1:0),Math.max(5,radius*(tall?0.62:0.8)),tall?4:3,tall?'#00000059':'#0000006b');
}
function cisternActorShadows(c:Ink,game:Game,rooms:CisternRoom[]) {
  c.save(); c.beginPath();
  for(const room of rooms) c.rect(0,room.top,WIDTH,room.h);
  c.clip();
  const boss=game.boss;
  if(boss&&boss.hp>0) for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss])
    contactShadow(c,body.x,body.y+14,22,true);
  for(const enemy of game.enemies) {
    let x=enemy.x;
    if(enemy.entry) {
      const m=enemyEntryPose(enemy.kind,enemy.entry.side,enemy.entry.tick,enemy.x,WIDTH,true);
      if(m.stage==='warn') continue;
      x=Math.max(STRIP_BANK_X,Math.min(WIDTH-STRIP_BANK_X,m.x));
      if(m.stage==='flight') {
        ellipse(c,x,enemy.y+10,Math.max(6,15-m.lift*.107),Math.max(2,5-m.lift*.052),'#101a24a0');
        continue;
      }
    }
    const radius=ENEMIES[enemy.kind].radius;
    contactShadow(c,x,enemy.y+10,radius,TALL_ENEMIES.has(enemy.kind));
  }
  contactShadow(c,game.player.x,game.player.y+10,PLAYER_RADIUS,true);
  c.restore();
}
const TALL_ENEMIES=new Set<Enemy['kind']>(['warden','caster','acolyte','diver','netWeaver','mender']);

/** World-space entities shared by rooms and the strip. */
type StageTheme=Parameters<typeof traceDressedCover>[2];
interface RoomDepth { cover:Array<Rect & { art?:{foot:Rect;theme:StageTheme} }>; gates:Array<{gate:Rect;frame:number}> }

// Trace the stone in the 64Ã—48 gate cell. The dark fill in the open frame is opaque art.
function traceGateArch(path:Path2D,gate:Rect) {
  const originY=gate.y+gate.h-66;
  const outline=[[2,46],[2,17],[6,11],[12,5],[21,0],[42,0],[51,4],[57,9],[61,16],[61,46],
    [54,46],[54,17],[51,13],[47,9],[39,6],[25,6],[17,9],[13,13],[10,18],[10,46]];
  path.moveTo(gate.x+outline[0][0]*1.5,originY+outline[0][1]*1.5);
  for(const [x,y] of outline.slice(1)) path.lineTo(gate.x+x*1.5,originY+y*1.5);
  path.closePath();
}

function kickBody(c:Ink,at:Point,recoil:Point,live:boolean) {
  c.translate(recoil.x,recoil.y);
  if(!live || (!recoil.x && !recoil.y)) return;
  const {shear,squash}=hurtPose(recoil);
  // Layer the flinch over the current pose so the active attack tell stays readable.
  c.translate(at.x,at.y+10);
  c.transform(1,0,shear,squash,0,0);
  c.translate(-at.x,-at.y-10);
}

function clipBodyDepth(c:Ink,at:Point,depth:RoomDepth|undefined) {
  if(!depth) return;
  const bodyArea=()=>{
    const visible=new Path2D();
    visible.rect(at.x-160,at.y-160,320,320);
    return visible;
  };
  const feet=at.y+10;
  for(const wall of depth.cover) if(feet<=wall.y+wall.h && feet>=wall.y-24 && at.x>=wall.x-48 && at.x<=wall.x+wall.w+48) {
    const visible=bodyArea();
    if(wall.art) traceDressedCover(visible,wall.art.foot,wall.art.theme);
    else visible.rect(wall.x,wall.y,wall.w,wall.h);
    c.clip(visible,'evenodd');
  }
  for(const {gate,frame} of depth.gates) if(feet<=gate.y+gate.h && feet>=gate.y-70 && at.x>=gate.x-48 && at.x<=gate.x+gate.w+48) {
    const visible=bodyArea();
    traceGateArch(visible,gate);
    c.clip(visible,'evenodd');
    if(frame<3) {
      const grille=bodyArea();
      const tip=gate.y+gate.h-[0,13,27][frame];
      grille.rect(gate.x+15,gate.y+gate.h-49,gate.w-30,tip-(gate.y+gate.h-49));
      c.clip(grille,'evenodd');
    }
  }
}

interface FootWarning { at:Point; x:number; y:number; width:number; bottom:number; progress:number; locked:boolean; support?:boolean; boss?:boolean }
function actors(c:Ink,game:Game,settings:RenderSettings,at:Point,fx:Fx[],renderTick:number,juice:ReturnType<typeof createJuice>,poseTime=game.time,pixels=false,pass:'all'|'bodies'|'emissive'|'telegraphs'|'projectiles'='all',cisternRooms:CisternRoom[]=[],depth?:RoomDepth,playerScale=1,fieldInterface=false,bodyLight?:(point:Point)=>BodyLight|undefined,footWarnings?:FootWarning[],paintPlayer?:PaintPlayer,previewDeaths=false) {
  const tick=settings.motion?Math.round(poseTime*SPRITE_TICK_RATE):0;
  const cisternBody=(y:number)=>pass==='bodies'&&cisternRooms.some(room=>y>=room.top&&y<room.top+room.h);
  const drawHook=()=>{
    const disc=game.hookDiskKit?game.hookDisc:undefined;
    if(!disc) return;
    const release=diskPalms.get(game), palm=release?.tick===disc.releaseTick?release.at:undefined;
    lastDisk.set(game,{x:disc.x,y:disc.y});
    const forge=game.relicKit?disc.forgePhase:undefined;
    const motion=settings.motion&&!reduceMotion();
    if(forge&&!(forge==='orbit'&&!motion))
      paintForgeMooring(c,disc,forge,{x:disc.prevX,y:disc.prevY});
    paintHookDisk(c,disc,game.tick,motion&&forge!=='pinned',palm,game.player.build?.mods??[]);
  };
  if(pass==='projectiles') {
    for(const s of game.projectiles) projectile(c,s,game.time,settings.motion,pixels,false,game,playerScale);
    drawHook();
    return;
  }
  const bodies=pass==='all'||pass==='bodies',cues=pass==='all'||pass==='telegraphs',emission=pass==='all'||pass==='emissive';
  if(cues) {
  if(pass==='telegraphs') for(const shot of game.projectiles) if(shot.motion==='lob'&&shot.tx!==undefined&&shot.ty!==undefined)
    ring(c,{x:shot.tx,y:shot.ty},shot.radius??24,shot.owner==='enemy'?danger:amber,2);
  for(const zone of game.zones) {
    if(zone.sluiceCurrent||zone.siltBerm)continue;
    const color=zone.owner==='enemy'?danger:zone.armIn>0?amber:mint;
    if(zone.pendingCast&&game.warningCleanup) {
      const owner=game.enemies.find(e=>e.id===zone.ownerId&&e.hp>0&&e.phase==='telegraph');
      if(owner) {
        ring(c,zone,zone.r,owner.lock!==undefined&&owner.lock<=0?committed:intent);
        paintWarningRadiusFill(c,zone,zone.r,enemyWarningProgress(owner,settings),(owner.lock??1)<=0);
      }
      continue;
    }
    if(zone.w && zone.h) {
      c.save(); c.translate(zone.x,zone.y); c.rotate(zone.angle??0);
      c.fillStyle=color+'25'; c.fillRect(-zone.w/2,-zone.h/2,zone.w,zone.h);
      c.strokeStyle=color; c.lineWidth=1; c.strokeRect(-zone.w/2,-zone.h/2,zone.w,zone.h);
      c.restore();
    } else {
      ring(c,zone,zone.r,color+'82',zone.kind==='aura'?1:2);
    }
  }
  for(const e of game.enemies) if(!game.choreographedKit&&e.hp>0&&(e.phase==='telegraph' || (e.hunter?.windup ?? 0)>0)) {
    enemyTelegraph(c,game,e,settings);
    // Red brackets mean the aim has stopped tracking: this attack is committed. Player releases stay mint and gold.
    if(game.liveKit && e.phase==='telegraph' && (e.lock!==undefined ? e.lock<=0 : e.timer<=0.2)) commitMark(c,e,ENEMIES[e.kind].radius+7);
    if(pass==='telegraphs') warning(c,e,-25,clamp(1-e.timer/Math.max(MIN_TELEGRAPH,ENEMIES[e.kind].telegraph*scaleFor(game.depth).telegraph)));
  }
  }
  if(emission&&pixels&&!game.choreographedKit) for(const e of game.enemies) if(e.hp>0&&(e.phase==='telegraph'||(e.hunter?.windup??0)>0))
    pixelArt(c,'spellCharge',e.x-9,e.y-4,poseTime,0.3,FX_PALETTE.danger);
  const boss=game.boss;
  if(boss && boss.hp>0) {
    const timing=liveBossTiming(game,boss);
    const progress=progressOf(boss,boss.phase+boss.action,boss.timer);
    const pose:SpriteState=boss.feet?.walking?'walk':boss.action==='hold' && boss.phase!=='telegraph' ? boss.phase==='active'?'walk':'idle' : boss.phase;
    const phase=boss.feet?.walking ? (boss.feet.ticks*DT*1.1*bossPace(boss))%1 :
      pose==='walk' || pose==='idle' ? (game.time*(pose==='walk'?1.1:.6))%1 : progress;
    const frame=animationFrame(pose,phase,settings.motion);
    const flip=Math.cos(boss.angle)<0;
    const bodies=boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss];
    const pressure=boss.repulse;
    const animates=settings.motion&&!reduceMotion();
    if(cues&&pressure) paintRepulseGround(c,pressure,BOSS_REPULSE_RADIUS,game.tick,animates,briskKeeper(game,boss));
    if(!pressure&&(cues||emission)) for(const body of bodies) {
      if(emission&&pixels&&!game.choreographedKit&&boss.phase==='telegraph') pixelArt(c,'spellCharge',body.x-15,body.y,poseTime,0.5,FX_PALETTE.danger);
      if(emission&&pixels&&boss.phase==='active') {
        const age=timing.active-boss.timer;
        if(boss.action==='riptide'||boss.action==='flood') pixelArt(c,'whirlpool',body.x,body.y,age,0.6,FX_PALETTE.mint);
        else if(boss.action==='quake') for(const [index,point] of quakeGeometry(boss,boss.angle).entries()) {
          const segmentAge=briskKeeper(game,boss)?age-index*quakeInterval(game,boss):age;
          if(segmentAge>=0)pixelArt(c,'groundSlam',point.x,point.y,segmentAge,0.45,FX_PALETTE.gold);
        }
        else if(boss.action==='slam'&&age>=slamTravel(game,boss)) pixelArt(c,'groundSlam',boss.aimX,boss.aimY,age-slamTravel(game,boss),0.38,FX_PALETTE.gold);
        else if(boss.action==='charge'||boss.action==='chord') pixelArt(c,'thrust',body.x,body.y,age,0.45,FX_PALETTE.danger,boss.angle);
        else if(!briskKeeper(game,boss)&&(boss.action==='pulse'||boss.action==='ringIn'||boss.action==='toll')) pixelArt(c,'ripples',body.x,body.y,age,0.65,FX_PALETTE.gold);
        else if(boss.action==='canon'||boss.action==='volley'||boss.action==='spit') pixelArt(c,'muzzleShotgun',body.x,body.y,age,0.5,FX_PALETTE.danger,boss.angle,{height:0});
      }
      if(cues&&!game.choreographedKit) bossCue(c,game,boss,body,timing);
      if(pass==='telegraphs'&&boss.phase==='telegraph'&&!game.choreographedKit) warning(c,body,-29,progress);
    }
    const recoil=settings.motion?juice.recoilFor(boss.id):{x:0,y:0};
    if(pass==='all'||pass==='bodies') for(const body of bodies) {
      c.save(); clipBodyDepth(c,body,depth);
      if(!cisternBody(body.y)) ellipse(c,body.x,body.y+14,25,8,'#101722b0');
      const bracing=pressure&&(boss.id!=='choir'||body===boss.bodies[pressure.body??-1]);
      if(!bracing) kickBody(c,body,recoil,!!game.liveKit);
      // Decide once from the existing attack number; all bodies and phases agree.
      const sheet=boss.variant??boss.id;
      const ranged=boss.variant==='floodSmith'&&(boss.action==='volley'||boss.action==='spit');
      const altRow=installedAttackRow(sheet,pose,alternateBossRow(sheet,boss.action,boss.decisions,pose,!!game.choreographedKit));
      const row=ranged ? pose==='telegraph'?'aim':pose==='active'?'shoot':undefined : altRow;
      const hurt=(boss.hitFlash>0||holdFlash)&&settings.flash ? (game.liveKit?'hurt':true) : false;
      setSpriteLight(c,bodyLight?.(body));
      const warn=!!footWarnings&&(bracing?pressure?.phase==='brace':!pressure&&boss.phase==='telegraph');
      let footprint:ReturnType<typeof sprite>;
      if(bracing&&pressure) {
        const stance=pressure.phase==='brace'?'telegraph':pressure.phase==='release'?'active':'recover';
        const authored=REPULSE_ROWS[pressure.phase];
        const burstRow=spriteSheet(sheet)?.frames[authored] ? authored : stance;
        const beat=repulseSpritePhase(pressure,game.tick,animates);
        footprint=sprite(c,boss.id,stance,animationFrame(stance,beat,true),body.x,body.y,3,hurt,Math.cos(pressure.angle)<0,tick,pressure.angle,beat,boss.variant,burstRow,warn);
      } else footprint=sprite(c,boss.id,pose,frame,body.x,body.y,3,hurt,flip,tick,steady(boss,boss.angle),settings.motion?pose==='walk'||pose==='idle'?phase:holds(phase):0,boss.variant,row,warn);
      if(footprint) {
        const kick=bracing?{x:0,y:0}:recoil;
        const beat=bracing&&pressure?repulseProgress(pressure,game.tick):progress;
        footWarnings?.push({at:body,x:body.x+kick.x,y:body.y+kick.y,width:footprint.width,bottom:footprint.bottom+kick.y,
          progress:warningBarFill(1-beat,1,animates),locked:bracing?beat>=.8:boss.timer<=STRIP_SETTINGS.live.lock,boss:true});
      }
      setSpriteLight(c);
      c.restore();
      if(!pressure&&pass==='all'&&boss.phase==='telegraph'&&!game.choreographedKit) warning(c,body,-29,progress);
    }
    if(!pressure&&emission&&boss.action==='shield' && boss.phase!=='recover') arc(c,boss,28,boss.angle-1,boss.angle+1,amber,4);
  }
  if(bodies) {
  for(const e of game.enemies) {
    const recoil=settings.motion?juice.recoilFor(e.id):{x:0,y:0};
    if(e.entry){
      setSpriteLight(c,bodyLight?.(e));
      const landed=enteringEnemy(c,e,settings,recoil,pixels,!cisternBody(e.y),fieldInterface);
      setSpriteLight(c); if(!landed) continue;
    }
    const spec=ENEMIES[e.kind], scale=scaleFor(game.depth);
    const state:SpriteState = e.phase==='idle'||e.phase==='reveal'||e.phase==='submerged'
      ? Math.hypot(e.vx,e.vy)>8?'walk':'idle' : e.phase;
    const cycle=game.time+e.id*0.031;
    const phase=state==='telegraph'||state==='active'||state==='recover'?progressOf(e,state,e.timer):(cycle*(state==='walk'?Math.max(.9,Math.min(2.2,spec.speed/70)):.8))%1;
    if(!e.entry) {
      c.save(); clipBodyDepth(c,e,depth);
      if(e.phase==='submerged') c.globalAlpha=0.38;
      else if(e.phase==='reveal') c.globalAlpha=0.72;
      if(!cisternBody(e.y)) ellipse(c,e.x,e.y+10,12,4,'#101a24a0');
      kickBody(c,e,recoil,!!game.liveKit);
      setSpriteLight(c,bodyLight?.(e));
      const hunterWinding=(e.hunter?.windup??0)>0;
      const warn=!!footWarnings&&e.hp>0&&(e.phase==='telegraph'||hunterWinding);
      const footprint=sprite(c,e.kind,state,animationFrame(state,phase,settings.motion),e.x,e.y,isHunter(e.affix)?2.5:2,(e.hitFlash>0||(holdFlash&&isHunter(e.affix)))&&settings.flash ? (game.liveKit?'hurt':true) : false,Math.cos(e.angle)<0,tick,steady(e,e.angle),settings.motion?state==='walk'||state==='idle'?phase:holds(phase):0, e.kind,
        e.kind==='mender' && e.action==='mend' ? state
          : e.kind==='mender' && (state==='telegraph'||state==='active'||state==='recover') ? state+'Alt'
          : installedAttackRow(e.kind,state,alternateEnemyRow(e.kind,e.id,state,!!game.choreographedKit)),warn);
      paintTenderCrest(c,e);
      paintChainFerryCrest(c,e,e.x,e.y,game.tick);
      paintMasonBadge(c,e);
      paintWickkeeper(c,game,e,!settings.motion||reduceMotion());
      if(footprint) footWarnings?.push({at:e,x:e.x+recoil.x,y:e.y+recoil.y,width:footprint.width,bottom:footprint.bottom+recoil.y,
        progress:enemyWarningProgress(e,settings),locked:!hunterWinding&&(e.lock??e.timer-.2)<=0,support:e.kind==='mender'&&e.action==='mend'});
      setSpriteLight(c); c.restore();
    }
    if(game.rosterRooms?.[e.homeChunk??-1]){
      const live=STRIP_SETTINGS.live;
      if(e.kind==='bellows'){
        // Front hits store charge, but close pressure can also start a tell.
        const count=live.bellows.charge;
        for(let i=0;i<count;i++){
          const a=e.angle-1.2+2.4*i/count;
          arc(c,e,24,a,a+2.4/count-.08,e.phase==='recover'?'#8fe3bf':
            e.phase==='telegraph'||i<(e.charge??0)?'#ffb74f':'#596478',e.phase==='recover'?2:4);
        }
      }else if(e.kind==='mirrorCrab'&&e.scratch>0&&e.phase==='telegraph'){
        arc(c,e,24,e.angle-1,e.angle+1,'#eca7ff',3);
        arc(c,e,29,e.angle-.65,e.angle+.65,'#eca7ff',2);
      }else if(e.kind==='shellDrake'&&(e.phase==='telegraph'||e.volley)){
        const left=e.volley?.left??live.shellDrake.lobs;
        for(let i=0;i<live.shellDrake.lobs;i++)
          ring(c,{x:e.x+(i-1)*10,y:e.y-28},3,i<left?'#ffd48a':'#55596a',3);
        if(e.volley){
          // Unlocked tracking reticle, never a false committed landing ring.
          arc(c,game.player,19,-Math.PI/2,Math.PI*2*(1-e.volley.timer/live.shellDrake.spacing)-Math.PI/2,'#ffd48a',2);
        }
      }
    }
    const shield=e.reinforcementScreen;
    if(shield?.blockTick!==undefined&&shield.leftTick===undefined){
      const a=shield.plantAngle!,half=Math.acos(.35);
      arc(c,e,25,a-half,a+half,'#102032',7);
      arc(c,e,25,a-half,a+half,settings.flash&&game.tick-shield.blockTick<6?'#ffffff':'#65f5ef',4);
    }
    if(e.affix) affixMark(c,e.x,e.y,e.affix);
    if(isHunter(e.affix)) {
      const hunter=HUNTERS[e.affix];
      ring(c,e,22,hunter.color,3);
      if(fieldInterface&&e.hunter&&e.hunter.opening>0) {
        const x=Math.round(e.x),y=Math.round(e.y-54);
        c.fillStyle='#10191f'; c.fillRect(x-10,y-4,20,8);
        c.fillStyle='#ffe4a1';
        c.fillRect(x-8,y-3,3,6); c.fillRect(x+5,y-3,3,6); c.fillRect(x-2,y-2,4,4);
      }
      if(!fieldInterface) label(c,e.x,e.y-64,hunter.name+(e.hunter && e.hunter.opening>0?' Â· OPEN':''),true);
    }
    if(e.phase==='reveal') ring(c,e,19,'#fff0c990',1);
    if(e.phase==='telegraph'&&pass==='all'&&!game.choreographedKit) warning(c,e,-25,clamp(phase));
    else if(e.hp<e.maxHp) {
      c.fillStyle='#181e2b'; c.fillRect(Math.round(e.x)-13,Math.round(e.y)-21,26,4);
      c.fillStyle=amber; c.fillRect(Math.round(e.x)-12,Math.round(e.y)-20,Math.round(24*e.hp/e.maxHp),2);
    }
  }
  const p=game.player, weapon=p.build?.weapon;
  const hookMode=weapon==='chakram'&&!!game.hookDiskKit;
  const forge=game.relicKit?p.build?.forgeForm:undefined;
  const bellAway=forge==='wallringer'&&game.projectiles.some(s=>s.forgeForm==='wallringer'&&s.life>0&&s.owner==='player');
  const potAway=forge==='coldKiln'&&game.projectiles.some(s=>s.forgeForm==='coldKiln'&&s.life>0&&s.owner==='player');
  const pendulum=forge==='pendulum'&&p.charge>0&&game.inputLatch.fire;
  const pendulumYaw=pendulum&&settings.motion&&!reduceMotion()?Math.sin(p.charge*10)*(p.build?.forgeTune==='longClapper'?.65:.48):0;
  const discOut=weapon==='chakram'&&(hookMode?!!game.hookDisc:game.projectiles.some(s=>s.owner==='player'&&s.source==='chakram'&&s.life>0));
  const shot=playerShots.get(game);
  const shotAge=shot && shot.weapon===weapon ?
    Math.max((renderTick-shot.tick)*DT,game.choreographedKit ? 0 : (performance.now()-shot.time)/1000) : Infinity;
  const timing=spriteSheet('player')?.seconds;
  const attack=game.choreographedKit && weapon ? ATTACK_CLIPS[weapon] : undefined;
  const catching=weapon==='chakram' && attack ? discCatches.get(game) : undefined;
  const catchAge=catching ? (renderTick-catching.tick)*DT : Infinity;
  const firing=p.shots>0 && (!hookMode||discOut) && shotAge<(attack?.recover??SHOT_SECONDS[weapon??'']??.28);
  const winding=attack && p.attackReleaseTick!==undefined;
  const catchActive=catching && catchAge<.24 && (!winding || catchAge<.067) && (!shot || catching.tick>=shot.tick);
  const aiming=attack && game.inputLatch.fire && (weapon==='reed'||weapon==='lance'||art14&&pendulum);
  const dodgeAngle=p.dodgeTime>0 ? Math.atan2(p.dodgeY,p.dodgeX) : undefined;
  const aimAngle=catchActive ? catching.angle : art14&&aiming ? p.angle : firing && !winding && attack && shot ? shot.angle : p.angle;
  const displayAngle=playerFacingAngle(p.vx,p.vy,aimAngle,game.inputLatch.fire||firing||!!winding||!!catchActive,dodgeAngle,facings.get(p));
  const hit=playerHits.get(game),hitAge=hit?Math.max((renderTick-hit.tick)*DT,(performance.now()-hit.time)/1000):Infinity;
  const pose:SpriteState = game.status==='dead' ? 'death' : p.dodgeTime>0 ? 'dodge' :
    firing || winding || aiming || catchActive ? 'fire' : Math.hypot(p.vx,p.vy)>8 ? 'walk' : hitAge<(timing?.hit??.36) ? 'hit' : 'idle';
  const sprintPose=!!game.liveKit && pose==='walk' && Math.hypot(p.vx,p.vy)>PLAYER_WALK_SPEED+1;
  if(pose!=='death') playerDeaths.delete(game);
  else if(!playerDeaths.has(game)) playerDeaths.set(game,{tick:renderTick,time:performance.now()});
  const death=playerDeaths.get(game);
  const playerPhase=pose==='death'?Math.max((renderTick-death!.tick)*DT,previewDeaths?0:(performance.now()-death!.time)/1000)/(timing?.death??.9):pose==='dodge'?1-p.dodgeTime/0.18:
    pose==='hit'?hitAge/(timing?.hit??.36):pose==='fire'?struck(weapon,shotAge/(SHOT_SECONDS[weapon??'']??.28)):
    sprintPose?(poseTime/.36)%1:
    pose==='walk'&&Math.cos(Math.atan2(p.vy,p.vx)-displayAngle)<0?1-(poseTime/.4)%1:(poseTime/(timing?.[pose]??(pose==='walk'?.4:1.2)))%1;
  const actionRow=pose==='fire' && attack && weapon ? catchActive ? 'catch_chakram' : 'attack_'+weapon : undefined;
  let actionFrame:number|undefined;
  if(actionRow && attack) {
    if(catchActive) actionFrame=Math.min(11,Math.floor(catchAge/.24*12));
    else if(art14&&pendulum) actionFrame=Math.round(3+2*Math.sin(p.charge*10));
    else if(winding) actionFrame=Math.floor(attack.strike*clamp(1-(p.attackReleaseTick!-game.tick)/attack.windup));
    else if(firing) actionFrame=attack.strike+Math.min(11-attack.strike,Math.floor(shotAge/attack.recover*(12-attack.strike)));
    else if(weapon==='reed') actionFrame=3+Math.floor((p.spin??0)*2);
    else if(weapon==='lance') actionFrame=Math.round(5*clamp(p.charge/pikeChargeSeconds(!!p.build?.mods?.includes('channelBeam'),true)));
    if(!settings.motion) actionFrame=catchActive ? 0 : firing && !winding ? attack.strike : Math.min(3,actionFrame??0);
  }
  const playerFrame=actionFrame??(settings.motion?Math.min(11,Math.floor(clamp(playerPhase)*12)):pose==='death'?11:pose==='dodge'?5:pose==='fire'?4:sprintPose?1:0);
  c.save(); clipBodyDepth(c,at,depth);
  if(!cisternBody(at.y)) ellipse(c,at.x,at.y+10,17,5,'#102030ac');
  ellipse(c,at.x,at.y+10,12,2,'#080e13b8');
  if(playerScale!==1) {
    c.translate(at.x,at.y+10); c.scale(playerScale,playerScale); c.translate(-at.x,-at.y-10);
  }
  const facing=art14&&pose==='fire'?aimAngle:steady(p,displayAngle);
  const flip=Math.cos(facing)<0;
  const locomotionRow=sprintPose?'sprint':pose;
  const row=actionRow&&spriteSheet('player')?.frames[actionRow] ? actionRow :
    pose==='fire'&&weapon&&spriteSheet('player')?.frames['fire_'+weapon]?'fire_'+weapon:
    spriteSheet('player')?.frames[locomotionRow]?locomotionRow:pose;
  const rigRow=actionRow??(discOut && pose!=='death' && pose!=='fire'?locomotionRow+'_empty':locomotionRow);
  const previewDeathRig=previewDeaths&&pose==='death'&&weapon&&hasArtPreviewSprite('player-'+weapon);
  const rig=weapon&&(previewDeathRig||(!bellAway&&!potAway&&!pendulum&&!(hookMode&&discOut&&pose==='death')&&(attack||(!game.liveKit&&game.renewedKit)||hasArtPreviewSprite('player-'+weapon))))?'player-'+weapon:undefined;
  setSpriteLight(c,bodyLight?.(at));
  const drawBody=()=>{
    if(!drawSprite(c,'player',row,playerFrame,at.x,at.y+10,{flip,rim:true,angle:facing}))
      sprite(c,'player',pose,animationFrame(pose,playerPhase,settings.motion),at.x,at.y,2,false,flip,playerFrame*5);
  };
  const charge=weapon&&game.choreographedKit ? weaponCharge({weapon,tick:game.tick,releaseTick:p.attackReleaseTick,charge:p.charge,spin:p.spin,
      held:game.inputLatch.fire,renewed:game.renewedKit,channelBeam:!!p.build?.mods?.includes('channelBeam'),
      active:game.status==='playing'&&p.dodgeTime<=0}) : undefined;
  const painted=paintPlayer?.(c,at.x,at.y+10,pose,discOut,actionFrame,aimAngle)
    || (!bellAway&&!potAway&&(!pendulum||art14)&&paintArt10Player(c,game,at.x,at.y+10,pose,discOut,actionFrame,aimAngle,!!catchActive,settings.motion&&!reduceMotion(),winding?Infinity:shotAge,
      pendulum?Math.min(1,p.charge/.75):charge?.progress));
  if(!painted&&rig) {
    const mod=p.build?.mods?.at(-1);
    const accent=mod&&weapon?modsFor(weapon,true).indexOf(mod):undefined;
    if(!drawSprite(c,rig,rigRow,playerFrame,at.x,at.y+10,{rim:true,angle:facing,accent}))
      drawBody();
  } else if(!painted) {
    const hand=playerHand(row,playerFrame,facing);
    const behind=hand.behind??(!!spriteSheet('player')?.dirs&&Math.sin(facing)<-.3);
    if(!behind) drawBody();
    const swing=weapon&&settings.motion&&shotAge<(SHOT_SECONDS[weapon]??.28)?weaponMotion(weapon,struck(weapon,shotAge/(SHOT_SECONDS[weapon]??.28))):undefined;
    if(weapon==='echo' && game.renewedKit && pose!=='death' && pose!=='dodge') {
      const angle=hand.angle??(displayAngle+(swing?.turn??0)*(Math.cos(facing)<0?-1:1)), push=swing?.push??0;
      drawRenewedWeapon(c,weapon,at.x+hand.x+push*Math.cos(angle),at.y+hand.y+(swing?.drop??0)+push*Math.sin(angle),1,p.build?.mods,
        slingDirection(angle+pendulumYaw),bellAway?'empty':'loaded');
    } else if(weapon && (!hookMode||!discOut) && !potAway && pose!=='death' && pose!=='dodge' && !swing?.hidden) {
      const grip=PLAYER_WEAPON_GRIPS[weapon];
      const weaponScale=.65,weaponSize=Math.round(48*weaponScale),weaponOrigin=Math.round(24*weaponScale);
      c.save(); c.translate(Math.round(at.x+hand.x),Math.round(at.y+hand.y)); c.translate(0,swing?.drop??0); c.rotate(hand.angle??(displayAngle+(swing?.turn??0)*(Math.cos(facing)<0?-1:1))); c.translate(swing?.push??0,0);
      if(Math.cos(facing)<0) c.scale(1,-1);
      if(game.renewedKit) drawRenewedWeapon(c,weapon,0,0,1,p.build?.mods);
      else drawSprite(c,'weapons','held',WEAPON_FRAMES[weapon],weaponOrigin-Math.round(grip[0]*weaponSize/48),
        weaponOrigin-Math.round(grip[1]*weaponSize/48),{scale:weaponScale});
      c.restore();
    }
    if(behind) drawBody();
  }
  setSpriteLight(c);
  if(charge&&!art14) drawWeaponCharge(c,at,p.angle,charge,game.time,settings.motion,pixels,settings.flash);
  c.restore();
  }
  if(!emission) return;
  if(pass==='all') {
    for(const s of game.projectiles) projectile(c,s,game.time,settings.motion,pixels,true,game,playerScale);
    drawHook();
  }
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
    if(previewDeaths&&f.kind==='dissolve'&&f.sprite) continue;
    if(age>=f.duration) { fx.splice(i,1); continue; }
    const phase=age/f.duration;
    if(f.kind==='mend' && f.source) {
      paintMendBurst(c,f.source,f,phase,settings.motion&&!reduceMotion());
      continue;
    }
    if(f.kind==='forgeCue') {
      const motion=settings.motion&&!reduceMotion();
      if(!paintFittingCue(c,f.x,f.y,age,motion,f.row)) paintForgeCue(c,f.x,f.y,age,motion);
      continue;
    }
    if(f.kind==='discBank'||f.kind==='discCatch') {
      paintDiskContact(c,f.x,f.y,age*DT,f.kind==='discBank'?'bank':'catch',f.angle??0,settings.motion&&!reduceMotion(),settings.flash);
      continue;
    }
    if(pixels) {
      if(f.kind==='dissolve'&&f.sprite) sprite(c,f.sprite,'death',animationFrame('death',phase,settings.motion),f.x,f.y,f.scale??2,false,false,age,f.angle,settings.motion?phase:1,f.variant);
      else if(f.kind==='muzzle') {
        const aim=f.angle??0,lance=f.row==='lance';
        // Thrust is drawn at the vendor actor's hand (9,-20), unlike the origin-based gun flashes.
        const x=f.x+(lance?-6*Math.cos(aim)-14*Math.sin(aim):0),y=f.y+(lance?-6*Math.sin(aim)+14*Math.cos(aim):0);
        pixelArt(c,f.row==='fan'?'muzzleShotgun':f.row==='reed'?'muzzleSmg':lance?'thrust':f.row==='chakram'?'energyDisc':'muzzlePistol',x,y,
          Math.min(age*DT,0.22),f.scale??(lance?0.35:0.45),f.row==='reed'||f.row==='chakram'?FX_PALETTE.mint:FX_PALETTE.gold,aim,{height:0,smoke:FX_PALETTE.smoke,brass:FX_PALETTE.gold});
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
function pedestals(c:Ink,origin:Point,offers:Reward[]|undefined,used:boolean,player:Point,time:number,
  spent?:{selected?:number;age:number;motion:boolean}) {
  SHRINE_POINTS.forEach((local,i)=>{
    const offer=offers?.[i];
    if(!offer) return;
    const x=origin.x+local.x,y=origin.y+local.y;
    const icon=offer.type==='perk'?offer.perk:offer.type==='item'?offer.item:'heart';
    const nearest=!used && Math.hypot(player.x-x,player.y-y)<SHRINE_REACH;
    const frame=used?0:Math.floor(time*6+i)%4;
    c.save();
    c.globalAlpha=used?0.52:1;
    c.fillStyle='#192c35'; c.fillRect(x-26,y-14,52,41);
    c.fillStyle='#617471'; c.fillRect(x-28,y-18,56,31);
    c.fillStyle='#2b4e4f'; c.fillRect(x-22,y-12,44,21);
    c.fillStyle=nearest?'#f4ce83':'#77b5a7'; c.fillRect(x-26,y+13,52,3);
    c.fillStyle='#314d55'; c.fillRect(x-24,y+19,48,4);
    if(spent) {
      c.restore();
      if(spent.selected!==undefined) drawShrineOffer(c,icon,x,y-9,i,spent.selected,spent.age,spent.motion);
      return;
    }
    for(let spark=0;spark<4;spark++) {
      const xx=x-25+spark*16, yy=y-10-((spark+frame)%4)*5;
      c.fillStyle=spark%2?mint:amber; c.fillRect(xx,yy,2,2);
    }
    // The approached offering rises; unselected offerings wait rather than competing for attention.
    if(nearest) animatedSprite(c,'pedestal-glow','pulse',Math.round(time*SPRITE_TICK_RATE),x,y+7,{scale:1.6});
    const lift=used ? -3 : nearest ? 7+[0,2,4,2][frame] : 0;
    glyph(c,icon,x,y-9-lift,nearest?1.23:1.05);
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
  if(near?.type==='shop') return 'E / Click Â· Talk to the shopkeeper';
  if(near?.type==='weapon') return `E / Click Â· Equip ${(descent.game.renewedKit?RENEWED_WEAPONS:WEAPONS)[near.weapon].name}`;
  return descent.game.player.build?'Approach the north gate':'Choose a weapon at a rack';
}

function hud(c:Ink,game:Game,run?:StripRun,lobby?:Descent) {
  const p=game.player,build=p.build;
  const weapons=game.renewedKit?RENEWED_WEAPONS:WEAPONS;
  panel(c,12,12,180,72);
  glyph(c,'heart',27,29,0.42);
  hudText(c,'VITALS',39,27,'#eccac0',11);
  hudText(c,`${Math.ceil(p.hp)} / ${p.maxHp}`,181,27,'#fff0d6',11,'right');
  meter(c,21,36,162,7,p.hp/p.maxHp,'#e68878',10);
  if(game.renewedKit && build) drawRenewedWeapon(c,build.weapon,build.weapon==='echo'?18:21,61,build.weapon==='echo'?2/3:0.7,build.mods);
  else glyph(c,build?.weapon??'empty',27,61,0.46);
  hudText(c,build?weapons[build.weapon].name:'Unarmed',40,60);
  if(!lobby) {
    const dodgeMax=DODGE_COOLDOWN*(build?.perks.undertow?0.65:1)*(1-0.08*(game.carry?.upgrades.stride??0));
    hudText(c,'SPACE',181,58,mint,9,'right');
    meter(c,151,65,32,4,1-p.dodgeCooldown/dodgeMax,'#7dcbb5',4);
  }
  if(game.hookDiskKit && build?.weapon==='chakram' && !lobby) {
    const status=game.hookDisc?.phase==='return' ? 'RETURNING' : game.hookDisc ? 'DISC OUT' : p.attackReleaseTick!==undefined ? 'WINDING UP' : 'DISC READY';
    hudText(c,status,40,74,game.hookDisc ? amber : mint,8);
  }
  if(build?.item) {
    panel(c,12,91,180,26);
    glyph(c,build.item,26,104,0.40);
    hudText(c,ITEMS[build.item].name,39,104,'#d0e1d7',10);
    hudText(c,p.itemCooldown>0?`${p.itemCooldown.toFixed(1)}s`:'Q ready',181,104,mint,10,'right');
  }
  panel(c,624,12,164,72);
  const lead=run ? Math.max(0,Math.round(run.tideY-p.y)) : 0;
  const chamber=game.room==='boss'?BOSS_NAMES[game.boss?.variant??game.boss?.id??'keeper']:game.room==='shrine'?'Tide Shrine':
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
    if(tideEnabled(run.options)) hudText(c,tideText,635,60,lead===0?danger:'#aacecc',11);
  } else {
    hudText(c,`DEPTH ${game.depth}`,635,26,mint,11);
    hudText(c,chamber,635,48,'#fff0d6',12);
    hudText(c,game.room==='landing'?'Esc Â· upgrades':`${game.kills} defeated`,635,67,'#aacecc',10);
  }
  const boss=game.boss;
  if(boss && boss.hp>0) {
    panel(c,260,12,280,46);
    hudText(c,BOSS_NAMES[boss.variant??boss.id],400,26,amber,14,'center');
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
      if(game.relicKit) {
        const offered=shrineOptions(run,here), id=offered[index];
        objective=isForgeStop(here)?(index===1?(game.simpleKit&&forgeRank(game.player.build)>=(run?.options.art14?3:FORGE_DEPTH)?'Ultimate weapon complete':'E : Open Weapon Forge'):'Approach the Weapon Forge'):
          id?'E : Claim '+shrineRelic(id).name : !offered.length&&index===1?'E : Restore vitality':'Approach a shrine offering';
      } else {
      const reward=here.offers?.[index];
      objective=reward?`E Â· Take ${rewardName(reward)} + heal`:'Approach a tide offering';
      }
    }
  }
  c.font='bold 12px monospace';
  const w=Math.ceil(c.measureText(objective).width)+38;
  panel(c,Math.floor((WIDTH-w)/2),409,w,27);
  hudText(c,objective,WIDTH/2,423,amber,12,'center');
}

function drawStripGate(c:Ink,index:number,open=false,frame=open?3:0,top?:number,depth?:RoomDepth) {
  const gate=stripGate(index,top);
  if(open&&depth) {
    if(frame===3) {
      const arch=new Path2D(); traceGateArch(arch,gate);
      c.save(); c.clip(arch);
      if(drawSprite(c,'gate','states',frame,gate.x+gate.w/2,gate.y+gate.h,{scale:1.5})) depth.gates.push({gate,frame});
      c.restore();
      return;
    }
    if(drawSprite(c,'gate','states',frame,gate.x+gate.w/2,gate.y+gate.h,{scale:1.5})) depth.gates.push({gate,frame});
    return;
  }
  if(drawSprite(c,'gate','states',frame,gate.x+gate.w/2,gate.y+gate.h,{scale:1.5}) || open) return;
  c.fillStyle='#171e22'; c.fillRect(gate.x,gate.y,gate.w,gate.h);
  c.fillStyle='#99896b';
  for(let x=gate.x+4;x<gate.x+gate.w;x+=8) c.fillRect(x,gate.y,2,gate.h);
  c.fillStyle='#a78358'; c.fillRect(gate.x,gate.y+gate.h/2,gate.w,3);
}

/** No strip shake or interpolation, so drawing and aiming share the same transform. */
export function makeStripRenderer(canvas:HTMLCanvasElement, settings:RenderSettings, fieldInterface=false,paintPlayer?:PaintPlayer,paintPreviewActor?:(context:Ink,tick:number)=>void,paintPreviewRoom?:(context:Ink,top:number,open:boolean)=>void,previewMuzzle?:()=>Point|undefined) {
  const c=canvas.getContext('2d')!;
  const roomLighting=createRoomLighting();
  const layers=new Map<number,HTMLCanvasElement>(), fx:Fx[]=[],darkCanvas=document.createElement('canvas'),darkContext=darkCanvas.getContext('2d')!;
  const cisternMask=document.createElement('canvas'),actorLayer=document.createElement('canvas'),actorContext=actorLayer.getContext('2d')!;
  let version=-1, first=-1, width=0, height=0, seed=-1,fxRun=-1;
  let previewGame:Game|undefined;
  let warm: {key:string;layer:HTMLCanvasElement;plan:StripCommit['plan']}|undefined;
  const assembly=createMapAssembly();
  let assemblyClock=0,lastAssemblyFrame:number|undefined;
  function dropWarm(){if(warm)warm.layer.width=0;warm=undefined;}
  const warmKey=(seed:number,plan:StripCommit['plan'])=>JSON.stringify([seed,canvas.width,plan.theme,plan.h??HEIGHT,plan.walls,plan.traps]);
  const scenicContext=(plan:StripCommit['plan'],forge=false)=>({
    ports:plan.traps?.flatMap(t=>t.kind==="jet"?[{side:t.side==="west"?-1 as const:1 as const,y:t.y}]:[]),
    ...(forge?{forge:true as const}:{})
  });
  function warmOpening(seed:number,commit:StripCommit) {
    dropWarm();
    const {plan}=commit, h=plan.h??HEIGHT;
    warm={key:warmKey(seed,plan),plan,layer:stripScenery(seed,0,-1,-1,plan.walls,undefined,canvas.width/WIDTH,plan.theme,h,true,true,true,fieldInterface,fieldInterface?scenicContext(plan):undefined)};
    const mode=settings.lightingMode??'atmospheric',theme=plan.theme??'cistern';
    roomLighting.prepare({index:0,width:WIDTH,height:h,bank:STRIP_BANK_X,theme,walls:plan.walls,
      cover:plan.walls.map(w=>dressedCoverBounds(w,theme)),dark:plan.quirk==='dark',gateOpen:false},mode,settings.lightingBrightness??100);
  }
  const visual=visualState(), juice=createJuice(settings);
  const shrineTakes=new WeakMap<StripChunk,{selected:number;start:number}>();
  function release(index:number) {
    const layer=layers.get(index);
    if(layer) { layer.width=0; layer.height=0; layers.delete(index); }
  }
  const clearLayers=()=>{ for(const index of layers.keys()) release(index); };
  const dispose=()=>{ clearLayers(); dropWarm(); roomLighting.dispose(); cisternMask.width=actorLayer.width=0; fx.length=0; juice.dispose(); };
  const draw=(lobby:Descent, run:StripRun|undefined, events:GameEvent[], dt:number,renderTick=run?.game.tick??0,adaptationCue?:AdaptationCue) => {
    const scale=canvas.width/WIDTH;
    const game=run?.game??lobby.game, camera=paintPreviewActor?{x:0,y:0}:stripCamera(game.player.y,true,scale,true);
    const time=settings.motion?game.time:0, pixels=!!run&&!!game.liveKit&&!run.options.experiment&&settings.motion&&!reduceMotion();
    const stage=!run?.options.experiment;
    const modeledTraps=!!game.liveKit&&stage&&fieldInterface;
    const lighting:LightingMode=!paintPreviewRoom&&fieldInterface&&stage&&(!run||run.options.dryRun)?settings.lightingMode??'atmospheric':'classic';
    const brightness=settings.lightingBrightness??100;
    const dimensional=stage&&!!game.simpleKit, depthMotion=settings.motion&&!reduceMotion();
    const playerScale=stage&&run?.options.roomier ? ROOMIER_PLAYER_SCALE : 1;
    const depth:RoomDepth|undefined=stage?{cover:[],gates:[]}:undefined;
    if(game.liveKit&&!run?.options.experiment&&game.runId!==fxRun) { fxRun=game.runId; fx.length=0; }
    if(paintPreviewRoom&&previewGame!==game) { previewGame=game; fx.length=0; }
    const chunks=run?.chunks??[];
    const room=run&&chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks));
    const wallTime=performance.now();
    // Preserve the visible assembly beats through cold sprite decodes or a slow frame.
    if(lastAssemblyFrame!==undefined)assemblyClock+=Math.min(35,Math.max(0,wallTime-lastAssemblyFrame));
    lastAssemblyFrame=wallTime;
    const paintTime=assemblyClock;
    const beginTerrain=(index:number,layer:HTMLCanvasElement,top:number,h:number)=>{
      if(!fieldInterface||!stage||paintPreviewActor)return;
      const near=Math.max(top,camera.y), far=Math.min(top+h,camera.y+HEIGHT);
      const build=assembly.show(index,paintTime,depthMotion,far-near);
      if(!build)return;
      c.save();
      const airborne=clipAssemblingMap(c,layer,{x:0,y:top,w:WIDTH,h},camera.y,HEIGHT,build,paintTime,game.player.y,game.player.x,settings.flash);
      return ()=>{c.restore();airborne();};
    };
    const cisternRooms=chunks.filter(chunk=>!stage&&!chunk.landmark&&chunk.plan.theme==='cistern'&&roomTop(chunk)<camera.y+HEIGHT&&roomTop(chunk)+roomHeight(chunk)>camera.y)
      .map(chunk=>({top:roomTop(chunk),h:roomHeight(chunk),dark:chunk.plan.quirk==='dark',walls:chunk.plan.walls}));
    const cistern=cisternRooms.length>0,environmentTime=settings.motion&&!reduceMotion()?time:0;
    const firstChunk=chunks[0]?.index??-1;
    const lobbyVisible=camera.y+HEIGHT>HEIGHT && firstChunk<=0;
    if(version!==artVersion() || width!==canvas.width || height!==canvas.height || seed!==game.seed) {
      clearLayers(); version=artVersion(); width=canvas.width; height=canvas.height; seed=game.seed;
    }
    if(first!==firstChunk) {
      first=firstChunk;
      assembly.retire(first);
      release(first);
    }
    if(stage&&dimensional&&run&&warm) {
      const opening=chunkAt(run,0);
      if(opening&&warm.key===warmKey(game.seed,opening.plan)&&!layers.has(0)) {
        layers.set(0,warm.layer); warm=undefined;
      } else dropWarm();
    }
    // A logical-height viewport intersects at most two chunks. Evict before baking replacements.
    for(const index of layers.keys()) {
      const chunk=run&&chunkAt(run,index), top=chunk ? roomTop(chunk) : -HEIGHT*index;
      const visible=index===-1 ? lobbyVisible : !!chunk&&top<camera.y+HEIGHT&&top+roomHeight(chunk)>camera.y;
      if(!visible) release(index);
    }
    pushFx(fx,game,events,renderTick,!!game.liveKit&&room?.plan.quirk==='echo',playerScale,previewMuzzle?.());
    gateTransition(visual,fx,-1,run?!!run.descentOpen:lobby.gateOpen,renderTick,DESCENT_GATE.x,DESCENT_GATE.y,stage,game.player,fieldInterface);
    for(const chunk of chunks) {
      if(chunk.gateOpen!==undefined) {
        const gate=stripGate(chunk.index,roomTop(chunk));
        gateTransition(visual,fx,chunk.index,chunk.gateOpen,renderTick,gate.x+gate.w/2,gate.y+gate.h/2,stage,game.player);
      }
      if(chunk.landmark==='shrine') {
        const selected=chosenOffering(chunk);
        if(selected!==undefined && stage && game.liveKit) {
          if(!shrineTakes.has(chunk)) {
            shrineTakes.set(chunk,{selected,start:performance.now()});
            if(room===chunk) playChipCue('shrineOffer');
          }
        } else pickupTransition(visual,fx,chunk.index,!!chunk.used,renderTick,game.player);
      }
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
      if(!layer) layers.set(-1,layer=stripScenery(game.seed,-1,-1,Infinity,[],'descent',scale,undefined,HEIGHT,false,stage,false,fieldInterface,fieldInterface&&stage?{}:undefined));
      const assembling=beginTerrain(-1,layer,HEIGHT,HEIGHT);
      c.drawImage(layer,0,HEIGHT,WIDTH,HEIGHT);
      if(stage) canalDepth(c,HEIGHT,HEIGHT,WIDTH,STRIP_BANK_X,camera.y,environmentTime);
      roomLighting.paint(c,{index:-1,width:WIDTH,height:HEIGHT,bank:STRIP_BANK_X,theme:'descent',walls:[],gateOpen:run?!!run.descentOpen:lobby.gateOpen},HEIGHT,lighting,brightness,environmentTime,depthMotion);
      assembling?.();
    }
    // The preloaded map becomes visible as the camera approaches, even with the lobby gate still shut.
    if(!run&&warm&&camera.y<HEIGHT) {
      const {plan,layer}=warm, h=plan.h??HEIGHT, top=HEIGHT-h, theme=plan.theme??'cistern';
      const assembling=beginTerrain(0,layer,top,h);
      c.drawImage(layer,0,top,WIDTH,h);
      canalDepth(c,top,h,WIDTH,STRIP_BANK_X,camera.y,environmentTime,true,depthMotion);
      roomLighting.paint(c,{index:0,width:WIDTH,height:h,bank:STRIP_BANK_X,theme,walls:plan.walls,
        cover:lighting==='classic'?undefined:plan.walls.map(w=>dressedCoverBounds(w,theme)),dark:plan.quirk==='dark',gateOpen:false},
        top,lighting,brightness,environmentTime,depthMotion);
      assembling?.();
    }
    for(const chunk of chunks) {
      const top=roomTop(chunk), h=roomHeight(chunk);
      if(top>=camera.y+HEIGHT || top+h<=camera.y) continue;
      if(paintPreviewRoom) { paintPreviewRoom(c,top,chunk.gateOpen===true); continue; }
      let layer=layers.get(chunk.index);
      const south=first===0?-1:first;
      if(!layer) layers.set(chunk.index,layer=stripScenery(game.seed,chunk.index,south,-1,chunk.plan.walls,chunk.landmark,scale,chunk.plan.theme,h,!!depth,stage,dimensional,fieldInterface,
        fieldInterface&&stage&&run?.options.dryRun?scenicContext(chunk.plan,isForgeStop(chunk)):undefined));
      const assembling=beginTerrain(chunk.index,layer,top,h);
      c.drawImage(layer,0,top,WIDTH,h);
      if(stage) canalDepth(c,top,h,WIDTH,STRIP_BANK_X,camera.y,environmentTime,dimensional,depthMotion);
      roomLighting.paint(c,{index:chunk.index,width:WIDTH,height:h,bank:STRIP_BANK_X,theme:isForgeStop(chunk)?'forge':chunk.landmark??chunk.plan.theme??'cistern',walls:chunk.plan.walls,cover:lighting==='classic'?undefined:chunk.plan.walls.map(w=>dressedCoverBounds(w,chunk.landmark??chunk.plan.theme??'cistern')),dark:chunk.plan.quirk==='dark',gateOpen:chunk.gateOpen,hearth:chunk.landmark==='shrine'&&!chunk.used?SHRINE_POINTS[1]:undefined},top,lighting,brightness,environmentTime,depthMotion);
      assembling?.();
      if(depth) for(const wall of chunk.plan.walls) {
        const foot={...wall,y:top+wall.y};
        const theme=chunk.landmark??chunk.plan.theme??'cistern';
        if(stage) depth.cover.push({...dressedCoverBounds(foot,theme),art:{foot,theme}});
        else depth.cover.push(stripCoverSilhouette(foot));
      }
      // Sprite-stack pilot: one bell house standing in the shrine's west channel. Slow turn; still when motion is off.
      if(chunk.landmark==='shrine'&&game.liveKit&&!run?.options.experiment) drawShrineStack(c,62,top+h/2+14,pixels?time*0.03:0);
      if(pixels) {
        if(!stage&&chunk.plan.theme&&!chunk.landmark) stripFixtureMotion(c,chunk.plan.theme,top,h,time,camera.y);
        if(!stage&&(chunk.plan.theme!=='cistern'||chunk.landmark)) for(const [side,vent] of stripWaterVents(h).entries()) {
          const y=top+vent.y, phase=time+chunk.index*0.17+side*1.1;
          c.save(); c.beginPath(); c.rect(vent.bankX,top+24,68,h-48); c.clip();
          c.globalAlpha*=0.34;
          pixelArt(c,'ripples',vent.x,y+2,phase,0.23,FX_PALETTE.mint);
          pixelArt(c,'bubbles',vent.x,y-5,phase,0.16,FX_PALETTE.mint);
          c.restore();
        }
        // A few slow motes off the room's own cover: world-anchored, bounded, and under every actor and tell.
        if(!stage&&!chunk.landmark) { c.fillStyle=mint+'66';
          for(const [i,wall] of chunk.plan.walls.slice(0,4).entries()) {
            const rise=(time*0.35+i*0.31+chunk.index*0.17)%1;
            c.fillRect(Math.round(wall.x+wall.w*((i*0.37+0.2)%1)),Math.round(top+wall.y+wall.h+4-rise*14),2,2);
          }
        }
        if(chunk.landmark==='shrine'&&!chunk.used) {
          if(game.relicKit&&isForgeStop(chunk)) {
            const point=SHRINE_POINTS[1];
            pixelArt(c,'brazier',point.x,point.y+top+7,time,.32,FX_PALETTE.gold);
          } else for(const point of SHRINE_POINTS)
            pixelArt(c,'blessing',point.x,point.y+top+12,time,.45,FX_PALETTE.mint);
        }
      }
    }
    if(cistern) cisternWater(c,cisternRooms,environmentTime,!!depth);
    if(game.simpleKit&&adaptationCue&&room?.index===adaptationCue.room)
      paintAdaptationStone(c,adaptationCue.world,performance.now()-adaptationCue.started,settings.motion&&!reduceMotion());
    const waterBottom=Math.min(camera.y+HEIGHT,HEIGHT);
    if(run&&tideEnabled(run.options) && run.tideY<waterBottom) {
      const cisternTide=!room?.landmark&&room?.plan.theme==='cistern';
      waterSurface(c,Math.max(run.tideY,camera.y-1),waterBottom,cisternTide?environmentTime:time,scale>=1,cisternTide);
      if(pixels&&run.tideY>=camera.y-32) for(let x=80;x<WIDTH;x+=160) {
        c.save(); c.beginPath(); c.rect(0,run.tideY,WIDTH,Math.max(0,waterBottom-run.tideY)); c.clip();
        pixelArt(c,'waveCrash',x,run.tideY+16,time%2,0.6,FX_PALETTE.mint); c.restore();
      }
    }
    const locateLight=(point:Point)=>{
      if(point.y<camera.y-96||point.y>camera.y+HEIGHT+96)return;
      if(point.y>=HEIGHT)return lobbyVisible?{index:-1,top:HEIGHT}:undefined;
      const ch=run&&chunkAt(run,chunkIndexAt(point.y,true,run.chunks));
      return ch?{index:ch.index,top:roomTop(ch)}:undefined;
    };
    const sample=lighting==='classic'?undefined:(point:Point)=>{
      const at=locateLight(point);return at?roomLighting.sample(at.index,at.top,point):undefined;
    };
    const cast=(point:Point,radius:number,heights:number,animate=false)=>{
      if(!sample)return;
      const at=locateLight(point);
      if(!at)return;
      const pose=animate&&settings.motion&&!reduceMotion()?roomLighting.motion(point,renderTick*DT):undefined;
      roomLighting.shadow(c,at.index,at.top,point,radius,heights,lighting==='clear',pose);
    };
    if(sample) {
      cast(game.player,13,40,true);
      for(const enemy of game.enemies)if(enemy.hp>0&&!enemy.entry&&enemy.phase!=='submerged'){
        const radius=ENEMIES[enemy.kind].radius;
        cast(enemy,radius,Math.min(46,Math.max(23,radius*2.75)),true);
      }
      const boss=game.boss;
      if(boss&&boss.hp>0)for(const body of boss.id==='choir'?boss.bodies.filter(b=>b.hp>0):[boss])cast(body,29,68,true);
    }
    const seamVisible=(gate:Rect)=>gate.y+gate.h>=camera.y && gate.y+gate.h-66<camera.y+HEIGHT;
    const drawJambs=(gate:Rect,theme:StageTheme,open:boolean)=>{
      if(!depth) return;
      if(open) paintOpenSill(c,gate,theme);
      for(const foot of seamJambs(gate,WIDTH)) {
        paintSeamJamb(c,foot,theme,WIDTH,STRIP_BANK_X);
        depth.cover.push(seamJambBounds(foot));
      }
    };
    const seamMotion=settings.motion&&!reduceMotion();
    const drawGate=(index:number,open:boolean,top?:number)=>{
      const visualGate=visual.gates.get(index);
      const frame=stage&&!seamMotion?(open?3:0):gateFrame(visualGate,renderTick,open);
      drawStripGate(c,index,open,frame,top,depth);
      paintGateSpill(c,stripGate(index,top),open,lighting);
      const age=gateOpeningAge(visualGate,renderTick);
      if(stage&&age!==undefined) paintGateOpening(c,stripGate(index,top),age,seamMotion,settings.flash);
    };
    const descentGate=stripGate(-1);
    if(!paintPreviewRoom&&(lobbyVisible || (stage && firstChunk<=0 && seamVisible(descentGate)))) {
      const open=run?!!run.descentOpen:lobby.gateOpen;
      drawJambs(descentGate,'descent',open);
      drawGate(-1,open);
    }
    if(lobbyVisible) {
      const near=run?undefined:nearbyDescent(lobby);
      if(!run&&!fieldInterface) label(c,DESCENT_GATE.x,DESCENT_GATE.y+22,'North Gate',!!game.player.build);
      cast(DESCENT_SHOP,18,43);
      setSpriteLight(c,sample?.(DESCENT_SHOP));shopkeeper(c,DESCENT_SHOP,near?.type==='shop',settings.motion?renderTick:0);setSpriteLight(c);
      const bellAt={x:400,y:HEIGHT+142};cast(bellAt,33,55);
      const trigger=visual.gates.get(-1), bellAge=renderTick-(trigger?.tick??-Infinity);
      const toll=fieldInterface&&trigger?.open&&bellAge>=0&&bellAge<DESCENT_TOLL_TICKS;
      if(toll&&depthMotion)paintDescentToll(c,bellAt.x,bellAt.y,bellAge,settings.flash);
      setSpriteLight(c,sample?.(bellAt));
      const bellDrawn=toll
        ? drawSprite(c,'lobby-bell','sway',descentBellFrame(bellAge,depthMotion),bellAt.x,bellAt.y)
        : animatedSprite(c,'lobby-bell','sway',depthMotion?renderTick:0,bellAt.x,bellAt.y);
      if(!bellDrawn)greatBell(c,bellAt.x,bellAt.y,!!toll&&depthMotion&&bellAge<24);
      setSpriteLight(c);
      drawSprite(c,'lobby-boat','static',0,695,HEIGHT+360);
      if(!fieldInterface) label(c,DESCENT_SHOP.x,DESCENT_SHOP.y+22,'Shopkeeper',near?.type==='shop');
      for(const station of DESCENT_RACKS) {
        const selected=game.player.build?.weapon===station.weapon;
        cast(station,19,28);
        setSpriteLight(c,sample?.(station));rack(c,station,station.weapon,selected,settings.motion?renderTick:0,game.renewedKit);setSpriteLight(c);
        if(!fieldInterface) label(c,station.x,station.y+20,(game.renewedKit?RENEWED_WEAPONS:WEAPONS)[station.weapon].name,selected||(near?.type==='weapon'&&near.weapon===station.weapon));
      }
    }
    for(const chunk of chunks) {
      const top=roomTop(chunk);
      const visible=top<camera.y+HEIGHT && top+roomHeight(chunk)>camera.y;
      const gate=stripGate(chunk.index,top);
      if(!paintPreviewRoom&&stage && seamVisible(gate) && (run?.options.gated || chunk.index<STRIP_CHUNKS-1))
        drawJambs(gate,chunk.landmark??chunk.plan.theme??'cistern',chunk.gateOpen!==false);
      if(!paintPreviewRoom&&chunk.gateOpen!==undefined && (visible || (stage && seamVisible(gate))))
        drawGate(chunk.index,chunk.gateOpen,top);
      if(!visible) continue;
      if(chunk.landmark==='shrine') {
        const take=shrineTakes.get(chunk);
        const spent=stage&&game.liveKit&&chunk.used ? {selected:take?.selected,age:take?performance.now()-take.start:Infinity,motion:settings.motion&&!reduceMotion()} : undefined;
        if(run?.pairedRewards) {
          const forge=isForgeStop(chunk), point=SHRINE_POINTS[1], y=top+point.y;
          cast({x:point.x,y},forge?24:15,forge?34:22);
          paintRelicPedestal(c,point.x,y,{kind:forge?'forge':'shrine',id:forge?'forge':undefined,spent:chunk.used},time,settings.motion&&!reduceMotion());
        } else if(game.relicKit&&run) {
          const forge=isForgeStop(chunk), offers=forge?[]:shrineOptions(run,chunk);
          const animations=settings.motion&&!reduceMotion();
          for(const [i,point] of SHRINE_POINTS.entries()) {
            if(forge?i!==1:!offers[i]&&(offers.length>0||i!==1)) continue;
            const id=offers[i], entry=id&&shrineRelic(id), y=top+point.y;
            const focused=!chunk.used&&Math.hypot(point.x-game.player.x,y-game.player.y)<SHRINE_REACH;
            cast({x:point.x,y},forge?24:15,forge?34:22);
            paintRelicPedestal(c,point.x,y,{kind:forge?'forge':'shrine',id:forge?'forge':id,palette:entry?.palette,category:entry?.category,focused,spent:chunk.used},time,animations);
            if(!chunk.used&&!fieldInterface) label(c,point.x,y+35,forge?'Weapon Forge':entry?.name??'Restore vitality',focused);
            if(chunk.used&&!forge&&id&&take) drawShrineOffer(c,id,point.x,y-17,i,take.selected,performance.now()-take.start,animations);
          }
        } else pedestals(c,{x:0,y:top},chunk.offers,!!chunk.used,game.player,time,spent);
      }
      for(let i=0;i<(chunk.plan.traps?.length??0);i++) {
        const trap=chunk.plan.traps![i],tick=chunk.trapTicks?.[i]??(trap.kind==='crumble'?-1:0);
        const started=trap.kind==='crumble'&&tick>=0?tick-1:undefined;
        const state=trapState(trap,game.tick,started),world={...trap,y:trap.y+top} as Trap;
        const borrowed=run&&game.relicKit?borrowedTrapCycle(run,chunk,i,trap):undefined;
        if(modeledTraps) {
          if(world.y>=camera.y-175&&world.y<=camera.y+HEIGHT+175) {
            if(world.kind==='clapper'||world.kind==='jet'||world.kind==='steam') cast(world,world.kind==='steam'?18:13,world.kind==='steam'?13:23);
            c.save();
            const light=sample?.(world);
            if(light) c.filter="brightness("+Math.round(78+24*light.ambient+15*light.strength)+"%)";
            if(state==='idle') paintArt10RoomTile(c,'base.'+world.kind,world.x-15,world.y-12,30,24,false,.55);
            paintTrapFixture(c,world,state,game.tick,chunk.plan.theme??'cistern');
            c.restore();
            if(!cistern) paintTrapTell(c,world,state,game.tick,depthMotion,!!borrowed);
          }
        } else {
          if(borrowed) { c.save(); c.filter='hue-rotate(116deg)'; }
          drawTrap(c,world,state,game.tick,pixels);
          if(borrowed) c.restore();
        }
        if(run&&game.relicKit&&borrowedTrapMarked(run,chunk,i,trap))
          paintBorrowedRelicTrap(c,world,!!borrowed);
      }
      if(game.relicKit) paintRelicWorld(c,chunk.relics,game.tick,settings.motion&&!reduceMotion(),roomRelicSealHalfLength);
    }
    if(lighting==='atmospheric') {
      if(settings.flash&&depthMotion) for(let i=fx.length-1,left=3;i>=0&&left;i--){
        const f=fx[i],age=renderTick-f.tick;
        if(age<0||age>=13||(f.kind!=='hit'&&f.kind!=='forgeCue')||f.y<camera.y-40||f.y>camera.y+HEIGHT+40)continue;
        paintImpactSpill(c,f.x,f.y+(f.kind==='hit'?22:0),age,f.kind==='forgeCue'?'forge':'impact');left--;
      }
    }
    if(game.relicKit) paintLineForgeWorld(c,game.lineForge,game.tick);
    if(paintPreviewRoom) for(const f of fx) {
      if(f.kind!=='dissolve'||!f.sprite) continue;
      const phase=settings.motion?clamp((renderTick-f.tick)/f.duration):1;
      drawSprite(c,f.sprite,'death',Math.min(11,Math.floor(phase*12)),f.x,f.y+10,{angle:f.angle});
    }
    paintPreviewActor?.(c,settings.motion?renderTick:0);
    const footWarnings:FootWarning[]|undefined=game.warningCleanup&&game.choreographedKit?[]:undefined;
    if(cistern) {
      if(actorLayer.width!==canvas.width||actorLayer.height!==canvas.height) { actorLayer.width=canvas.width; actorLayer.height=canvas.height; }
      actorContext.setTransform(scale,0,0,canvas.height/HEIGHT,0,0); actorContext.clearRect(0,0,WIDTH,HEIGHT);
      actorContext.save(); actorContext.imageSmoothingEnabled=false; actorContext.translate(-camera.x+shake.x,-camera.y+shake.y);
      actors(actorContext,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'bodies',cisternRooms,depth,playerScale,fieldInterface,undefined,footWarnings,paintPlayer);
      actorContext.restore();
    } else actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'all',[],depth,playerScale,fieldInterface,sample,footWarnings,paintPlayer,!!paintPreviewRoom);
    c.restore();
    if(cistern) {
      cisternLightMask(cisternMask,cisternRooms,camera,shake,environmentTime);
      c.save(); c.globalCompositeOperation='multiply'; c.drawImage(cisternMask,0,0,WIDTH,HEIGHT); c.restore();
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      cisternLighting(c,cisternRooms,environmentTime,!!depth); c.restore();
      cisternFloorReadability(c,cisternRooms,camera,shake);
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      cisternActorShadows(c,game,cisternRooms);
      if(depth) cisternFlames(c,cisternRooms,environmentTime,true);
      c.restore();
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
        if(zone.sluiceCurrent||zone.siltBerm)continue;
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
      for(const enemy of game.enemies) if(!game.choreographedKit&&enemy.hp>0&&(enemy.phase==='telegraph'||(enemy.hunter?.windup??0)>0)) enemyTelegraph(c,game,enemy,settings);
      if(!game.choreographedKit&&game.boss&&game.boss.hp>0) {
        const boss=game.boss,timing=liveBossTiming(game,boss);
        for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss]) bossCue(c,game,boss,body,timing);
      }
      c.restore();
    }
    if(run?.options.gated && !run.options.experiment && tideEnabled(run.options) && run.tideY-game.player.y<STRIP_SETTINGS.tide.warning) {
      const {tintWidth,tintAlpha}=STRIP_SETTINGS.tide;
      c.save(); c.globalAlpha=tintAlpha; c.fillStyle=danger;
      c.fillRect(0,0,WIDTH,tintWidth); c.fillRect(0,HEIGHT-tintWidth,WIDTH,tintWidth);
      c.fillRect(0,tintWidth,tintWidth,HEIGHT-2*tintWidth); c.fillRect(WIDTH-tintWidth,tintWidth,tintWidth,HEIGHT-2*tintWidth);
      c.restore();
    }
    if(lighting==='classic'&&run?.game.liveKit&&room?.plan.quirk==='dark'&&room.plan.theme!=='cistern') {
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
        if(state!=='idle') {
          const world={...trap,...roomPoint(chunk,trap)} as Trap;
          if(modeledTraps) {
            hole(world,trap.kind==='clapper'?22:30);
            paintTrapTell(darkContext,world,state,game.tick,depthMotion);
          } else drawTrap(darkContext,world,state,game.tick);
        }
      }
      darkContext.restore(); darkContext.globalCompositeOperation='source-over';
      c.drawImage(darkCanvas,0,0,WIDTH,HEIGHT);
      // Telegraphs are emissive and retain the exact attack geometry above the darkness.
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      for(const enemy of game.enemies) if(!game.choreographedKit&&enemy.hp>0&&(enemy.phase==='telegraph'||(enemy.hunter?.windup??0)>0)) enemyTelegraph(c,game,enemy,settings);
      if(!game.choreographedKit&&game.boss&&game.boss.hp>0) {
        const boss=game.boss,timing=liveBossTiming(game,boss);
        for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss]) bossCue(c,game,boss,body,timing);
      }
      c.restore();
    }
    if(cistern) {
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      if(!depth) cisternFlames(c,cisternRooms,environmentTime);
      for(const chunk of chunks) for(const [i,trap] of (chunk.plan.traps??[]).entries()) {
        const stored=chunk.trapTicks?.[i]??(trap.kind==='crumble'?-1:0);
        const state=trapState(trap,game.tick,trap.kind==='crumble'&&stored>=0?stored-1:undefined);
        if(state!=='idle') {
          const world={...trap,...roomPoint(chunk,trap)} as Trap;
          if(world.y<camera.y-175||world.y>camera.y+HEIGHT+175) continue;
          if(modeledTraps) paintTrapTell(c,world,state,game.tick,depthMotion,!!(run&&game.relicKit&&borrowedTrapCycle(run,chunk,i,trap)));
          else drawTrap(c,world,state,game.tick,pixels);
        }
      }
      actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'emissive');
      actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'telegraphs');
      actors(c,game,settings,game.player,fx,renderTick,juice,run?game.time:renderTick/SPRITE_TICK_RATE,pixels,'projectiles',[],undefined,playerScale);
      c.restore();
      cisternRoomVignette(c,cisternRooms,camera,shake);
    }
    if(game.choreographedKit) {
      c.save(); c.translate(-camera.x+shake.x,-camera.y+shake.y);
      paintSluiceGround(c,game,settings.motion&&!reduceMotion());
      for(const e of game.enemies)if(e.hp>0){
        paintChainFerryGround(c,e,game.tick);
        paintSiltMason(c,game,e,settings.motion&&!reduceMotion());
      }
      for(const enemy of game.enemies) if(enemy.hp>0&&(enemy.phase==='telegraph'||(enemy.hunter?.windup??0)>0)) {
        enemyTelegraph(c,game,enemy,settings);
        const hunter=enemy.hunter;
        const progress=hunter&&hunter.windup>0?progressOf(hunter,'windup',hunter.windup):progressOf(enemy,enemy.phase,enemy.timer);
        const healing=enemy.kind==='mender'&&enemy.action==='mend';
        const locked=!(hunter&&hunter.windup>0)&&(healing?enemy.timer<=STRIP_SETTINGS.live.lock:(enemy.lock??enemy.timer-.2)<=0);
        if(!game.warningCleanup&&!healing) attackPip(c,enemy,-39,progress,locked);
      }
      const boss=game.boss;
      if(boss?.repulse&&boss.hp>0) {
        const brisk=briskKeeper(game,boss);
        paintRepulseEdge(c,boss.repulse,BOSS_REPULSE_RADIUS,game.tick,settings.motion&&!reduceMotion(),brisk);
        if(!brisk&&boss.repulse.phase!=='recover'&&boss.escapeRoute)keeperEscapeCue(c,boss.escapeRoute);
        if(!brisk&&boss.repulse.phase==='brace'&&boss.escape)escapePad(c,boss.escape);
      } else if(boss&&boss.hp>0) {
        const timing=liveBossTiming(game,boss);
        const progress=progressOf(boss,boss.phase+boss.action,boss.timer);
        for(const body of boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss]) {
          const fill=game.warningCleanup&&boss.phase==='telegraph'?warningBarFill(1-progress,1,settings.motion&&!reduceMotion()):undefined;
          bossCue(c,game,boss,body,timing,fill);
          if(boss.phase==='telegraph'&&fill===undefined) attackPip(c,body,-49,progress,boss.timer<=STRIP_SETTINGS.live.lock);
          if(boss.phase==='recover'&&boss.action!=='hold') {
            const remaining=clamp(boss.timer/(guidedToll(game,boss)?TOLL_RECOVERY:timing.recover));
            c.save(); c.globalAlpha*=0.65;
            arc(c,{x:body.x,y:body.y+14},30,-Math.PI/2,-Math.PI/2+Math.PI*2*remaining,mint,2);
            c.restore();
          }
        }
      }
      for(const bar of footWarnings??[]) {
        c.save(); clipBodyDepth(c,bar.at,depth);
        paintFootWarning(c,bar.x,bar.y,bar.width,bar.bottom,bar.progress,bar.locked,bar.support,bar.boss);
        c.restore();
      }
      c.restore();
    }
    if(!fieldInterface&&run?.game.liveKit&&room?.plan.theme&&room.encounterTicks*DT<STRIP_SETTINGS.rooms.bannerSeconds) {
      const title=THEME_NAMES[room.plan.theme]+(room.plan.quirk?` Â· ${room.plan.quirk==='lowTide'?'Low Tide':room.plan.quirk==='dark'?'Dark':'Echo'}`:'');
      panel(c,WIDTH/2-86,12,172,24); hudText(c,title,WIDTH/2,24,amber,10,'center');
    }
    if(!fieldInterface) {
      hud(c,game,run,run?undefined:lobby);
      bossPortrait(c,visual,game,renderTick,settings.motion);
    }
  };
  return Object.assign(draw,{dispose,warmOpening,clearOpening:dropWarm});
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
        label(c,r.x,r.y+18,(game.renewedKit?RENEWED_WEAPONS:WEAPONS)[r.weapon].name,r===focus);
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
