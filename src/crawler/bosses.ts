import type { BossId, Kind } from './content.ts';
import type { BossAction } from './champion.ts';
import { aimAngle, angleDelta, bossTiming, chooseBossAction, mctsBossAction, scriptedBossAction, CHARGE_RADIUS, PULSE_BAND, PULSE_GAP, TOLL_DELAYS, TOLL_TRAVEL, VOLLEY_SPREAD } from './champion.ts';
import type { Point, Rect } from './planner.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import type { Game } from './simulation.ts';
import { DT, spawnEnemy } from './simulation.ts';
import type { Projectile } from './combat.ts';
import { addZone, emit, hurtPlayer, spawnProjectile } from './combat.ts';
import { BOUNDARY, circleHit, collides, distance, lineOfSight, unit, wallHit } from './geometry.ts';
import { classifyReply } from './profile.ts';

export interface Boss extends Point { id:BossId; hp:number; maxHp:number; phase:'telegraph'|'active'|'recover'; action:BossAction;
  timer:number; angle:number; aimX:number; aimY:number; hit:boolean; decisions:number; lastActions:BossAction[];
  cooldowns:Partial<Record<BossAction,number>>; phase2:boolean; bodies:(Point&{hp:number})[]; hitFlash:number }

type Body = Point&{hp:number};
interface BossState {
  origins:Point[]; angles:number[]; actors:Point[]; ringHits:Set<string>; elapsed:number;
  pads:(Point&{kind:Kind})[]; contact:Body|null; previousDodge:number;
  replies:{at:number;before:Point;boss:Point;dodged:boolean}[];
}
const states = new WeakMap<Boss,BossState>();

export function pulseHits(point:Point, origin:Point, radius:number, gapAngle:number, gapDirection?:Point):boolean {
  const dx = point.x-origin.x, dy = point.y-origin.y, squared = dx*dx+dy*dy;
  const inner = Math.max(0,radius-PULSE_BAND), outer = radius+PULSE_BAND;
  if (squared < inner*inner || squared > outer*outer) return false;
  if (squared === 0) return true;
  const gap = gapDirection ?? {x:Math.cos(gapAngle),y:Math.sin(gapAngle)};
  return dx*gap.x+dy*gap.y < Math.sqrt(squared)*Math.cos(PULSE_GAP);
}

export function floodGeometry(_boss:Point, player:Point, walls:Rect[]=[]):(Rect&{safe:boolean})[] {
  const width = (WIDTH-48)/3;
  const current = Math.max(0,Math.min(2,Math.floor((player.x-24)/width)));
  const exits = [current-1,current+1].filter(index => index >= 0 && index < 3).map(index => ({
    index,x:24+(index > current ? index : current)*width+(index > current ? 14 : -14),y:player.y,
  })).sort((a,b) => distance(a,player)-distance(b,player));
  const exit = exits.find(point => distance(point,player) <= 70 && !collides(point,11,walls) &&
    !walls.some(wall => wallHit(player,point.x-player.x,0,wall,11)));
  const safe = exit?.index ?? current;
  return [0,1,2].map(index => ({x:24+index*width,y:24,w:width,h:HEIGHT-48,safe:index === safe}));
}

export function bossLegalActions(boss:Boss):BossAction[] {
  if (boss.id === 'keeper') return boss.phase2 ? ['pulse','shield','charge','hold','toll','sweep'] : ['pulse','shield','charge','hold'];
  if (boss.id === 'matron') return ['volley','flood','summon','hold'];
  const alive = boss.bodies.filter(body => body.hp > 0).length;
  return ['volley','hold',...(alive >= 2 ? ['pulse','charge'] as BossAction[] : []),...(alive === 3 ? ['shield'] as BossAction[] : [])];
}

export function spawnBoss(id:BossId, depth:number):Boss {
  const scale = 1+0.2*(depth-1), hp = {keeper:420,matron:520,choir:540}[id]*scale;
  const boss:Boss = {
    id,x:400,y:132,hp,maxHp:hp,phase:'recover',action:'hold',timer:1.0,angle:Math.PI/2,aimX:400,aimY:386,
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

function summonPads(game:Game, phase2:boolean):(Point&{kind:Kind})[] {
  const candidates = [{x:140,y:100},{x:660,y:100},{x:140,y:350},{x:660,y:350},{x:400,y:340},{x:400,y:70}];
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

function commitAction(game:Game, boss:Boss, state:BossState):void {
  focusBody(game,boss);
  const legal = bossLegalActions(boss).filter(action => action !== 'summon' || game.enemies.filter(enemy => enemy.hp > 0).length <= (boss.phase2 ? 2 : 3));
  const snapshot = {
    id:boss.id,depth:game.depth,phase2:boss.phase2,boss,bodies:boss.bodies.filter(body => body.hp > 0),hpFraction:boss.hp/boss.maxHp,
    player:game.player,walls:game.walls,incoming:game.projectiles.filter(shot => shot.owner === 'player' && distance(shot,boss) < 250).length,
    cooldowns:boss.cooldowns,lastActions:boss.lastActions,legal,
  };
  const decision = game.bossPolicy === 'script' ? scriptedBossAction(snapshot) :
    game.bossPolicy === 'mcts' ? mctsBossAction(snapshot,game.profile) : chooseBossAction(snapshot,game.profile);
  game.onBossDecision?.(snapshot,decision);
  boss.action = decision.action;
  boss.lastActions = [...boss.lastActions.slice(-1),boss.action];
  boss.decisions++;
  boss.phase = 'telegraph';
  const timing = bossTiming(boss.action,game.depth), targetAngle = aimAngle(boss,game.player)+decision.aimOffset;
  boss.timer = timing.telegraph;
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
  state.pads = boss.action === 'summon' ? summonPads(game,boss.phase2) : [];
  if (boss.action === 'flood') {
    for (const lane of floodGeometry(boss,game.player,game.walls).filter(lane => !lane.safe)) {
      addZone(game,{kind:'flood',x:lane.x+lane.w/2,y:lane.y+lane.h/2,r:0,w:lane.w,h:lane.h,
        life:timing.telegraph+3,maxLife:timing.telegraph+3,owner:'enemy',slow:0.3,dps:timing.damage,blocksSight:false,armIn:timing.telegraph});
    }
  }
  for (const pad of state.pads) addZone(game,{kind:'mark',x:pad.x,y:pad.y,r:22,life:timing.telegraph+1,maxLife:timing.telegraph+1,
    owner:'enemy',slow:0,dps:0,blocksSight:false,armIn:0});
  state.replies.push({at:game.time+1,before:{x:game.player.x,y:game.player.y},boss:{x:boss.x,y:boss.y},dodged:false});
  emit(game,{type:'decision',x:boss.x,y:boss.y,tag:boss.action});
  emit(game,{type:'telegraph',x:boss.aimX,y:boss.aimY,tag:boss.action});
}

function startActive(game:Game, boss:Boss, state:BossState):void {
  boss.phase = 'active'; boss.timer = bossTiming(boss.action,game.depth).active; state.elapsed = 0;
  const timing = bossTiming(boss.action,game.depth);
  if (boss.action === 'volley') {
    for (let index=0; index<state.actors.length; index++) {
      const actor = state.actors[index];
      if ('hp' in actor && (actor as Body).hp <= 0) continue;
      for (const offset of VOLLEY_SPREAD) {
        const angle = state.angles[index]+offset;
        spawnProjectile(game,{x:actor.x,y:actor.y,vx:Math.cos(angle)*timing.speed,vy:Math.sin(angle)*timing.speed,
          life:2,bounces:0,damage:timing.damage,owner:'enemy',source:boss.id,motion:'shot',pierce:0});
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

function advanceStraight(point:Point, angle:number, speed:number, walls:Rect[]):Point {
  const before = {x:point.x,y:point.y}, dx = Math.cos(angle)*speed*DT, dy = Math.sin(angle)*speed*DT;
  let travel = 1;
  for (const wall of [...BOUNDARY,...walls]) {
    const hit = wallHit(point,dx,dy,wall,25);
    if (hit) travel = Math.min(travel,Math.max(0,hit.t-1e-6));
  }
  point.x += dx*travel; point.y += dy*travel;
  return before;
}

function activeAction(game:Game, boss:Boss, state:BossState):void {
  const timing = bossTiming(boss.action,game.depth);
  state.elapsed += DT;
  if (boss.action === 'pulse' || boss.action === 'toll') {
    const delays = boss.action === 'toll' ? TOLL_DELAYS : [0];
    const travel = boss.action === 'toll' ? TOLL_TRAVEL : timing.active;
    for (let body=0; body<state.actors.length; body++) {
      const actor = state.actors[body];
      if ('hp' in actor && (actor as Body).hp <= 0) continue;
      for (let ring=0; ring<delays.length; ring++) {
        const age = state.elapsed-delays[ring], key = body+'/'+ring;
        if (age < 0 || age > travel || state.ringHits.has(key)) continue;
        if (pulseHits(game.player,state.origins[body],timing.range*age/travel,state.angles[body]) && hurtPlayer(game,timing.damage,boss.id)) {
          state.ringHits.add(key); boss.hit = true;
        }
      }
    }
  } else if (boss.action === 'charge' || boss.action === 'hold' || boss.action === 'shield') {
    for (let index=0; index<state.actors.length; index++) {
      const actor = state.actors[index];
      if ('hp' in actor && (actor as Body).hp <= 0) continue;
      const before = advanceStraight(actor,state.angles[index],timing.speed,game.walls);
      if (boss.action === 'charge' && !boss.hit && circleHit(before,actor.x-before.x,actor.y-before.y,game.player,CHARGE_RADIUS) !== null) {
        boss.hit = hurtPlayer(game,timing.damage,boss.id);
      }
    }
    focusBody(game,boss);
  } else if (boss.action === 'sweep' && !boss.hit && distance(boss,game.player) <= timing.range &&
      Math.abs(angleDelta(aimAngle(boss,game.player),boss.angle)) <= Math.PI/3) {
    boss.hit = hurtPlayer(game,timing.damage,boss.id);
  }
}

export function updateBoss(game:Game, boss:Boss):void {
  const state = states.get(boss)!;
  observeReplies(game,state);
  if (boss.hp <= 0) return;
  boss.phase2 ||= boss.hp <= boss.maxHp*0.5 || game.depth >= 4;
  for (const action of Object.keys(boss.cooldowns) as BossAction[]) boss.cooldowns[action] = Math.max(0,(boss.cooldowns[action] ?? 0)-DT);
  boss.timer -= DT;
  if (boss.phase === 'recover') {
    focusBody(game,boss);
    if (boss.timer <= 1e-8) commitAction(game,boss,state);
  } else if (boss.phase === 'telegraph') {
    if (boss.timer <= 1e-8) startActive(game,boss,state);
  } else {
    activeAction(game,boss,state);
    if (boss.timer <= 1e-8) { boss.phase = 'recover'; boss.timer = bossTiming(boss.action,game.depth).recover; }
  }
}

export function bossShot(_game:Game, boss:Boss, shot:Projectile):'hit'|'block' {
  const state = states.get(boss)!;
  const contactId = shot.hitIds.at(-1);
  const indexed = shot.motion !== 'lob' && contactId !== undefined ? boss.bodies[-100-contactId] : undefined;
  const body = indexed && indexed.hp > 0 ? indexed : boss.bodies.filter(body => body.hp > 0).sort((a,b) => distance(a,shot)-distance(b,shot))[0];
  if (boss.action === 'shield' && boss.phase !== 'recover' && shot.motion !== 'lob') {
    if (boss.id === 'choir' && boss.bodies.filter(body => body.hp > 0).length === 3 && body === boss.bodies[1]) return 'block';
    const incoming = unit(-shot.vx,-shot.vy);
    const actor = body ?? boss, index = state.actors.indexOf(actor), angle = state.angles[index] ?? boss.angle;
    if (incoming.x*Math.cos(angle)+incoming.y*Math.sin(angle) > 0.52) return 'block';
  }
  state.contact = body ?? null;
  return 'hit';
}
