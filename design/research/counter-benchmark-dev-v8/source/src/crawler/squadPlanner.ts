import { ENEMIES } from './content.ts';
import type { Build, Kind, Tactic } from './content.ts';
import { distance } from './geometry.ts';
import type { Point, Spawn } from './planner.ts';
import type { ResearchDetection } from './researchReinforcement.ts';
import { spawnBudget, squadBudget } from './singleReinforcement.ts';

export type SquadFamily='bait'|'crossfire'|'screen'|'sweep'|'split'|'open-gate'|'procession';
export interface SquadRoles { family:SquadFamily; lead:number; partner?:number; follow?:number }
export interface SquadDraft extends SquadRoles { spawns:Spawn[]; pads:Point[]; score:number }
export interface SquadPlanRequest {
  start:readonly Spawn[];
  build:Build;
  detection:ResearchDetection;
  depth:number;
  postBoss?:boolean; nativeRoles?:true;
  maxBodies:number;
  player:Point;
  /** The runtime searches safe pad assignments and calls accepts for the whole assignment. */
  place:(spawns:readonly Spawn[],accepts:(pads:readonly Point[])=>boolean,roles:SquadRoles)=>Point[]|undefined;
  viable?:(spawns:readonly Spawn[],pads:readonly Point[],roles:SquadRoles)=>boolean;
  legal?:(spawns:readonly Spawn[])=>boolean;
  previous?:readonly SquadFamily[];
  pool?:readonly Kind[];
  specialistPriority?:(spawns:readonly Spawn[],roles:SquadRoles)=>number;
  specialistPlacement?:(spawns:readonly Spawn[],pads:readonly Point[],roles:SquadRoles)=>boolean;
  observe?:(candidate:Omit<SquadDraft,'score'|'pads'>,result?:{pads:Point[];score:number})=>void;
}

type Play={family:SquadFamily; lead:readonly Kind[]; partner?:readonly Kind[]; follow?:readonly Kind[]; bias:number};
const POOL:readonly Kind[]=['mudskipper','warden','lamprey','barbel','snapjaw','caster','harrier','diver',
  'siltMortar','netWeaver','swarmling','shellDrake','bellows'];
export const PLAYS:readonly Play[]=[
  {family:'procession',lead:['warden'],partner:['caster','harrier'],follow:['lamprey','barbel'],bias:.29},
  {family:'bait',lead:['barbel','lamprey','mudskipper'],partner:['harrier','caster','diver','snapjaw'],bias:.10},
  {family:'crossfire',lead:['harrier'],partner:['caster','diver','lamprey','barbel'],bias:.12},
  {family:'screen',lead:['warden'],partner:['caster','harrier','diver'],bias:.07},
  {family:'sweep',lead:['siltMortar','shellDrake','netWeaver'],partner:['mudskipper','snapjaw','barbel'],bias:.10},
  {family:'split',lead:['lamprey','harrier','barbel','swarmling'],partner:['mudskipper','diver','snapjaw','caster'],bias:.06},
  {family:'bait',lead:['barbel','mudskipper'],bias:-.19},
  {family:'sweep',lead:['siltMortar','netWeaver'],bias:-.24},
  {family:'open-gate',lead:['mudskipper','lamprey'],partner:['caster','harrier'],bias:0},
  {family:'open-gate',lead:['mudskipper','lamprey','snapjaw','barbel','caster','harrier'],bias:-.12},
];
const MAX_PLACEMENTS=36, MAX_CANDIDATE_ROSTERS=240;
const afterAvoiding=(old:Spawn,kind:Kind):Spawn=>old.kind===kind?old:{x:old.x,y:old.y,kind,affix:null};
const expectedThreat=(s:Spawn)=> {
  const e=ENEMIES[s.kind];
  return e.damage/Math.max(.5,e.telegraph+e.active+e.recover)+(e.ranged?2:0)+(s.kind==='netWeaver'||s.kind==='acolyte'?4:0);
};
const threat=(roster:readonly Spawn[])=>roster.reduce((sum,spawn)=>sum+expectedThreat(spawn),0);

function evidence(req:Pick<SquadPlanRequest,'detection'|'build'>):(family:SquadFamily)=>number {
  const { detection:d,build }=req, c=d.counts;
  const read=(t:Tactic)=>Math.max(0,d.signals?.[t]??(!d.signals&&d.habit===t?.55:0));
  const strong=(...ts:Tactic[])=>Math.max(...ts.map(read));
  const form=build.forgeForm;
  const effects=build.forgePath?.effects??[];
  const relics=build.simpleRelics??[];
  const mobile=relics.includes('lightBoots')||relics.includes('quickStep')||relics.includes('longStep')||
    !!build.perks.runningTide||effects.includes('runner')||effects.includes('returnStep')||
    form==='harborVault'||form==='runningReservoir'||form==='orbitHitch';
  const setup=form==='reefMaker'||form==='wallringer'||form==='wallPin'||form==='coldKiln'||form==='tackline'||
    effects.includes('seizeGround');
  const spread=form==='splitJaw'||effects.includes('shockClamp')||!!build.perks.heavyShell||relics.includes('heavyStrike');
  const burst=strong('burst');
  // The older director used finish and burst proxies. Current paired runs require attack contacts.
  const clear=(d.tacticControl?.dominant&&((c.finishes??0)>=2)&&((c.dealtDamage??0)>=30))?
    .38*strong('close','sustain','bank','static'):0;
  const close=strong('close','burst'), mobility=strong('strafe','far'), lane=strong('far','sustain'),
    sweep=strong('cover','bank','dodge','static'), split=d.attackEvidence?.split??Math.max(burst,clear);
  const best=Math.max(close,mobility,lane,sweep,split);
  if(d.pressure?.high)return f=>f==='open-gate'?.52:0;
  const stance=form==='countertine'||form==='pendulum'||form==='bankKiln'||effects.includes('breaker');
  const boost=(value:number,active:boolean)=>value*(active?1.11:1);
  return f=>f==='bait'?close:
    f==='crossfire'?boost(mobility,mobile||stance):
    f==='screen'?lane:
    f==='sweep'?boost(sweep,setup||mobile):
    f==='split'?boost(split,spread&&!d.attackEvidence):
    f==='procession'?Math.min(1.2,lane*1.07):
    best<.30?.36:-1;
}

function qualifies(family:SquadFamily,fit:number,depth:number,postBoss:boolean,budget:number):boolean {
  return (family==='open-gate'||fit>=.24)&&
    (family!=='procession'||postBoss&&depth>=7&&budget>=7&&fit>=.54);
}

/** Same evidence gate as the selector, with no roster generation or search. */
export function squadQualifications(detection:ResearchDetection,build:Build,depth:number,postBoss:boolean,budget:number) {
  const fit=evidence({detection,build});
  const families:SquadFamily[]=['bait','crossfire','screen','sweep','split','procession'];
  return families.flatMap(family=>{
    const strength=fit(family);
    return qualifies(family,strength,depth,postBoss,budget)?[{family,strength}]:[];
  });
}

const cos=(from:Point,a:Point,b:Point):number=>{
  const d=distance(from,a)*distance(from,b);
  return d ? ((a.x-from.x)*(b.x-from.x)+(a.y-from.y)*(b.y-from.y))/d : 1;
};

/** Only evaluate a choreographed pair if the landing positions support the role. */
export function squadPadGeometry(roles:SquadRoles,pads:readonly Point[],player:Point):boolean {
  if(!pads[roles.lead])return false;
  if(roles.partner===undefined)return true;
  const a=pads[roles.lead],b=pads[roles.partner];
  if(!b)return false;
  if(roles.family==='screen'||roles.family==='procession'){
    if(distance(a,b)>155||cos(player,a,b)<.78||distance(player,a)>=distance(player,b)-12)return false;
    if(roles.follow===undefined)return true;
    const follow=pads[roles.follow];
    return !!follow&&cos(player,b,follow)<.70&&distance(b,follow)>=112;
  }
  if(roles.family==='open-gate')return true;
  const threshold=roles.family==='crossfire'?.62:roles.family==='split'?.72:.76;
  return cos(player,a,b)<=threshold&&distance(a,b)>=82;
}

interface Candidate extends SquadRoles { spawns:Spawn[]; rank:number }
const rosterKey=(squad:readonly Spawn[])=>squad.map(s=>[s.kind,s.affix,s.approach,s.intent].join('/')).sort().join(':');

export function planSquad(req:SquadPlanRequest):SquadDraft|undefined {
  const {start,build,player,maxBodies}=req;
  const budget=squadBudget(start);
  if(!start.length||maxBodies<1)return;
  const pool=[...new Set(req.pool??POOL)].filter(k=>Boolean(ENEMIES[k])&&k!=='mender'&&k!=='acolyte');
  const rolesAvailable=new Set([...pool,...start.filter(s=>!s.affix&&!s.intent).map(s=>s.kind)]);
  const fixed=start.filter(s=>s.affix||s.intent);
  const neutralThreat=threat(start), pressure=req.detection.pressure?.high===true;
  const allowed=(spawns:Spawn[])=>spawns.length<=maxBodies&&squadBudget(spawns)===budget&&
    spawns.filter(s=>s.kind==='warden').length<=Math.max(1,start.filter(s=>s.kind==='warden').length)&&
    (!start.some(s=>ENEMIES[s.kind].weakTo.includes(build.weapon))||spawns.some(s=>ENEMIES[s.kind].weakTo.includes(build.weapon)))&&
    (!pressure||threat(spawns)<=neutralThreat+1e-9)&&(!req.legal||req.legal(spawns));
  const habitFit=evidence(req);
  const candidates:Candidate[]=[];
  const startSet=new Set(start.map(s=>s.kind));
  const history=req.previous??[];
  const origin=start[0];
  const add=(roles:SquadRoles,spawns:Spawn[],roleRank:number)=>{
    if(!allowed(spawns)||roles.family==='open-gate'&&threat(spawns)>neutralThreat+1e-9)return;
    const repeat=history.slice(-3).filter(f=>f===roles.family).length;
    const unique=new Set(spawns.map(s=>s.kind)).size;
    const rank=habitFit(roles.family)+roleRank-.11*repeat+.026*unique+(req.specialistPriority?.(spawns,roles)??0)+
      (pressure?.6*Math.max(0,neutralThreat-threat(spawns))/Math.max(1,neutralThreat):0);
    candidates.push({...roles,spawns,rank});
  };
  for(const play of PLAYS){
    const fit=habitFit(play.family);
    if(!qualifies(play.family,fit,req.depth,req.postBoss===true,budget))continue;
    for(const [i,lead] of play.lead.entries()){
      if(!rolesAvailable.has(lead))continue;
      for(const [j,partner] of (play.partner??[undefined]).entries()){
        if(req.nativeRoles&&(
          play.family==='bait'&&(lead!=='barbel'||!partner)||
          play.family==='crossfire'&&partner!=='caster'&&partner!=='lamprey'||
          play.family==='screen'&&partner==='diver'))continue;
        if(partner&&(lead===partner||!rolesAvailable.has(partner)))continue;
        for(const [k,follow] of (play.follow??[undefined]).entries()){
          if(follow&&(follow===lead||follow===partner||!rolesAvailable.has(follow)))continue;
          if(candidates.length>=MAX_CANDIDATE_ROSTERS)break;
          const roleKinds=[lead,partner,follow].filter((p):p is Kind=>p!==undefined);
          const roles:SquadRoles={family:play.family,lead:0,...(partner?{partner:1}:{}),...(follow?{follow:2}:{})};
          const capacity=maxBodies-roleKinds.length-fixed.length;
          if(capacity<0)continue;
          // Match authored roles before spending on substitutions. Preserve affixes and intent.
          const remaining=start.filter(s=>!fixed.includes(s));
          const assigned=roleKinds.map(kind=>{
            const target=remaining.findIndex(s=>s.kind===kind);
            return target<0?afterAvoiding(origin,kind):remaining.splice(target,1)[0];
          });
          const base=[...assigned,...fixed];
          const wanted=budget-squadBudget(base);
          if(wanted<0)continue;
          // Bounded exact-cost packing. Compare different filler shapes, not only the most bodies.
          const ranks=[0,1,2] as const;
          const keys=new Set<string>();
          const kinds=pool.filter(kind=>kind!=='warden'&&!roleKinds.includes(kind));
          for(const strategy of ranks){
            const available=[...remaining,...kinds.map(kind=>afterAvoiding(origin,kind))];
            available.sort((a,b)=>{
              const roleA=startSet.has(a.kind),roleB=startSet.has(b.kind);
              if(strategy===0)return Number(roleB)-Number(roleA)||spawnBudget(b)-spawnBudget(a);
              if(strategy===1)return spawnBudget(b)-spawnBudget(a)||expectedThreat(a)-expectedThreat(b);
              return Number(ENEMIES[b.kind].weakTo.includes(build.weapon))-Number(ENEMIES[a.kind].weakTo.includes(build.weapon))||
                expectedThreat(a)-expectedThreat(b);
            });
            const memo=new Set<string>();
            const fill=(amount:number,slots:number):Spawn[]|undefined=>{
              if(amount===0)return [];
              if(slots<=0||amount<0||amount>slots*3)return;
              const key=amount+'/'+slots;if(memo.has(key))return;
              for(const spawn of available){
                const tail=fill(amount-spawnBudget(spawn),slots-1);
                if(tail)return [spawn,...tail];
              }
              memo.add(key);
            };
            const tail=fill(wanted,capacity);
            if(!tail)continue;
            const squad=[...base,...tail];
            const key=rosterKey(squad);
            if(keys.has(key))continue;
            keys.add(key);
            const rank=play.bias-.027*(i+j+k)+.035*assigned.filter(s=>start.includes(s)).length;
            add(roles,squad,rank);
          }
          // Preserve complete authored waves when they already have the necessary role tuple.
          if(assigned.every(s=>start.includes(s)))add(roles,[...assigned,...fixed,...remaining],play.bias-.027*(i+j+k)+.09);
        }
      }
    }
  }
  // Select a legal seed from the directed role hypotheses, then hill-climb cheaper neighbors.
  candidates.sort((a,b)=>b.rank-a.rank);
  const seen=new Set<string>();
  let checked=0,best:SquadDraft|undefined, winningRank=-Infinity;
  const evaluate=(candidate:Candidate,maxCalls:number,improveLanding=false):boolean=>{
    const {rank,spawns,...roles}=candidate;
    if(checked>=maxCalls||best&&rank+(req.specialistPlacement ? .32 : .12)<=best.score)return false;
    const roleSignature=[roles.lead,roles.partner,roles.follow].map(i=>i!==undefined?spawns[i]?.kind:'').join(':');
    const key=roles.family+'/'+roleSignature+'/'+rosterKey(spawns);
    if(!improveLanding&&seen.has(key))return false;
    checked++; seen.add(key);
    const angled=roles.family!=='screen'&&roles.family!=='open-gate';
    const value=(pads:readonly Point[])=>{
      const a=pads[roles.lead],b=roles.follow===undefined?(roles.partner===undefined?undefined:pads[roles.partner]):pads[roles.follow];
      return rank+(a&&b&&angled?.06*(1-cos(player,a,b)):0)+(req.specialistPlacement?.(spawns,pads,roles)? .20 : 0);
    };
    const accepts=(pads:readonly Point[])=>squadPadGeometry(roles,pads,player)&&(!req.viable||req.viable(spawns,pads,roles))&&
      (!improveLanding||value(pads)>(best?.score??0)+.01);
    const prefer=req.specialistPlacement&&(req.specialistPriority?.(spawns,roles)??0)>0&&checked<maxCalls;
    let pads=prefer?req.place(spawns,p=>accepts(p)&&req.specialistPlacement!(spawns,p,roles),roles):undefined;
    if(!pads){if(prefer)checked++;pads=req.place(spawns,accepts,roles);}
    if(!pads||!accepts(pads)){req.observe?.({spawns,...roles});return false;}
    const score=value(pads);
    req.observe?.({spawns,...roles},{pads,score});
    if(!best||score>best.score+1e-9){best={...roles,spawns,pads,score};winningRank=rank;return true;}
    return false;
  };
  let selected=0;
  for(const candidate of candidates){
    if(checked>=MAX_PLACEMENTS-8||best&&candidate.rank+(req.specialistPlacement ? .32 : .12)<=best.score)break;
    if(evaluate(candidate,MAX_PLACEMENTS-8))selected++;
    if(selected>=4)break;
  }
  // Leave enough of the search budget for a low-threat layout fallback if every counter fails.
  if(!best)for(const candidate of candidates){
    if(candidate.family!=='open-gate')continue;
    if(evaluate(candidate,MAX_PLACEMENTS)||checked>=MAX_PLACEMENTS)break;
  }
  for(let step=0;best&&step<2&&checked<MAX_PLACEMENTS;step++){
    const {spawns,pads:_pads,score:oldScore,...roles}=best as SquadDraft;
    const rank=winningRank;
    if(roles.family!=='screen'&&roles.family!=='open-gate')evaluate({...roles,spawns,rank},MAX_PLACEMENTS,true);
    const rolesIndex=[roles.lead,roles.partner,roles.follow];
    for(const [slot,old] of spawns.entries()) {
      if(rolesIndex.includes(slot)||old.affix||old.intent)continue;
      // Same-cost reserve fillers may add a distinct angle/opening but never alter promised roles.
      for(const kind of pool){
        if(kind===old.kind||kind==='warden'||ENEMIES[kind].cost!==spawnBudget(old))continue;
        const next=spawns.slice();next[slot]=afterAvoiding(old,kind);
        if(!allowed(next)||roles.family==='open-gate'&&threat(next)>neutralThreat+1e-9)continue;
        const diversity=(new Set(next.map(s=>s.kind)).size-new Set(spawns.map(s=>s.kind)).size)*.026;
        const relief=pressure?.6*(threat(spawns)-threat(next))/Math.max(1,neutralThreat):0;
        if(diversity+relief<=0)continue;
        evaluate({...roles,spawns:next,rank:rank+diversity+relief},MAX_PLACEMENTS);
        if(checked>=MAX_PLACEMENTS)break;
      }
    }
    if(best.score<=oldScore+1e-9)break;
  }
  return best;
}
