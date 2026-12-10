import type { Tactic } from './content.ts';

/** Counts in one window, not lifetime totals. The optional pair shares the same exposure filter. */
export interface AwarenessCounts {
  ticks:number; shots:number; firing:number; samples:number; close:number; far:number;
  still:number; dodges:number; cover:number; coverOpportunities:number;
  fireOpportunities?:number; opportunityFiring?:number;
  dealtDamage?:number; bouncedDamage?:number; strafeSamples?:number;
}
export type ReinforcementSignals=Partial<Record<Tactic,number>>;

const clamp01=(value:number)=>Math.max(0,Math.min(1,value));
const ratio=(value:number,total:number)=>total>0?clamp01(value/total):0;
const above=(value:number,threshold:number)=>clamp01((value-threshold)/(1-threshold));
const MIN_TICKS=75;
const TACTICS:readonly Tactic[]=['close','far','static','sustain','cover','dodge','bank','strafe'];

function windowSignals(c:AwarenessCounts):ReinforcementSignals {
  if(c.ticks<MIN_TICKS)return {};
  const signals:ReinforcementSignals={};
  const add=(t:Tactic,strength:number,confidence:number)=>{
    if(strength>0&&confidence>0)signals[t]=strength*confidence;
  };
  if(c.samples>=18){
    const confidence=ratio(c.samples,75);
    add('close',above(ratio(c.close,c.samples),.57),confidence);
    add('far',above(ratio(c.far,c.samples),.57),confidence);
    add('static',above(ratio(c.still,c.samples),.55),confidence);
  }
  // Exposure-filtered numerator and denominator must be supplied together. Otherwise,
  // total fight ticks are only a conservative lower bound on firing during an opportunity.
  const exposureKnown=c.fireOpportunities!==undefined&&c.opportunityFiring!==undefined;
  const opportunities=exposureKnown?c.fireOpportunities!:c.ticks;
  const firing=exposureKnown?c.opportunityFiring!:c.firing;
  if(c.shots>=2&&opportunities>=30)
    add('sustain',above(ratio(firing,opportunities),.65),ratio(opportunities,90));
  if(c.coverOpportunities>=3)
    add('cover',above(ratio(c.cover,c.coverOpportunities),.50),ratio(c.coverOpportunities,8));
  if(c.dodges>=2)
    add('dodge',above(ratio(c.dodges*60,c.ticks*1.75),.50),ratio(c.dodges,4));
  if((c.dealtDamage??0)>=20&&(c.bouncedDamage??0)>0)
    add('bank',above(ratio(c.bouncedDamage!,c.dealtDamage!),.45),ratio(c.dealtDamage!,60));
  if(c.strafeSamples!==undefined&&c.samples>=28)
    add('strafe',above(ratio(c.strafeSamples,c.samples),.72),ratio(c.samples,80));
  return signals;
}

/**
 * Keep multiple habits independently. A longer fight window or historic signal can
 * add a small novelty premium to new evidence, but neither can resurrect a stale
 * signal with no current evidence. Scores are heuristic strengths, not probabilities.
 */
export function scoreReinforcementSignals(
  short:AwarenessCounts,longer?:AwarenessCounts,prior?:ReinforcementSignals,
):ReinforcementSignals {
  const current=windowSignals(short);
  const earlier=longer&&longer.ticks>=MIN_TICKS?windowSignals(longer):undefined;
  if(!earlier&&!prior)return current;
  for(const tactic of TACTICS){
    const now=current[tactic];
    if(now===undefined)continue;
    const past=earlier&&prior?.[tactic]!==undefined
      ? .65*(earlier[tactic]??0)+.35*prior[tactic]!
      : (earlier?.[tactic]??prior?.[tactic]??0);
    current[tactic]=clamp01(now+.2*Math.max(0,now-past));
  }
  return current;
}

export interface ReinforcementPressureInput {
  recentDamage:number; currentHp:number; maxHp:number; entryHp:number;
}
export interface ReinforcementPressure {
  severity:number; high:boolean; hpFraction:number; recentLossFraction:number;
}
/** Gross recent damage survives intervening healing; current HP prevents punishing a weak entry. */
export function readReinforcementPressure(input:ReinforcementPressureInput):ReinforcementPressure {
  const hpFraction=ratio(input.currentHp,Math.max(1,input.maxHp));
  const recentLossFraction=Math.max(0,input.recentDamage)/Math.max(1,input.entryHp);
  // Low health or a burst can each veto a hard counter. Together, milder values also matter.
  const lowHp=clamp01((.55-hpFraction)/.30);
  const burst=clamp01(recentLossFraction/.32);
  const high=hpFraction<=.25||recentLossFraction>=.30||(hpFraction<=.40&&recentLossFraction>=.16);
  return {severity:Math.max(lowHp,burst),high,hpFraction,recentLossFraction};
}
