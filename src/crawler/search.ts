// Bake-off search algorithms. Imported by scripts and tests only; the game never ships this.
import { anneal, exposureShare, hillClimb, lanes, makeRng, stretchProblem } from './planner.ts';
import type { Planner, Stretch, StretchProblem } from './planner.ts';
import { SETTINGS } from './difficulty.ts';

export type Algorithm = 'rules'|'random'|'hill'|'sa'|'genetic'|'elites';
export interface Budget { evaluations:number; ms:number }   // stop at whichever comes first
export interface SearchResult { best:Stretch; energy:number; evaluations:number; legal:number; ms:number; cells?:number }

const POP = 20, CROSSOVER_RATE = 0.7;

export function crossover(a:Stretch, b:Stretch, mutable:number[], rng:()=>number):Stretch {
  if (mutable.length < 2) return rng() < 0.5 ? a : b;
  const seam = mutable[1+Math.floor(rng()*(mutable.length-1))];
  // Offers come from b: their legality depends on room 2.
  return {rooms:[...a.rooms.slice(0,seam),...b.rooms.slice(seam)] as Stretch['rooms'],offers:b.offers};
}

export function descriptor(s:Stretch, mutable:number[]):[number,number] {
  const mean = (value:(i:number)=>number) => mutable.reduce((sum,i) => sum+value(i),0)/mutable.length;
  const bin = (value:number) => Math.max(0,Math.min(4,Math.floor(value)));
  return [bin(mean(i => lanes(s.rooms[i].walls))),bin(5*mean(i => exposureShare(s.rooms[i])))];
}

/** Every `evaluate` call after the initial one is one attempted evaluation. */
export function search(algorithm:Algorithm, problem:StretchProblem, seed:number, budget:Budget):SearchResult {
  const {initial,evaluate,propose,mutable} = problem, from = performance.now();
  const done = (best:Stretch, energy:number, evaluations:number, legal:number, cells?:number):SearchResult =>
    ({best,energy,evaluations,legal,ms:performance.now()-from,...(cells === undefined ? {} : {cells})});
  if (algorithm === 'rules' || !mutable.length) return done(initial,evaluate(initial)!,0,0);
  if (algorithm === 'random' || algorithm === 'hill' || algorithm === 'sa') {
    const [tStart,tEnd] = algorithm === 'random' ? [1e9,1e9] : [SETTINGS.experiment.tStart,SETTINGS.experiment.tEnd];
    const result = algorithm === 'hill' ? hillClimb(initial,evaluate,propose,seed,budget.evaluations,budget.ms)
      : anneal(initial,evaluate,propose,seed,budget.evaluations,tStart,tEnd,budget.ms);
    return done(result.best,result.energy,result.proposals,result.legalProposals);
  }
  const rng = makeRng(seed,algorithm), pick = <T>(list:T[]) => list[Math.floor(rng()*list.length)];
  const start = {stretch:initial,energy:evaluate(initial)!};
  let best = start, evaluations = 0, legal = 0;
  const more = () => evaluations < budget.evaluations && performance.now()-from < budget.ms;
  /** One attempt: returns the scored stretch, or null if illegal. */
  const attempt = (stretch:Stretch) => {
    const energy = evaluate(stretch);
    evaluations++;
    if (energy === null || !Number.isFinite(energy)) return null;
    legal++;
    const made = {stretch,energy};
    if (energy < best.energy) best = made;
    return made;
  };
  if (algorithm === 'genetic') {
    let population = [start];
    while (population.length < POP && more()) population.push(attempt(propose(initial,rng,evaluations)) ?? start);
    const tournament = () => { const a = pick(population), b = pick(population); return a.energy <= b.energy ? a : b; };
    while (more()) {
      const next = [population.reduce((a,b) => b.energy < a.energy ? b : a)];
      while (next.length < POP && more()) {
        const a = tournament(), b = tournament();
        const base = rng() < CROSSOVER_RATE ? crossover(a.stretch,b.stretch,mutable,rng) : a.stretch;
        next.push(attempt(propose(base,rng,evaluations)) ?? a);
      }
      population = next;
    }
    return done(best.stretch,best.energy,evaluations,legal);
  }
  const archive = new Map<string,typeof start>([[String(descriptor(initial,mutable)),start]]);
  while (more()) {
    const made = attempt(propose(pick([...archive.values()]).stretch,rng,evaluations));
    if (!made) continue;
    const cell = String(descriptor(made.stretch,mutable)), held = archive.get(cell);
    if (!held || made.energy < held.energy) archive.set(cell,made);
  }
  return done(best.stretch,best.energy,evaluations,legal,archive.size);
}

export function plannerFor(algorithm:Algorithm, budget:Budget={evaluations:SETTINGS.proposals,ms:Infinity}):Planner {
  return req => {
    const problem = stretchProblem(req), result = search(algorithm,problem,parseInt(problem.key,16),budget);
    return {key:problem.key,depth:req.depth,revision:req.revision,...result.best,energy:result.energy,
      proposals:result.evaluations,legalProposals:result.legal,fallback:problem.fallback};
  };
}
