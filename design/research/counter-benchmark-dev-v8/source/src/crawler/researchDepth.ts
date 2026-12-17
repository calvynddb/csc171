import { AFFIXES, ENEMIES } from './content.ts';
import type { Kind } from './content.ts';
import { stripFightDepth } from './difficulty.ts';
import { hasOpening, isExperimentPlan, legalRoom, makeRng, markExperimentPlan, planRules, requestKey, stampRoom, stretchEnergy } from './planner.ts';
import type { Planner, PlanRequest, RoomPlan, Spawn } from './planner.ts';
import { EMPTY_PROFILE } from './profile.ts';

type Entry = { kind:Kind; from:number; weight:number; rise:number };

// Hand-authored depth progression, not a coefficient fit or a habit read.
// Mender remains the shared post-shaping draft; this table does not generate affixes.
const POOL:readonly Entry[] = [
  {kind:'mudskipper',from:1,weight:8,rise:0},
  {kind:'warden',from:2,weight:5,rise:0},
  {kind:'lamprey',from:3,weight:5,rise:0},
  {kind:'caster',from:3,weight:6,rise:0},
  {kind:'swarmling',from:4,weight:3,rise:0.12},
  {kind:'acolyte',from:5,weight:2,rise:0.10},
  {kind:'netWeaver',from:5,weight:2,rise:0.20},
  {kind:'siltMortar',from:5,weight:3,rise:0.20},
  {kind:'diver',from:6,weight:3,rise:0.20},
  {kind:'mirrorCrab',from:6,weight:2,rise:0.20},
  {kind:'barbel',from:5,weight:3,rise:0.15},
  {kind:'harrier',from:5,weight:3,rise:0.15},
  {kind:'snapjaw',from:7,weight:2,rise:0.18},
  {kind:'bellows',from:7,weight:2,rise:0.18},
  {kind:'shellDrake',from:8,weight:2,rise:0.22},
];
const extended:readonly Kind[] = ['barbel','harrier','snapjaw','bellows','shellDrake'];

/** Use for the baseline's planner and caller-side shaping snapshot, if applicable.
 * Build is retained for weapon openings and shared progression; behavior is excluded. */
export function researchDepthRequest(req:PlanRequest):PlanRequest {
  const {counterEvidence:_evidence,attackBurst:_burst,skillAware:_skill,elites:_elites,...rest}=req;
  return {...rest,profile:structuredClone(EMPTY_PROFILE),adaptiveBudget:false,budgetBias:0,noCounters:true};
}

function redraw(room:RoomPlan,req:PlanRequest,fight:number,chunk:number):RoomPlan {
  // Identical authored tutorial and affordable opening reserve. Do not infer or fit pressure.
  if (fight<=2) return room;
  const rng=makeRng(req.seed,`research-depth-v1:${chunk}`);
  const allowExtended=!!req.liveStrip&&!req.experiment&&req.difficulty===2;
  const candidate={...room,waves:room.waves.map(wave=>({...wave,spawns:[...wave.spawns]}))};
  for (const wave of candidate.waves) for (const [index,before] of wave.spawns.entries()) {
    const cost=ENEMIES[before.kind].cost+(before.affix ? AFFIXES[before.affix].cost : 0);
    const eligible=POOL.filter(e=>fight>=e.from&&cost===ENEMIES[e.kind].cost&&
      (allowExtended||!extended.includes(e.kind))&&(e.kind!=='acolyte'||
        (wave.spawns.length>=3&&!wave.spawns.some((other,j)=>j!==index&&other.kind==='acolyte'))));
    if (!eligible.length) continue;
    const weight=(e:Entry)=>e.weight+Math.min(12,fight-e.from)*e.rise;
    let pick=rng()*eligible.reduce((sum,e)=>sum+weight(e),0);
    const selected=eligible.find(e=>(pick-=weight(e))<0)??eligible[eligible.length-1];
    if (selected.kind===before.kind&&!before.affix) continue;
    const replacement:Spawn={x:before.x,y:before.y,kind:selected.kind,affix:null};
    wave.spawns[index]=replacement;
    // A single draw, with the existing spawn as fallback. No optimizing or retrying a roster.
    if (!legalRoom(candidate,req.build)||!hasOpening(candidate,req.build.weapon)) wave.spawns[index]=before;
  }
  return stampRoom(candidate,req);
}

/** Fixed-depth procedural baseline. Uses the shared rules reserve, then draws once per
 * legal occupied socket at the same cost. Neither room score nor history can choose a spawn. */
export const planResearchDepth:Planner = input => {
  const neutral=researchDepthRequest(input), reserve=planRules(neutral);
  const rooms=reserve.rooms.map((room,slot)=>{
    if (input.frozen[slot]) return room;
    const chunk=input.revision+(slot-input.revision%3+3)%3;
    const fight=input.liveStrip ? stripFightDepth(chunk) : input.depth;
    return redraw(room,neutral,fight,chunk);
  }) as typeof reserve.rooms;
  const plan={...reserve,key:requestKey(input),rooms,
    // Diagnostics only, after every choice has been made.
    energy:stretchEnergy({rooms,offers:reserve.offers},neutral,[])??reserve.energy};
  return isExperimentPlan(reserve) ? markExperimentPlan(plan) : plan;
};
