import type { ResearchDetection } from './researchReinforcement.ts';
import { nextDominanceStreak } from './dominance.ts';

export interface RoomPacing {
  base:number; staged:number; tier:number;
  reserve?:{firstTick:number;deadline:number;cost:number;initial:ResearchDetection;expiredTick?:number;
    decisionTick?:number;outcome?:'expired'|'changed'|'relief'|'revalidated';geometryDeferrals?:number};
  clear?:{high:boolean;qualified:boolean;tierAfter:number};
  bias?:{before:number;requested:number;applied:number};
}

export function pacedTier(previous:number,qualified:boolean,high:boolean){
  return high?0:qualified?nextDominanceStreak(previous,true):Math.max(0,previous-1);
}

export function pacedBias(before:number,requested:number,high:boolean){
  return high?Math.min(0,before,requested):before+Math.max(-2,Math.min(2,requested-before));
}
