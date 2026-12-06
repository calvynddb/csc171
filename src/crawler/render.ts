import { WIDTH, HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import { WEAPONS, PERKS, ITEMS, ENEMIES } from './content.ts';
import type { Reward, Weapon } from './content.ts';
import { DODGE_COOLDOWN, RACKS, SHRINE_POINTS, PRACTICE_BELL, prompt } from './simulation.ts';
import type { Game, Enemy } from './simulation.ts';
import type { GameEvent, Projectile } from './combat.ts';
import { bossTiming, CHARGE_RADIUS, PULSE_BAND, PULSE_GAP, TOLL_DELAYS, TOLL_TRAVEL, VOLLEY_SPREAD } from './champion.ts';
import { MIN_RECOVER, MIN_TELEGRAPH, STRIP_SETTINGS, scaleFor } from './difficulty.ts';
import { SHRINE_REACH, STRIP_CHUNKS, chunkAt, chunkIndexAt, toWorld, stripGate } from './strip.ts';
import type { StripRun } from './strip.ts';
import { DESCENT_GATE, DESCENT_RACKS, DESCENT_SHOP, nearbyDescent } from './descent.ts';
import type { Descent } from './descent.ts';
import { scenery, stripScenery, arch, glyph, rack, greatBell, label, shopkeeper, sprite, affixMark,
  animationFrame, artVersion, waterSurface, STRIP_BANK_X, entrySplash, entryPad, entryDust } from './art.ts';
import type { SpriteId, SpriteState } from './art.ts';

type Ink = CanvasRenderingContext2D;
export interface RenderSettings { flash:boolean; motion:boolean }
interface Fx { kind:'dissolve'|'muzzle'|'reflect'; sprite?:SpriteId; x:number; y:number; life:number; maxLife:number; color:string; scale?:number }
const amber='#f3cb86', danger='#ff967a', mint='#a4ebce', cobalt='#6f8fd6';
const BOSS_NAMES = {keeper:'Bell Keeper',matron:'Matron',choir:'Choir'};
const clamp = (n:number) => Math.min(1,Math.max(0,n));
const MUZZLE: Record<Weapon,string> = { echo:amber, reed:mint, fan:danger, lance:'#fff1cd', mortar:amber, chakram:mint };
function ring(c:Ink, p:Point, radius:number, color:string, width=2) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.arc(p.x,p.y,radius,0,Math.PI*2); c.stroke();
}
function arc(c:Ink, p:Point, radius:number, from:number, to:number, color:string, width=3) {
  c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.arc(p.x,p.y,radius,from,to); c.stroke();
}
function lane(c:Ink,game:Game,p:Point,angle:number,max:number,width:number,color=danger) {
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
  c.strokeStyle=color; c.lineWidth=1; c.setLineDash([6,4]);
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

function pushFx(fx:Fx[],game:Game,events:GameEvent[]) {
  for(const ev of events) {
    if(ev.type==='death' && ev.tag) {
      const scale=ev.tag in BOSS_NAMES ? 3 : 2;
      fx.push({kind:'dissolve',sprite:ev.tag as SpriteId,x:ev.x,y:ev.y,life:0.48,maxLife:0.48,color:'',scale});
    }
    if(ev.type==='reflect') fx.push({kind:'reflect',x:ev.x,y:ev.y,life:0.3,maxLife:0.3,color:mint});
    if(ev.type==='shot' && ev.tag==='player' && game.player.build) fx.push({kind:'muzzle',x:ev.x,y:ev.y,life:0.08,maxLife:0.08,color:MUZZLE[game.player.build.weapon]});
  }
}

function projectile(c:Ink,s:Projectile,time:number,motion:boolean) {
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
  if(s.motion==='lob' && s.tx!==undefined && s.ty!==undefined) ring(c,{x:s.tx,y:s.ty},s.radius??24,color,2);
}
/** Draw the strip entrance from fixed simulation ticks. Returns true on touchdown. */
function enteringEnemy(c:Ink,e:Enemy,settings:RenderSettings) {
  const {tick,side}=e.entry!;
  const {splashTicks,hopTicks,landingTicks,edgeX}=STRIP_SETTINGS.entry;
  const right=side==='right', startX=right ? WIDTH-edgeX : edgeX;
  const flight=(tick-splashTicks)/hopTicks;
  if(flight>=1) {
    const phase=(tick-splashTicks-hopTicks)/landingTicks;
    ellipse(c,e.x,e.y+10,12,4,'#101a24a0');
    entryDust(c,e.x,e.y+8,phase,settings.motion);
    sprite(c,e.kind,'land',animationFrame('land',phase,settings.motion),e.x,e.y,2,e.hitFlash>0&&settings.flash,right);
    return true;
  }
  entryPad(c,e.x,e.y+10);
  const foam=flight<0 ? 0.35*tick/splashTicks : 0.35+flight*0.9;
  if(foam<1) entrySplash(c,startX,e.y,foam,right?-1:1,settings.motion);
  if(flight<0) return false;

  const x=startX+(e.x-startX)*flight;
  const lift=4*(settings.motion?42:18)*flight*(1-flight);
  const shadowX=right ? Math.min(WIDTH-STRIP_BANK_X,x) : Math.max(STRIP_BANK_X,x);
  ellipse(c,shadowX,e.y+10,12-lift*0.08,4-lift*0.035,'#101a24a0');
  sprite(c,e.kind,'hop',animationFrame('hop',flight,settings.motion),x,e.y-lift,2,false,right);
  return false;
}

/** World-space entities shared by rooms and the strip. */
function actors(c:Ink,game:Game,settings:RenderSettings,at:Point,fx:Fx[],dt:number,poseTime=game.time) {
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
  for(const e of game.enemies) if(e.phase==='telegraph') enemyTelegraph(c,game,e,settings);
  const boss=game.boss;
  if(boss && boss.hp>0) {
    const timing=bossTiming(boss.action,game.depth);
    const progress=clamp(1-boss.timer/Math.max(0.1,timing[boss.phase]));
    const pose:SpriteState=boss.action==='hold' && boss.phase!=='telegraph' ? boss.phase==='active'?'walk':'idle' : boss.phase;
    const phase=pose==='walk' || pose==='idle' ? (game.time*2)%1 : progress;
    const frame=animationFrame(pose,phase,settings.motion);
    const flip=Math.cos(boss.angle)<0;
    const bodies=boss.id==='choir'?boss.bodies.filter(body=>body.hp>0):[boss];
    for(const body of bodies) bossCue(c,game,boss,body,timing);
    for(const body of bodies) {
      ellipse(c,body.x,body.y+14,25,8,'#101722b0');
      sprite(c,boss.id,pose,frame,body.x,body.y,3,boss.hitFlash>0&&settings.flash,flip);
      if(boss.phase==='telegraph') warning(c,body,-29,progress);
    }
    if(boss.action==='shield' && boss.phase!=='recover') arc(c,boss,28,boss.angle-1,boss.angle+1,amber,4);
  }
  for(const e of game.enemies) {
    if(e.entry && !enteringEnemy(c,e,settings)) continue;
    const spec=ENEMIES[e.kind], scale=scaleFor(game.depth);
    const state:SpriteState = e.phase==='idle'||e.phase==='reveal'||e.phase==='submerged'
      ? Math.hypot(e.vx,e.vy)>8?'walk':'idle' : e.phase;
    const cycle=game.time+e.id*0.031;
    const phase=state==='telegraph'?1-e.timer/Math.max(MIN_TELEGRAPH,spec.telegraph*scale.telegraph) :
      state==='active'?1-e.timer/spec.active : state==='recover'?1-e.timer/Math.max(MIN_RECOVER,spec.recover*scale.recover) :
      (cycle*(state==='walk'?2.8:1.25))%1;
    if(!e.entry) {
      c.save();
      if(e.phase==='submerged') c.globalAlpha=0.38;
      else if(e.phase==='reveal') c.globalAlpha=0.72;
      ellipse(c,e.x,e.y+10,12,4,'#101a24a0');
      sprite(c,e.kind,state,animationFrame(state,phase,settings.motion),e.x,e.y,2,e.hitFlash>0&&settings.flash,Math.cos(e.angle)<0);
      c.restore();
    }
    if(e.affix) affixMark(c,e.x,e.y,e.affix);
    if(e.phase==='reveal') ring(c,e,19,'#fff0c990',1);
    if(e.phase==='telegraph') warning(c,e,-25,clamp(phase));
    else if(e.hp<e.maxHp) {
      c.fillStyle='#181e2b'; c.fillRect(Math.round(e.x)-13,Math.round(e.y)-21,26,4);
      c.fillStyle=amber; c.fillRect(Math.round(e.x)-12,Math.round(e.y)-20,Math.round(24*e.hp/e.maxHp),2);
    }
  }
  const p=game.player, weapon=p.build?.weapon;
  const shotAge=weapon ? WEAPONS[weapon].cooldown-p.shotCooldown : 1;
  const pose:SpriteState = game.status==='dead' ? 'death' : p.dodgeTime>0 ? 'dodge' :
    p.shots>0 && shotAge<0.10 ? 'fire' : Math.hypot(p.vx,p.vy)>8 ? 'walk' : 'idle';
  const playerPhase=pose==='death'?1:pose==='dodge'?1-p.dodgeTime/0.18:pose==='fire'?shotAge/0.10 :
    (poseTime*(pose==='walk'?3.2:1.25))%1;
  if(pose==='dodge' && settings.motion) {
    c.save(); c.globalAlpha=0.26;
    sprite(c,'player','dodge',0,at.x-p.dodgeX*16,at.y-p.dodgeY*16,2,false,p.dodgeX<0);
    c.restore();
  }
  ellipse(c,at.x,at.y+10,14,5,'#102030ac');
  sprite(c,'player',pose,animationFrame(pose,playerPhase,settings.motion),at.x,at.y,2,
    p.hitFlash>0&&settings.flash&&game.status!=='dead',Math.cos(p.angle)<0);
  for(const s of game.projectiles) projectile(c,s,game.time,settings.motion);
  for(const effect of game.effects) {
    const phase=1-effect.life/effect.maxLife;
    c.globalAlpha=Math.min(1,1.4*(1-phase));
    ring(c,effect,5+(settings.motion?phase:0.5)*effect.radius,effect.kind==='hit'?danger:effect.kind==='wake'?mint:amber);
  }
  c.globalAlpha=1;
  for(let i=fx.length-1;i>=0;i--) {
    const f=fx[i]; f.life-=dt;
    if(f.life<=0) { fx.splice(i,1); continue; }
    const phase=1-f.life/f.maxLife;
    if(f.kind==='dissolve' && f.sprite) sprite(c,f.sprite,'death',animationFrame('death',phase,settings.motion),f.x,f.y,f.scale??2);
    else if(f.kind==='muzzle') {
      const size=settings.motion?Math.max(2,8-Math.floor(phase*7)):5;
      c.fillStyle=f.color; c.fillRect(Math.round(f.x)-size,Math.round(f.y)-1,size*2,3);
      c.fillStyle='#fff1cb'; c.fillRect(Math.round(f.x)-1,Math.round(f.y)-size,3,size*2);
    } else ring(c,f,6+(settings.motion?phase:0.5)*16,f.color,2);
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
    const room=chunkIndexAt(p.y,!!run.options.gated)+1, interval=run.options.gated ? STRIP_SETTINGS.rooms.bossEvery : STRIP_CHUNKS;
    hudText(c,run.options.gated ? `${room}` : `${room}/${STRIP_CHUNKS}`,777,26,'#fff0d6',12,'right');
    meter(c,635,36,142,6,run.options.gated ? ((room-1)%interval+1)/interval : room/interval,'#91c7b8',interval);
    const tideText=lead>0?`Tide ${lead} behind`:'In the tide';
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
  let objective=lobby?descentPrompt(lobby):run?'Continue north':prompt(game);
  if(run) {
    if(!run.options.gated) objective='Head north to the Bell Chamber';
    const here=chunkAt(run,chunkIndexAt(p.y,!!run.options.gated));
    if(here?.gateOpen===false) objective='Clear every wave to open the north gate';
    if(here?.landmark==='bell') objective=here.gateOpen===true?'Continue north':'Defeat the Bell Keeper';
    if(here?.landmark==='shrine' && !here.used) {
      const index=SHRINE_POINTS.findIndex(point=>{ const offer=toWorld(here.index,point); return Math.hypot(p.x-offer.x,p.y-offer.y)<SHRINE_REACH; });
      const reward=here.offers?.[index];
      objective=reward?`E · Take ${rewardName(reward)} + heal`:'Approach a tide offering';
    }
  }
  c.font='bold 12px monospace';
  const w=Math.ceil(c.measureText(objective).width)+38;
  panel(c,Math.floor((WIDTH-w)/2),409,w,27);
  hudText(c,objective,WIDTH/2,423,amber,12,'center');
}

function drawStripGate(c:Ink,index:number) {
  const gate=stripGate(index);
  c.fillStyle='#171e22'; c.fillRect(gate.x,gate.y,gate.w,gate.h);
  c.fillStyle='#99896b';
  for(let x=gate.x+4;x<gate.x+gate.w;x+=8) c.fillRect(x,gate.y,2,gate.h);
  c.fillStyle='#a78358'; c.fillRect(gate.x,gate.y+gate.h/2,gate.w,3);
}

/** No strip shake or interpolation, so drawing and aiming share the same transform. */
export function makeStripRenderer(canvas:HTMLCanvasElement, settings:RenderSettings) {
  const c=canvas.getContext('2d')!;
  const layers=new Map<number,HTMLCanvasElement>(), fx:Fx[]=[];
  let version=-1, first=-1, width=0, height=0, seed=-1, lobbyTime=0;
  function release(index:number) {
    const layer=layers.get(index);
    if(layer) { layer.width=0; layer.height=0; layers.delete(index); }
  }
  const clearLayers=()=>{ for(const index of layers.keys()) release(index); };
  const dispose=()=>{ clearLayers(); fx.length=0; };
  const draw=(lobby:Descent, run:StripRun|undefined, events:GameEvent[], dt:number) => {
    const scale=canvas.width/WIDTH;
    const game=run?.game??lobby.game, camera=stripCamera(game.player.y,true,scale,true);
    const time=settings.motion?game.time:0;
    const chunks=run?.chunks??[];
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
      const top=-HEIGHT*index;
      const visible=index===-1 ? lobbyVisible : !!run&&!!chunkAt(run,index)&&top<camera.y+HEIGHT&&top+HEIGHT>camera.y;
      if(!visible) release(index);
    }
    pushFx(fx,game,events);
    c.setTransform(scale,0,0,canvas.height/HEIGHT,0,0);
    c.clearRect(0,0,WIDTH,HEIGHT);
    c.save(); c.imageSmoothingEnabled=false; c.translate(-camera.x,-camera.y);
    if(lobbyVisible) {
      let layer=layers.get(-1);
      if(!layer) layers.set(-1,layer=stripScenery(game.seed,-1,-1,Infinity,[],'descent',scale));
      c.drawImage(layer,0,HEIGHT,WIDTH,HEIGHT);
    }
    for(const chunk of chunks) {
      const top=-HEIGHT*chunk.index;
      if(top>=camera.y+HEIGHT || top+HEIGHT<=camera.y) continue;
      let layer=layers.get(chunk.index);
      const south=first===0?-1:first;
      if(!layer) layers.set(chunk.index,layer=stripScenery(game.seed,chunk.index,south,-1,chunk.plan.walls,chunk.landmark,scale));
      c.drawImage(layer,0,top,WIDTH,HEIGHT);
    }
    const waterBottom=Math.min(camera.y+HEIGHT,HEIGHT);
    if(run?.options.tide && run.tideY<waterBottom) {
      waterSurface(c,Math.max(run.tideY,camera.y-1),waterBottom,time,scale>=1);
    }
    if(lobbyVisible) {
      const near=run?undefined:nearbyDescent(lobby);
      if(run ? !run.descentOpen : !lobby.gateOpen) drawStripGate(c,-1);
      if(!run) label(c,DESCENT_GATE.x,DESCENT_GATE.y+22,'North Gate',!!game.player.build);
      shopkeeper(c,DESCENT_SHOP,near?.type==='shop');
      label(c,DESCENT_SHOP.x,DESCENT_SHOP.y+22,'Shopkeeper',near?.type==='shop');
      for(const station of DESCENT_RACKS) {
        const selected=game.player.build?.weapon===station.weapon;
        rack(c,station,station.weapon,selected);
        label(c,station.x,station.y+20,WEAPONS[station.weapon].name,selected||(near?.type==='weapon'&&near.weapon===station.weapon));
      }
    }
    for(const chunk of chunks) {
      const top=-HEIGHT*chunk.index;
      if(top>=camera.y+HEIGHT || top+HEIGHT<=camera.y) continue;
      if(chunk.gateOpen===false) drawStripGate(c,chunk.index);
      if(chunk.landmark==='shrine')
        pedestals(c,{x:0,y:top},chunk.offers,!!chunk.used,game.player,time);
    }
    if(!run) lobbyTime+=dt;
    actors(c,game,settings,game.player,fx,dt,run?game.time:lobbyTime);
    c.restore();
    hud(c,game,run,run?undefined:lobby);
  };
  return Object.assign(draw,{dispose});
}

export function makeRenderer(canvas: HTMLCanvasElement, settings:RenderSettings) {
  const c=canvas.getContext('2d')!;
  let layer:HTMLCanvasElement, previousWalls:Game['walls']|undefined;
  let previousRoom='', previousSeed=-1, shake=0, version=-1, runId=-1;
  const fx:Fx[]=[];
  // events are collected per fixed step by the caller, so several steps per frame are not lost.
  return (game:Game, last:Point, alpha:number, events:GameEvent[], dt:number) => {
    if(previousWalls!==game.walls || previousRoom!==game.room || previousSeed!==game.seed || version!==artVersion()) {
      layer=scenery(game.seed,game.room,game.walls);
      previousWalls=game.walls; previousRoom=game.room; previousSeed=game.seed;
      version=artVersion();
    }
    if(game.runId!==runId) { runId=game.runId; shake=0; fx.length=0; }
    if(game.paused) dt=0;
    pushFx(fx,game,events);
    if(events.some(ev=>ev.type==='playerHit')) shake=0.15;
    shake=Math.max(0,shake-dt);
    const offset=settings.motion && shake>0 ? Math.sin(game.time*90)*4 : 0;
    c.save(); c.translate(offset,0);
    c.imageSmoothingEnabled=false; c.drawImage(layer,0,0);
    const weapon=game.player.build?.weapon??null;
    const door=game.doorOpen && (game.room!=='landing'||weapon!==null) && (game.room!=='shrine'||game.shrineUsed);
    arch(c,door,game.room==='boss');
    if(game.room==='landing') {
      label(c,400,65,'Descent arch',door);
      greatBell(c,PRACTICE_BELL.x,PRACTICE_BELL.y,game.effects.some(e=>e.kind==='bell'));
      label(c,400,175,'Practice bell');
      const focus=nearbyRack(game);
      for(const r of RACKS) {
        rack(c,r,r.weapon,r.weapon===weapon);
        label(c,r.x,r.y+18,WEAPONS[r.weapon].name,r===focus);
        if(r===focus) pattern(c,r,r.weapon,settings.motion?game.time:0);
      }
    }
    if(game.room==='shrine') {
      pedestals(c,{x:0,y:0},game.stretch?.offers,game.shrineUsed,game.player,settings.motion?game.time:0);
    }
    const p=game.player, stable=Math.hypot(last.x-p.x,last.y-p.y)<30;
    const px=stable?last.x+(p.x-last.x)*alpha:p.x, py=stable?last.y+(p.y-last.y)*alpha:p.y;
    actors(c,game,settings,{x:px,y:py},fx,dt);
    c.restore();
    if(game.room==='boss'&&door) label(c,400,60,'Descent stair',true);
    hud(c,game);
  };
}
function ellipse(c:Ink,x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fill();
}
