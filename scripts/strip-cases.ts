// Strip calibration cases, shared with the held-out guard test.
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';

export const weapons = Object.keys(WEAPONS) as Weapon[];
export interface Case<P> { seed:number; weapon:Weapon; bot:number; planner:P }

/** Held-out seeds are refused unless the caller is the --final run. */
export function cases<P>(seeds:readonly number[], planners:P[], final=false):Case<P>[] {
  if (!final && seeds.some(seed => STRIP_SETTINGS.seeds.heldOut.includes(seed))) throw new Error('Held-out seeds are for --final only');
  return planners.flatMap(planner => weapons.flatMap(weapon => seeds.map((seed,i) => ({seed,weapon,bot:i%4,planner}))));
}
