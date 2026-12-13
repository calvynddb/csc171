import { ENEMIES } from './content.ts';
import type { Kind, Weapon } from './content.ts';
import { HEIGHT, WIDTH } from './planner.ts';
import type { RoomPlan, Wave } from './planner.ts';
import { collides } from './geometry.ts';

export const DOMINANCE_MULTIPLIERS=[1,1.25,1.5,2,2.5] as const;
export interface DominanceBoost { streak:number; baseBudget:number; budget:number; appliedTick:number }
const pace:Record<Weapon,number>={echo:1,reed:1,fan:.90,lance:1,mortar:1.16,chakram:1.16};
const extraKinds:readonly Kind[]=['mudskipper','lamprey','swarmling','barbel','harrier','caster'];

export const dominanceTier=(streak:number)=>Math.min(4,Math.max(0,Math.floor(streak)));
export const dominanceBudget=(base:number,streak:number)=>Math.round(base*DOMINANCE_MULTIPLIERS[dominanceTier(streak)]);

/** Design reference (not a learned predictor): time for the opening, warnings and budgeted bodies. */
export function dominantRoom(input:{weapon:Weapon;budget:number;waves:number;seconds:number;grossLoss:number;entryHp:number;kills:number}):boolean {
  if(input.budget<=0||input.waves<=0||input.kills<=0||input.entryHp<=0)return false;
  const expected=2.5*input.waves+1.8*input.budget*pace[input.weapon];
  return input.seconds<=expected*.75&&input.grossLoss<=input.entryHp*.10;
}

export function nextDominanceStreak(streak:number,dominant:boolean):number {
  return dominant?dominanceTier(streak+1):0;
}

/** Keep every authored wave untouched and spend extra points only after it clears. */
export function expandDominanceRoom(plan:RoomPlan,weapon:Weapon,streak:number,room:number):RoomPlan {
  const budget=dominanceBudget(plan.budget,streak);
  if(budget<=plan.budget||!plan.waves.length)return plan;
  const source=plan.waves.at(-1)!;
  const usable=source.altPads.filter(p=>p.y>=42&&p.y<=(plan.h??HEIGHT)-42&&p.x>=42&&p.x<=WIDTH-42&&!collides(p,17,plan.walls));
  if(!usable.length)return plan;
  const pockets:typeof usable=[];
  for(const p of usable)if(pockets.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=50))pockets.push(p);
  const waves:Wave[]=[];
  let left=budget-plan.budget;
  const pool=extraKinds.filter(kind=>ENEMIES[kind].weakTo.includes(weapon));
  while(left>0){
    const phase=waves.length;
    let pack=Math.min(5,left);
    const spawns:Wave['spawns']=[];
    for(let i=0;i<Math.min(3,pockets.length)&&pack;i++){
      const capacity=Math.min(pack,i===0?3:2);
      const options=pool.filter(k=>ENEMIES[k].cost<=capacity&&(i===0||!ENEMIES[k].ranged));
      const kind=options.length?options[(room+phase+i)%options.length]:'mudskipper';
      const pad=pockets[(phase+i)%pockets.length];
      spawns.push({...pad,kind,affix:null,approach:'chase'});
      left-=ENEMIES[kind].cost;pack-=ENEMIES[kind].cost;
    }
    waves.push({trigger:'cleared',at:0,spawns,altPads:usable,side:phase%2?'right':'left'});
  }
  return {...plan,budget,waves:[...plan.waves,...waves]};
}

