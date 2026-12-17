import { WEAPONS } from './content.ts';
import type { Build, Weapon } from './content.ts';
import type { Game, RoomLog } from './simulation.ts';
import type { Profile } from './profile.ts';
import { EMPTY_PROFILE, foldRoom } from './profile.ts';

export type Upgrade = 'vigor'|'edge'|'stride'|'mending';
export const UPGRADES:Record<Upgrade,{name:string;effect:string;costs:number[]}> = {
  vigor: { name:'Vigor', effect:'+10 maximum health', costs:[20,40,70] },
  edge: { name:'Edge', effect:'+8% weapon damage', costs:[30,60,100] },
  stride: { name:'Stride', effect:'-8% dodge cooldown', costs:[25,50] },
  mending: { name:'Mending', effect:'+4 health per room clear', costs:[15,35,60] },
};
export interface Meta { version:1; shards:number; upgrades:Record<Upgrade,number>; profile:Profile|null; death:RoomLog|null }
export type Carry = Pick<Meta,'upgrades'|'profile'|'death'>;
export const META_KEY = 'below-the-bell:meta';
export interface MetaStorage { getItem(key:string):string|null; setItem(key:string,value:string):void }

function browserStorage():MetaStorage|undefined {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export function loadMeta(storage:MetaStorage|undefined=browserStorage()):Meta {
  try { return parseMeta(storage?.getItem(META_KEY) ?? null); } catch { return parseMeta(null); }
}

export function saveMeta(meta:Meta, storage:MetaStorage|undefined=browserStorage()):boolean {
  try { if (!storage) return false; storage.setItem(META_KEY,JSON.stringify(meta)); return true; } catch { return false; }
}

/** The same permanent bonuses equip room games, the descent and the opening strip request. */
export function upgradedBuild(weapon:Weapon, upgrades?:Record<Upgrade,number>):Build {
  const maxHp = 100+10*(upgrades?.vigor ?? 0), edge = upgrades?.edge ?? 0;
  return {weapon,perks:{},item:null,maxHp,...(edge ? {power:1+0.08*edge} : {})};
}

const clamp = (value:number, low:number, high:number) => Math.min(high,Math.max(low,value));
const finite = (value:unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const integer = (value:unknown): value is number => typeof value === 'number' && Number.isInteger(value);
const isRecord = (value:unknown): value is Record<string,unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function fresh():Meta {
  return {version:1,shards:0,upgrades:{vigor:0,edge:0,stride:0,mending:0},profile:null,death:null};
}

export function earnings(game:Game):number {
  return game.kills+10*(game.depth-1)+3*game.rooms.filter(room => room.cleared).length;
}

export function buy(meta:Meta, id:Upgrade):Meta|null {
  const level = meta.upgrades[id], cost = UPGRADES[id].costs[level];
  if (cost === undefined || meta.shards < cost) return null;
  return {...meta, shards:meta.shards-cost, upgrades:{...meta.upgrades,[id]:level+1}};
}

export function carryProfile(game:Game):Profile {
  const folded = game.live.ticks > 0 ? foldRoom(game.profile,game.live,game.entryHp) : game.profile;
  const skill=clamp(folded.skill*1.2,0.25,3);
  return {...folded, rooms:Math.min(folded.rooms,6), skill,...(folded.fit ? {fit:{...folded.fit,scale:skill}} : {})};
}

export function bank(meta:Meta, game:Game):Meta {
  return {...meta, shards:meta.shards+earnings(game), profile:carryProfile(game), death:game.rooms.filter(room => room.death).pop() ?? meta.death};
}

// Recursive shape check: template fields decide the expected type; empty template objects accept any finite values.
function shaped(value:unknown, template:unknown):boolean {
  if (template === null) return value === null || finite(value);
  if (typeof template === 'number') return finite(value);
  if (!isRecord(template) || !isRecord(value)) return false;
  const keys = Object.keys(template);
  if (keys.length === 0) return Object.values(value).every(finite);
  return keys.every(key => key in value && shaped(value[key],template[key]));
}

export function profileFrom(value:unknown):Profile|null {
  const {fit:_fit,...template}=EMPTY_PROFILE;
  if (!isRecord(value) || !shaped(value,template) || (value.fit!==undefined && !shaped(value.fit,{scale:1,bias:0}))) return null;
  const profile = value as unknown as Profile;
  const skill=clamp(profile.skill,0.25,3);
  return {...profile, rooms:Math.max(0,profile.rooms), skill,...(profile.fit ? {fit:{...profile.fit,scale:skill}} : {})};
}

export function deathFrom(value:unknown):RoomLog|null {
  if (!isRecord(value) || !isRecord(value.death)) return null;
  const detail = value.death;
  const ok = finite(value.depth) && finite(value.slot) && finite(value.target) && finite(value.predicted) && finite(value.time) &&
    finite(value.observed) && finite(detail.damageTaken) && typeof detail.weapon === 'string' && Object.hasOwn(WEAPONS,detail.weapon) &&
    typeof detail.killedBy === 'string' && Array.isArray(detail.enemies) && Array.isArray(value.counters) && isRecord(detail.perks);
  return ok ? value as unknown as RoomLog : null;
}

export function parseMeta(text:string|null):Meta {
  let raw:unknown = null;
  try { raw = text === null ? null : JSON.parse(text); } catch { return fresh(); }
  if (!isRecord(raw) || raw.version !== 1) return fresh();
  const stored:Record<string,unknown> = isRecord(raw.upgrades) ? raw.upgrades : {};
  const upgrades = {} as Record<Upgrade,number>;
  for (const id of Object.keys(UPGRADES) as Upgrade[]) {
    const level = stored[id];
    upgrades[id] = integer(level) ? clamp(level,0,UPGRADES[id].costs.length) : 0;
  }
  return {
    version:1,
    shards:integer(raw.shards) ? clamp(raw.shards,0,1e6) : 0,
    upgrades,
    profile:profileFrom(raw.profile),
    death:deathFrom(raw.death),
  };
}
