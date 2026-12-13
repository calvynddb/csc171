import type { Kind } from './content.ts';
import type { Point, Spawn } from './planner.ts';
import type { PilotRequest } from './shieldPilotHooks.ts';
import type { SquadDraft, SquadRoles } from './squadPlanner.ts';
import { squadPadGeometry } from './squadPlanner.ts';
import { climbReserve, squadBudget } from './singleReinforcement.ts';

const pool:Kind[]=['barbel','caster','diver','harrier','lamprey','mudskipper','snapjaw','warden'];
const packs=(ss:Spawn[])=>ss.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length;
const guards=(ss:Spawn[])=>ss.filter(s=>s.kind==='warden').length;
type Forecast=(spawns:Spawn[],roles:SquadRoles,pads:readonly Point[])=>boolean;

export function rangePriority(signals:NonNullable<PilotRequest['detection']['signals']>,recent:number){
  if(recent<.24)return signals;
  const close=Math.max(signals.close??0,recent),fire=signals.sustain??0;
  // Retain a qualified fallback when the more specific pair has no legal placement.
  return {...signals,close,...(fire>=.24?{sustain:Math.max(.24,fire*(1-recent))}:{})};
}

export function rankPads(req:PilotRequest,spawns:Spawn[],roles:SquadRoles,
  fits:(pads:readonly Point[])=>boolean,pads:Point[],stable?:Forecast){
  const safe=(p:readonly Point[])=>!stable||stable(spawns,roles,p);
  const ready=(p:readonly Point[])=>!!req.ready?.(spawns,roles,p);
  const preferred=(p:readonly Point[])=>safe(p)&&ready(p);
  if(req.ready){
    const best=preferred(pads)?pads:req.place(spawns,roles,p=>fits(p)&&preferred(p));
    if(best&&preferred(best))return {pads:best,bonus:.06};
  }
  const candidate=stable&&(safe(pads)?pads:req.place(spawns,roles,p=>fits(p)&&safe(p)));
  return candidate&&safe(candidate)?{pads:candidate,bonus:1e-7}:{pads,bonus:0};
}

// Single-step V8 search. The offline reference also evaluates masked and hypothetical vectors.
export function coordinatedReserve(req:PilotRequest,stable?:Forecast):SquadDraft|undefined {
  const {start,player,detection}=req;
  const {close=0,sustain=0}=detection.signals??{};
  if(detection.pressure?.high||Math.max(close,sustain)<.24)return;
  const cost=squadBudget(start),maxPacks=packs(start),maxGuards=Math.max(1,guards(start));
  const offers=new Map<Spawn[],SquadDraft>();
  const objective=(spawns:Spawn[])=>{
    if(squadBudget(spawns)!==cost||spawns.length>req.maxBodies||packs(spawns)>maxPacks||guards(spawns)>maxGuards)return 0;
    let best=0;
    for(const family of ['bait','crossfire'] as const){
      const bait=family==='bait',score=bait?close:sustain;
      if(score<.24||score+(req.ready?.06:1e-7)<=best)continue;
      leads: for(const [lead,a] of spawns.entries()){
        if(a.kind!==(bait?'barbel':'harrier')||a.affix||a.intent)continue;
        for(const [partner,b] of spawns.entries()){
          if(b.affix||b.intent||!(b.kind==='caster'||bait&&b.kind==='harrier'))continue;
          const roles={family,lead,partner};
          const fits=(pads:readonly Point[])=>squadPadGeometry(roles,pads,player);
          const pads=req.place(spawns,roles,fits);
          if(!pads)continue;
          // The pad solver tests the roles before adding filler. Recheck the whole roster.
          const ranked=rankPads(req,spawns,roles,fits,pads,stable);
          const rank=score+ranked.bonus;
          if(rank>best){
            best=rank;
            offers.set(spawns,{...roles,score,spawns,pads:ranked.pads});
          }
          if(ranked.bonus||!stable)break leads;
        }
      }
    }
    return best;
  };
  return offers.get(climbReserve(start,pool,()=>true,objective,undefined,1,true).squad);
}
