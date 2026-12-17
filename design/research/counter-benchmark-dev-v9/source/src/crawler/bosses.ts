import { chooseOpening, takeSteps, type Footwork } from './bossFootwork.ts';
import type { BossId, Kind, Tactic } from './content.ts';
import type { BossAction, Decision } from './champion.ts';
import { aimAngle, angleDelta, bossTiming, chooseBossAction, mctsBossAction, scriptedBossAction, slamTarget, SLAM_TRAVEL, CHARGE_RADIUS, PULSE_BAND, PULSE_GAP, TOLL_DELAYS, TOLL_TRAVEL, VOLLEY_SPREAD } from './champion.ts';
import type { Point, Rect } from './planner.ts';
import { HEIGHT, WIDTH, weightsFor } from './planner.ts';
import type { Game } from './simulation.ts';
import { rushDuration, rushOutcome } from './rush.ts';
import type { Rush } from './rush.ts';
import { DT, PLAYER_RADIUS, PLAYER_WALK_SPEED, spawnEnemy } from './simulation.ts';
import type { Projectile } from './combat.ts';
import { addZone, emit, inZone, hurtPlayer, spawnProjectile } from './combat.ts';
import { BOUNDARY, circleHit, collides, distance, lineOfSight, move, unit, wallHit, waypoint } from './geometry.ts';
import { classifyReply } from './profile.ts';
import { STRIP_SETTINGS } from './difficulty.ts';

const live=STRIP_SETTINGS.live.boss;

export type BossVariant = 'sluiceRegent'|'floodSmith';

export function bossVariantAt(depth:number):BossVariant|undefined {
  return ([undefined,'sluiceRegent','floodSmith'] as const)[(depth-1)%3];
}

interface BossCast { id:number; hit:boolean; active:boolean; action?:BossAction; dodged?:boolean }
type KeeperFamily='ring'|'lane'|'close'|'leap';

export interface Boss extends Point { feet?:Footwork; id:BossId; hp:number; maxHp:number; phase:'telegraph'|'active'|'recover'; action:BossAction;
  timer:number; angle:number; aimX:number; aimY:number; hit:boolean; decisions:number; lastActions:BossAction[];
  cooldowns:Partial<Record<BossAction,number>>; phase2:boolean; bodies:(Point&{hp:number})[]; hitFlash:number; rush?:Rush;
  variant?:BossVariant; pressure?:{ misses:number; casts:BossCast[] };
  escape?:Point; escapeRoute?:KeeperEscapeRoute; repulse?:BossRepulse; crowd?:{nearSince?:number;damageSince?:number;damage:number;coolUntil:number} }

export interface KeeperEscapeRoute {
  start:Point; stops:Point[]; walkTicks:number; blocked?:true;
}
export interface BossRepulse extends Point { phase:'brace'|'release'|'recover'; since:number; until:number; body?:number; angle:number }
export const BOSS_REPULSE_RADIUS=112;
const REPULSE={brace:43,release:10,recover:44,cooldown:330,close:96,linger:60,burst:42,damage:15,push:45};

type Body = Point&{hp:number};
interface BossState {
  origins:Point[]; angles:number[]; actors:Point[]; ringHits:Set<string>; elapsed:number;
  pads:(Point&{kind:Kind})[]; contact:Body|null; previousDodge:number;
  replies:{at:number;before:Point;boss:Point;dodged:boolean}[];
  floodIds?:number[]; shots?:number; keeperPath?:Point; keeperPathUntil?:number;
  keeperCasts?:number; keeperStep?:Point|null; keeperSide?:number;
  keeperOutcomes?:{family:KeeperFamily; tick:number; hit:boolean; dodged:boolean}[];
}
const states = new WeakMap<Boss,BossState>();
const legacyStripBosses = new WeakSet<Game>();
const legacyStripGeometry = new WeakSet<Game>();
/** Replay metadata stays outside serialized simulation state and its hash. */
export function markLegacyStripBosses(game:Game):void { legacyStripBosses.add(game); }
/** Strip-15 had live attacks but retained room-local flood and summon coordinates. */
export function markLegacyStripGeometry(game:Game):void { legacyStripGeometry.add(game); }
export const liveBosses = (game:Game):boolean => !!game.rushOn && !legacyStripBosses.has(game);
/** Projectile and hazard damage can land after the boss has recovered. */
export function markBossCastHit(game:Game, id:number|undefined):void {
  if (id === undefined) return;
  const cast = game.boss?.pressure?.casts.find(cast => cast.id === id);
  if (cast) cast.hit = true;
}

function settleBossCasts(game:Game, boss:Boss,state:BossState):void {
  const pressure = boss.pressure!;
  for (let cast=pressure.casts[0]; cast; cast=pressure.casts[0]) {
    if (cast.active || (!cast.hit && (game.projectiles.some(shot => shot.life>0 && shot.bossCast===cast.id) ||
      game.zones.some(zone => zone.life>0 && zone.bossCast===cast.id)))) break;
    if(cast.action){
      const family=keeperFamily(cast.action);
      if(family)state.keeperOutcomes=[...(state.keeperOutcomes??[]).slice(-3),{family,tick:game.tick,hit:cast.hit,dodged:!!cast.dodged}];
    }
    pressure.misses = cast.hit ? 0 : Math.min(4,pressure.misses+1);
    pressure.casts.shift();
  }
}

const worldBossGeometry = (game:Game):boolean => liveBosses(game) && !legacyStripGeometry.has(game);

export const TOLL_RECOVERY=1.15;
export const TOLL_LANE=Math.PI*34/180;
export function guidedToll(game:Game,boss:Boss) {
  return !!game.keeperToll&&boss.id==='keeper'&&!boss.variant&&boss.action==='toll';
}
// One fixed lane for all three fronts. Check a short perpendicular walk on both sides.
// In a trapped pocket keep the player's present bearing open.
function tollLane(game:Game,boss:Boss) {
  const p=game.player,a=aimAngle(boss,p),d=distance(boss,p);
  for(const side of [1,-1]){
    const dx=-side*Math.sin(a),dy=side*Math.cos(a);
    const walk=Math.max(12,Math.min(66,d*.28));
    let clear=true;
    for(let s=2;s<=walk+2;s+=2)if(collides({x:p.x+s*dx,y:p.y+s*dy},PLAYER_RADIUS,game.walls,game.arena)){clear=false;break;}
    if(clear)return a+side*(TOLL_LANE+Math.PI/22);
  }
  return a;
}
// A fixed walking destination, chosen once when the attack is announced.
// Test the full straight walk against the same arena and cover as player input.
function walkExit(game:Game,safe:(p:Point)=>boolean) {
  const p=game.player;
  for(let length=0;length<=150;length+=6)for(let i=0;i<(length?8:1);i++){
    const angle=i*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
    const q={x:p.x+dx*length,y:p.y+dy*length};
    if(!safe(q))continue;
    let clear=true;
    for(let s=length;s>=0;s-=2){
      const pt={x:p.x+s*dx,y:p.y+s*dy};
      if(collides(pt,PLAYER_RADIUS,game.walls,game.arena)||
        game.zones.some(z=>z.owner==='enemy'&&z.dps>0&&z.life>0&&inZone(pt,z))){clear=false;break;}
    }
    if(clear)return q;
  }
}
function guidedArea(game:Game,boss:Boss) {
  return game.keeperAreas&&boss.id==='keeper'&&!boss.variant;
}
function walkTime(game:Game,q:Point) {
  return .35+distance(game.player,q)/PLAYER_WALK_SPEED;
}
const keeperAreaActions:ReadonlySet<BossAction>=new Set(['pulse','toll','ringIn','sweep','quake','slam']);
const ESCAPE_REACTION=42, ESCAPE_MARGIN=12, ESCAPE_MAX_WALK=60;
const walkStep=()=>PLAYER_WALK_SPEED*DT;
const walkDirections=Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}));

function clearEscapePoint(game:Game,p:Point):boolean {
  // The pad and a few pixels of steering error must fit, including along walls.
  return !collides(p,PLAYER_RADIUS+3,game.walls,game.arena)&&!game.zones.some(z=>
    z.owner==='enemy'&&z.life>0&&(z.dps>0||z.slow>0)&&inZone(p,{...z,r:z.r+4,
      w:z.w===undefined?undefined:z.w+8,h:z.h===undefined?undefined:z.h+8}));
}

function escapeRoute(game:Game,safe:(p:Point)=>boolean,maxWalk=ESCAPE_MAX_WALK):KeeperEscapeRoute|undefined {
  const {x,y,dodgeTime}=game.player,start={x,y};
  if(dodgeTime>0||!clearEscapePoint(game,start))return;
  if(safe(start))return {start,stops:[],walkTicks:0};
  // Eight keyboard directions. Test each course at half-tick spacing, with
  // up to one turn at a stable landmark. A tight or occupied pocket can defer.
  const ray=(from:Point,limit:number,visit:(end:Point,ticks:number)=>boolean)=>{
    for(const dir of walkDirections)for(let half=1;half<=limit*2;half++){
      const end={x:from.x+dir.x*half*walkStep()/2,y:from.y+dir.y*half*walkStep()/2};
      if(!clearEscapePoint(game,end)||half%6===0&&visit(end,half/2))break;
    }
  };
  let best:KeeperEscapeRoute|undefined;
  ray(start,maxWalk,(end,ticks)=>{
    if(!safe(end))return false;
    if(!best||ticks<best.walkTicks)best={start,stops:[end],walkTicks:ticks};
    return true;
  });
  if(best)return best;
  ray(start,Math.min(24,maxWalk),(turn,ticks)=>{
    if(ticks%6===0)ray(turn,Math.min(maxWalk,best?.walkTicks??maxWalk)-ticks,(end,after)=>{
      if(!safe(end))return false;
      best={start,stops:[turn,end],walkTicks:ticks+after};
      return true;
    });
    return false;
  });
  return best;
}

function clearEscapeRoute(game:Game,route:KeeperEscapeRoute):boolean {
  let from=route.start;
  if(!clearEscapePoint(game,from))return false;
  for(const stop of route.stops){
    const steps=Math.ceil(distance(from,stop)*2/walkStep());
    for(let i=1;i<=steps;i++)if(!clearEscapePoint(game,{
      x:from.x+(stop.x-from.x)*i/steps,y:from.y+(stop.y-from.y)*i/steps,
    }))return false;
    from=stop;
  }
  return true;
}
const escapeTicks=(route:KeeperEscapeRoute)=>ESCAPE_REACTION+route.walkTicks+ESCAPE_MARGIN;

function guidedEscape(game:Game,boss:Boss) {
  return game.keeperEscape&&guidedArea(game,boss);
}

export function briskKeeper(game:Game,boss:Boss) {
  return !!game.keeperPace&&guidedArea(game,boss);
}

export function liveBossTiming(game:Game,boss:Boss,action=boss.action) {
  const timing=bossTiming(action,game.depth);
  if(!briskKeeper(game,boss))return timing;
  switch(action){
    case 'slam': return {...timing,active:.45};
    case 'quake': return {...timing,active:.55};
    case 'sweep': return {...timing,active:.32};
    case 'charge': return {...timing,active:.60,speed:timing.speed*timing.active/.60};
    case 'hold':
    case 'shield': return {...timing,speed:timing.speed*1.15};
    default: return timing;
  }
}

export function slamTravel(game:Game,boss:Boss) {
  return briskKeeper(game,boss)?16*DT:SLAM_TRAVEL;
}

export function quakeInterval(game:Game,boss:Boss) {
  return briskKeeper(game,boss) ? .10 : live.quake.interval;
}

function planAreaEscape(game:Game,b:Boss,state:Pick<BossState,'origins'|'angles'>,range:number) {
  const origin=state.origins[0];
  if(b.action==='toll'||b.action==='pulse'||b.action==='ringIn'){
    const gap=b.action==='toll'?TOLL_LANE:PULSE_GAP;
    const toward=aimAngle(origin,game.player);
    for(const side of [1,-1,0]){
      const angle=toward+side*(gap+.14);
      const route=escapeRoute(game,p=>{
        const d=distance(origin,p);
        return d>range+PULSE_BAND+17||(d>=38&&Math.abs(angleDelta(aimAngle(origin,p),angle))<gap-Math.asin(13/d));
      },side?36:ESCAPE_MAX_WALK);
      if(route){b.angle=state.angles[0]=angle;return route;}
    }
    return;
  }
  const target={x:b.aimX,y:b.aimY};
  return escapeRoute(game,p=>{
    if(b.action==='slam')return distance(p,target)>range+11+14;
    if(b.action==='sweep'){
      const d=distance(p,origin);
      return d>range+14||(d>36&&Math.abs(angleDelta(aimAngle(origin,p),b.angle))>Math.PI/3+Math.asin(13/d));
    }
    const x=p.x-origin.x,y=p.y-origin.y,along=x*Math.cos(b.angle)+y*Math.sin(b.angle);
    return along< -25||along>live.quake.length*live.quake.segments+25||
      Math.abs(y*Math.cos(b.angle)-x*Math.sin(b.angle))>live.quake.width/2+25;
  });
}

function deferArea(game:Game,boss:Boss) {
  const castIndex=boss.pressure?.casts.findIndex(cast=>cast.id===boss.decisions)??-1;
  if(castIndex>=0)boss.pressure!.casts.splice(castIndex,1);
  emit(game,{type:'decision',x:boss.x,y:boss.y,tag:'keeper-deferred:'+boss.action});
  boss.action='hold'; boss.phase='recover'; boss.timer=.35;
  delete boss.escapeRoute;
}

function announceArea(game:Game,b:Boss,state:BossState,range:number) {
  delete b.escape;
  const action=b.action;
  if(!['pulse','toll','ringIn','sweep','quake','slam'].includes(action))return;
  const origin=state.origins[0],target={x:b.aimX,y:b.aimY};
  const ring=action==='toll'||action==='pulse'||action==='ringIn';
  if(ring){
    const gap=action==='toll'?TOLL_LANE:PULSE_GAP;
    const toward=aimAngle(origin,game.player);
    for(const side of [1,-1,0]){
      const angle=toward+side*(gap+.14);
      const exit=walkExit(game,p=>{
        const d=distance(origin,p);
        return d>range+PULSE_BAND+18||(d>=40&&Math.abs(angleDelta(aimAngle(origin,p),angle))<gap-Math.asin(17/d));
      });
      if(exit&&distance(exit,game.player)<=96){b.angle=state.angles[0]=angle;b.escape=exit;break;}
    }
    // In a narrow pocket a hold can still be legal even if a full pad cannot fit.
    if(!b.escape&&distance(origin,game.player)>0){
      b.angle=state.angles[0]=toward;
      b.escape=walkExit(game,p=>distance(p,game.player)===0);
    }
  }else{
    b.escape=walkExit(game,p=>{
      if(action==='slam')return distance(p,target)>range+11+18;
      if(action==='sweep')return distance(p,origin)>range+18||
        (distance(p,origin)>36&&Math.abs(angleDelta(aimAngle(origin,p),b.angle))>Math.PI/3+Math.asin(17/distance(p,origin)));
      const x=p.x-origin.x,y=p.y-origin.y,along=x*Math.cos(b.angle)+y*Math.sin(b.angle);
      return along< -29||along>live.quake.length*live.quake.segments+29||
        Math.abs(y*Math.cos(b.angle)-x*Math.sin(b.angle))>live.quake.width/2+29;
    });
  }
  b.timer=Math.max(b.timer,.8,b.escape?walkTime(game,b.escape):1);
}
export function pulseHits(point:Point, origin:Point, radius:number, gapAngle:number, gapDirection?:Point,halfGap=PULSE_GAP):boolean {
  const dx = point.x-origin.x, dy = point.y-origin.y, squared = dx*dx+dy*dy;
  const inner = Math.max(0,radius-PULSE_BAND), outer = radius+PULSE_BAND;
  if (squared < inner*inner || squared > outer*outer) return false;
  if (squared === 0) return true;
  const gap = gapDirection ?? {x:Math.cos(gapAngle),y:Math.sin(gapAngle)};
  return dx*gap.x+dy*gap.y < Math.sqrt(squared)*Math.cos(halfGap);
}

export function floodGeometry(_boss:Point, player:Point, walls:Rect[]=[],worldOffset=0):(Rect&{safe:boolean})[] {
  const width = (WIDTH-48)/3;
  const current = Math.max(0,Math.min(2,Math.floor((player.x-24)/width)));
  const exits = [current-1,current+1].filter(index => index >= 0 && index < 3).map(index => ({
    index,x:24+(index > current ? index : current)*width+(index > current ? 14 : -14),y:player.y,
  })).sort((a,b) => distance(a,player)-distance(b,player));
  const exit = exits.find(point => distance(point,player) <= 70 && !collides(point,11,walls) &&
    !walls.some(wall => wallHit(player,point.x-player.x,0,wall,11)));
  const safe = exit?.index ?? current;
  return [0,1,2].map(index => ({x:24+index*width,y:24-worldOffset,w:width,h:HEIGHT-48,safe:index === safe}));
}

const stripOffset = (game:Game,y:number) => -(game.arena?.rooms?.find(room => room.top<y && y<=room.top+room.h)?.top ?? -Math.floor((HEIGHT-y)/HEIGHT)*HEIGHT);

export function quakeGeometry(origin:Point,angle:number):Point[] {
  return Array.from({length:live.quake.segments},(_,index) => {
    const reach=live.quake.length*(index+0.5);
    return {x:origin.x+Math.cos(angle)*reach,y:origin.y+Math.sin(angle)*reach};
  });
}
export function quakeHits(point:Point,origin:Point,angle:number,segment:number):boolean {
  const center=quakeGeometry(origin,angle)[segment],dx=point.x-center.x,dy=point.y-center.y;
  return Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle))<=live.quake.length/2+11 &&
    Math.abs(-dx*Math.sin(angle)+dy*Math.cos(angle))<=live.quake.width/2+11;
}
export function spitGeometry(origin:Point,target:Point):Point[] {
  const side=unit(target.x-origin.x,target.y-origin.y);
  return [target,...[-1,1].map(sign => ({x:target.x-side.y*live.spit.side*sign,y:target.y+side.x*live.spit.side*sign}))];
}
export function chordGeometry(bodies:Point[]):[Point,Point][] {
  return bodies.flatMap((body,index) => bodies.slice(index+1).map(other => [body,other] as [Point,Point]));
}
export function chordHits(point:Point,bodies:Point[]):boolean {
  return chordGeometry(bodies).some(([from,to]) => circleHit(from,to.x-from.x,to.y-from.y,point,live.chord.width/2+11)!==null);
}
export function canonTarget(player:Point&{vx:number;vy:number},shot:number):Point {
  const lead=shot%2 ? live.canon.lead : 0;
  return {x:player.x+player.vx*lead,y:player.y+player.vy*lead};
}

export function bossLegalActions(boss:Boss,live=false):BossAction[] {
  if (boss.id === 'keeper') return [...(boss.phase2 ? ['pulse','shield','charge','hold','toll','sweep'] as BossAction[] : ['pulse','shield','charge','hold'] as BossAction[]),...(live ? ['quake','ringIn'] as BossAction[] : [])];
  if (boss.id === 'matron') return ['volley','flood','summon','hold',...(live ? ['spit','riptide'] as BossAction[] : [])];
  const alive = boss.bodies.filter(body => body.hp > 0).length;
  return ['volley','hold',...(alive >= 2 ? ['pulse','charge'] as BossAction[] : []),...(alive === 3 ? ['shield'] as BossAction[] : []),
    ...(live && alive ? ['canon'] as BossAction[] : []),...(live && alive>=2 ? ['chord'] as BossAction[] : [])];
}

const HABIT_ACTIONS:Partial<Record<Tactic,BossAction[]>>={far:['ringIn','riptide'],close:['quake','chord'],strafe:['canon','spit'],cover:['spit','quake'],static:['spit','quake']};

function trackAim(game:Game,boss:Boss,state:Pick<BossState,'origins'|'angles'|'floodIds'>):void {
  const lead=boss.action==='spit' ? live.spit.lead : 0;
  const player = game.player;
  const anticipation = boss.action === 'slam' || boss.action === 'charge' ? bossLead(boss) ?? 0 : lead;
  const target = {x:player.x+player.vx*anticipation,y:player.y+player.vy*anticipation};
  if(boss.action==='charge'&&navigatesCover(game,boss)&&!clearChargeLane(game,boss,target)) {
    // A player stepping behind cover cannot drag the warning into an obstructed lane.
    if(!clearChargeLane(game,boss,player))return;
    target.x=player.x;target.y=player.y;
  }
  const aim = boss.action === 'slam' ? slamTarget(boss,target,[...(game.arena?.perimeter ?? BOUNDARY),...game.walls]) : target;
  boss.aimX=aim.x; boss.aimY=aim.y;
  const offset=boss.action==='pulse' || boss.action==='toll' || boss.action==='ringIn' ? Math.PI : 0;
  boss.angle=aimAngle(boss,{x:boss.aimX,y:boss.aimY})+offset;
  state.angles=state.origins.map(origin => aimAngle(origin,{x:boss.aimX,y:boss.aimY})+offset);
  if (boss.action==='flood') {
    const lanes=floodGeometry(boss,{x:boss.aimX,y:boss.aimY},game.walls,worldBossGeometry(game)?stripOffset(game,boss.aimY):0).filter(lane => !lane.safe);
    state.floodIds?.forEach((id,index) => {
      const zone=game.zones.find(zone => zone.id===id),lane=lanes[index];
      if (zone && lane) { zone.x=lane.x+lane.w/2; zone.y=lane.y+lane.h/2; }
    });
  }
}

export function spawnBoss(id:BossId, depth:number, hpScale=1, variant?:BossVariant):Boss {
  const scale = (1+0.2*(depth-1))*hpScale, hp = {keeper:420,matron:520,choir:540}[id]*scale;
  const boss:Boss = {
    id,...(variant ? {variant} : {}),x:400,y:132,hp,maxHp:hp,phase:'recover',action:'hold',timer:1.0,angle:Math.PI/2,aimX:400,aimY:386,
    hit:false,decisions:0,lastActions:[],cooldowns:{},phase2:depth >= 4,
    bodies:id === 'choir' ? [{x:320,y:132,hp:180*scale},{x:400,y:102,hp:180*scale},{x:480,y:132,hp:180*scale}] : [],hitFlash:0,
  };
  const state:BossState = {origins:[],angles:[],actors:[],ringHits:new Set(),elapsed:0,pads:[],contact:null,previousDodge:0,replies:[]};
  states.set(boss,state);
  if (id === 'choir') {
    const bodies = boss.bodies;
    let detachedHp = hp;
    // Combat writes aggregate damage after bossShot selects the struck body.
    Object.defineProperty(boss,'hp',{
      enumerable:true,configurable:true,
      get:() => boss.bodies === bodies ? bodies.reduce((sum,body) => sum+Math.max(0,body.hp),0) : detachedHp,
      set:(next:number) => {
        if (boss.bodies !== bodies) { detachedHp = next; return; }
        const current = bodies.reduce((sum,body) => sum+Math.max(0,body.hp),0);
        const target = state.contact ?? bodies.find(body => body.hp > 0 && body.x === boss.x && body.y === boss.y) ?? bodies.find(body => body.hp > 0);
        if (target) target.hp = Math.max(0,Math.min(180*scale,target.hp+next-current));
        state.contact = null;
        detachedHp = bodies.reduce((sum,body) => sum+Math.max(0,body.hp),0);
      },
    });
    boss.x = bodies[0].x; boss.y = bodies[0].y;
  }
  return boss;
}

function observeReplies(game:Game, state:BossState):void {
  const player = game.player, startedDodge = player.dodgeTime > 0 && state.previousDodge <= 0;
  state.previousDodge = player.dodgeTime;
  for (const pending of state.replies) {
    pending.dodged ||= startedDodge;
    if (game.time+1e-8 < pending.at) continue;
    const nearWall = !lineOfSight(pending.boss,player,game.walls);
    const reply = classifyReply(pending.before,player,pending.boss,pending.dodged,nearWall);
    const count = game.profile.bossDecisions;
    const alpha = Math.max(0.15,1/(count+1));
    for (const key of Object.keys(game.profile.bossReplies) as (keyof typeof game.profile.bossReplies)[]) {
      game.profile.bossReplies[key] = (game.profile.bossReplies[key] ?? 0)*(1-alpha);
    }
    game.profile.bossReplies[reply] = (game.profile.bossReplies[reply] ?? 0)+alpha;
    game.profile.bossDecisions = count+1;
  }
  state.replies = state.replies.filter(pending => pending.at > game.time+1e-8);
}

function focusBody(game:Game, boss:Boss):void {
  if (boss.id !== 'choir') return;
  const alive = boss.bodies.filter(body => body.hp > 0).sort((a,b) => distance(a,game.player)-distance(b,game.player));
  if (alive[0]) { boss.x = alive[0].x; boss.y = alive[0].y; }
}

export function summonPads(game:Game, phase2:boolean,worldOffset=0):(Point&{kind:Kind})[] {
  const candidates = [{x:140,y:100-worldOffset},{x:660,y:100-worldOffset},{x:140,y:350-worldOffset},{x:660,y:350-worldOffset},{x:400,y:340-worldOffset},{x:400,y:70-worldOffset}];
  const centers = candidates.filter(point => distance(point,game.player) >= 180 && !collides(point,26,game.walls))
    .sort((a,b) => distance(b,game.player)-distance(a,game.player));
  const pads:(Point&{kind:Kind})[] = [];
  for (const center of centers) {
    if (pads.length >= 6) break;
    if (pads.some(pad => distance(pad,center) < 90)) continue;
    const pack = [-18,0,18].map(dx => ({x:center.x+dx,y:center.y,kind:'swarmling' as Kind}));
    if (pack.every(pad => !collides(pad,10,game.walls))) pads.push(...pack);
  }
  if (phase2) {
    const pad = centers.find(point => pads.every(existing => distance(existing,point) >= 55));
    if (pad) pads.push({...pad,kind:'acolyte'});
  }
  return pads;
}

function bossLead(boss:Boss):number|undefined {
  return boss.pressure ? Math.min(0.24,boss.pressure.misses*0.08) : undefined;
}

const navigatesCover=(game:Game,boss:Boss)=>!!game.keeperNavigation&&boss.id==="keeper"&&(!boss.variant||!!boss.feet);
const KEEPER_RADIUS=25;
function keeperLeg(game:Game,from:Point,dx:number,dy:number):Point {
  const end={x:from.x+dx,y:from.y+dy},r=KEEPER_RADIUS;
  const walls=(game.arena?.solids??[...BOUNDARY,...game.walls]).filter(w=>
    w.x<Math.max(from.x,end.x)+r&&w.x+w.w>Math.min(from.x,end.x)-r&&
    w.y<Math.max(from.y,end.y)+r&&w.y+w.h>Math.min(from.y,end.y)-r);
  if(!walls.length)return end;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3));
  for(let i=1;i<=steps;i++) {
    const x=from.x+dx*i/steps,y=from.y+dy*i/steps;
    if(walls.some(w=>Math.hypot(Math.max(w.x-x,0,x-w.x-w.w),Math.max(w.y-y,0,y-w.y-w.h))<r))
      return {x:from.x+dx*(i-1)/steps,y:from.y+dy*(i-1)/steps};
  }
  return end;
}

function clearChargeLane(game:Game,boss:Boss,target:Point):boolean {
  const timing=liveBossTiming(game,boss,"charge"), d=distance(boss,target);
  const length=Math.min(timing.speed*timing.active,Math.max(30,d-CHARGE_RADIUS+5));
  const dir=unit(target.x-boss.x,target.y-boss.y), walls=game.arena?.solids??[...BOUNDARY,...game.walls];
  return lineOfSight(boss,target,walls)&&distance(boss,keeperLeg(game,boss,dir.x*length,dir.y*length))>=length-.01;
}

/** Walk around closed charge lanes during recovery; a committed dash remains straight. */
function recoverAroundCover(game:Game,boss:Boss,state:BossState):void {
  const walls=game.arena?.solids??game.walls;
  if(clearChargeLane(game,boss,game.player)) {state.keeperPath=undefined;return;}
  if(!state.keeperPath||game.tick>=(state.keeperPathUntil??0)||distance(boss,state.keeperPath)<5) {
    state.keeperPath=waypoint(boss,game.player,KEEPER_RADIUS,walls,game.arena);
    state.keeperPathUntil=game.tick+12;
  }
  const dir=unit(state.keeperPath.x-boss.x,state.keeperPath.y-boss.y);
  const speed=briskKeeper(game,boss)?120:104;
  move(boss,dir.x*speed*DT,dir.y*speed*DT,KEEPER_RADIUS,walls,game.arena);
  boss.angle=aimAngle(boss,game.player);
}

const repositionsKeeper=(game:Game,boss:Boss)=>!!game.keeperReposition&&navigatesCover(game,boss);
const KEEPER_STEP_SPEED=120;
const KEEPER_STEP_CLEARANCE=BOSS_REPULSE_RADIUS+4;
const stationaryKeeperCasts=new Set<BossAction>(['pulse','ringIn','toll','quake','slam','sweep']);

function keeperStepClearsPlayer(from:Point,to:Point,player:Point):boolean {
  const dx=to.x-from.x,dy=to.y-from.y;
  const t=Math.max(0,Math.min(1,((player.x-from.x)*dx+(player.y-from.y)*dy)/(dx*dx+dy*dy)));
  return distance(player,{x:from.x+dx*t,y:from.y+dy*t})>=KEEPER_STEP_CLEARANCE;
}

/** Change the next casting origin inside the existing recovery window. */
function planKeeperStep(game:Game,boss:Boss,state:BossState):void {
  const player=game.player,d=distance(boss,player);
  if(d<KEEPER_STEP_CLEARANCE||!clearChargeLane(game,boss,player))return;
  const toward=unit(player.x-boss.x,player.y-boss.y),side=state.keeperSide??1;
  const radial=d>230?.60:d<165?-.60:.12;
  const length=Math.min(36,boss.timer*KEEPER_STEP_SPEED);
  if(length<24)return;
  for(const sign of [side,-side]){
    const heading=unit(toward.x*radial-toward.y*sign,toward.y*radial+toward.x*sign);
    const goal=keeperLeg(game,boss,heading.x*length,heading.y*length);
    if(distance(boss,goal)<length-.01||!keeperStepClearsPlayer(boss,goal,player)||
      !clearChargeLane(game,{...boss,...goal},player))continue;
    state.keeperStep=goal;
    state.keeperSide=-sign;
    return;
  }
}

function advanceKeeperStep(game:Game,boss:Boss,state:BossState,goal:Point):void {
  const delta=distance(boss,goal);
  if(delta<.01||!keeperStepClearsPlayer(boss,goal,game.player)){
    state.keeperStep=null;
    return;
  }
  const speed=Math.min(delta,KEEPER_STEP_SPEED*DT);
  const dir=unit(goal.x-boss.x,goal.y-boss.y);
  const end=keeperLeg(game,boss,dir.x*speed,dir.y*speed);
  if(distance(boss,end)<speed-.01){
    state.keeperStep=null;
    return;
  }
  Object.assign(boss,end);
  boss.angle=aimAngle(boss,game.player);
  if(speed===delta)state.keeperStep=null;
}

function keeperFamily(action:BossAction):KeeperFamily|undefined {
  switch(action){
    case 'pulse': case 'ringIn': case 'toll': return 'ring';
    case 'charge': case 'quake': return 'lane';
    case 'sweep': return 'close';
    case 'slam': return 'leap';
  }
}

function keeperChoice(game:Game,boss:Boss,state:BossState,legal:BossAction[]):Decision {
  const player=game.player,d=distance(boss,player);
  const toward=unit(player.x-boss.x,player.y-boss.y);
  const lateral=Math.min(1,Math.abs(toward.x*player.vy-toward.y*player.vx)/PLAYER_WALK_SPEED);
  const clear=lineOfSight(boss,player,game.arena?.solids??game.walls);
  const table:Decision['table']={};
  const ranked: {action:BossAction; score:number}[]=[];
  for(const action of legal){
    if((boss.cooldowns[action]??0)>1e-8)continue;
    const family=keeperFamily(action);
    if(!family)continue;
    const timing=liveBossTiming(game,boss,action);
    let fit:number;
    switch(action){
      case 'sweep': fit=clear&&d<=timing.range?5:-1;break;
      case 'slam': fit=clear&&d<=245+timing.range?3.7+lateral*.4:-1;break;
      case 'charge': fit=d<=timing.speed*timing.active+CHARGE_RADIUS?4.2-1.5*lateral:-1;break;
      case 'quake': fit=clear&&d<=timing.range?3.9-1.2*lateral:-1;break;
      default: fit=d<=timing.range+PULSE_BAND?3.6+lateral*.8+(action==='toll' ? .2 : 0):-1;
    }
    if(fit<0)continue;
    const recent=(state.keeperOutcomes??[]).filter(outcome=>game.tick-outcome.tick<=600&&outcome.family===family);
    const consecutiveMisses=recent.length-(recent.map(outcome=>outcome.hit).lastIndexOf(true)+1);
    const dodgeSeen=consecutiveMisses>0&&recent.at(-1)?.dodged;
    const repeatPenalty=boss.lastActions.at(-1)===action ? .7 : 0;
    const score=fit-repeatPenalty-Math.min(2,consecutiveMisses)*.85-(dodgeSeen ? .35 : 0);
    table[action]={fit,consecutiveMisses,repeatPenalty,dodgeSeen:Number(!!dodgeSeen),score};
    ranked.push({action,score});
  }
  ranked.sort((a,b)=>b.score-a.score);
  for(const {action} of ranked){
    if(keeperAreaActions.has(action)){
      const probe={...boss,action};
      const cast={origins:[{x:boss.x,y:boss.y}],angles:[boss.angle]};
      trackAim(game,probe,cast);
      const {range}=liveBossTiming(game,boss,action);
      if(action==='slam'&&distance({x:probe.aimX,y:probe.aimY},player)>range+11)continue;
      const route=planAreaEscape(game,probe,cast,range);
      table[action].walkable=Number(!!route);
      if(!route)continue;
    }
    return {action,aimOffset:0,replies:[],table,plies:1};
  }
  return {action:legal.includes('shield')&&(boss.cooldowns.shield??0)<=1e-8&&d<116?'shield':'hold',
    aimOffset:0,replies:[],table,plies:1};
}

function commitAction(game:Game, boss:Boss, state:BossState):void {
  focusBody(game,boss);
  const liveBoss=liveBosses(game);
  const legal = bossLegalActions(boss,liveBoss).filter(action => action !== 'summon' || game.enemies.filter(enemy => enemy.hp > 0).length <= (boss.phase2 ? 2 : 3));
  if (boss.variant === 'sluiceRegent' && !legal.includes('sweep')) legal.push('sweep');
  const misses = boss.pressure?.misses ?? 0;
  if (boss.pressure && misses >= (boss.variant === 'floodSmith' ? 1 : 2)) {
    if (!legal.includes('charge')) legal.push('charge');
    legal.push('slam');
  }
  if(boss.feet&&boss.variant==='floodSmith'&&!legal.includes('slam'))legal.push('slam');
  if(navigatesCover(game,boss)&&!clearChargeLane(game,boss,game.player)) {
    const blocked=legal.indexOf('charge');
    if(blocked>=0)legal.splice(blocked,1);
  }
  const opening=boss.feet&&chooseOpening(game,boss,boss.feet,legal);
  if(boss.feet) {
    if(!opening){boss.timer=0;return;}
    boss.feet.ticks=0;
    boss.feet.walking=false;
  }
  const weights=liveBoss && game.player.build ? weightsFor(game.profile,game.player.build) : null;
  const habit=weights ? (Object.keys(weights) as Tactic[]).sort((a,b) => weights[b]-weights[a])[0] : undefined;
  const leadSeconds = bossLead(boss);
  const snapshot = {
    id:boss.id,depth:game.depth,phase2:boss.phase2,boss,bodies:boss.bodies.filter(body => body.hp > 0),hpFraction:boss.hp/boss.maxHp,
    player:game.player,walls:game.walls,incoming:game.projectiles.filter(shot => shot.owner === 'player' && distance(shot,boss) < 250).length,
    cooldowns:boss.cooldowns,lastActions:boss.lastActions,legal,
    ...(boss.pressure ? {misses,leadSeconds,perimeter:game.arena?.perimeter} : {}),...(worldBossGeometry(game)?{stripOffset:stripOffset(game,game.player.y)}:{}),...(habit ? {preferred:HABIT_ACTIONS[habit] ?? []} : {}),
  };
  const keeperPolicy=game.keeperPolicy&&repositionsKeeper(game,boss);
  const decision:Decision = opening ? {action:opening,aimOffset:0,replies:[],table:{},plies:1} : keeperPolicy ? keeperChoice(game,boss,state,legal) : game.bossPolicy === 'script' ? scriptedBossAction(snapshot) :
    game.bossPolicy === 'mcts' ? mctsBossAction(snapshot,game.profile) : chooseBossAction(snapshot,game.profile);
  game.onBossDecision?.(snapshot,decision);
  boss.action = decision.action;
  boss.lastActions = [...boss.lastActions.slice(-1),boss.action];
  boss.decisions++;
  if (timingDamage(boss,game)) boss.pressure!.casts.push({id:boss.decisions,hit:false,active:true,...(keeperPolicy?{action:boss.action}:{})});
  boss.phase = 'telegraph';
  const timing = liveBossTiming(game,boss), targetAngle = aimAngle(boss,game.player)+(boss.action==='charge'&&navigatesCover(game,boss)?0:decision.aimOffset);
  const telegraph=liveBoss ? Math.max(STRIP_SETTINGS.live.telegraphFloor,timing.telegraph) : timing.telegraph;
  boss.timer = game.rushOn ? rushDuration(game,boss,-1,telegraph) : telegraph;
  if(guidedToll(game,boss))boss.timer=Math.max(.72,boss.timer);
  boss.angle = targetAngle+(boss.action === 'pulse' || boss.action === 'toll' ? Math.PI : 0);
  boss.aimX = boss.x+Math.cos(targetAngle)*distance(boss,game.player);
  boss.aimY = boss.y+Math.sin(targetAngle)*distance(boss,game.player);
  boss.hit = false;
  boss.cooldowns[boss.action] = timing.cooldown;
  state.elapsed = 0; state.ringHits.clear(); state.contact = null;
  state.actors = boss.id === 'choir' ? boss.bodies.filter(body => body.hp > 0) : [boss];
  if (boss.id === 'choir' && (boss.action === 'charge' || boss.action === 'hold')) {
    state.actors = [...state.actors].sort((a,b) => distance(a,game.player)-distance(b,game.player)).slice(0,1);
  }
  state.origins = state.actors.map(body => ({x:body.x,y:body.y}));
  state.angles = state.origins.map(origin => aimAngle(origin,{x:boss.aimX,y:boss.aimY})+(boss.action === 'pulse' || boss.action === 'toll' ? Math.PI : 0));
  state.pads = boss.action === 'summon' ? summonPads(game,boss.phase2,worldBossGeometry(game)?stripOffset(game,boss.y):0) : [];
  if (liveBoss) { state.floodIds=[]; state.shots=0; trackAim(game,boss,state); }
  if(guidedToll(game,boss))boss.angle=state.angles[0]=tollLane(game,boss);
  if(guidedEscape(game,boss)){
    delete boss.escapeRoute;
    if(keeperAreaActions.has(boss.action)){
      const route=planAreaEscape(game,boss,state,timing.range);
      if(!route){deferArea(game,boss);return;}
      boss.escapeRoute=route;
      boss.timer=Math.max(boss.timer,escapeTicks(route)*DT);
    }
  }else if(guidedArea(game,boss))announceArea(game,boss,state,timing.range);
  if (boss.action === 'flood') {
    for (const lane of floodGeometry(boss,game.player,game.walls,worldBossGeometry(game)?stripOffset(game,game.player.y):0).filter(lane => !lane.safe)) {
      const warning=liveBoss ? boss.timer : timing.telegraph;
      const zone=addZone(game,{kind:'flood',x:lane.x+lane.w/2,y:lane.y+lane.h/2,r:0,w:lane.w,h:lane.h,
        life:warning+3,maxLife:warning+3,owner:'enemy',...bossCast(boss),slow:0.3,dps:timing.damage,blocksSight:false,armIn:warning});
      if (liveBoss) state.floodIds!.push(zone.id);
    }
  }
  for (const pad of state.pads) addZone(game,{kind:'mark',x:pad.x,y:pad.y,r:22,life:timing.telegraph+1,maxLife:timing.telegraph+1,
    owner:'enemy',slow:0,dps:0,blocksSight:false,armIn:0});
  state.replies.push({at:game.time+1,before:{x:game.player.x,y:game.player.y},boss:{x:boss.x,y:boss.y},dodged:false});
  emit(game,{type:'decision',x:boss.x,y:boss.y,tag:boss.action});
  emit(game,{type:'telegraph',x:boss.aimX,y:boss.aimY,tag:boss.action});
}

function timingDamage(boss:Boss, game:Game):boolean {
  return !!boss.pressure && bossTiming(boss.action,game.depth).damage>0;
}

function bossCast(boss:Boss):{bossCast?:number} {
  return boss.pressure ? {bossCast:boss.decisions} : {};
}

function startActive(game:Game, boss:Boss, state:BossState):void {
  const timing = liveBossTiming(game,boss);
  boss.phase = 'active'; boss.timer = timing.active; state.elapsed = 0;
  if (liveBosses(game) && boss.action==='spit') for (const target of spitGeometry(boss,{x:boss.aimX,y:boss.aimY})) {
    spawnProjectile(game,{x:boss.x,y:boss.y,vx:0,vy:0,tx:target.x,ty:target.y,flight:live.spit.flight,life:live.spit.flight+DT,
      radius:live.spit.radius,bounces:0,damage:timing.damage,owner:'enemy',source:boss.id,motion:'lob',pierce:0,ownerId:-1,cast:boss.rush?.casts ?? 0,...bossCast(boss)});
  }
  if (liveBosses(game) && boss.action==='riptide') addZone(game,{kind:'flood',x:boss.x,y:boss.y,r:timing.range,
    life:timing.active,maxLife:timing.active,owner:'enemy',...bossCast(boss),slow:0,dps:timing.damage,blocksSight:false,armIn:0});
  if (boss.action === 'volley') {
    for (let index=0; index<state.actors.length; index++) {
      const actor = state.actors[index];
      if ('hp' in actor && (actor as Body).hp <= 0) continue;
      for (const offset of VOLLEY_SPREAD) {
        const angle = state.angles[index]+offset;
        spawnProjectile(game,{x:actor.x,y:actor.y,vx:Math.cos(angle)*timing.speed,vy:Math.sin(angle)*timing.speed,
          life:2,bounces:0,damage:timing.damage,owner:'enemy',source:boss.id,motion:'shot',pierce:0,
          ...(game.rushOn ? {ownerId:-1,cast:boss.rush?.casts ?? 0} : {}),...bossCast(boss)});
      }
    }
  }
  if (boss.action === 'summon') {
    for (const pad of state.pads) {
      if (game.enemies.filter(enemy => enemy.hp > 0).length >= 9) break;
      const enemy = spawnEnemy(game,{...pad,affix:null});
      enemy.timer = 1;
    }
    emit(game,{type:'wave',x:boss.x,y:boss.y,tag:'summon'});
  }
}

export function advanceStraight(point:Point, angle:number, speed:number, walls:Rect[],boundaries:Rect[]=BOUNDARY):Point {
  const before = {x:point.x,y:point.y}, dx = Math.cos(angle)*speed*DT, dy = Math.sin(angle)*speed*DT;
  let travel = 1;
  for (const wall of [...boundaries,...walls]) {
    const hit = wallHit(point,dx,dy,wall,25);
    if (hit) travel = Math.min(travel,Math.max(0,hit.t-1e-6));
  }
  point.x += dx*travel; point.y += dy*travel;
  return before;
}

function activeAction(game:Game, boss:Boss, state:BossState):void {
  const timing = liveBossTiming(game,boss);
  const liveBoss=liveBosses(game);
  state.elapsed += DT;
  if (boss.action==='slam') {
    const origin = state.origins[0], target = {x:boss.aimX,y:boss.aimY};
    const fraction = Math.min(1,state.elapsed/slamTravel(game,boss));
    boss.x = origin.x+(target.x-origin.x)*fraction;
    boss.y = origin.y+(target.y-origin.y)*fraction;
    if (!boss.hit && fraction===1 && distance(boss,game.player)<=timing.range+11 && lineOfSight(boss,game.player,game.walls)) {
      boss.hit = hurtPlayer(game,timing.damage,boss.id);
    }
  } else if (liveBoss && boss.action==='quake') {
    for (let segment=0;segment<live.quake.segments;segment++) {
      const age=state.elapsed-segment*quakeInterval(game,boss),key=String(segment);
      if (age>=0 && age<=live.quake.eruption && !state.ringHits.has(key) && quakeHits(game.player,state.origins[0],boss.angle,segment) && hurtPlayer(game,timing.damage,boss.id)) {
        state.ringHits.add(key); boss.hit=true;
      }
    }
  } else if (liveBoss && boss.action==='ringIn') {
    if (!boss.hit && pulseHits(game.player,state.origins[0],timing.range*Math.max(0,1-state.elapsed/timing.active),boss.angle)) boss.hit=hurtPlayer(game,timing.damage,boss.id);
  } else if (liveBoss && boss.action==='riptide') {
    if (game.player.dodgeTime<=0) {
      const pull=unit(boss.x-game.player.x,boss.y-game.player.y);
      move(game.player,pull.x*live.riptide.pull*DT,pull.y*live.riptide.pull*DT,11,game.walls,game.arena);
    }
  } else if (liveBoss && boss.action==='canon') {
    const shot=state.shots ?? 0;
    if (shot<live.canon.shots && state.elapsed+1e-8>=shot*live.canon.interval) {
      const target=canonTarget(game.player,shot);
      for (const actor of state.actors) {
        if ('hp' in actor && (actor as Body).hp<=0) continue;
        const angle=aimAngle(actor,target);
        spawnProjectile(game,{x:actor.x,y:actor.y,vx:Math.cos(angle)*timing.speed,vy:Math.sin(angle)*timing.speed,
          life:2,bounces:0,damage:timing.damage,owner:'enemy',source:boss.id,motion:'shot',pierce:0,ownerId:-1,cast:boss.rush?.casts ?? 0,...bossCast(boss)});
      }
      state.shots=shot+1;
    }
  } else if (liveBoss && boss.action==='chord') {
    if (!boss.hit && chordHits(game.player,boss.bodies.filter(body => body.hp>0))) boss.hit=hurtPlayer(game,timing.damage,boss.id);
  }
  if (boss.action === 'pulse' || boss.action === 'toll') {
    const delays = boss.action === 'toll' ? TOLL_DELAYS : [0];
    const travel = boss.action === 'toll' ? TOLL_TRAVEL : timing.active;
    for (let body=0; body<state.actors.length; body++) {
      const actor = state.actors[body];
      if ('hp' in actor && (actor as Body).hp <= 0) continue;
      for (let ring=0; ring<delays.length; ring++) {
        const age = state.elapsed-delays[ring], key = body+'/'+ring;
        if (age < 0 || age > travel || state.ringHits.has(key)) continue;
        if (pulseHits(game.player,state.origins[body],timing.range*age/travel,state.angles[body],undefined,guidedToll(game,boss)?TOLL_LANE:PULSE_GAP) && hurtPlayer(game,timing.damage,boss.id)) {
          state.ringHits.add(key); boss.hit = true;
        }
      }
    }
  } else if (boss.action === 'charge' || boss.action === 'hold' || boss.action === 'shield') {
    for (let index=0; index<state.actors.length; index++) {
      const actor = state.actors[index];
      if ('hp' in actor && (actor as Body).hp <= 0) continue;
      const routed=navigatesCover(game,boss),angle=state.angles[index];
      const before=routed ? {x:actor.x,y:actor.y} : advanceStraight(actor,angle,timing.speed,game.walls,worldBossGeometry(game)&&game.arena?game.arena.perimeter:BOUNDARY);
      if(routed)Object.assign(actor,keeperLeg(game,actor,Math.cos(angle)*timing.speed*DT,Math.sin(angle)*timing.speed*DT));
      const routedCharge=boss.action==='charge'&&routed;
      if (boss.action === 'charge' && !boss.hit && circleHit(before,actor.x-before.x,actor.y-before.y,game.player,CHARGE_RADIUS) !== null &&
          (!routedCharge||lineOfSight(actor,game.player,game.arena?.solids??game.walls))) {
        boss.hit = hurtPlayer(game,timing.damage,boss.id);
      }
      if(routedCharge&&distance(before,actor)<timing.speed*DT-0.01)boss.timer=0;
    }
    focusBody(game,boss);
  } else if (boss.action === 'sweep' && !boss.hit && distance(boss,game.player) <= timing.range &&
      Math.abs(angleDelta(aimAngle(boss,game.player),boss.angle)) <= Math.PI/3) {
    boss.hit = hurtPlayer(game,timing.damage,boss.id);
  }
}

/** Nearest actual singer, not the Choir group's moving focus point. */
function repulseAnchor(boss:Boss,p:Point):{at:Point;body?:number} {
  let body:number|undefined, best=Infinity;
  if(boss.id==='choir') boss.bodies.forEach((b,i)=>{
    const d=distance(b,p);
    if(b.hp>0&&d<best) { body=i; best=d; }
  });
  return body===undefined ? {at:boss} : {at:boss.bodies[body],body};
}

export function noteBossBurst(game:Game,boss:Boss,amount:number):void {
  if(!game.combatPacingKit||boss.repulse||amount<=0||distance(repulseAnchor(boss,game.player).at,game.player)>REPULSE.close) return;
  const crowd=boss.crowd??={damage:0,coolUntil:0};
  if(game.tick<crowd.coolUntil) return;
  if(crowd.damageSince===undefined||game.tick-crowd.damageSince>REPULSE.burst) {
    crowd.damage=0; crowd.damageSince=game.tick;
  }
  crowd.damage+=amount;
}

export function repulseDamageScale(game:Game,boss:Boss):number {
  const r=boss.repulse;
  return game.combatPacingKit&&r?.phase==='brace'&&distance(r,game.player)<=BOSS_REPULSE_RADIUS ? .65 : 1;
}

function repulseStep(game:Game,boss:Boss):boolean {
  if(!game.combatPacingKit) return false;
  const {tick,player}=game;
  const active=boss.repulse;
  if(active) {
    if(active.body!==undefined&&boss.bodies[active.body]?.hp<=0) { delete boss.repulse; return true; }
    if(boss.escapeRoute&&!boss.escapeRoute.blocked&&!clearEscapeRoute(game,boss.escapeRoute)){
      if(active.phase==='brace'){
        emit(game,{type:'decision',x:active.x,y:active.y,tag:'keeper-deferred:repulse'});
        delete boss.repulse; delete boss.escapeRoute;
        return true;
      }
      boss.escapeRoute.blocked=true;
    }
    if(tick<active.until) return true;
    if(active.phase==='brace') {
      emit(game,{type:'bossRepulse',x:active.x,y:active.y,tag:boss.variant??boss.id});
      if(distance(active,player)<=BOSS_REPULSE_RADIUS && lineOfSight(active,player,game.walls) && hurtPlayer(game,REPULSE.damage,boss.id)) {
        const a=distance(active,player)>.01 ? aimAngle(active,player) : active.angle;
        move(player,Math.cos(a)*REPULSE.push,Math.sin(a)*REPULSE.push,PLAYER_RADIUS,game.walls,game.arena);
      }
      active.phase='release'; active.since=tick; active.until=tick+REPULSE.release;
    } else if(active.phase==='release') {
      active.phase='recover'; active.since=tick; active.until=tick+REPULSE.recover;
      delete boss.escapeRoute;
    } else { delete boss.repulse; boss.timer=Math.min(boss.timer,.15); }
    return true;
  }
  const {at,body}=repulseAnchor(boss,player);
  const crowd=boss.crowd??={damage:0,coolUntil:0};
  if(tick<crowd.coolUntil||distance(at,player)>REPULSE.close||!lineOfSight(at,player,game.walls)) {
    delete crowd.nearSince; return false;
  }
  crowd.nearSince??=tick;
  const burst=crowd.damageSince!==undefined&&tick-crowd.damageSince<=REPULSE.burst
    && crowd.damage>=Math.max(30,boss.maxHp*.10);
  // Finish the current attack; a normal recovery still allows a punish window.
  if(boss.phase!=='recover'||boss.timer>.28||(!burst&&tick-crowd.nearSince<REPULSE.linger)) return false;
  let brace=REPULSE.brace;
  if(guidedEscape(game,boss)){
    const route=escapeRoute(game,p=>distance(at,p)>BOSS_REPULSE_RADIUS+14);
    if(!route){
      crowd.coolUntil=tick+24;
      emit(game,{type:'decision',x:at.x,y:at.y,tag:'keeper-deferred:repulse'});
      return false;
    }
    boss.escapeRoute=route;
    brace=Math.max(brace,escapeTicks(route));
  }else if(guidedArea(game,boss)){
    const exit=walkExit(game,p=>distance(at,p)>BOSS_REPULSE_RADIUS+18);
    if(!exit)return false;
    boss.escape=exit;
    brace=Math.max(48,Math.ceil(walkTime(game,exit)/DT));
  }
  boss.repulse={phase:'brace',since:tick,until:tick+brace,x:at.x,y:at.y,angle:aimAngle(at,player),...(body===undefined?{}:{body})};
  boss.crowd={damage:0,coolUntil:tick+brace+REPULSE.cooldown};
  emit(game,{type:'bossBrace',x:at.x,y:at.y,tag:boss.variant??boss.id,amount:brace*DT});
  return true;
}

export function updateBoss(game:Game, boss:Boss):void {
  const state = states.get(boss)!;
  observeReplies(game,state);
  if (boss.hp <= 0) return;
  if (game.adaptiveBossKit) {
    boss.pressure ??= {misses:0,casts:[]};
    settleBossCasts(game,boss,state);
  }
  boss.phase2 ||= boss.hp <= boss.maxHp*0.5 || game.depth >= 4;
  for (const action of Object.keys(boss.cooldowns) as BossAction[]) boss.cooldowns[action] = Math.max(0,(boss.cooldowns[action] ?? 0)-DT);
  if(game.keeperPolicy&&game.player.dodgeTime>0){
    const cast=boss.pressure?.casts.at(-1);
    if(cast?.action&&cast.active)cast.dodged=true;
  }
  if(boss.feet)boss.feet.walking=false;
  if (repulseStep(game,boss)) {
    if(state.keeperStep)state.keeperStep=null;
    return;
  }
  boss.timer -= DT;
  if (boss.phase === 'recover') {
    focusBody(game,boss);
    if(boss.feet){
      if(boss.timer>1e-8)return;
      boss.timer=0;
      if(takeSteps(game,boss,boss.feet,DT))commitAction(game,boss,state);
      return;
    }
    if(state.keeperStep)advanceKeeperStep(game,boss,state,state.keeperStep);
    else if(state.keeperStep===undefined&&navigatesCover(game,boss))recoverAroundCover(game,boss,state);
    if (boss.timer <= 1e-8) {
      state.keeperStep=undefined;
      commitAction(game,boss,state);
    }
  } else if (boss.phase === 'telegraph') {
    if(boss.escapeRoute&&!clearEscapeRoute(game,boss.escapeRoute)){deferArea(game,boss);return;}
    if (liveBosses(game) && !repositionsKeeper(game,boss) && !guidedToll(game,boss) && !(guidedArea(game,boss)&&['pulse','ringIn','sweep','quake','slam'].includes(boss.action)) && boss.timer>STRIP_SETTINGS.live.lock) trackAim(game,boss,state);
    if (boss.timer <= 1e-8) startActive(game,boss,state);
  } else {
    if(boss.escapeRoute&&!boss.escapeRoute.blocked&&!clearEscapeRoute(game,boss.escapeRoute))boss.escapeRoute.blocked=true;
    activeAction(game,boss,state);
    if (boss.timer <= 1e-8) {
      const cast = boss.pressure?.casts.find(cast => cast.id === boss.decisions);
      if (cast) { cast.active = false; cast.hit ||= boss.hit; }
      if (game.rushOn && ['pulse','toll','charge','sweep'].includes(boss.action)) rushOutcome(boss,boss.rush?.casts ?? 0,boss.hit);
      delete boss.escapeRoute;
      boss.phase = 'recover'; boss.timer = guidedToll(game,boss)?TOLL_RECOVERY:bossTiming(boss.action,game.depth).recover;
      if(!boss.feet&&repositionsKeeper(game,boss)){
        state.keeperCasts=stationaryKeeperCasts.has(boss.action)?(state.keeperCasts??0)+1:0;
        if(state.keeperCasts>=2){
          state.keeperCasts=0;
          planKeeperStep(game,boss,state);
        }
      }
    }
  }
}

/** Metal stance and ensemble support blunt a hit, but neither rig carries a physical shield. */
export function bossArmor(game:Game,boss:Boss,shot:Projectile|null):number {
  if(!game.simpleKit || !shot || shot.motion==='lob' || boss.action!=='shield' ||
    boss.phase==='recover' || boss.repulse) return 1;
  const state=states.get(boss);
  const actor=state?.contact??boss;
  if(boss.id==='choir') return boss.bodies[1]===actor && boss.bodies.filter(body=>body.hp>0).length===3 ? .80 : 1;
  if(boss.id!=='keeper') return 1;
  const angle=state?.angles[state.actors.indexOf(actor)]??boss.angle;
  const incoming=unit(-shot.vx,-shot.vy);
  return incoming.x*Math.cos(angle)+incoming.y*Math.sin(angle)>.52 ? .70 : 1;
}
export function bossShot(game:Game, boss:Boss, shot:Projectile):'hit'|'block' {
  const state = states.get(boss)!;
  const contactId = shot.hitIds.at(-1);
  const indexed = shot.motion !== 'lob' && contactId !== undefined ? boss.bodies[-100-contactId] : undefined;
  const body = indexed && indexed.hp > 0 ? indexed : boss.bodies.filter(body => body.hp > 0).sort((a,b) => distance(a,shot)-distance(b,shot))[0];
  if (!game.simpleKit && boss.action === 'shield' && boss.phase !== 'recover' && shot.motion !== 'lob') {
    if (boss.id === 'choir' && boss.bodies.filter(body => body.hp > 0).length === 3 && body === boss.bodies[1]) return 'block';
    const incoming = unit(-shot.vx,-shot.vy);
    const actor = body ?? boss, index = state.actors.indexOf(actor), angle = state.angles[index] ?? boss.angle;
    if (incoming.x*Math.cos(angle)+incoming.y*Math.sin(angle) > 0.52) return 'block';
  }
  state.contact = body ?? null;
  return 'hit';
}
