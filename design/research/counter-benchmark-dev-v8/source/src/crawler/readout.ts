import { APPROACH_COUNTERS, countered, RANGED_KINDS, weightsFor } from './planner.ts';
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
  barbel:'barbels',harrier:'harriers',snapjaw:'snapjaws',bellows:'bellows',shellDrake:'shell drakes',mender:'menders'};
const APPROACH_TEXT={hold:'hold the range',flank:'flank your cover',ambush:'wait in ambush',chase:'close in'};

function readFor(profile:Profile,tactic:Tactic):string {
  if (profile.dodgeDir.toward>=0.6) {
    if (tactic==='dodge') return 'you usually dodge toward enemies';
    if (tactic==='close' && profile.range.close>=0.6) return 'you stay close and usually dodge toward enemies';
  }
  return COUNTER_TEXT[tactic].read;
}

/** Describes committed enemies only. Reading the plan never changes the run or its replay. */
export function describeRead(profile:Profile,build:Build,plan:RoomPlan):{
  read:string;answer:string;opening:string;weights:{tactic:Tactic;weight:number}[];hunter?:string;evidence?:string;
} {
  const weights=Object.entries(weightsFor(profile,build)).map(([tactic,weight])=>({tactic:tactic as Tactic,weight}))
    .sort((a,b)=>b.weight-a.weight).slice(0,3);
  const elite=plan.waves.flatMap(wave=>wave.spawns).find(spawn=>isHunter(spawn.affix));
  const hunter=elite && isHunter(elite.affix) ? {hunter:`HUNTER: ${HUNTERS[elite.affix].name} - ${HUNTERS[elite.affix].answer}`} : {};
  if(profile.rooms<3) return {read:'LEARNING YOU...',answer:'Watching your first rooms.',opening:plan.opportunity,weights,...hunter};
  const spawns=plan.waves.flatMap(wave=>wave.spawns),ranked=Object.entries(weightsFor(profile,build))
    .map(([tactic,weight])=>({tactic:tactic as Tactic,weight})).sort((a,b)=>b.weight-a.weight);
  const samples=Object.entries(plan.counterEvidence ?? {}).sort(([,a],[,b])=>b.attacks-a.attacks);
  const missed=samples.find(([kind,sample])=>!sample.loss && !spawns.some(spawn=>spawn.kind===kind));
  const landed=samples.find(([kind,sample])=>sample.loss>0 && spawns.some(spawn=>spawn.kind===kind));
  const evidence=missed ? `Recent fights: ${KIND_NAMES[missed[0] as Kind]} gave ${missed[1].attacks} warnings and dealt no direct damage.` :
    landed ? `Recent fights: ${KIND_NAMES[landed[0] as Kind]} dealt damage and are back in this room.` : undefined;
  for(const {tactic} of ranked) {
    if(!plan.counters.includes(tactic)) continue;
    const kinds=[...new Set(spawns.filter(spawn=>countered(spawn,[tactic])).map(spawn=>spawn.kind))];
    const approach=APPROACH_COUNTERS[tactic]?.find(entry=>spawns.some(spawn=>(spawn.approach??'chase')===entry.approach &&
      (!entry.ranged||RANGED_KINDS.includes(spawn.kind))));
    if(approach) {
      const actual=[...new Set(spawns.filter(spawn=>(spawn.approach??'chase')===approach.approach &&
        (!approach.ranged||RANGED_KINDS.includes(spawn.kind))).map(spawn=>KIND_NAMES[spawn.kind]))];
      return {read:readFor(profile,tactic),answer:`${actual.join(' and ')} ${APPROACH_TEXT[approach.approach]}`,opening:plan.opportunity,weights,evidence,...hunter};
    }
    if(kinds.length) return {read:readFor(profile,tactic),answer:`${kinds.map(kind=>KIND_NAMES[kind]).join(' and ')} ${COUNTER_TEXT[tactic].answer}`,
      opening:plan.opportunity,weights,evidence,...hunter};
  }
  return {read:readFor(profile,weights[0].tactic),answer:'No matching counter in this room.',opening:plan.opportunity,weights,evidence,...hunter};
}

/** Offer copy uses the same strongest-habit wording as the room readout. */
export function habitReason(profile:Profile,build:Build):string {
  const tactic=(Object.entries(weightsFor(profile,build)).sort((a,b)=>b[1]-a[1])[0][0]) as Tactic;
  return `against your habit: ${readFor(profile,tactic)}`;
}
