import { ENEMIES, weaponTable } from './content.ts';
import type { Weapon } from './content.ts';
import { hasMod } from './mods.ts';
import { forgeRecovery } from './forgePath.ts';
import { pikeChargeSeconds } from './weaponMotion.ts';
import type { Game, Enemy } from './simulation.ts';
import { DT, PLAYER_RADIUS, PLAYER_WALK_SPEED, enemyAirborne } from './simulation.ts';
import type { DamageSource, Projectile } from './combat.ts';
import { startAttackEvidence, tagAttack } from './attackEvidence.ts';
import { emit, spawnProjectile } from './combat.ts';
import { BOUNDARY, circleHit, distance, lineOfSight, move, wallHit } from './geometry.ts';
import type { WallHit } from './geometry.ts';
import type { Point } from './planner.ts';

type LineForm='tackline'|'runningReservoir'|'reefMaker'|'splitJaw'|'countertine'|'harborVault';
type LineTune='barbedPins'|'overpressure'|'saddleReef'|'wideBite'|'steelAnswer'|'dockline';
interface Pin extends Point { until:number }
interface Reef extends Point { until:number; radius:number; blocks:number; volley:number }
export interface LineForgeState {
  pressure?:number;
  pin?:Pin;
  wire?:{a:Point;b:Point;until:number;stagger:number};
  reefs?:Reef[];
  reefVolleys?:number[];
  ventMarks?:{volley:number;hits:number[]}[];
  braceSince?:number;
  counterSpent?:boolean;
}
export interface LineForgeShot { kind:'pin'|'reef'|'vent'; volley:number; tune?:LineTune }

export function lineForm(game:Game,form:LineForm):boolean {
  return !!game.relicKit&&game.player.build?.forgeForm===form;
}
const tune=(game:Game):LineTune|undefined=>game.player.build?.forgeTune as LineTune|undefined;
const init=(game:Game)=>(game.lineForge??={});
const obstacles=(game:Game)=>game.arena?.solids??[...BOUNDARY,...game.walls];
const cue=(game:Game,tag:string,at:Point,amount?:number)=>emit(game,{type:'forgeLine',tag,x:at.x,y:at.y,...(amount===undefined?{}:{amount})});

export const reservoirNeed=(game:Game)=>tune(game)==='overpressure'?54:39;
export function fillRunningReservoir(game:Game,fire:boolean):void {
  if(!lineForm(game,'runningReservoir')||fire) return;
  const p=game.player;
  if(Math.hypot(p.vx,p.vy)<=PLAYER_WALK_SPEED+1||p.dodgeTime>0||game.tick-(p.dodgeAt??-Infinity)<=Math.ceil(.18/DT)) return;
  const state=init(game), need=reservoirNeed(game);
  state.pressure=Math.min(need,(state.pressure??0)+1);
}

export function shapeLineVolley(game:Game,weapon:Weapon,spread:number[],damage:number,life:number,charged:boolean) {
  const mode=tune(game);
  let marker:LineForgeShot|undefined;
  if(weapon==='reed'&&lineForm(game,'tackline')) marker={kind:'pin',volley:game.player.shots,tune:mode};
  if(weapon==='reed'&&lineForm(game,'runningReservoir')&&(game.lineForge?.pressure??0)>=reservoirNeed(game)) {
    init(game).pressure=0;
    spread=mode==='overpressure'?[-.23,-.15,-.075,0,.075,.15,.23]:[-.18,-.09,0,.09,.18];
    damage*=mode==='overpressure'?.46:.55;
    marker={kind:'vent',volley:game.player.shots,tune:mode};
    cue(game,'vent',game.player);
  }
  if(weapon==='fan'&&lineForm(game,'reefMaker')) marker={kind:'reef',volley:game.player.shots,tune:mode};
  if(weapon==='fan'&&lineForm(game,'splitJaw')) {
    const widen=mode==='wideBite'?.12:0;
    spread=[-.30,-.40,-.53,.30,.40,.53].map(a=>a+Math.sign(a)*widen);
    damage*=.67;
    if(mode==='saddleReef') marker={kind:'reef',volley:game.player.shots,tune:mode};
  }
  if(weapon==='lance'&&charged&&lineForm(game,'harborVault')&&mode==='steelAnswer') life*=1.22;
  return {spread,damage,life,marker};
}

export function forgeLineWall(game:Game,shot:Projectile,wall:WallHit):void {
  const label=shot.lineForge;
  if(!game.relicKit||!label||shot.owner!=='player'|| label.kind==='vent') return;
  delete shot.lineForge; // This shot cannot lay a second fixture after a rebound.
  const state=init(game), at={x:shot.x+wall.nx*2,y:shot.y+wall.ny*2};
  if(label.kind==='pin') {
    if(state.wire) return; // One live wire; shots can't reset or re-prime it.
    const other=state.pin, span=other?distance(other,at):Infinity;
    if(other&&other.until>game.tick&&span<30) return;
    if(other&&other.until>game.tick&&span<=(label.tune==='overpressure'?360:265)&&lineOfSight(other,at,obstacles(game))) {
      state.wire={a:{x:other.x,y:other.y},b:at,until:game.tick+330,stagger:label.tune==='barbedPins'?.62:.38};
      delete state.pin;
      cue(game,'wire',at);
    } else {
      state.pin={...at,until:game.tick+270};
      cue(game,'pin',at);
    }
  } else if(!state.reefVolleys?.includes(label.volley)) {
    state.reefVolleys=[...(state.reefVolleys??[]).slice(-7),label.volley];
    const small=game.player.build?.forgeForm==='splitJaw';
    const reef={x:at.x+wall.nx*15,y:at.y+wall.ny*15,radius:small?13:label.tune==='wideBite'?26:19,
      until:game.tick+(small?72:label.tune==='saddleReef'?164:112),blocks:small?1:label.tune==='saddleReef'?4:3,volley:label.volley};
    state.reefs=[...(state.reefs??[]).filter(r=>r.until>game.tick&&r.blocks>0).slice(-1),reef];
    cue(game,'reef',reef);
  }
}

export function absorbReefShot(game:Game,shot:Projectile,dx:number,dy:number,earliest:number):boolean {
  if(!game.relicKit||shot.owner!=='enemy'||!game.lineForge?.reefs?.length) return false;
  let selected:Reef|undefined, impact=earliest;
  for(const reef of game.lineForge.reefs) {
    if(reef.until<=game.tick||reef.blocks<=0) continue;
    const time=circleHit(shot,dx,dy,reef,reef.radius+3);
    if(time!==null&&time<impact-1e-7) { selected=reef; impact=time; }
  }
  if(!selected) return false;
  selected.blocks--;
  cue(game,'reefBlock',{x:shot.x+dx*impact,y:shot.y+dy*impact});
  return true;
}

export function ventDartImpact(game:Game,shot:Projectile,enemy:Enemy):void {
  const tag=shot.lineForge;
  if(!game.relicKit||tag?.kind!=='vent'||tag.tune!=='barbedPins'||enemy.hp<=0||enemy.affix==='anchored') return;
  const state=init(game), key=tag.volley;
  // Store target IDs per volley so six darts are still one stagger opportunity.
  let entry=state.ventMarks?.find(v=>v.volley===key);
  if(!entry) { entry={volley:key,hits:[]}; state.ventMarks=[...(state.ventMarks??[]).slice(-3),entry]; }
  if(entry.hits.includes(enemy.id)) return;
  entry.hits.push(enemy.id);
  enemy.stun=Math.max(enemy.stun,.16);
}

function pointToWire(p:Point,a:Point,b:Point):number {
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(1,dx*dx+dy*dy)));
  return Math.hypot(p.x-a.x-dx*t,p.y-a.y-dy*t);
}
export function tickLineForge(game:Game):void {
  const state=game.lineForge;
  if(!game.relicKit||!state) return;
  if(state.pin&&state.pin.until<=game.tick) delete state.pin;
  if(state.reefs) state.reefs=state.reefs.filter(r=>r.blocks>0&&r.until>game.tick);
  const wire=state.wire;
  if(!wire) return;
  if(wire.until<=game.tick) { delete state.wire; return; }
  for(const e of game.enemies) {
    if(e.hp<=0||e.affix==='anchored'||e.phase==='submerged'||enemyAirborne(e)) continue;
    if(pointToWire(e,wire.a,wire.b)>ENEMIES[e.kind].radius+2) continue;
    e.stun=Math.max(e.stun,wire.stagger);
    cue(game,'trip',e);
    delete state.wire;
    break;
  }
}

/** Held brace replaces the Pike's charge but a short release can still jab. */
export function inputCountertine(game:Game,held:boolean,released:boolean):boolean {
  if(!lineForm(game,'countertine')) return false;
  const p=game.player, state=init(game);
  if(p.dodgeTime>0||p.shotCooldown>0) {
    delete state.braceSince;
    if(!held) delete state.counterSpent;
    p.charge=0;
    return true;
  }
  if(!held) {
    const braced=state.counterSpent || (state.braceSince!==undefined && game.tick-state.braceSince>=13);
    delete state.braceSince;
    delete state.counterSpent;
    p.charge=0;
    return braced||!released;
  }
  if(!state.counterSpent) {
    state.braceSince??=game.tick;
    p.charge=Math.min(1,(game.tick-state.braceSince)/13)*pikeChargeSeconds(hasMod(game,'channelBeam'),game.renewedKit);
  }
  return true;
}

export function answerCountertine(game:Game,source:DamageSource,from?:Point):boolean {
  const state=game.lineForge, p=game.player;
  if(!lineForm(game,'countertine')||!state||state.counterSpent||state.braceSince===undefined||game.tick-state.braceSince<13) return false;
  if(!from) {
    if(game.boss?.id===source) {
      const boss=game.boss;
      from=boss.bodies.filter(b=>b.hp>0).sort((a,b)=>distance(a,p)-distance(b,p))[0]??boss;
    } else from=game.enemies.filter(e=>e.kind===source&&e.hp>0).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  }
  if(!from||distance(from,p)<.2) return false;
  const mode=tune(game), bearing=Math.atan2(from.y-p.y,from.x-p.x);
  const turn=Math.atan2(Math.sin(bearing-p.angle),Math.cos(bearing-p.angle));
  if(Math.abs(turn)>(mode==='steelAnswer'?.77:.52)) return false;
  const spec=weaponTable(game.liveKit,game.renewedKit).lance;
  state.counterSpent=true;
  delete state.braceSince;
  p.shotCooldown=.47*forgeRecovery(p.build); p.invulnerable=Math.max(p.invulnerable,.20); p.charge=0; p.shots++;
  const attack=startAttackEvidence(game);
  tagAttack(spawnProjectile(game,{x:p.x,y:p.y,vx:Math.cos(bearing)*spec.speed,vy:Math.sin(bearing)*spec.speed,life:.21,bounces:0,
    damage:spec.damage*.82,source:'lance',owner:'player',motion:'pierce',pierce:0}),attack);
  cue(game,'counter',p);
  if(mode==='dockline') move(p,-24*Math.cos(bearing),-24*Math.sin(bearing),PLAYER_RADIUS,game.walls,game.arena);
  return true;
}

export function pullHarborVault(game:Game):boolean {
  if(!lineForm(game,'harborVault')) return false;
  const p=game.player, longer=tune(game)==='dockline', reach=longer?195:145;
  const ux=Math.cos(p.angle),uy=Math.sin(p.angle);
  let near=Infinity;
  for(const wall of obstacles(game)) {
    const t=wallHit(p,ux*reach,uy*reach,wall,0)?.t;
    if(t!==undefined) near=Math.min(near,t*reach);
  }
  const travel=Math.min(longer?102:70,near-PLAYER_RADIUS-8);
  if(!Number.isFinite(near)||travel<8) return false;
  cue(game,'vault',{x:p.x+ux*near,y:p.y+uy*near});
  move(p,ux*travel,uy*travel,PLAYER_RADIUS,game.walls,game.arena);
  return true;
}

