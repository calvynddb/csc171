import type { Game } from './simulation.ts';
import { STRIP_SETTINGS } from './difficulty.ts';

/** Per-attacker memory for the live strip's "misses make it faster" rule (enemies and the Bell Keeper). */
export interface Rush { n:number; casts:number; scored:number; /** Melee contact that actually hurt the player this cast. */ connected?:boolean }
export interface RushHolder { rush?:Rush }

/** Stateless hash in [0,1): the quick-cast roll never touches the simulation rng. */
function roll(seed:number, id:number, cast:number): number {
  let h = Math.imul(seed^0x9e3779b9,0x85ebca6b)^Math.imul(id+1,0xc2b2ae35)^Math.imul(cast+1,0x27d4eb2f);
  h ^= h>>>15; h = Math.imul(h,0x2c1b3c6d); h ^= h>>>12; h = Math.imul(h,0x297a2d39); h ^= h>>>15;
  return (h>>>0)/4294967296;
}
/** Speed-up multiplier: +25% per consecutive miss, capped at +50%. */
export function rushMultiplier(holder:RushHolder): number {
  const {step,max} = STRIP_SETTINGS.rush;
  return 1+Math.min(max,step*(holder.rush?.n ?? 0));
}
/** Cast time after the rush: faster per recent miss, or occasionally quick (1 in `instantOneIn`). Starts a new cast. */
export function rushDuration(game:Game, holder:RushHolder, id:number, base:number): number {
  const rush = holder.rush ??= {n:0,casts:0,scored:-1};
  rush.casts++; rush.connected = false;
  if (roll(game.seed,id,rush.casts) < 1/STRIP_SETTINGS.rush.instantOneIn) return STRIP_SETTINGS.rush.quick;
  return Math.max(STRIP_SETTINGS.rush.floor,base/rushMultiplier(holder));
}
/** Score one cast: a hit resets the rush, the first miss of a cast adds a step. */
export function rushOutcome(holder:RushHolder|undefined, cast:number, hit:boolean): void {
  const rush = holder?.rush;
  if (!rush) return;
  if (hit) { rush.n = 0; rush.scored = cast; }
  else if (rush.scored !== cast) { rush.n++; rush.scored = cast; }
}
/** The attacker a projectile or attack belongs to; -1 is the boss. */
export function rushHolder(game:Game, id:number): RushHolder|undefined {
  return id === -1 ? game.boss ?? undefined : game.enemies.find(enemy => enemy.id === id) ?? game.parked?.find(enemy => enemy.id === id);
}
