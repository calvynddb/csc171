import type { Game, Enemy } from './simulation.ts';
import { PLAYER_RADIUS, enemyAirborne } from './simulation.ts';
import type { DamageSource, Projectile } from './combat.ts';
import type { Boss } from './bosses.ts';
import type { Point } from './planner.ts';
import { ENEMIES } from './content.ts';
import { circleHit, collides, distance, lineOfSight, move, unit } from './geometry.ts';
import type { RelicId } from './relicCatalog.ts';

type TimedPoint = Point & {until:number};
type Wake = {start:Point;end:Point;until:number};
type Debt = {amount:number;source:DamageSource;enemyId?:number;boss?:true;until:number};

export interface PlayerRelicState {
  room:number; runId:number;
  anchor?:Point; decoy?:TimedPoint; decoyReady?:number;
  sprintHeading?:Point; wake?:Wake; wakeStart?:Point; wakeLength?:number; wakeReady?:number;
  lowDoorReady?:true; measureUntil?:number;
  witness:Record<number,{until:number;shot:number}>;
  shellSpent?:true; shell?:TimedPoint;
  debtSpent?:true; debt?:Debt;
}
declare module './simulation.ts' {
  interface Game { playerRelics?:PlayerRelicState }
}

const PLAYER_POWERS:readonly RelicId[]=['anchorStep','falseFootfall','wakeGate','lowDoor','lastMeasure','witnessMark','borrowedShell','debtLantern'];
const owns=(game:Game,id:RelicId)=>game.relicKit && game.player.build?.relics?.includes(id);
const dot=(a:Point,b:Point)=>a.x*b.x+a.y*b.y;
const cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x;
const delta=(a:Point,b:Point)=>({x:a.x-b.x,y:a.y-b.y});
const facing=(a:number)=>({x:Math.cos(a),y:Math.sin(a)});
const at=(p:Point)=>({x:p.x,y:p.y});
const walls=(game:Game)=>game.arena?.solids ?? game.walls;
function active(game:Game):PlayerRelicState|undefined {
  if (!game.relicKit || !PLAYER_POWERS.some(id=>owns(game,id))) return;
  if (!game.playerRelics || game.playerRelics.runId!==game.runId)
    game.playerRelics={runId:game.runId,room:game.depth*3+game.slot,witness:{}};
  return game.playerRelics;
}
export function syncPlayerRelicRoom(game:Game,index:number):void {
  const s=active(game);
  if (!s || s.room===index) return;
  game.playerRelics={room:index,runId:game.runId,witness:{},...(s.debt ? {debt:s.debt} : {})};
}
function signal(game:Game,id:RelicId,point:Point,kind:'item'|'block'|'counter'='counter',amount?:number) {
  game.events.push({type:kind,...at(point),tag:id,...(amount===undefined?{}:{amount})});
}
function clearDiskRoute(game:Game,from:Point,to:Point):boolean {
  const steps=Math.max(1,Math.ceil(distance(from,to)/3));
  for(let i=1;i<=steps;i++)
    if(collides({x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps},PLAYER_RADIUS,game.walls,game.arena)) return false;
  return true;
}
function threatened(game:Game,origin:Point):boolean {
  const p=game.player;
  const safe={x:origin.x+p.dodgeX*62,y:origin.y+p.dodgeY*62};
  const strike=(e:Enemy|Boss)=>{
    if(e.hp<=0 || (e.phase!=='telegraph' && e.phase!=='active') || e.timer>0.35 || !lineOfSight(e,origin,walls(game))) return false;
    const range='kind' in e ? (ENEMIES[e.kind].ranged?140:88) : 128;
    return distance(e,origin)<range && dot(unit(origin.x-e.x,origin.y-e.y),facing(e.angle))>0.45;
  };
  return game.enemies.some(e=>!enemyAirborne(e) && strike(e)) || (!!game.boss && strike(game.boss)) ||
    game.projectiles.some(s=>s.owner==='enemy' && s.motion!=='lob' &&
      circleHit(s,s.vx*0.22,s.vy*0.22,origin,PLAYER_RADIUS+5)!==null &&
      circleHit(s,s.vx*0.22,s.vy*0.22,safe,PLAYER_RADIUS+5)===null);
}

export function onPlayerRelicDodge(game:Game,origin:Point):void {
  const s=active(game); if(!s) return;
  const p=game.player;
  if(owns(game,'lastMeasure') && threatened(game,origin)) {
    s.measureUntil=game.tick+100; signal(game,'lastMeasure',origin);
  }
  if(owns(game,'lowDoor')) {p.dodgeTime=Math.min(p.dodgeTime,0.10);s.lowDoorReady=true;}
  if(!owns(game,'anchorStep')) return;
  const route=at(p);
  if(s.anchor && distance(origin,s.anchor)>6 && distance(origin,s.anchor)<=110 && clearDiskRoute(game,origin,s.anchor))
    move(route,s.anchor.x-p.x,s.anchor.y-p.y,PLAYER_RADIUS,game.walls,game.arena);
  if(s.anchor && distance(origin,s.anchor)>6 && distance(route,s.anchor)<1e-6) {
    delete s.anchor;
    p.x=route.x;p.y=route.y;
    // A return is the movement of this dodge, not a second free lunge from the anchor.
    p.dodgeTime=Math.min(p.dodgeTime,0.065);p.dodgeX=0;p.dodgeY=0;
    signal(game,'anchorStep',p);
  } else if(!collides(origin,PLAYER_RADIUS,game.walls,game.arena)) {
    s.anchor=at(origin);signal(game,'anchorStep',origin,'item');
  }
}

function wakeCrossing(w:Wake,from:Point,to:Point):boolean {
  const lane=delta(w.end,w.start),travel=delta(to,from),den=cross(travel,lane);
  if(Math.abs(den)<1e-5 || Math.abs(dot(unit(lane.x,lane.y),unit(travel.x,travel.y)))>0.55) return false;
  const origin=delta(w.start,from),t=cross(origin,lane)/den,u=cross(origin,travel)/den;
  return t>0 && t<=1 && u>0.12 && u<0.88;
}
function debtCleared(game:Game,s:PlayerRelicState):boolean {
  const debt=s.debt;if(!debt)return false;
  if(debt.boss) return !!game.boss && game.boss.hp<=0;
  if(debt.enemyId===undefined)return false;
  const debtor=[...game.enemies,...(game.parked ?? [])].find(e=>e.id===debt.enemyId);
  return !!debtor && debtor.hp<=0;
}
export function notePlayerRelicSourceDefeated(game:Game,target:Enemy|Boss):void {
  const s=active(game),debt=s?.debt;
  if(!s || !debt || target.hp>0 || ('kind' in target ? target.id!==debt.enemyId : !debt.boss)) return;
  delete s.debt;signal(game,'debtLantern',target,'block');
}

export function stepPlayerRelics(game:Game,before:Point,sprinting:boolean,payDebt:(damage:number,source:DamageSource)=>void):void {
  const s=active(game);if(!s)return;
  const p=game.player;
  const travel=delta(p,before),length=Math.hypot(travel.x,travel.y);
  const heading=unit(travel.x,travel.y);
  const tick=game.tick;
  if(s.decoy && tick>=s.decoy.until) delete s.decoy;
  if(s.shell && tick>=s.shell.until) delete s.shell;
  if(s.wake && tick>=s.wake.until) delete s.wake;
  if(s.measureUntil!==undefined && tick>=s.measureUntil) delete s.measureUntil;
  for(const id of Object.keys(s.witness).map(Number)) if(s.witness[id].until<=tick) delete s.witness[id];
  if(s.debt && debtCleared(game,s)) {
    delete s.debt;signal(game,'debtLantern',p,'block');
  } else if(s.debt && tick>=s.debt.until) {
    const debt=s.debt;delete s.debt;payDebt(debt.amount,debt.source);signal(game,'debtLantern',p,'item',debt.amount);
  }
  if(s.lowDoorReady) {
    if(p.dodgeTime<=0) delete s.lowDoorReady;
    else if(game.enemies.some(e=>!enemyAirborne(e) && e.hp>0 && circleHit(before,travel.x,travel.y,e,PLAYER_RADIUS+ENEMIES[e.kind].radius)!==null)) {
      delete s.lowDoorReady;
      p.dodgeCooldown=Math.max(0,p.dodgeCooldown-0.16);signal(game,'lowDoor',p);
    }
  }
  const running=sprinting && p.dodgeTime<=0 && length>=1.2;
  if(owns(game,'falseFootfall')) {
    if(running && s.sprintHeading && dot(heading,s.sprintHeading)<0.45 && (s.decoyReady ?? 0)<=tick) {
      s.decoy={...before,until:tick+78};s.decoyReady=tick+150;signal(game,'falseFootfall',before,'item');
    }
    if(running) s.sprintHeading=heading;else delete s.sprintHeading;
  }
  if(!owns(game,'wakeGate'))return;
  if(s.wake && p.dodgeTime<=0 && length>0.4 && wakeCrossing(s.wake,before,p)) {
    delete s.wake;s.wakeReady=tick+105;
    move(p,heading.x*29,heading.y*29,PLAYER_RADIUS,game.walls,game.arena);
    p.invulnerable=Math.max(p.invulnerable,0.12);signal(game,'wakeGate',p);
  }
  if(!running) { delete s.wakeStart; delete s.wakeLength; return; }
  if(s.wake || tick<(s.wakeReady ?? 0)) return;
  s.wakeStart ??= before;s.wakeLength=(s.wakeLength ?? 0)+length;
  if(s.wakeLength>=67) {
    if(distance(s.wakeStart,p)>=48 && clearDiskRoute(game,s.wakeStart,p)) {
      s.wake={start:s.wakeStart,end:at(p),until:tick+175};signal(game,'wakeGate',s.wakeStart,'item');
    }
    delete s.wakeStart;delete s.wakeLength;
  }
}

export function aimAtRelicDecoy(game:Game,e:Enemy,oldPhase:string):void {
  const s=active(game),decoy=s?.decoy;
  if(!s || !decoy || !owns(game,'falseFootfall') || oldPhase==='telegraph' || e.phase!=='telegraph' ||
    decoy.until<=game.tick || distance(e,decoy)>310 || !lineOfSight(e,decoy,walls(game))) return;
  if(e.kind==='mirrorCrab' || e.kind==='warden' || e.kind==='shellDrake' || e.kind==='bellows' || e.kind==='diver') return;
  const oldAim={x:e.aimX,y:e.aimY};
  const dx=decoy.x-oldAim.x,dy=decoy.y-oldAim.y;
  e.aimX=decoy.x;e.aimY=decoy.y;e.lock=0;
  e.angle=Math.atan2(decoy.y-e.y,decoy.x-e.x);
  if(e.hunter) {e.hunter.aimX=decoy.x;e.hunter.aimY=decoy.y;}
  e.landings=e.landings?.map(p=>({x:p.x+dx,y:p.y+dy}));
  for(const zone of game.zones) if(zone.ownerId===e.id && zone.kind==='net' && zone.armIn>0) {
    zone.x=decoy.x;zone.y=decoy.y;zone.angle=e.angle;
  }
  delete s.decoy;signal(game,'falseFootfall',decoy);
}

function weaponShot(game:Game,shot:Projectile|null):shot is Projectile {
  return !!shot && shot.owner==='player' && shot.source===game.player.build?.weapon;
}
export function playerRelicWeaponDamage(game:Game,target:Enemy|Boss,shot:Projectile|null,amount:number):number {
  const s=game.playerRelics;
  if(amount<=0 || !s || !owns(game,'lastMeasure') || !weaponShot(game,shot) || (s.measureUntil ?? 0)<=game.tick) return amount;
  delete s.measureUntil;signal(game,'lastMeasure',target);
  return amount*1.45;
}
export function notePlayerRelicWeaponHit(game:Game,target:Enemy|Boss,shot:Projectile|null):void {
  if(!owns(game,'witnessMark') || !('kind' in target) || target.hp<=0 || !weaponShot(game,shot) || target.phase!=='telegraph')return;
  const s=active(game); if(!s || s.witness[target.id])return;
  s.witness[target.id]={until:game.tick+95,shot:shot.id};signal(game,'witnessMark',target,'item');
}
export function witnessBreaksGuard(game:Game,e:Enemy,shot:Projectile):boolean {
  if(!owns(game,'witnessMark') || !weaponShot(game,shot) || e.phase!=='active')return false;
  const s=game.playerRelics,mark=s?.witness[e.id];
  if(!s || !mark || mark.shot===shot.id || mark.until<=game.tick)return false;
  delete s.witness[e.id];signal(game,'witnessMark',e);return true;
}

export function playerRelicIncoming(game:Game,damage:number,source:DamageSource,origin?:Point,ownerId?:number):number {
  if(damage<=0)return damage;
  const s=active(game);if(!s)return damage;
  const p=game.player;
  const match=game.enemies.filter(e=>e.hp>0 && (ownerId!==undefined ? e.id===ownerId :
    e.kind===source || source==='projectile' || source==='zone' || source==='vengeful'));
  const from=origin ?? p;
  const enemy=match.sort((a,b)=>distance(a,from)-distance(b,from)||a.id-b.id)[0];
  const boss=game.boss && (source===game.boss.id || ownerId===-1) ? game.boss : undefined;
  const attacker=origin ?? boss ?? enemy;
  if(owns(game,'borrowedShell') && !s.shellSpent && attacker && distance(p,attacker)>1 &&
      dot(facing(p.angle),unit(attacker.x-p.x,attacker.y-p.y))>=0.5) {
    const heading=unit(attacker.x-p.x,attacker.y-p.y);
    const location=at(p);
    move(location,heading.x*24,heading.y*24,PLAYER_RADIUS,game.walls,game.arena);
    s.shellSpent=true;s.shell={...location,until:game.tick+175};signal(game,'borrowedShell',location,'item');
  }
  if(owns(game,'debtLantern') && !s.debtSpent && !s.debt) {
    s.debtSpent=true;s.debt={amount:damage,source,until:game.tick+140,...(boss?{boss:true}:enemy?{enemyId:enemy.id}:{})};
    signal(game,'debtLantern',p,'item',damage);
    return 0;
  }
  return damage;
}
export function shellStopsShot(game:Game,shot:Projectile,dx:number,dy:number,maxT:number):boolean {
  const s=game.playerRelics,shell=s?.shell;
  if(!s || !shell || !owns(game,'borrowedShell') || shot.owner!=='enemy' || shell.until<=game.tick)return false;
  const impact=circleHit(shot,dx,dy,shell,20+(shot.radius ?? 0));
  if(impact===null || impact>=maxT)return false;
  delete s.shell;signal(game,'borrowedShell',shell,'block');return true;
}

