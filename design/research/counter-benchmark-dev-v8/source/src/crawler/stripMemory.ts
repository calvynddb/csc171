import { countered, layout, legalRoom, WIDTH } from './planner.ts';
import type { RoomPlan } from './planner.ts';
import type { Build } from './content.ts';
import { carryProfile, deathFrom, profileFrom } from './meta.ts';
import type { Profile } from './profile.ts';
import type { RoomLog } from './simulation.ts';
import type { StripRun } from './strip.ts';

export type Side = 'west'|'east';
export interface StripMemory { version:1; west:number; east:number; profile:Profile|null; death:RoomLog|null; deathSide:Side|null }

export function freshMemory():StripMemory { return {version:1,west:0,east:0,profile:null,death:null,deathSide:null}; }

export const MEMORY_KEY='below-the-bell-strip-memory', MEMORY_DECAY=0.5, MEMORY_MIN_TICKS=600, MEMORY_MARGIN=0.1, DEATH_WEIGHT=600;

const ticks = (value:unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function parseStripMemory(text:string|null):StripMemory|null {
  let raw:Partial<Record<keyof StripMemory,unknown>>|null;
  try { raw = JSON.parse(text ?? 'null'); } catch { return null; }
  if (!raw || raw.version !== 1 || !ticks(raw.west) || !ticks(raw.east)) return null;
  const profile = raw.profile === null ? null : profileFrom(raw.profile);
  const death = raw.death === null ? null : deathFrom(raw.death);
  const side = raw.deathSide;
  if ((raw.profile !== null && !profile) || (raw.death !== null && !death) || (side !== 'west' && side !== 'east' && side !== null)) return null;
  return {version:1,west:raw.west,east:raw.east,profile,death,deathSide:side};
}

/** The side holding 60% or more of the ticks, once there is enough evidence. */
export function favouredSide(memory:StripMemory|null):Side|null {
  if (!memory) return null;
  const west = memory.west+(memory.deathSide === 'west' ? DEATH_WEIGHT : 0), total = west+memory.east+(memory.deathSide === 'east' ? DEATH_WEIGHT : 0);
  if (total < MEMORY_MIN_TICKS) return null;
  // The epsilon keeps an exact 40% on the east side despite 0.5-0.1 rounding.
  const share = west/total;
  return share >= 0.5+MEMORY_MARGIN-1e-9 ? 'west' : share <= 0.5-MEMORY_MARGIN+1e-9 ? 'east' : null;
}

/** Mirrors countered spawns onto the favoured side's pads; keeps the original plan if that is illegal. */
export function fortify(plan:RoomPlan, side:Side, build:Build):RoomPlan {
  const next = structuredClone(plan), {pads} = layout(plan.shell,plan.cover);
  for (const wave of next.waves) for (const spawn of wave.spawns) {
    if (!countered(spawn,next.counters) || (side === 'west' ? spawn.x <= WIDTH/2 : spawn.x >= WIDTH/2)) continue;
    const x = WIDTH-spawn.x;
    if (pads.some(pad => pad.x === x && pad.y === spawn.y) &&
      wave.spawns.every(other => other === spawn || Math.hypot(other.x-x,other.y-spawn.y) >= 48)) spawn.x = x;
  }
  return legalRoom(next,build) ? next : plan;
}

export function rememberRun(previous:StripMemory, run:StripRun):StripMemory {
  const {game,sideTicks} = run, dead = game.status === 'dead', {x} = game.player;
  return {version:1,
    west:previous.west*MEMORY_DECAY+sideTicks.west,
    east:previous.east*MEMORY_DECAY+sideTicks.east,
    profile:carryProfile(game),
    death:dead ? game.rooms.at(-1) ?? previous.death : previous.death,
    deathSide:dead ? x < 376 ? 'west' : x > 424 ? 'east' : null : previous.deathSide};
}
