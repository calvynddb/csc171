// node scripts/headroom.ts
// Exhaustive: best predicted loss any legal room can reach, at exact spend and at 50%..150% spend.
import assert from 'node:assert/strict';
import { AFFIXES, ENEMIES, WEAPONS } from '../src/crawler/content.ts';
import type { Affix, Kind, Weapon } from '../src/crawler/content.ts';
import { lossTarget, scaleFor } from '../src/crawler/difficulty.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { budgetFor, layout, legalRoom, planStretch, predictLoss, relevantTactics } from '../src/crawler/planner.ts';
import type { PlanRequest, Point, RoomPlan, Shell, Spawn } from '../src/crawler/planner.ts';

type Unit = { kind:Kind; affix:Affix|null; cost:number };
const kinds = Object.keys(ENEMIES) as Kind[], affixes = Object.keys(AFFIXES) as Affix[];
const plain:Unit[] = kinds.map(kind => ({kind,affix:null,cost:ENEMIES[kind].cost}));
const affixed:Unit[] = kinds.flatMap(kind => affixes.map(affix => ({kind,affix,cost:ENEMIES[kind].cost+1})));
const shells:Shell[] = ['elbow','court','market','cistern','belfryStair'];

/** Every multiset costing at most `max`, with at most floor(n*affixShare) affixed spawns. */
function multisets(max:number,share:number):Unit[][] {
  const out:Unit[][] = [], all = [...affixed,...plain]; // affixed first: their count is final before plain padding
  const walk = (from:number,picked:Unit[],cost:number,marked:number) => {
    if (picked.length>=2 && marked<=Math.floor(picked.length*share)) out.push([...picked]);
    for (let i=from;i<all.length;i++) {
      const unit = all[i], next = marked+(unit.affix ? 1 : 0);
      if (cost+unit.cost>max || next>Math.floor((picked.length+1+max-cost-unit.cost)*share)) continue;
      picked.push(unit); walk(i,picked,cost+unit.cost,next); picked.pop();
    }
  };
  walk(0,[],0,0);
  return out;
}
const spend = (units:Unit[]) => units.reduce((sum,unit) => sum+unit.cost,0);
function roomOf(units:Unit[],req:PlanRequest,shell:Shell,cover:number,waves:Spawn[][]):RoomPlan {
  const ground = layout(shell,cover);
  return {shell,cover,walls:ground.walls,budget:spend(units),target:0,opportunity:'',counters:relevantTactics(req),predictedLoss:0,score:0,fallback:false,
    waves:waves.map((spawns,i) => ({trigger:i ? 'time' : 'entry',at:[0,8,12][i],spawns,altPads:ground.pads}))};
}
/** Search for a full room that the real legalRoom accepts. Cheapest unit opens, so wave 0 is as light as possible. */
function witness(units:Unit[],req:PlanRequest):boolean {
  const budget = spend(units), sorted = [...units].sort((a,b) => a.cost-b.cost), [first,...rest] = sorted;
  if (budget>40 || first.cost>0.55*budget || rest.length>18) return false;
  const counters = relevantTactics(req);
  const countered = units.reduce((sum,u) => sum+([...ENEMIES[u.kind].counters,...(u.affix ? AFFIXES[u.affix].counters : [])].some(t => counters.includes(t)) ? u.cost : 0),0);
  if (countered>0.6*budget+1e-9) return false;
  for (const shell of shells) for (let cover=0;cover<3;cover++) {
    const {pads} = layout(shell,cover);
    const place = (group:Unit[],order:Point[]) => group.map((u,i):Spawn => ({...order[i],kind:u.kind,affix:u.affix}));
    // Every pad pair leads wave 1: hasOpening only ever needs a pair (or the spread/near-wall of some spawn).
    for (const a of pads) for (const b of pads) {
      if (a===b) continue;
      const order = [a,b,...pads.filter(p => p!==a && p!==b)];
      const late = [rest.slice(0,9),rest.slice(9)].filter(group => group.length);
      const waves = [place([first],[a]),...late.map(group => place(group,order))];
      if (waves.length>=2 && legalRoom(roomOf(units,req,shell,cover,waves),req.build)) return true;
    }
  }
  return false;
}

const rows:Record<string,string|number>[] = [];
for (const weapon of Object.keys(WEAPONS) as Weapon[]) for (const depth of [1,2,3]) {
  const req:PlanRequest = {seed:171,runId:1,revision:0,depth,build:{weapon,perks:{},item:null,maxHp:100},
    profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0};
  const budget = budgetFor(req,0), target = lossTarget(depth,0);
  const low = Math.ceil(0.5*budget), high = Math.min(40,Math.floor(1.5*budget));
  const scored = multisets(high,scaleFor(depth).affixShare).filter(units => spend(units)>=low).map(units => ({units,spent:spend(units),
    loss:predictLoss(roomOf(units,req,'court',1,[units.map(u => ({x:0,y:0,kind:u.kind,affix:u.affix}))]),req)}));
  const known = new Map<Unit[],boolean>();
  const legal = (units:Unit[]) => known.get(units) ?? (known.set(units,witness(units,req)),known.get(units)!);
  const first = (set:typeof scored,rank:(s:(typeof scored)[number]) => number) => {
    const found = [...set].sort((a,b) => rank(a)-rank(b)).find(s => legal(s.units));
    assert(found,`no legal room: ${weapon} depth ${depth}`);
    return found;
  };
  const exact = scored.filter(s => s.spent===budget);
  const stats = (set:typeof scored) => ({min:first(set,s => s.loss),max:first(set,s => -s.loss),best:first(set,s => Math.abs(s.loss-target))});
  const e = stats(exact), f = stats(scored);
  const planned = planStretch(req).rooms[0].predictedLoss;
  assert(planned>=e.min.loss-1e-9 && planned<=e.max.loss+1e-9,`planner outside enumerated range: ${weapon} depth ${depth}`);
  const n = (x:number) => x.toFixed(3);
  rows.push({weapon,depth,budget,target:n(target),planned:n(planned),
    exactMin:n(e.min.loss),exactMax:n(e.max.loss),exactBest:n(e.best.loss),exactErr:n(Math.abs(e.best.loss-target)),
    flexMin:`${n(f.min.loss)}@${f.min.spent}`,flexMax:`${n(f.max.loss)}@${f.max.spent}`,flexBest:`${n(f.best.loss)}@${f.best.spent}`,flexErr:n(Math.abs(f.best.loss-target))});
}
console.table(rows);
const mean = (key:string) => (rows.reduce((sum,row) => sum+Number(row[key]),0)/rows.length).toFixed(3);
console.log(`mean |error|: exact ${mean('exactErr')}, flex ${mean('flexErr')}`);
