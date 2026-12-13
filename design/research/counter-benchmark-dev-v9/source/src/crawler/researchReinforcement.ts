import type { LiveAttackEvidence } from './attackEvidence.ts';
import { climbReserve, squadBudget } from './singleReinforcement.ts';
import { AFFIXES, ENEMIES } from './content.ts';
import type { Build, Kind, Tactic } from './content.ts';
import { approachAllowed, countered, hasOpening, WIDTH } from './planner.ts';
import type { RoomPlan, Spawn, Wave } from './planner.ts';
import type { LiveStats } from './profile.ts';
import type { SquadDraft } from './squadPlanner.ts';
import type { Enemy, ReinforcementMove } from './simulation.ts';
import { formationNeighbor } from './reinforcementFormations.ts';
import type { FormationChoice, FormationSpace } from './reinforcementFormations.ts';
import { scoreReinforcementSignals, readReinforcementPressure } from './reinforcementAwareness.ts';
import type { ReinforcementSignals } from './reinforcementAwareness.ts';
import { readCloseControl, readTacticControl } from './closeControl.ts';
import type { CloseControlState } from './closeControl.ts';

export type PairedResearchArm='adaptive'|'depth';
export const RESEARCH_REINFORCEMENT_TELL=36, RESEARCH_PRESSURE_DELAY=24;
const LOOKBACK=180, SNAPSHOT_STRIDE=15, MIN_FIGHT_TICKS=75, MIN_FIRE_SAMPLES=18;
const MAX_HILL_STEPS=2, LONG_LOOKBACK=540;
const RESPONSE_FOR:Partial<Record<Tactic,ReinforcementMove['kind']>>={
  close:'baitClose',burst:'baitClose',far:'flankFar',cover:'shiftAngle',bank:'shiftAngle',
  static:'shiftAngle',strafe:'shiftAngle',sustain:'shiftAngle',dodge:'shiftAngle',
};
const MOVE_BODIES:Record<ReinforcementMove['kind'],readonly Kind[]>={
  baitClose:['mudskipper','lamprey','barbel','harrier','caster'],
  flankFar:['mudskipper','lamprey','barbel','harrier','caster'],
  shiftAngle:['mudskipper','lamprey','barbel','harrier','caster'],
};
const FLEX_POOL:readonly Kind[]=['mudskipper','warden','caster','lamprey','acolyte','diver','siltMortar','mirrorCrab','netWeaver','swarmling','barbel','harrier','snapjaw','bellows','shellDrake'];
const POOL:readonly Kind[]=['mudskipper','warden','caster','lamprey','acolyte','diver','siltMortar','mirrorCrab','netWeaver','swarmling'];

export interface ResearchCounts {
  ticks:number; shots:number; firing:number; samples:number; close:number; far:number;
  still:number; dodges:number; cover:number; coverOpportunities:number;
  recentDamage?:number; fireOpportunities?:number; opportunityFiring?:number;
  closeFinishes?:number; quickDenials?:number; closeTicksToFinish?:number;
  finishes?:number; quickTurnDenials?:number; releasedTurns?:number; dealtDamage?:number; bouncedDamage?:number; strafeSamples?:number;
}
export interface ResearchDetection {
  fromTick:number; toTick:number; counts:ResearchCounts; habit:Tactic|null;
  attackEvidence?:LiveAttackEvidence;
  signals?:ReinforcementSignals; pressure?:ReturnType<typeof readReinforcementPressure>;
  closeControl?:ReturnType<typeof readCloseControl>;
  tacticControl?:ReturnType<typeof readTacticControl> & {attributedHabit:Tactic|null};
}
export interface ResearchReinforcementRecord {
  chunk:number; wave:number; arm:PairedResearchArm; trigger:Wave['trigger']; detection:ResearchDetection;
  baseline:Kind[]; chosen:Kind[]; reason:'refined'|'depth-control'|'insufficient-evidence'|'no-legal-improvement'|'baseline-candidate'|'behavior-response'|'formation-response'|'formation-fallback'|'squad-response'|'already-matched'|'pressure-delay'|'pressure-relief';
  formation?:FormationChoice;
  formationSpawns?:Spawn[];
  formationFallback?:true;
  coverage?:'selected'|'depth-control'|'pressure'|'no-evidence'|'baseline-candidate'|'no-compatible-action'|'no-legal-choice'|'no-better-legal-choice'|'unsafe-landing';
  screen?:{guardId:number; execution:NonNullable<Enemy['reinforcementScreen']>};
  response?:{slot:number; kind:ReinforcementMove['kind']; habit:Tactic; actorId?:number; execution?:ReinforcementMove};
  budgetSplit?:{opening:number;reserve:number;unspent?:number};
  binding?:{tick:number;status:'evaluated'|'bound'|'expired'|'pressure'|'no-match'|'missing';source?:'selected'|'incidental'};
  incidental?:ResearchReinforcementRecord["squad"];
  squad?:SquadDraft & {actions?:{slot:number;actorId:number;execution:ReinforcementMove}[]; fallback?:'stale-placement'; tenderSlot?:number; tender?:import('./sluiceTender.ts').SluiceTenderState;
    specialists?:({slot:number;actorId:number}&(
      {kind:'chainFerry';execution:import('./chainFerry.ts').ChainFerryState}|
      {kind:'wickkeeper';execution:import('./wickkeeper.ts').WickkeeperState}|
      {kind:'siltMason';execution:import('./siltMason.ts').SiltMasonState}))[];
    after?:Pick<ResearchDetection,'fromTick'|'toTick'|'habit'|'signals'>};
  legalCandidates?:number; preferredSide?:'left'|'right'; eligibleTick?:number; threatBefore?:number; threatAfter?:number;
  announcedTick:number; admitAfterTick:number; firstSpawnTick?:number; lastSpawnTick?:number;
  spawned:{tick:number;kind:Kind;x:number;y:number;side?:'left'|'right';actorId?:number}[]; scoreBefore:number; scoreAfter:number; iterations:number; evaluated:number;
}
interface Sample { at:number; counts:ResearchCounts }
export interface ResearchReinforcementState {
  room?:number; samples:Sample[]; records:ResearchReinforcementRecord[];
  flex?:true; closeControl?:CloseControlState; fireOpportunities?:number; opportunityFiring?:number; windows?:Map<number,Map<number,ResearchReinforcementRecord>>;
}
const count=(live:LiveStats):ResearchCounts=>({
  ticks:live.ticks,shots:live.shots,firing:live.firing,samples:live.rangeSamples,close:live.range.close,far:live.range.far,
  still:live.still,dodges:live.dodges,cover:live.coverShots,coverOpportunities:live.coverOpportunities,
});
const snapshot=(state:ResearchReinforcementState,live:LiveStats):ResearchCounts=>({
  ...count(live),...(state.flex ? {recentDamage:live.damageTaken,fireOpportunities:state.fireOpportunities??0,
    opportunityFiring:state.opportunityFiring??0} : {}),
  ...(state.closeControl?{closeFinishes:state.closeControl.closeFinishes,quickDenials:state.closeControl.quickDenials,
    closeTicksToFinish:state.closeControl.closeTicksToFinish}:{}),
  ...(state.closeControl?.tactic?{...state.closeControl.tactic,dealtDamage:live.damage,bouncedDamage:live.bouncedDamage,
    strafeSamples:live.orbitSamples}:{}),
});
export function sampleReinforcement(state:ResearchReinforcementState,room:number,tick:number,live:LiveStats,
  exposed=false,firing=false):void {
  if(state.room!==room) {
    state.room=room;state.fireOpportunities=0;state.opportunityFiring=0;
    state.samples=[{at:tick,counts:snapshot(state,live)}];return;
  }
  if(state.flex&&exposed) {
    state.fireOpportunities=(state.fireOpportunities??0)+1;
    if(firing)state.opportunityFiring=(state.opportunityFiring??0)+1;
  }
  if(tick-(state.samples.at(-1)?.at??tick)<SNAPSHOT_STRIDE)return;
  state.samples.push({at:tick,counts:snapshot(state,live)});
  while(state.samples.length>2 && state.samples[1].at<=tick-(state.flex?LONG_LOOKBACK:LOOKBACK))state.samples.shift();
}

// Use the same range detector and confidence rule over the newest half-window.
// Close-range continuous fire is evidence of both habits, not two independent votes.
export function recentRange(state:ResearchReinforcementState,tick:number,live:LiveStats){
  const base=state.samples.filter(s=>s.at<=tick-90).at(-1)??state.samples[0];
  if(!base)return undefined;
  const now=snapshot(state,live);
  const counts={...now,ticks:now.ticks-base.counts.ticks,samples:now.samples-base.counts.samples,
    close:now.close-base.counts.close};
  return {ticks:counts.ticks,samples:counts.samples,close:counts.close,
    strength:scoreReinforcementSignals(counts).close??0};
}

function flexDetection(state:ResearchReinforcementState,tick:number,live:LiveStats,
  vitals?:{currentHp:number;maxHp:number;entryHp:number},prior?:ReinforcementSignals,attackEvidence?:LiveAttackEvidence):ResearchDetection {
  const now=snapshot(state,live), first=state.samples[0]??{at:tick,counts:now};
  const atOrBefore=(when:number):Sample=>{
    for(let i=state.samples.length-1;i>=0;i--)if(state.samples[i].at<=when)return state.samples[i];
    return first;
  };
  const short=atOrBefore(tick-LOOKBACK), older=atOrBefore(short.at-LOOKBACK);
  const delta=(a:ResearchCounts,b:ResearchCounts):ResearchCounts=>Object.fromEntries(
    (Object.keys(a) as (keyof ResearchCounts)[]).map(k=>[k,Math.max(0,(a[k]??0)-(b[k]??0))])) as unknown as ResearchCounts;
  const counts=delta(now,short.counts), history=delta(short.counts,older.counts);
  const signals=scoreReinforcementSignals(counts,history,prior);
  if(attackEvidence?.burst)signals.burst=attackEvidence.burst;
  const pressure=vitals?readReinforcementPressure({...vitals,recentDamage:counts.recentDamage??0}):undefined;
  const closeControl=state.closeControl&&vitals?readCloseControl({closeFinishes:counts.closeFinishes??0,
    quickDenials:counts.quickDenials??0,closeTicksToFinish:counts.closeTicksToFinish??0},
    counts.recentDamage??0,vitals.entryHp,pressure?.high===true):undefined;
  const tacticControl=state.closeControl?.tactic&&vitals?readTacticControl({finishes:counts.finishes??0,
    quickTurnDenials:counts.quickTurnDenials??0,releasedTurns:counts.releasedTurns??0},
    counts.dealtDamage??0,counts.recentDamage??0,vitals.entryHp,pressure?.high===true):undefined;
  if(!tacticControl&&closeControl?.suppressing&&signals.close)signals.close=Math.min(1.3,signals.close+.30);
  let habit:Tactic|null=null, best=0, runnerUp=0;
  for(const [tactic,weight] of Object.entries(signals) as [Tactic,number][]) {
    if(weight>best){runnerUp=best;habit=tactic;best=weight;}
    else runnerUp=Math.max(runnerUp,weight);
  }
  // A low-loss wave can be dominant without telling us which habit caused it.
  const attributedHabit=tacticControl?.dominant&&habit&&best>=.3&&best-runnerUp>=.12?habit:null;
  if(attributedHabit)signals[attributedHabit]=Math.min(1.3,best+.30);
  return {fromTick:short.at,toTick:tick,counts,signals,habit,
    ...(attackEvidence?{attackEvidence}:{}),
    ...(pressure?{pressure}:{}),...(closeControl?{closeControl}:{}),
    ...(tacticControl?{tacticControl:{...tacticControl,attributedHabit}}:{})};
}
export function detectReinforcement(state:ResearchReinforcementState,tick:number,live:LiveStats,
  vitals?:{currentHp:number;maxHp:number;entryHp:number},prior?:ReinforcementSignals,attackEvidence?:LiveAttackEvidence):ResearchDetection {
  if(state.flex)return flexDetection(state,tick,live,vitals,prior,attackEvidence);
  // Boundary is sampled in fixed strides, so the trailing window is at most 194 ticks.
  const sample=state.samples[0]??{at:tick,counts:count(live)},counts=count(live);
  for(const key of Object.keys(counts) as (keyof ResearchCounts)[])counts[key]=Math.max(0,(counts[key]??0)-(sample.counts[key]??0));
  const ratio=(a:number,b:number)=>b>0?a/b:0;
  const signals:[Tactic,number][]=[];
  if(counts.ticks>=MIN_FIGHT_TICKS) {
    if(counts.samples>=MIN_FIRE_SAMPLES) {
      signals.push(['close',ratio(counts.close,counts.samples)-.60],['far',ratio(counts.far,counts.samples)-.60],
        ['static',ratio(counts.still,counts.samples)-.56]);
      if(counts.shots>=3)signals.push(['sustain',ratio(counts.firing,counts.ticks)-.70]);
    }
    if(counts.coverOpportunities>=4)signals.push(['cover',ratio(counts.cover,counts.coverOpportunities)-.55]);
    if(counts.dodges>=3)signals.push(['dodge',Math.min(1,counts.dodges*24/Math.max(1,counts.ticks))-.44]);
  }
  let strength=0,habit:Tactic|null=null;
  for(const [key,value] of signals)if(value>strength+1e-9){habit=key;strength=value;}
  return {fromTick:sample.at,toTick:tick,counts,habit};
}
const cost=(s:Spawn)=>ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0);
const bodyTags=(s:Spawn,tactic:Tactic)=>countered(s,[tactic]);
const load=(spawns:readonly Spawn[],tactics:readonly Tactic[])=>spawns.reduce((sum,s)=>sum+(countered(s,[...tactics])?cost(s):0),0);

export function decideReinforcement(arm:PairedResearchArm,chunk:number,plan:RoomPlan,wave:number,build:Build,
  detection:ResearchDetection,playerX?:number,priorWaves?:ReadonlyMap<number,ResearchReinforcementRecord>,moves=false,space?:FormationSpace,coverage=false,single=false,
  observe?:(squad:readonly Spawn[],score:number)=>void):ResearchReinforcementRecord {
  const source=plan.waves[wave], baseline=source.spawns.map(s=>s.kind), selected=source.spawns.slice();
  if(detection.signals)return decideFlex(arm,chunk,plan,wave,build,detection,playerX,priorWaves,moves,space,coverage,single,observe);
  const tactic=detection.habit, original=plan.waves.flatMap(w=>w.spawns);
  const elsewhere=plan.waves.flatMap((w,i)=>i===wave?[]:w.spawns);
  const objective=(spawns:Spawn[])=>tactic?load(spawns,[tactic]):0;
  const record:ResearchReinforcementRecord={chunk,wave,arm,trigger:source.trigger,detection,baseline,chosen:baseline.slice(),
    reason:arm==='depth'?'depth-control':tactic?'no-legal-improvement':'insufficient-evidence',
    announcedTick:detection.toTick,admitAfterTick:detection.toTick+RESEARCH_REINFORCEMENT_TELL,
    spawned:[],scoreBefore:objective(selected),scoreAfter:objective(selected),iterations:0,evaluated:0};
  if(arm!=='adaptive'||!tactic||wave===0||source.trigger==='entry')return record;
  const tacticLimit=Math.max(.6*plan.budget,load(original,[tactic]));
  const authoredLimit=Math.max(.6*plan.budget,load(original,plan.counters));
  // Same slot, cost, footprint no larger, and same authored motion constraints. This keeps
  // reachability, all authored escape paths, pads, affixes, and weapon-opening geometry intact.
  // Require swapped-in counters to expose a weakness to the equipped weapon.
  for(let step=0;step<MAX_HILL_STEPS;step++){
    let best:undefined|{slot:number;candidate:Spawn;score:number};
    for(let slot=0;slot<source.spawns.length;slot++){
      const prior=source.spawns[slot],current=selected[slot];
      if(prior.affix||prior.intent||current!==prior||bodyTags(current,tactic))continue;
      for(const kind of POOL) {
        if(kind===prior.kind || ENEMIES[kind].cost!==ENEMIES[prior.kind].cost ||
          ENEMIES[kind].radius>ENEMIES[prior.kind].radius || !approachAllowed(kind,prior.approach) ||
          !ENEMIES[kind].weakTo.includes(build.weapon))continue;
        const candidate={...prior,kind};
        if(!bodyTags(candidate,tactic))continue;
        record.evaluated++;
        const next=selected.slice(); next[slot]=candidate;
        const total=[...elsewhere,...next];
        if(load(total,[tactic])>tacticLimit+1e-9||load(total,plan.counters)>authoredLimit+1e-9)continue;
        const score=objective(next);
        if(score>record.scoreAfter&&(!best||score>best.score))best={slot,candidate,score};
      }
    }
    if(!best)break;
    selected[best.slot]=best.candidate;record.scoreAfter=best.score;record.iterations++;
  }
  if(record.iterations){record.chosen=selected.map(s=>s.kind);record.reason='refined';}
  return record;
}


/** Whole-squad neighbours keep the authored pads, body count and total wave cost. */
function decideFlex(arm:PairedResearchArm,chunk:number,plan:RoomPlan,wave:number,build:Build,
  detection:ResearchDetection,playerX?:number,priorWaves?:ReadonlyMap<number,ResearchReinforcementRecord>,moves=false,space?:FormationSpace,coverage=false,single=false,
  observe?:(squad:readonly Spawn[],score:number)=>void):ResearchReinforcementRecord {
  const source=plan.waves[wave],baseline=source.spawns.map(s=>s.kind),start=source.spawns.slice();
  const signals=Object.entries(detection.signals??{}) as [Tactic,number][];
  const score=(squad:readonly Spawn[])=>signals.reduce((sum,[t,w])=>{
    const supported=load(squad,[t]);
    return sum+w*(Math.min(2,supported)+Math.max(0,supported-2)*0.22);
  },0);
  const record:ResearchReinforcementRecord={chunk,wave,arm,trigger:source.trigger,detection,baseline,chosen:baseline.slice(),
    reason:arm==='depth'?'depth-control':signals.length?'no-legal-improvement':'insufficient-evidence',
    announcedTick:detection.toTick,admitAfterTick:detection.toTick+RESEARCH_REINFORCEMENT_TELL,
    spawned:[],scoreBefore:score(start),scoreAfter:score(start),iterations:0,evaluated:0,legalCandidates:0,eligibleTick:detection.toTick,
    ...(coverage?{coverage:arm==='depth'?'depth-control':'no-evidence'}:{})};
  if(arm!=='adaptive'||wave===0||source.trigger==='entry')return record;
  const pressured=detection.pressure?.high===true;
  if(!signals.length&&!pressured)return record;
  const originals=plan.waves.flatMap(w=>w.spawns);
  const elsewhere=plan.waves.flatMap((w,i)=>{
    if(i===wave)return [];
    const earlier=priorWaves?.get(i);
    return earlier?.formationSpawns??w.spawns.map((s,j)=>{
      const kind=earlier?.chosen[j];return kind&&kind!==s.kind?{...s,kind}:s;
    });
  });
  const budgets=[...signals.map(([t])=>[t]),...(plan.counters.length?[plan.counters]:[])];
  const caps=budgets.map(ts=>Math.max(.6*plan.budget,load(originals,ts)));
  const maxLoad=budgets.map((ts,i)=>Math.max(0,caps[i]-load(elsewhere,ts)));
  const openings=(squad:readonly Spawn[])=>squad.filter(s=>ENEMIES[s.kind].weakTo.includes(build.weapon)).length;
  const minOpenings=openings(start), geometricOpening=hasOpening(plan,build.weapon);
  const kit=[build.weapon,...Object.keys(build.perks),build.item];
  // Lower nominal simultaneous pressure without altering HP, budget or damage values.
  const threat=(squad:readonly Spawn[])=>squad.reduce((n,s)=>{
    const e=ENEMIES[s.kind];
    return n+e.damage/Math.max(.5,e.telegraph+e.active+e.recover)+(e.ranged?2:0)+(s.kind==='acolyte'||s.kind==='netWeaver'?4:0);
  },0);
  const strength=(t:Tactic)=>detection.signals?.[t]??0;
  const attributed=detection.tacticControl?.attributedHabit;
  let habit=attributed??detection.habit;
  // Distance and movement are not competing causes. Close strafing still gives a valid
  // reason to make space; sustained strafing independently supports the same re-angle.
  const clearRange=!(strength('cover')>=.75) ?
    strength('close')>=.88&&strength('far')<.5?'close':
    strength('far')>=.88&&strength('close')<.5?'far':null : null;
  if(!attributed&&clearRange)habit=clearRange;
  const weight=habit?strength(habit):0;
  const intent=habit?RESPONSE_FOR[habit]:undefined;
  const conflicting=signals.reduce((max,[t,v])=>RESPONSE_FOR[t]===intent?max:Math.max(max,v),0);
  const intended=moves&&!pressured&&habit&&(attributed===habit||clearRange===habit||
    weight>=.56&&weight-conflicting>=.10)?intent:undefined;
  const responseFor=(squad:readonly Spawn[])=>{
    let response:ResearchReinforcementRecord['response'],value=0;
    if(habit&&intended)for(const [slot,spawn] of squad.entries()){
      if(spawn.affix||!MOVE_BODIES[intended].includes(spawn.kind))continue;
      const match=weight*(ENEMIES[spawn.kind].weakTo.includes(build.weapon)?1:.85);
      if(match>value){value=match;response={slot,kind:intended,habit};}
    }
    return {response,value};
  };
  const synergy=(squad:readonly Spawn[])=>{
    if(!single)return 0;
    const melee=squad.some(s=>!ENEMIES[s.kind].ranged&&ENEMIES[s.kind].damage>0);
    const ranged=squad.some(s=>ENEMIES[s.kind].ranged&&ENEMIES[s.kind].damage>0);
    const fast=squad.some(s=>!ENEMIES[s.kind].ranged&&ENEMIES[s.kind].speed>=100);
    const shield=squad.some(s=>s.kind==='warden');
    const close=Math.max(strength('close'),strength('burst'));
    const lane=Math.max(strength('far'),strength('sustain'),strength('static'),strength('cover'));
    const support=squad.some(s=>s.kind==='netWeaver'||s.kind==='acolyte'||s.kind==='mender');
    const repeat=squad.length-new Set(squad.map(s=>s.kind)).size;
    return (melee&&ranged?close*1.5+lane*.75:0)+(fast&&shield?lane*.95:0)+
      (ranged&&support&&melee?Math.max(close,lane)*.45:0)+
      Math.max(0,...signals.map(([,w])=>w))*(Math.min(25,threat(squad))*.025-repeat*.25);
  };
  const objective=(squad:readonly Spawn[])=>pressured?-threat(squad):score(squad)+responseFor(squad).value+synergy(squad);
  const choices=start.map(old=>old.affix||old.intent?[old]:[old,...FLEX_POOL.filter(kind=>{
    const e=ENEMIES[kind],p=ENEMIES[old.kind];
    return kind!==old.kind&&e.radius<=p.radius&&approachAllowed(kind,old.approach)&&
      (kind!=='warden'||e.weakTo.includes(build.weapon))&&
      (geometricOpening||!countered({...old,kind},plan.counters)||e.weakTo.some(tool=>kit.includes(tool)));
  }).map(kind=>({...old,kind}))]);
  let selected=start,current=objective(start);
  const seen=new Set<string>(), MAX_EVALUATIONS=1600;
  if(single&&space){
    const target=squadBudget(start);
    const legal=(next:Spawn[])=>next.length<=space.maxBodies&&squadBudget(next)===target&&
      openings(next)>=Math.min(1,minOpenings)&&next.filter(s=>s.kind==='warden').length<=Math.max(1,start.filter(s=>s.kind==='warden').length)&&
      next.some(s=>ENEMIES[s.kind].damage>0)&&budgets.every((ts,k)=>load(next,ts)<=maxLoad[k]+1e-9)&&space.canPlace(next);
    const result=climbReserve(start,FLEX_POOL,legal,objective,observe);
    selected=result.squad;current=objective(selected);record.iterations=result.steps;record.evaluated=result.evaluated;
    record.legalCandidates=result.legalCandidates;
    if(result.steps)record.formationSpawns=selected;
  } else for(let step=0;step<MAX_HILL_STEPS;step++){
    let best:Spawn[]|undefined,bestScore=current;
    const consider=(i:number,a:Spawn,j=-1,b?:Spawn)=>{
      if(record.evaluated>=MAX_EVALUATIONS)return;
      const next=selected.slice();next[i]=a;if(j>=0&&b)next[j]=b;
      const key=next.map(s=>s.kind).join(':');if(seen.has(key))return;seen.add(key);
      record.evaluated++;
      if(openings(next)<minOpenings||budgets.some((ts,k)=>load(next,ts)>maxLoad[k]+1e-9))return;
      record.legalCandidates!++;
      const value=objective(next);
      if(value>bestScore+1e-9){best=next;bestScore=value;}
    };
    for(let i=0;i<selected.length;i++){
      for(const a of choices[i]){
        if(a.kind===selected[i].kind)continue;
        if(cost(a)===cost(selected[i]))consider(i,a);
        for(let j=i+1;j<selected.length;j++)for(const b of choices[j]){
          if(b.kind!==selected[j].kind&&cost(a)+cost(b)===cost(selected[i])+cost(selected[j]))consider(i,a,j,b);
        }
      }
    }
    if(!best)break;
    selected=best;current=bestScore;record.iterations++;
  }
  if(space&&!pressured&&signals.length){
    const candidate=formationNeighbor(selected,build,detection.signals??{},space,
      next=>openings(next)>=(single?Math.min(1,minOpenings):minOpenings)&&budgets.every((ts,k)=>load(next,ts)<=maxLoad[k]+1e-9),
      objective);
    if(candidate){
      selected=candidate.squad;record.formation=candidate.formation;record.formationSpawns=selected;
    }
  }
  record.chosen=selected.map(s=>s.kind);
  if(single)record.scoreBefore=objective(start);
  record.scoreAfter=single?objective(selected):score(selected);
  record.threatBefore=threat(start);record.threatAfter=threat(selected);
  if(record.iterations)record.reason=pressured?'pressure-relief':'refined';
  else if(pressured){
    record.reason='pressure-delay';
    // A short breather before the tell, never a retry loop or a replacement after announcement.
    record.announcedTick+=RESEARCH_PRESSURE_DELAY;record.admitAfterTick+=RESEARCH_PRESSURE_DELAY;
  }
  else if(detection.habit&&load(start,[detection.habit])>=2)record.reason=detection.closeControl?'baseline-candidate':'already-matched';
  if(record.formation)record.reason='formation-response';
  // Compare a roster with its best legal one-shot move as part of the same hill climb.
  const response=responseFor(selected).response;
  if(response){record.response=response;if(!record.iterations&&!record.formation)record.reason='behavior-response';}
  if(coverage)record.coverage=pressured?'pressure':(record.response||record.formation||record.iterations)?'selected':
    record.reason==='baseline-candidate'?'baseline-candidate':
    intended&&!selected.some(s=>!s.affix&&MOVE_BODIES[intended].includes(s.kind))?'no-compatible-action':
    record.legalCandidates?'no-better-legal-choice':'no-legal-choice';
  if(!pressured&&playerX!==undefined&&detection.habit&&['static','cover','far'].includes(detection.habit)&&load(selected,[detection.habit])>0) {
    const side=playerX<(WIDTH/2)?'right':'left';
    if(source.altPads.some(p=>(p.x<(WIDTH/2)?'left':'right')===side))record.preferredSide=side;
  }
  return record;
}
