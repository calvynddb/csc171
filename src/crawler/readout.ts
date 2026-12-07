import { APPROACH_COUNTERS, COUNTER_KINDS, RANGED_KINDS, weightsFor } from './planner.ts';
import type { RoomPlan } from './planner.ts';
import type { Build, Kind, Tactic } from './content.ts';
import { HUNTERS, isHunter } from './content.ts';
import type { Profile } from './profile.ts';

export const COUNTER_TEXT:Record<Tactic,{read:string;answer:string}> = {
  close:{read:'you fight up close',answer:'pressure your approach'},
  far:{read:'you fight from a distance',answer:'close the gap'},
  cover:{read:'you shelter behind cover',answer:'pressure your shelter'},
  bank:{read:'you bank your shots',answer:'guard your firing lanes'},
  dodge:{read:'you dodge a lot',answer:'snare your escape'},
  strafe:{read:'you circle your enemies',answer:'contest your route'},
  burst:{read:'you fire in bursts',answer:'fill the gaps between bursts'},
  sustain:{read:'you keep firing',answer:'endure your pressure'},
  static:{read:'you stand still to fire',answer:'pressure your position'},
  item:{read:'you rely on your item',answer:'test your item timing'},
};
export const KIND_NAMES:Record<Kind,string> = {mudskipper:'mudskippers',warden:'wardens',mirrorCrab:'mirror crabs',lamprey:'lampreys',
  swarmling:'swarmlings',caster:'casters',netWeaver:'netweavers',siltMortar:'silt mortars',acolyte:'acolytes',diver:'divers',
  barbel:'barbels',harrier:'harriers',snapjaw:'snapjaws',bellows:'bellows',shellDrake:'shell drakes'};
const APPROACH_TEXT={hold:'hold the range',flank:'flank your cover',ambush:'wait in ambush',chase:'close in'};

/** Describes committed enemies only. Reading the plan never changes the run or its replay. */
export function describeRead(profile:Profile,build:Build,plan:RoomPlan):{
  read:string;answer:string;opening:string;weights:{tactic:Tactic;weight:number}[];hunter?:string;
} {
  const weights=Object.entries(weightsFor(profile,build)).map(([tactic,weight])=>({tactic:tactic as Tactic,weight}))
    .sort((a,b)=>b.weight-a.weight).slice(0,3);
  const elite=plan.waves.flatMap(wave=>wave.spawns).find(spawn=>isHunter(spawn.affix));
  const hunter=elite && isHunter(elite.affix) ? {hunter:`HUNTER: ${HUNTERS[elite.affix].name} - ${HUNTERS[elite.affix].answer}`} : {};
  if(profile.rooms<3) return {read:'LEARNING YOU...',answer:'Watching your first rooms.',opening:plan.opportunity,weights,...hunter};
  const spawns=plan.waves.flatMap(wave=>wave.spawns),ranked=Object.entries(weightsFor(profile,build))
    .map(([tactic,weight])=>({tactic:tactic as Tactic,weight})).sort((a,b)=>b.weight-a.weight);
  for(const {tactic} of ranked) {
    if(!plan.counters.includes(tactic)) continue;
    const kinds=[...new Set(spawns.filter(spawn=>COUNTER_KINDS[tactic]?.includes(spawn.kind)).map(spawn=>spawn.kind))];
    const approach=APPROACH_COUNTERS[tactic]?.find(entry=>spawns.some(spawn=>(spawn.approach??'chase')===entry.approach &&
      (!entry.ranged||RANGED_KINDS.includes(spawn.kind))));
    if(approach) {
      const actual=[...new Set(spawns.filter(spawn=>(spawn.approach??'chase')===approach.approach &&
        (!approach.ranged||RANGED_KINDS.includes(spawn.kind))).map(spawn=>KIND_NAMES[spawn.kind]))];
      return {read:COUNTER_TEXT[tactic].read,answer:`${actual.join(' and ')} ${APPROACH_TEXT[approach.approach]}`,opening:plan.opportunity,weights,...hunter};
    }
    if(kinds.length) return {read:COUNTER_TEXT[tactic].read,answer:`${kinds.map(kind=>KIND_NAMES[kind]).join(' and ')} ${COUNTER_TEXT[tactic].answer}`,
      opening:plan.opportunity,weights,...hunter};
  }
  return {read:COUNTER_TEXT[weights[0].tactic].read,answer:'No matching counter in this room.',opening:plan.opportunity,weights,...hunter};
}

/** Offer copy uses the same strongest-habit wording as the room readout. */
export function habitReason(profile:Profile,build:Build):string {
  const tactic=(Object.entries(weightsFor(profile,build)).sort((a,b)=>b[1]-a[1])[0][0]) as Tactic;
  return `against your habit: ${COUNTER_TEXT[tactic].read}`;
}
