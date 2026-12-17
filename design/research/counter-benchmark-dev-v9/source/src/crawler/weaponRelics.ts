import type { Boss } from './bosses.ts';
import type { Projectile } from './combat.ts';
import { ENEMIES } from './content.ts';
import { collides, distance, move } from './geometry.ts';
import { enemyAirborne } from './simulation.ts';
import type { Enemy, Game } from './simulation.ts';

const IDS = ['undertone','sidelong','tailbeat','returningFavors','seamSpark','heldNote','undertowFuse','echoTally'] as const;
type WeaponRelic = typeof IDS[number];
type Target = Enemy | Boss;
type Shape = {x:number;y:number;r:number;angle?:number;halfLength?:number;halfWidth?:number};
type Pending = Shape & {room:number;due:number;amount:number;kind:'heldNote'|'undertowFuse'|'seamSpark'};

interface Memory {
  room:number; runId:number; lastTick:number;
  sprinting:boolean; sprintExit:number; recoveryWas:boolean; recovered:number; stillWas:boolean; stationarySince:number;
  wardUntil:number; ward:number; lastDodge:number;
  seen:Set<number>; tally:Set<number>; pending:Pending[];
  ready:Partial<Record<WeaponRelic,number>>;
}
const memories = new WeakMap<Game,Memory>();

function owns(game:Game,id:WeaponRelic):boolean {
  return !!game.relicKit && !!game.player.build?.relics?.some(relic => relic === id);
}

function roomAt(game:Game,y:number):number {
  const index = game.arena?.rooms?.findIndex(room => y > room.top && y <= room.top+room.h);
  // Strip arena may refresh its loaded chunk window; world top, not array index, is stable.
  return index !== undefined && index >= 0 ? game.arena!.rooms![index].top : (game.depth*10+game.slot);
}

function memory(game:Game):Memory {
  const room = roomAt(game,game.player.y), previous = memories.get(game);
  if (previous?.room === room && previous.runId === game.runId && previous.lastTick <= game.tick) {
    previous.lastTick = game.tick;
    return previous;
  }
  const fresh:Memory = {
    room,runId:game.runId,lastTick:game.tick,sprinting:false,sprintExit:-100,recoveryWas:false,recovered:-100,
    stillWas:false,stationarySince:game.tick,wardUntil:0,ward:0,lastDodge:-100,
    seen:new Set(),tally:new Set(),pending:[],ready:{},
  };
  memories.set(game,fresh);
  return fresh;
}

function targets(game:Game,room:number):Enemy[] {
  // Adjacent rooms in the seamless strip can keep dormant enemies in the same arrays.
  return game.enemies.filter(e => e.hp > 0 && !enemyAirborne(e) && e.phase !== 'submerged' && roomAt(game,e.y) === room);
}

function mark(game:Game,id:WeaponRelic,x:number,y:number,radius:number,life:number,kind:'wake'|'block'='wake'):void {
  game.effects.push({kind,x,y,radius,life,maxLife:life});
  game.events.push({type:'counter',x,y,tag:id});
}

function delay(game:Game,m:Memory,active:Pending,life:number):void {
  if (m.pending.length >= 6) return;
  m.pending.push(active);
  if (active.angle === undefined) mark(game,active.kind,active.x,active.y,active.r,life);
  else {
    for (const d of [-30,0,30]) {
      game.effects.push({kind:'wake',x:active.x+Math.cos(active.angle)*d,y:active.y+Math.sin(active.angle)*d,radius:active.r,life,maxLife:life});
    }
    game.events.push({type:'counter',x:active.x,y:active.y,tag:active.kind});
  }
}

function contains(p:Shape,point:Target):boolean {
  if (p.angle === undefined) return distance(p,point) <= p.r;
  const dx=point.x-p.x, dy=point.y-p.y, cos=Math.cos(p.angle), sin=Math.sin(p.angle);
  return Math.abs(dx*cos+dy*sin) <= p.halfLength! && Math.abs(dy*cos-dx*sin) <= p.halfWidth!;
}

/** Called once a fixed tick after input motion, before weapon firing. No relic state exists in legacy runs. */
export function stepWeaponRelics(game:Game,sprinting:boolean,damage:(target:Enemy,amount:number)=>void):void {
  if (!game.relicKit || !IDS.some(id => owns(game,id))) return;
  const m=memory(game), p=game.player, tick=game.tick;
  const moving = Math.hypot(p.vx,p.vy) > 20;
  if (m.sprinting && !sprinting) m.sprintExit=tick;
  m.sprinting=sprinting && moving;
  const recovering = p.shotCooldown > 1e-8 || !!game.hookDisc;
  if (m.recoveryWas && !recovering) m.recovered=tick;
  m.recoveryWas=recovering;
  const still = !moving && p.dodgeTime <= 0;
  if (still && !m.stillWas) m.stationarySince=tick;
  m.stillWas=still;
  const due=m.pending.filter(effect => effect.due <= tick);
  m.pending=m.pending.filter(effect => effect.due > tick);
  for (const effect of due) {
    if (effect.room !== m.room) continue;
    mark(game,effect.kind,effect.x,effect.y,effect.r,0.22);
    for (const enemy of targets(game,effect.room)) {
      if (contains(effect,enemy)) damage(enemy,effect.amount);
    }
  }
}

/** Returns damage remaining after a live ward absorbs up to its remaining amount. */
export function reduceWeaponRelicDamage(game:Game,amount:number):number {
  if (!owns(game,'returningFavors')) return amount;
  const m=memory(game);
  if (m.wardUntil <= game.tick || m.ward <= 0 || amount <= 0) return amount;
  const absorbed=Math.min(m.ward,amount);
  m.ward-=absorbed;
  mark(game,'returningFavors',game.player.x,game.player.y,24,0.22,'block');
  return amount-absorbed;
}

export function applyWeaponRelicHit(game:Game,target:Target,shot:Projectile|null,applied:number):void {
  if (!game.relicKit || shot?.owner !== 'player' || shot.id < 0 || applied <= 0 || !IDS.some(id => owns(game,id))) return;
  const m=memory(game), p=game.player,tick=game.tick,room=roomAt(game,target.y);
  if (m.room !== room) return;
  const enemy='kind' in target ? target : undefined;
  const ready=(id:WeaponRelic) => owns(game,id) && (m.ready[id] ?? 0) <= tick;
  const spend=(id:WeaponRelic,ticks:number) => { m.ready[id]=tick+ticks; };
  if (enemy && owns(game,'undertone') && !m.seen.has(enemy.id)) {
    m.seen.add(enemy.id);
    if (target.hp+applied >= target.maxHp-1e-7) {
      mark(game,'undertone',target.x,target.y,43,0.32);
      for (const nearby of targets(game,room)) {
        if (nearby !== enemy && nearby.affix !== 'anchored' && distance(nearby,enemy) <= 43) nearby.stun=Math.max(nearby.stun,0.12);
      }
    }
  }
  const sx=-Math.sin(p.angle), sy=Math.cos(p.angle), strafe=p.vx*sx+p.vy*sy;
  if (enemy && enemy.hp > 0 && enemy.affix !== 'anchored' && ready('sidelong') && p.dodgeTime <= 0 && Math.abs(strafe) >= 76) {
    spend('sidelong',22);
    const n=Math.sign(strafe)*16;
    move(enemy,sx*n,sy*n,ENEMIES[enemy.kind].radius,game.walls,game.arena);
    mark(game,'sidelong',enemy.x,enemy.y,17,0.23);
  }
  if (ready('tailbeat') && p.dodgeCooldown > 0 && tick-m.sprintExit <= 18 && !m.sprinting) {
    spend('tailbeat',60);
    m.sprintExit=-100;
    p.dodgeCooldown=Math.max(0,p.dodgeCooldown-0.27);
    mark(game,'tailbeat',p.x,p.y,21,0.21);
  }
  if (ready('returningFavors') && tick-m.recovered <= 34) {
    spend('returningFavors',115);
    m.recovered=-100; m.ward=5; m.wardUntil=tick+105;
    mark(game,'returningFavors',p.x,p.y,24,0.38,'block');
  }
  const pos={x:target.x,y:target.y};
  if (ready('seamSpark') && (shot.bounced || collides(pos,26,game.walls,game.arena))) {
    spend('seamSpark',49);
    delay(game,m,{...pos,room,kind:'seamSpark',r:30,due:tick+8,amount:6},0.14);
  }
  if (ready('heldNote') && m.stillWas && tick-m.stationarySince >= 23) {
    spend('heldNote',77);
    m.stationarySince=tick;
    delay(game,m,{...pos,room,kind:'heldNote',r:38,due:tick+31,amount:12},0.52);
  }
  if (ready('undertowFuse') && p.dodgeAt !== undefined && p.dodgeAt !== m.lastDodge && tick-p.dodgeAt <= 25) {
    spend('undertowFuse',57);
    m.lastDodge=p.dodgeAt;
    const angle=Math.atan2(p.dodgeY,p.dodgeX);
    delay(game,m,{...pos,room,kind:'undertowFuse',r:17,angle,halfLength:48,halfWidth:16,due:tick+16,amount:9},0.27);
  }
  if (enemy && owns(game,'echoTally')) {
    if (m.tally.size >= 3) {
      m.tally.clear();
      mark(game,'echoTally',p.x,p.y,61,0.45);
      for (const living of targets(game,room)) {
        living.marked=Math.max(living.marked,1.5);
        game.effects.push({kind:'wake',x:living.x,y:living.y,radius:18,life:0.32,maxLife:0.32});
      }
    } else m.tally.add(enemy.id);
  }
}


