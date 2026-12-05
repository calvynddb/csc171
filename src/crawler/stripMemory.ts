import type { Profile } from './profile.ts';
import type { RoomLog } from './simulation.ts';

export type Side = 'west'|'east';
export interface StripMemory { version:1; west:number; east:number; profile:Profile|null; death:RoomLog|null; deathSide:Side|null }

export function freshMemory():StripMemory { return {version:1,west:0,east:0,profile:null,death:null,deathSide:null}; }
