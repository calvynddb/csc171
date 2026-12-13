import { AFFIXES, ENEMIES } from './content.ts';
import type { Build, Tactic } from './content.ts';
import { approachAllowed } from './planner.ts';
import type { Spawn } from './planner.ts';

export interface FormationSpace {
  maxBodies:number;
  canPlace(squad:readonly Spawn[],formation?:FormationChoice):boolean;
}
export type FormationChoice=
  | {kind:'shield-screen'; guardSlot:number; allySlot:number; budget:number}
  | {kind:'fodder-split'; splitSlot:number; budget:number};
const cost=(s:Spawn)=>ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0);
export function formationNeighbor(
  current:readonly Spawn[],build:Build,signals:Partial<Record<Tactic,number>>,space:FormationSpace,
  legal:(squad:Spawn[])=>boolean,score:(squad:Spawn[])=>number,
):{squad:Spawn[]; formation:FormationChoice}|undefined {
  const budget=current.reduce((sum,s)=>sum+cost(s),0);
  const firing=Math.max(signals.sustain??0,signals.far??0,signals.bank??0);
  const lane=Math.max(signals.far??0,signals.static??0,signals.sustain??0,signals.cover??0);
  let best:number=score(current.slice()),result:ReturnType<typeof formationNeighbor>;
  const consider=(squad:Spawn[],formation:FormationChoice,benefit:number)=>{
    if(squad.length>space.maxBodies||squad.reduce((sum,s)=>sum+cost(s),0)!==budget||
      !legal(squad)||!space.canPlace(squad,formation))return;
    const value=score(squad)+benefit;
    if(value>best+1e-9){best=value;result={squad,formation};}
  };
  if(firing>=.60&&build.weapon!=='mortar') {
    for(const [guardSlot,old] of current.entries()){
      if(old.affix||(old.kind!=='warden'&&(old.intent||cost(old)!==2||!approachAllowed('warden',old.approach))))continue;
      const allySlot=current.findIndex((s,i)=>i!==guardSlot&&ENEMIES[s.kind].ranged&&!s.affix&&s.kind!=='acolyte'&&s.kind!=='mender');
      if(allySlot<0||current.some((s,i)=>s.kind==='warden'&&i!==guardSlot))continue;
      const squad=current.slice();
      squad[guardSlot]={...old,kind:'warden'};
      consider(squad,{kind:'shield-screen',guardSlot,allySlot,budget},firing*.9);
    }
  }
  // A piercing/spread/area loadout is already equipped for multiple weak bodies.
  if(lane>=.70&&!['fan','mortar','lance'].includes(build.weapon)&&current.length<space.maxBodies) {
    for(const [splitSlot,old] of current.entries()){
      if(old.affix||old.intent||old.kind==='warden'||cost(old)<2||cost(old)>3)continue;
      const second:Spawn={...old,kind:cost(old)===3?'swarmling':'mudskipper',approach:'chase'};
      const first:Spawn={...old,kind:'mudskipper',approach:'flank'};
      const squad=[...current.slice(0,splitSlot),first,second,...current.slice(splitSlot+1)];
      consider(squad,{kind:'fodder-split',splitSlot,budget},lane*.75);
    }
  }
  return result;
}

