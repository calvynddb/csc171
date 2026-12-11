import type { AttackEvidenceSummary } from './attackEvidence.ts';
import type { FirstKillObservation } from './firstKillObservation.ts';
import type { Kind, Tactic, Weapon } from './content.ts';
import type { DamageSource } from './combat.ts';
import { MODS } from './mods.ts';
import type { WeaponMod } from './mods.ts';
import type { Approach } from './planner.ts';
import type { Profile } from './profile.ts';
import type { Director } from './studyOrder.ts';

export interface SessionMeta {
  sessionId:string; playerId:string; director:Director; weapon:Weapon;
  seed:number; contentVersion:string; startedAt:number;
  peakRelief?:true;
}
export interface RoomEntry {
  room:number; profileBefore:Profile; planFeatures:number[]; predictedLoss:number; observedLoss:number|null;
  /** Predicted loss minus observed loss. Positive values indicate overprediction. */
  predictionError?:number;
  clearTimeSec:number; counters:Tactic[]; counterShare:number; hpBefore?:number; hpAfter?:number; died:boolean;
  approaches?:Partial<Record<Approach,number>>; entrySides?:{left:number;right:number};
  combat?:RoomCombat;
}
export interface RoomCombat {
  profileAtEntryRooms:number; peakActiveEnemies:number; enemyAttacks:Partial<Record<Kind,number>>;
  damageTakenBy:Partial<Record<DamageSource,number>>; healingDuring:number; clearHealing:number; priorShrineHealing:number;
  activeMods:WeaponMod[]; firingShare:number; weaponTriggers:number;
  firstKill?:FirstKillObservation;
  attackEvidence?:AttackEvidenceSummary;
  teammateCover?:{firstEnemyDeathTick?:number;firstEnemyDeathBeforeTeammateWarning?:boolean;coverWarnings:number;handoffs:number};
  dominance?:{baseBudget:number;appliedBudget:number;streakBefore:number;qualified:boolean;streakAfter:number};
  closeControl?:{closeFinishes:number;quickDenials:number;closeTicksToFinish:number};
  tacticControl?:{finishes:number;quickTurnDenials:number;releasedTurns:number};
  floodpot?:{impactDamage:number; lingeringDamage:number; impactContacts:number; insideArmingSeconds:number};
}
export interface SessionLog { meta:SessionMeta; rooms:RoomEntry[]; version:1; survey?:{adapted:number;fair:number} }

/** Starts a log without retaining the caller's mutable metadata. */
export function createSessionLog(meta:SessionMeta):SessionLog { return {meta:{...meta},rooms:[],version:1}; }

/** Appends a detached room snapshot without changing the existing log. */
export function recordRoom(log:SessionLog, entry:RoomEntry):SessionLog {
  return {...log,rooms:[...log.rooms,structuredClone(entry)]};
}

function canonical(value:unknown):unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value!==null && typeof value==='object') {
    const object=value as Record<string,unknown>;
    return Object.fromEntries(Object.keys(object).sort().map(key=>[key,canonical(object[key])]));
  }
  return value;
}

/** Produces the same JSON for equivalent objects with different insertion orders. */
export function serializeLog(log:SessionLog):string { return JSON.stringify(canonical(log)); }

const object = (value:unknown):value is Record<string,unknown> => value!==null && typeof value==='object' && !Array.isArray(value);
const finite = (value:unknown):value is number => typeof value==='number' && Number.isFinite(value);
const rating = (value:unknown) => finite(value) && Number.isInteger(value) && value>=1 && value<=5;
const nonnegative = (value:unknown) => finite(value) && value>=0;
const numbers = (value:unknown) => object(value) && Object.values(value).every(finite);
const tactics=['close','far','cover','bank','dodge','strafe','burst','sustain','static','item'];
const weapons=['echo','reed','fan','lance','mortar','chakram'];
function profile(value:unknown):boolean {
  if (!object(value)) return false;
  return ['rooms','meanRange','dodgesPerMin','strafeCW','stillFiring','killOrder','clearTime','lossFraction','fireShare','skill','bossDecisions'].every(key=>finite(value[key])) &&
    ['coverShare','bankShare','accuracy','reactiveDodge'].every(key=>value[key]===null || finite(value[key])) &&
    object(value.range) && ['close','mid','far'].every(key=>finite(value.range && (value.range as Record<string,unknown>)[key])) &&
    object(value.dodgeDir) && ['toward','lateral','away'].every(key=>finite((value.dodgeDir as Record<string,unknown>)[key])) &&
    ['damageTakenBy','itemUses','bossReplies'].every(key=>numbers(value[key])) &&
    (value.fit===undefined || object(value.fit) && finite(value.fit.scale) && finite(value.fit.bias));
}
function room(value:unknown):boolean {
  if (!object(value)) return false;
  return Number.isInteger(value.room) && (value.room as number)>=1 && profile(value.profileBefore) &&
    Array.isArray(value.planFeatures) && value.planFeatures.every(finite) && nonnegative(value.predictedLoss) &&
    (value.observedLoss===null || nonnegative(value.observedLoss)) && nonnegative(value.clearTimeSec) &&
    (value.predictionError===undefined || finite(value.predictionError)) &&
    Array.isArray(value.counters) && value.counters.every(tactic=>tactics.includes(tactic)) &&
    finite(value.counterShare) && value.counterShare>=0 && value.counterShare<=1 && typeof value.died==='boolean' &&
    ['hpBefore','hpAfter'].every(key=>value[key]===undefined || nonnegative(value[key])) &&
    (value.approaches===undefined || object(value.approaches) && Object.entries(value.approaches).every(([key,count])=>
      ['chase','flank','hold','ambush'].includes(key) && Number.isInteger(count) && (count as number)>=0)) &&
    (value.combat===undefined || roomCombat(value.combat)) &&
    (value.entrySides===undefined || object(value.entrySides) && ['left','right'].every(key=>nonnegative((value.entrySides as Record<string,unknown>)[key])));
}

function roomCombat(value:unknown):boolean {
  if (!object(value)) return false;
  const floodpot = value.floodpot;
  return ['profileAtEntryRooms','peakActiveEnemies','weaponTriggers','healingDuring','clearHealing','priorShrineHealing','firingShare']
    .every(key=>nonnegative(value[key])) && (value.firingShare as number)<=1 &&
    [value.enemyAttacks,value.damageTakenBy].every(map=>object(map) && Object.values(map).every(nonnegative)) &&
    Array.isArray(value.activeMods) && value.activeMods.every(mod=>typeof mod==='string' && Object.hasOwn(MODS,mod)) &&
    (floodpot===undefined || object(floodpot) && ['impactDamage','lingeringDamage','impactContacts','insideArmingSeconds']
      .every(key=>nonnegative(floodpot[key])));
}

/** Reads only valid version-one session logs; malformed input throws. */
export function parseLog(text:string):SessionLog {
  const value:unknown=JSON.parse(text);
  if (!object(value) || value.version!==1 || !object(value.meta) || !Array.isArray(value.rooms)) throw new Error('Invalid session log');
  const meta=value.meta;
  const survey=value.survey;
  if (!['sessionId','playerId','contentVersion'].every(key=>typeof meta[key]==='string' && (meta[key] as string).length>0) ||
      !['neutral','performance','adaptive'].includes(meta.director as string) || !weapons.includes(meta.weapon as string) ||
      !Number.isInteger(meta.seed) || !finite(meta.startedAt) || (meta.peakRelief!==undefined && meta.peakRelief!==true) || !value.rooms.every(room) ||
      (survey!==undefined && (!object(survey) || !['adapted','fair'].every(key=>rating(survey[key]))))) throw new Error('Invalid session log');
  return value as unknown as SessionLog;
}
