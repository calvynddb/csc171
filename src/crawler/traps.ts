import type { Point, Trap } from './planner.ts';
import { roomPoint } from './strip.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import type { StripRun } from './strip.ts';
import { borrowedTrapCycle } from './roomRelics.ts';
import { ENEMIES } from './content.ts';
import { damageEnemy, emit } from './combat.ts';
import { PLAYER_RADIUS, DT, enemyAirborne } from './simulation.ts';

export type { Trap } from './planner.ts';
export type TrapState = 'idle'|'warn'|'active';

const ticks=(seconds:number) => Math.round(seconds/DT);

/** Pure warning/active clock. `startedAt` is used only by a triggered crumble tile. */
export function trapState(trap:Trap,tick:number,startedAt?:number):TrapState {
  if (trap.kind==='clapper') return 'active';
  if (trap.kind==='crumble') {
    if (startedAt===undefined) return 'idle';
    const elapsed=tick-startedAt, settings=STRIP_SETTINGS.traps.crumble;
    if (elapsed<ticks(settings.crack)) return 'warn';
    return elapsed<ticks(settings.crack+settings.pit) ? 'active' : 'idle';
  }
  const settings=STRIP_SETTINGS.traps[trap.kind],period=ticks(settings.period);
  const elapsed=((tick+trap.phase)%period+period)%period,warn=ticks(settings.warn),active=ticks(settings.active);
  return elapsed<warn ? 'warn' : elapsed<warn+active ? 'active' : 'idle';
}

function segmentDistance(point:Point,a:Point,b:Point):number {
  const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
  const t=length ? Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/length)) : 0;
  return Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy);
}

/** Geometry-only contact test; tick and crumble start determine whether the hazard is live. */
export function trapHit(trap:Trap,point:Point,tick:number,startedAt?:number,radius=PLAYER_RADIUS):boolean {
  if (trapState(trap,tick,startedAt)!=='active') return false;
  if (trap.kind==='spikes') return Math.abs(point.x-trap.x)<=STRIP_SETTINGS.traps.spikes.size/2+radius && Math.abs(point.y-trap.y)<=STRIP_SETTINGS.traps.spikes.size/2+radius;
  if (trap.kind==='steam') return Math.hypot(point.x-trap.x,point.y-trap.y)<=STRIP_SETTINGS.traps.steam.radius+radius;
  if (trap.kind==='jet') {
    const settings=STRIP_SETTINGS.traps.jet,edge=trap.side==='west' ? trap.x+settings.length : trap.x-settings.length;
    return point.y>=trap.y-settings.width/2-radius && point.y<=trap.y+settings.width/2+radius &&
      (trap.side==='west' ? point.x>=trap.x-radius && point.x<=edge+radius : point.x<=trap.x+radius && point.x>=edge-radius);
  }
  if (trap.kind==='clapper') {
    const angle=trap.phase+tick*DT*STRIP_SETTINGS.traps.clapper.speed;
    return segmentDistance(point,trap,{x:trap.x+Math.cos(angle)*STRIP_SETTINGS.traps.clapper.arm,
      y:trap.y+Math.sin(angle)*STRIP_SETTINGS.traps.clapper.arm})<=PLAYER_RADIUS+STRIP_SETTINGS.traps.clapper.width/2;
  }
  return Math.abs(point.x-trap.x)<=STRIP_SETTINGS.traps.crumble.size/2+radius && Math.abs(point.y-trap.y)<=STRIP_SETTINGS.traps.crumble.size/2+radius;
}

function damage(run:StripRun,amount:number,continuous=false,protectedAtStepStart=false):boolean {
  const {game}=run,player=game.player;
  if (amount<=0 || protectedAtStepStart || player.dodgeTime>0 || player.invulnerable>0 || game.cheats.invulnerable || player.hp<=0) return false;
  const applied=Math.min(amount,Math.max(0,player.hp-1));
  if (applied<=0) return false;
  const feedback=player.hitFlash<=0;
  player.hp-=applied; player.hitFlash=0.12;
  if (!continuous) player.invulnerable=STRIP_SETTINGS.traps.hitInvulnerability;
  game.grossDamage+=applied;
  if (feedback) {
    game.effects.push({kind:'hit',x:player.x,y:player.y,radius:22,life:0.3,maxLife:0.3});
    emit(game,{type:'playerHit',x:player.x,y:player.y,tag:'trap'});
  }
  return true;
}

/** Advances only live-strip trap clocks and applies their contact damage. */
export function stepTraps(run:StripRun,protectedAtStepStart=false):void {
  const game=run.game;
  if (!game.liveKit) return;
  const tick=game.tick;
  for (const chunk of run.chunks) {
    const traps=chunk.plan.traps;
    if (!traps?.length) continue;
    chunk.trapTicks ??= traps.map(trap => trap.kind==='crumble' ? -1 : 0);
    for (let index=0;index<traps.length;index++) {
      const trap=traps[index],state=chunk.trapTicks[index];
      let startedAt:number|undefined;
      if (trap.kind==='crumble') {
        startedAt=state<0 ? undefined : state-1;
        const world=roomPoint(chunk,trap);
        if (state<0 && Math.abs(game.player.x-world.x)<=STRIP_SETTINGS.traps.crumble.size/2+PLAYER_RADIUS && Math.abs(game.player.y-world.y)<=STRIP_SETTINGS.traps.crumble.size/2+PLAYER_RADIUS) chunk.trapTicks[index]=tick+1;
        startedAt=chunk.trapTicks[index]<0 ? undefined : chunk.trapTicks[index]-1;
      }
      const worldTrap={...trap,...roomPoint(chunk,trap)} as Trap;
      const borrowed=borrowedTrapCycle(run,chunk,index,trap);
      if (borrowed && (trap.kind==='spikes'||trap.kind==='steam'||trap.kind==='jet')) {
        for (const enemy of game.enemies) {
          if (enemy.hp<=0||enemyAirborne(enemy)||enemy.phase==='submerged'||borrowed.hitIds.includes(enemy.id)||
              !trapHit(worldTrap,enemy,tick,undefined,ENEMIES[enemy.kind].radius)) continue;
          borrowed.hitIds.push(enemy.id);
          const amount=trap.kind==='steam'?16:STRIP_SETTINGS.traps[trap.kind].damage*2;
          damageEnemy(game,enemy,amount,null);
          enemy.stun=Math.max(enemy.stun,0.24);
        }
        continue;
      }
      const hit=trapHit(worldTrap,game.player,tick,startedAt);
      if (trap.kind==='crumble') {
        const settings=STRIP_SETTINGS.traps.crumble;
        if (startedAt!==undefined && tick-startedAt>=ticks(settings.crack+settings.pit)) chunk.trapTicks[index]=-1;
        else if (hit) damage(run,settings.dps*DT,true,protectedAtStepStart);
        continue;
      }
      if (!hit) continue;
      if (trap.kind==='steam') { damage(run,STRIP_SETTINGS.traps.steam.dps*DT,true,protectedAtStepStart); continue; }
      if (trap.kind==='clapper') {
        if (tick>=chunk.trapTicks[index]) {
          if (damage(run,STRIP_SETTINGS.traps.clapper.damage,false,protectedAtStepStart)) chunk.trapTicks[index]=tick+ticks(STRIP_SETTINGS.traps.clapper.immunity);
        }
        continue;
      }
      const settings=STRIP_SETTINGS.traps[trap.kind],period=ticks(settings.period),cycleIndex=Math.floor((tick+trap.phase)/period);
      if (chunk.trapTicks[index]!==cycleIndex+1) {
        const applied=damage(run,settings.damage,false,protectedAtStepStart);
        if (applied) chunk.trapTicks[index]=cycleIndex+1;
      }
    }
  }
}
