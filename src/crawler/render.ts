import { WIDTH, HEIGHT } from './planner.ts';
import type { Point } from './planner.ts';
import { WEAPONS, PERKS, ITEMS, ENEMIES } from './content.ts';
import type { Reward, Weapon } from './content.ts';
import { RACKS, SHRINE_POINTS, PRACTICE_BELL } from './simulation.ts';
import type { Game, Enemy } from './simulation.ts';
import type { GameEvent } from './combat.ts';
import { STRIP_CHUNKS, toWorld } from './strip.ts';
import type { StripRun } from './strip.ts';
import { scenery, stripScenery, arch, glyph, rack, greatBell, label, sprite, affixMark } from './art.ts';
import type { SpriteId, SpriteState } from './art.ts';

type Ink = CanvasRenderingContext2D;
export interface RenderSettings { flash:boolean; motion:boolean }
interface Fx { kind:'dissolve'|'muzzle'|'reflect'; sprite?:SpriteId; x:number; y:number; life:number; maxLife:number; color:string }
const amber='#f3cb86', danger='#ff967a', mint='#a4ebce', cobalt='#6f8fd6';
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
function enemyTelegraph(c:Ink,game:Game,e:Enemy) {
  const progress=Math.min(1,Math.max(0,1-e.timer/ENEMIES[e.kind].telegraph));
  switch(e.kind) {
    case 'warden': ring(c,e,56,danger); break;
    case 'caster': lane(c,game,e,e.angle,950,11); break;
    case 'siltMortar': ring(c,{x:e.aimX,y:e.aimY},6+progress*24,amber,3); ring(c,{x:e.aimX,y:e.aimY},24,amber,1); break;
    case 'netWeaver': lane(c,game,e,e.angle,135,16,'#c9d6e2'); break;
    case 'mirrorCrab': arc(c,e,26,e.angle-0.6,e.angle+0.6,mint); break;
    case 'diver': for(let i=0;i<3;i++) { const t=(game.time*1.5+i/3)%1; ring(c,{x:e.x+(i-1)*7,y:e.y-t*26},3,mint,1); } break;
    default: lane(c,game,e,e.angle,135,27);
  }
  if(e.affix==='vengeful') ring(c,e,40,danger,1);
}
function bossTelegraph(c:Ink,game:Game,boss:NonNullable<Game['boss']>) {
  switch(boss.action) {
    case 'pulse': c.setLineDash([9,5]); arc(c,boss,190,boss.angle+0.35,boss.angle+Math.PI*2-0.35,danger,2); c.setLineDash([]); ring(c,boss,26,danger); break;
    case 'charge': lane(c,game,boss,boss.angle,260,46); break;
    case 'shield': lane(c,game,boss,boss.angle,95,46); break;
    case 'sweep': c.fillStyle=amber+'40'; c.beginPath(); c.moveTo(boss.x,boss.y); c.arc(boss.x,boss.y,110,boss.angle-0.52,boss.angle+0.52); c.fill();
      arc(c,boss,110,boss.angle-0.52,boss.angle+0.52,amber,3); break;
    case 'toll': for(const r of [60,100,140]) ring(c,boss,r,danger,2); break;
    case 'volley': for(const offset of [-0.3,-0.15,0,0.15,0.3]) lane(c,game,boss,boss.angle+offset,200,3); break;
    case 'flood': lane(c,game,boss,boss.angle-0.5,260,40,danger); lane(c,game,boss,boss.angle,260,40,mint); lane(c,game,boss,boss.angle+0.5,260,40,danger); break;
    case 'summon': c.setLineDash([4,4]); ring(c,boss,34,mint,1); c.setLineDash([]); break;
    default: break;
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
    if(ev.type==='death') fx.push({kind:'dissolve',sprite:ev.tag as SpriteId,x:ev.x,y:ev.y,life:0.4,maxLife:0.4,color:''});
    if(ev.type==='reflect') fx.push({kind:'reflect',x:ev.x,y:ev.y,life:0.3,maxLife:0.3,color:mint});
    if(ev.type==='shot' && ev.tag==='player' && game.player.build) fx.push({kind:'muzzle',x:ev.x,y:ev.y,life:0.08,maxLife:0.08,color:MUZZLE[game.player.build.weapon]});
  }
}
/** World-space entities, shared by rooms and the strip. `at` is where the player is drawn. */
function actors(c:Ink,game:Game,settings:RenderSettings,at:Point,fx:Fx[],dt:number) {
  const weapon=game.player.build?.weapon??null, {x:px,y:py}=at;
    for(const zone of game.zones) {
      if(zone.owner==='player') ring(c,zone,zone.r,zone.armIn>0?amber:cobalt,1);
    }
    const boss=game.boss;
    for(const e of game.enemies) if(e.phase==='telegraph') enemyTelegraph(c,game,e);
    if(boss && boss.hp>0) {
      if(boss.phase==='telegraph') bossTelegraph(c,game,boss);
      else if(boss.phase==='active' && boss.action==='pulse') ring(c,boss,Math.max(1,(1-boss.timer/0.65)*190),danger,7);
      const frame=Math.floor(game.time*8)%2, flip=Math.cos(boss.angle)<0;
      if(boss.id==='choir') { for(const body of boss.bodies) if(body.hp>0) sprite(c,'choir',boss.phase==='telegraph'?'telegraph':'idle',frame,body.x,body.y,3,false,flip); }
      else sprite(c,boss.id,boss.phase,boss.phase==='telegraph'?frame:0,boss.x,boss.y,3,boss.hitFlash>0&&settings.flash,flip);
      if(boss.action==='shield' && boss.phase!=='recover') arc(c,boss,28,boss.angle-1,boss.angle+1,amber,4);
    }
    for(const e of game.enemies) {
      if(e.kind==='acolyte' && e.hp>0) { c.fillStyle='#f3cb8614'; c.beginPath(); c.arc(e.x,e.y,64,0,Math.PI*2); c.fill(); }
      const moving=Math.hypot(e.vx,e.vy)>8;
      const [state,frame]:[SpriteState,number] = e.phase==='telegraph' ? ['telegraph',Math.floor(game.time*8)%2] :
        e.phase==='active' ? ['active',0] : e.phase==='recover' ? ['recover',0] :
        moving ? ['walk',Math.floor(game.time*8)%4] : ['idle',Math.floor(game.time*2)%2];
      c.save(); if(e.phase==='submerged') c.globalAlpha=0.3; else if(e.phase==='reveal') c.globalAlpha=0.6;
      ellipse(c,e.x+2,e.y+6,11,4,'#22272b88');
      sprite(c,e.kind,state,frame,e.x,e.y,2,e.hitFlash>0&&settings.flash,Math.cos(e.angle)<0);
      c.restore();
      if(e.affix) affixMark(c,e.x,e.y,e.affix);
      if(e.phase==='reveal') ring(c,e,19,'#fff0c9a0',1);
      if(e.hp<e.maxHp) {
        c.fillStyle='#26302e'; c.fillRect(e.x-13,e.y-23,26,3);
        c.fillStyle=amber; c.fillRect(e.x-13,e.y-23,26*e.hp/e.maxHp,2);
      }
    }
    const p=game.player;
    if(game.status!=='dead') {
      const state:SpriteState = p.dodgeTime>0 ? 'active' : Math.hypot(p.vx,p.vy)>8 ? 'walk' : 'idle';
      const frame = state==='walk' ? Math.floor(game.time*10)%4 : state==='idle' ? Math.floor(game.time*2)%2 : 0;
      if(p.dodgeTime>0) { c.globalAlpha=0.35; sprite(c,'player','active',0,px-p.dodgeX*12,py-p.dodgeY*12,2,false,false); c.globalAlpha=1; }
      sprite(c,'player',state,frame,px,py,2,p.hitFlash>0&&settings.flash,Math.cos(p.angle)<0);
      if(weapon && p.shotCooldown>WEAPONS[weapon].cooldown-0.05) {
        c.fillStyle=MUZZLE[weapon]; c.fillRect(Math.round(px+Math.cos(p.angle)*16)-2,Math.round(py+Math.sin(p.angle)*16)-2,5,5);
      }
    }
    for(const s of game.projectiles) {
      const color=s.owner==='enemy'?danger:s.source==='reed'?mint:amber;
      c.lineWidth=s.owner==='enemy'?4:3; c.strokeStyle=color; c.beginPath();
      c.moveTo(s.x-s.vx*0.017,s.y-s.vy*0.017); c.lineTo(s.x,s.y); c.stroke();
      c.fillStyle='#fff1cd'; c.fillRect(s.x-2,s.y-2,4,4);
    }
    for(const effect of game.effects) {
      c.globalAlpha=Math.min(1,effect.life/effect.maxLife*1.4);
      ring(c,effect,5+(1-effect.life/effect.maxLife)*effect.radius,effect.kind==='hit'?danger:effect.kind==='wake'?mint:amber);
    }
    c.globalAlpha=1;
    for(let i=fx.length-1;i>=0;i--) {
      const f=fx[i]; f.life-=dt;
      if(f.life<=0) { fx.splice(i,1); continue; }
      const t=1-f.life/f.maxLife;
      if(f.kind==='dissolve' && f.sprite) sprite(c,f.sprite,'death',Math.min(3,Math.floor(t*4)),f.x,f.y,2);
      else if(f.kind==='muzzle') ring(c,f,4+t*8,f.color,3);
      else ring(c,f,6+t*16,f.color,2);
    }
}
function pedestals(c:Ink,origin:Point,offers:Reward[]|undefined,used:boolean) {
  SHRINE_POINTS.forEach((local,i)=>{
    const offer=offers?.[i];
    if(!offer) return;
    const point={x:origin.x+local.x,y:origin.y+local.y};
    c.save(); c.globalAlpha=used?0.45:1;
    ring(c,point,30,'#b2bba6',2); ring(c,point,26,'#35494a',4);
    glyph(c,offer.type==='perk'?offer.perk:offer.type==='item'?offer.item:'heart',point.x,point.y,1.25);
    label(c,point.x,point.y+45,rewardName(offer));
    c.restore();
  });
}
export function stripCamera(playerY:number): Point {
  return {x:0,y:Math.max(-(STRIP_CHUNKS-1)*HEIGHT,Math.min(0,playerY-HEIGHT/2))};
}
export function screenToWorld(screen:Point,camera:Point): Point { return {x:screen.x+camera.x,y:screen.y+camera.y}; }
/** CSS client coordinates to canvas backing pixels. */
export function backingPoint(clientX:number,clientY:number,bounds:{left:number;top:number;width:number;height:number}): Point {
  return {x:(clientX-bounds.left)*WIDTH/bounds.width,y:(clientY-bounds.top)*HEIGHT/bounds.height};
}
/** No interpolation or shake, so drawing and aiming share one invertible transform. */
export function makeStripRenderer(canvas:HTMLCanvasElement, settings:RenderSettings) {
  const c=canvas.getContext('2d')!;
  const layers=new Map<number,HTMLCanvasElement>(), fx:Fx[]=[];
  return (run:StripRun, events:GameEvent[], dt:number) => {
    const game=run.game, camera=stripCamera(game.player.y);
    pushFx(fx,game,events);
    c.save(); c.imageSmoothingEnabled=false; c.translate(-camera.x,-camera.y);
    for(const chunk of run.chunks) {
      const top=-HEIGHT*chunk.index;
      if(top>=camera.y+HEIGHT || top+HEIGHT<=camera.y) { layers.delete(chunk.index); continue; }
      let layer=layers.get(chunk.index);
      if(!layer) layers.set(chunk.index,layer=stripScenery(game.seed,chunk.index,STRIP_CHUNKS-1,chunk.plan.walls,chunk.landmark));
      c.drawImage(layer,0,top);
      if(chunk.landmark==='shrine') pedestals(c,toWorld(chunk.index,{x:0,y:0}),chunk.offers,!!chunk.used);
    }
    actors(c,game,settings,game.player,fx,dt);
    if(run.options.tide && run.tideY<camera.y+HEIGHT) {
      c.fillStyle='#2b6f8f59'; c.fillRect(0,run.tideY,WIDTH,camera.y+HEIGHT-run.tideY);
      c.fillStyle='#bfe6f0'; c.fillRect(0,run.tideY-1,WIDTH,2);
    }
    c.restore();
  };
}

export function makeRenderer(canvas: HTMLCanvasElement, settings:RenderSettings) {
  const c=canvas.getContext('2d')!;
  let layer:HTMLCanvasElement, previousWalls:Game['walls']|undefined;
  let previousRoom='', previousSeed=-1, shake=0;
  const fx:Fx[]=[];
  // events are collected per fixed step by the caller, so several steps per frame are not lost.
  return (game:Game, last:Point, alpha:number, events:GameEvent[], dt:number) => {
    if(previousWalls!==game.walls || previousRoom!==game.room || previousSeed!==game.seed) {
      layer=scenery(game.seed,game.room,game.walls);
      previousWalls=game.walls; previousRoom=game.room; previousSeed=game.seed;
    }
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
        if(r===focus) pattern(c,r,r.weapon,game.time);
      }
    }
    if(game.room==='shrine') {
      pedestals(c,{x:0,y:0},game.stretch?.offers,game.shrineUsed);
    }
    const p=game.player, stable=Math.hypot(last.x-p.x,last.y-p.y)<30;
    const px=stable?last.x+(p.x-last.x)*alpha:p.x, py=stable?last.y+(p.y-last.y)*alpha:p.y;
    actors(c,game,settings,{x:px,y:py},fx,dt);
    c.restore();
    if(game.room==='boss'&&door) label(c,400,60,'Descent stair',true);
  };
}
function ellipse(c:Ink,x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fill();
}
