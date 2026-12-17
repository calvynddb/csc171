import type { Enemy } from './simulation.ts';
import type { Point } from './planner.ts';

const CLOSE=140, QUICK=90;
// Only bodies whose normal attack is observable as an active-phase transition.
const TRACKED:ReadonlySet<Enemy['kind']>=new Set(['mudskipper','lamprey','warden','barbel','snapjaw','caster','harrier','siltMortar','shellDrake','bellows']);
interface Tracked { firstClose?:number; released:boolean; lastHp?:number; firstHit?:number; wasActive?:boolean }
export interface CloseControlCounts { closeFinishes:number; quickDenials:number; closeTicksToFinish:number }
export interface TacticControlCounts { finishes:number; quickTurnDenials:number; releasedTurns:number }
export interface CloseControlState extends CloseControlCounts { room:number; tracked:Map<number,Tracked>; tactic?:TacticControlCounts }

export function createCloseControl(room:number,general=false):CloseControlState {
  return {room,tracked:new Map(),closeFinishes:0,quickDenials:0,closeTicksToFinish:0,
    ...(general?{tactic:{finishes:0,quickTurnDenials:0,releasedTurns:0}}:{})};
}

/** Run after the normal actor step and before a wave decides. Dead pre-step refs still expose actual HP. */
export function observeCloseControl(state:CloseControlState,actors:readonly Enemy[],tick:number,player:Point):void {
  for(const e of actors) {
    if(e.homeChunk!==state.room||e.entry||!TRACKED.has(e.kind))continue;
    let t=state.tracked.get(e.id);
    const close=(e.x-player.x)**2+(e.y-player.y)**2<=CLOSE*CLOSE;
    if(!t) {
      if(e.hp<=0) continue; // No observed grounded combat opportunity.
      t={released:false};state.tracked.set(e.id,t);
    }
    if(state.tactic) {
      if(e.hp<(t.lastHp??e.maxHp??e.hp))t.firstHit??=tick;
      t.lastHp=e.hp;
      const active=e.phase==='active';
      if(active&&!t.wasActive)state.tactic.releasedTurns++;
      t.wasActive=active;
    }
    if(e.phase==='active') t.released=true;
    if(close&&t.firstClose===undefined&&e.hp>0)t.firstClose=tick;
    if(e.hp>0)continue;
    if(state.tactic&&t.firstHit!==undefined) {
      state.tactic.finishes++;
      if(!t.released&&tick-t.firstHit<=QUICK)state.tactic.quickTurnDenials++;
    }
    if(close&&t.firstClose!==undefined) {
      const elapsed=tick-t.firstClose;
      state.closeFinishes++;state.closeTicksToFinish+=elapsed;
      if(!t.released&&elapsed<=QUICK)state.quickDenials++;
    }
    state.tracked.delete(e.id);
  }
}

export function readTacticControl(c:TacticControlCounts,damageDealt:number,recentDamage:number,entryHp:number,highPressure:boolean) {
  const lossFraction=recentDamage/Math.max(1,entryHp), denialShare=c.finishes?c.quickTurnDenials/c.finishes:0;
  const denied=c.quickTurnDenials>=2&&denialShare>=.60;
  const safeLoop=c.releasedTurns>=3&&damageDealt>=30&&lossFraction<=.08;
  return {...c,damageDealt,lossFraction,denialShare,denied,safeLoop,
    dominant:!highPressure&&lossFraction<=.12&&(denied||safeLoop)};
}

export function readCloseControl(c:CloseControlCounts,recentDamage:number,entryHp:number,highPressure:boolean) {
  const lossFraction=recentDamage/Math.max(1,entryHp);
  const denialShare=c.closeFinishes>0?c.quickDenials/c.closeFinishes:0;
  // Do not mistake a single fragile enemy, or a costly face-trade, for a repeatable shutdown.
  return {...c,denialShare,lossFraction,suppressing:!highPressure&&c.quickDenials>=2&&denialShare>=.6&&lossFraction<=.12};
}

