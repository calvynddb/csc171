import { planStretch, requestKey } from './planner.ts';
import type { Planner, PlanRequest, StretchPlan } from './planner.ts';
import type { Build } from './content.ts';
import { favouredSide, fortify } from './stripMemory.ts';
import { CHAMBER_WALLS } from './simulation.ts';
import type { Input } from './simulation.ts';
import { commitChunk, createStrip, stepStrip, LEGACY_OPTIONS, STRIP_CHUNKS, SHRINE_CHUNK, BELL_CHUNK } from './strip.ts';
import { EMPTY_PROFILE } from './profile.ts';
import type { StripCommit, StripOptions, StripRun } from './strip.ts';

export interface PlanWorker {
  onmessage:((event:{data:{key:string;plan:StretchPlan}})=>void)|null;
  onerror:((event:unknown)=>void)|null;
  postMessage(message:{req:PlanRequest}):void;
  terminate():void;
}
export interface RecordedCommit extends StripCommit { afterInput:number }
export interface StripController {
  run:StripRun; seed:number; initial:StripCommit[]; inputs:Input[]; commits:RecordedCommit[]; options:StripOptions;
  step(input:Input):void; dispose():void;
}

/** Owns lookahead and the recording. Worker replies only fill a cache; commits happen between steps. */
export function createStripController(seed:number, makeWorker:()=>PlanWorker|null=()=>null, planner:Planner=planStretch, options:StripOptions=LEGACY_OPTIONS): StripController {
  const request = (index:number, run?:StripRun):PlanRequest => ({
    seed,runId:1,revision:index,depth:1,
    build:run ? structuredClone(run.game.player.build!) : {weapon:options.weapon ?? 'echo',perks:{},item:null,maxHp:100},
    profile:structuredClone(run?.game.profile ?? options.memory?.profile ?? EMPTY_PROFILE),
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:run?.game.roomState.budgetBias ?? 0,difficulty:2,
  });
  const side = favouredSide(options.memory);
  function shape(index:number, result:StretchPlan, build:Build):StripCommit {
    const base = result.rooms[index%3];
    if (index === SHRINE_CHUNK) return {index,key:result.key,plan:{...base,walls:[],waves:[]},landmark:'shrine',offers:result.offers};
    if (index === BELL_CHUNK) return {index,key:result.key,plan:{...base,walls:CHAMBER_WALLS,waves:[]},landmark:'bell'};
    return {index,key:result.key,plan:side ? fortify(base,side,build) : base};
  }
  const opening = request(0), first = planner(opening);
  const initial = [0,1,2].map(index => shape(index,first,opening.build));
  const run = createStrip(seed,initial,options);
  const inputs:Input[] = [], commits:RecordedCommit[] = [];
  let pending:{index:number;key:string;req:PlanRequest;plan?:StretchPlan}|null = null;
  let worker:PlanWorker|null = null, disposed = false;

  function dropWorker(): void { worker?.terminate(); worker = null; }
  try {
    worker = makeWorker();
    if (worker) {
      worker.onmessage = ({data}) => {
        if (!disposed && pending && !pending.plan && data.key === pending.key && data.plan.key === pending.key) pending.plan = data.plan;
      };
      worker.onerror = dropWorker;
    }
  } catch { worker = null; }

  function prefetch(index:number): void {
    if (index >= STRIP_CHUNKS) return;
    const req = request(index,run);
    pending = {index,key:requestKey(req),req};
    try { worker?.postMessage({req}); } catch { dropWorker(); }
  }
  prefetch(3);

  return {
    run,seed,initial,inputs,commits,options,
    step(input) {
      if (disposed || run.finished || run.game.status === 'dead') return;
      const closed = run.windowsClosed;
      inputs.push({...input});
      stepStrip(run,input);
      while (run.chunks.length <= Math.min(STRIP_CHUNKS-1,run.furthestChunk+2)) {
        const index = run.chunks.length, saved = pending?.index === index ? pending : null;
        const req = saved?.req ?? request(index,run), result = saved?.plan ?? planner(req);
        const commit = shape(index,result,run.game.player.build!);
        commitChunk(run,commit);
        commits.push({afterInput:inputs.length-1,...commit});
        if (saved) pending = null;
      }
      // Window w requests chunk w+3, with the profile that window just updated. After the commits,
      // so a step that both enters a chunk and closes its window still looks ahead.
      for (let window=closed+1; window<=run.windowsClosed; window++) if (window+3 === run.chunks.length) prefetch(window+3);
    },
    dispose() { disposed = true; pending = null; dropWorker(); },
  };
}
