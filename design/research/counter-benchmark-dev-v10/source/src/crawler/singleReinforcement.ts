import { AFFIXES, ENEMIES } from './content.ts';
import type { Build, Kind } from './content.ts';
import type { Point } from './planner.ts';
import { collides, distance } from './geometry.ts';
import { HEIGHT, WIDTH, approachAllowed } from './planner.ts';
import type { RoomPlan, Spawn } from './planner.ts';
import { dominanceBudget } from './dominance.ts';

export const spawnBudget=(s:Spawn)=>ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0);
export const squadBudget=(squad:readonly Spawn[])=>squad.reduce((n,s)=>n+spawnBudget(s),0);

/** The room draft owns its opening. Consolidate all unspent points into one reserve. */
export function stageSingleReinforcement(plan:RoomPlan,build:Build,streak:number,bodyCap:number,roleHeadroom=0,protectReserve=false):RoomPlan {
  const opening=plan.waves[0];
  if(!opening?.spawns.length)return plan;
  const authored=plan.waves.slice(1).flatMap(w=>w.spawns);
  const requested=dominanceBudget(plan.budget,streak);
  const pads=plan.waves.flatMap(w=>w.altPads).filter((p,i,all)=>p.y>=42&&p.y<=(plan.h??HEIGHT)-42&&
    p.x>=42&&p.x<=WIDTH-42&&!collides(p,17,plan.walls)&&i===all.findIndex(q=>q.x===p.x&&q.y===p.y));
  const pockets:Point[]=[];
  for(const p of pads)if(pockets.every(q=>distance(p,q)>=48))pockets.push(p);
  const cap=Math.min(bodyCap,pockets.length);
  if(!cap)return plan;
  const weak=(s:Kind)=>ENEMIES[s].weakTo.includes(build.weapon);
  const kinds:Kind[]=['caster','diver','siltMortar','harrier','lamprey','barbel','warden','swarmling','mudskipper'];
  const options=[...kinds].sort((a,b)=>ENEMIES[b].cost-ENEMIES[a].cost||Number(weak(b))-Number(weak(a)));
  const pack=(amount:number,slots:number):Kind[]|undefined=>{
    if(amount===0)return [];
    if(slots<=0||amount<0||amount>slots*3)return;
    for(const k of options){
      const suffix=pack(amount-ENEMIES[k].cost,slots-1);
      if(suffix)return [k,...suffix];
    }
  };
  for(let budget=requested;budget>=plan.budget;budget--){
    const first=opening.spawns.slice(),pending=authored.slice();
    const bonus=budget-plan.budget;
    if(!pending.length&&bonus===0&&first.length>1) {
      // Retain an on-weapon opening where the authored roster provides one.
      const order=first.map((_,i)=>i).sort((a,b)=>Number(weak(first[a].kind))-Number(weak(first[b].kind))||
        spawnBudget(first[a])-spawnBudget(first[b]));
      pending.push(first.splice(order[0],1)[0]);
    }
    const pad=bonus>=2&&first.length<bodyCap&&pockets.find(p=>first.every(s=>distance(s,p)>=48));
    if(pad)first.push({...pad,kind:'mudskipper',affix:null});
    const reserve=budget-squadBudget(first);
    if(reserve<=0)return plan;
    // Leave capacity for cheaper specialist roles instead of forcing every slot to cost three.
    if(bonus>0&&reserve>3*cap-Math.min(cap,roleHeadroom))continue;
    const preferred=pack(reserve-squadBudget(pending),cap-pending.length);
    const filler=preferred??pack(reserve,cap);
    if(!filler)continue;
    let roster:Spawn[]=[...(preferred?pending:[]),...filler.map(kind=>({...pockets[0],kind,affix:null}))];
    let uplift=protectReserve?Math.max(0,Math.min(2,6-reserve,3*cap-Math.min(cap,roleHeadroom)-reserve)):0;
    while(uplift>0){
      const additions=pack(uplift,cap-roster.length);
      const replacement=roster.findIndex(s=>!s.affix&&!s.intent&&options.some(k=>ENEMIES[k].cost===spawnBudget(s)+uplift));
      if(additions){roster.push(...additions.map(kind=>({...pockets[0],kind,affix:null})));break;}
      if(replacement>=0){
        const kind=options.find(k=>ENEMIES[k].cost===spawnBudget(roster[replacement])+uplift)!;
        roster[replacement]={...pockets[0],kind,affix:null};break;
      }
      const plain=roster.filter(s=>!s.affix&&!s.intent);
      const packed=pack(squadBudget(plain)+uplift,cap-roster.length+plain.length);
      if(packed&&plain.length){
        roster=[...roster.filter(s=>!plain.includes(s)),...packed.map(kind=>({...pockets[0],kind,affix:null}))];
        break;
      }
      uplift--;
    }
    return {...plan,budget:budget+uplift,waves:[{...opening,spawns:first},
      {trigger:'time',at:7.5,spawns:roster.map((s,i)=>({...s,...pockets[i]})),altPads:pads,
        side:opening.side==='left'?'right':'left'}]};
  }
  return plan;
}

export function singleWaveReady(time:number,livingCost:number,openingCost:number):boolean {
  return livingCost===0 || (time>=2.75&&(livingCost<=openingCost*.67||time>=7.5));
}

/** Search one- and two-unit edits at an exact cost. The best legal neighbour becomes the next hill step. */
export function climbReserve(start:Spawn[],pool:readonly Kind[],legal:(squad:Spawn[])=>boolean,
  objective:(squad:Spawn[])=>number,observe?:(squad:readonly Spawn[],score:number)=>void,maxSteps=3,consolidate=false):{squad:Spawn[];steps:number;evaluated:number;legalCandidates:number} {
  const groups:Kind[][]=pool.flatMap((a,i)=>[[a],...pool.slice(i).map(b=>[a,b])]);
  const byCost=Array.from({length:7},(_,n)=>groups.filter(group=>group.reduce((m,k)=>m+ENEMIES[k].cost,0)===n));
  let squad=start,steps=0,evaluated=0,legalCandidates=0;
  const seen=new Set<string>();
  for(;steps<maxSteps;steps++){
    let best=squad,bestScore=objective(squad);
    const consider=(i:number,j?:number,rest:number[]=[])=>{
      const old=squad[i],other=j===undefined?undefined:squad[j];
      if(old.affix||old.intent||other?.affix||other?.intent)return;
      const amount=spawnBudget(old)+(other?spawnBudget(other):0)+rest.reduce((n,k)=>n+spawnBudget(squad[k]),0);
      for(const group of byCost[amount]??[]){
        const replacements=group.map((kind,k)=>{
          const seed=k===1&&other?other:old;
          const approach=kind===seed.kind&&approachAllowed(kind,seed.approach)?seed.approach:undefined;
          return {...seed,kind,approach};
        });
        const next=squad.flatMap((s,k)=>k===i?replacements:k===j||rest.includes(k)?[]:[s]);
        const key=next.map(s=>[s.kind,s.affix,s.approach,s.intent].join('/')).sort().join(':');
        if(seen.has(key))continue;
        seen.add(key);evaluated++;
        // Reject cheap scores before testing placement geometry.
        const score=objective(next);
        if(score<=bestScore+1e-9||!legal(next))continue;
        observe?.(next,score);
        legalCandidates++;best=next;bestScore=score;
      }
    };
    for(let i=0;i<squad.length;i++){
      consider(i);
      for(let j=i+1;j<squad.length;j++)consider(i,j);
    }
    // A six-point reserve can be split across more than two cheap bodies.
    // Repack plain actors only, at the same cost. Preserve authored roles.
    if(consolidate){
      const free=squad.flatMap((s,i)=>s.intent||s.affix?[]:[i]);
      if(free.length>=3)consider(free[0],free[1],free.slice(2));
    }
    if(best===squad)break;
    squad=best;
  }
  return {squad,steps,evaluated,legalCandidates};
}
