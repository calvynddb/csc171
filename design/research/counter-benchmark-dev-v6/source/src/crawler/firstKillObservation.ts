import type { Kind } from './content.ts';
import type { Enemy, Game } from './simulation.ts';
import { traceAuxWarning } from './decisionTrace.ts';

const warningSources=['attack','hop','cover','mend','ripple','shellback','tidebound','reflect',
  'chainFerry','siltMason','sluiceTender','wickkeeper'] as const;
const eligibility=['eligible','no-kill','no-surviving-ally'] as const;
const warningTimings=['before','same-tick','after','absent'] as const;
export const firstKillCategories=[...warningSources,...eligibility,...warningTimings];
type WarningSource=typeof warningSources[number];
interface Warning {enemyId:number; kind:Kind; tick:number; source:WarningSource}
export interface FirstKillObservation {
  version:1; room:number; endTick:number; killTick?:number;
  deathEnemyIds:number[]; survivingAllyIds:number[]; eligibility:typeof eligibility[number];
  warningTiming?:typeof warningTimings[number]; warnings:Warning[];
}
interface Observation {
  room:number; killTick?:number; deaths:Set<number>; survivors:Set<number>; warnings:Map<number,Warning>;
}

// Gameplay never reads these observations, and they are outside the replay hash.
const observations=new WeakMap<Game,Observation>();

export function beginFirstKillObservation(game:Game,room:number):void {
  observations.set(game,{room,deaths:new Set(),survivors:new Set(),warnings:new Map()});
}

export function observeEnemyWarning(game:Game,enemy:Enemy,source:WarningSource):void {
  if(source==='chainFerry'||source==='siltMason'||source==='sluiceTender'||source==='wickkeeper'||
    source==='shellback'||source==='ripple'||source==='tidebound')traceAuxWarning(game,enemy,source);
  const observation=observations.get(game);
  if(!observation||enemy.homeChunk!==observation.room||enemy.hp<=0||observation.warnings.has(enemy.id))return;
  observation.warnings.set(enemy.id,{enemyId:enemy.id,kind:enemy.kind,tick:game.tick,source});
}

export function observeEnemyDeath(game:Game,enemy:Enemy):void {
  const observation=observations.get(game);
  if(!observation||enemy.homeChunk!==observation.room)return;
  if(observation.killTick===undefined){
    observation.killTick=game.tick;
    // Only allies already alive at the first death can qualify. Later arrivals cannot.
    for(const ally of [...game.enemies,...game.parked??[]]){
      if(ally.id!==enemy.id&&ally.homeChunk===observation.room&&ally.hp>0)observation.survivors.add(ally.id);
    }
  }
  if(observation.killTick!==game.tick)return;
  observation.deaths.add(enemy.id);
  observation.survivors.delete(enemy.id);
}

/** Read after the simulation tick, so deaths and warnings on that tick are ties. */
export function readFirstKillObservation(game:Game,room:number,close=false):FirstKillObservation|undefined {
  const observation=observations.get(game);
  if(!observation||observation.room!==room)return;
  if(close)observations.delete(game);
  const {killTick,deaths,survivors}=observation;
  const result:FirstKillObservation={version:1,room,endTick:game.tick,
    ...(killTick===undefined?{}:{killTick}),deathEnemyIds:[...deaths].sort((a,b)=>a-b),
    survivingAllyIds:[...survivors].sort((a,b)=>a-b),
    eligibility:killTick===undefined?'no-kill':survivors.size?'eligible':'no-surviving-ally',warnings:[]};
  if(killTick===undefined||!survivors.size)return result;
  const warnings=[...observation.warnings.values()].filter(warning=>survivors.has(warning.enemyId))
    .sort((a,b)=>a.tick-b.tick||a.enemyId-b.enemyId);
  const warningTick=warnings[0]?.tick;
  result.warningTiming=warningTick===undefined?'absent':warningTick<killTick?'before':warningTick===killTick?'same-tick':'after';
  result.warnings=warnings.filter(warning=>warning.tick===warningTick).map(warning=>({...warning}));
  return result;
}
