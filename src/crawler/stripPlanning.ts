import { planStretch, requestKey } from './planner.ts';
import type { Planner, PlanRequest, StretchPlan } from './planner.ts';
import type { Build } from './content.ts';
import { favouredSide, fortify } from './stripMemory.ts';
import { CHAMBER_WALLS } from './simulation.ts';
import type { Input } from './simulation.ts';
import { commitChunk, createStrip, stepStrip, nextChunkIndex, stripLookahead, LEGACY_OPTIONS, STRIP_CHUNKS, SHRINE_CHUNK, BELL_CHUNK } from './strip.ts';
import { EMPTY_PROFILE } from './profile.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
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
  /** True after a live worker miss, so playback uses recorded commit timing. */
  deferred:boolean;
  /** Total processed inputs, including inputs after the bounded recorder stops. */
  inputCount:number;
  /** False after the recording limit releases its history. */
  replayAvailable:boolean;
  step(input:Input):void; dispose():void;
}

/** Owns lookahead and the recording. Worker replies only fill a cache; commits happen between steps. */
export function createStripController(seed:number, makeWorker:()=>PlanWorker|null=()=>null, planner:Planner=planStretch, options:StripOptions=LEGACY_OPTIONS): StripController {
  const isBoss = (index:number) => options.gated ? (index+1)%STRIP_SETTINGS.rooms.bossEvery === 0 : index === BELL_CHUNK;
  const isShrine = (index:number) => options.gated ?
    (index+1-Math.floor((index+1)/STRIP_SETTINGS.rooms.bossEvery))%(STRIP_SETTINGS.rooms.fightsPerShrine+1) === 0 : index === SHRINE_CHUNK;
  const request = (index:number, run?:StripRun):PlanRequest => ({
    seed,runId:1,revision:index,depth:options.gated ? Math.floor(index/STRIP_SETTINGS.rooms.bossEvery)+1 : 1,
    build:run ? structuredClone(run.game.player.build!) : {weapon:options.weapon ?? 'echo',perks:{},item:null,maxHp:100},
    profile:structuredClone(run?.game.profile ?? options.memory?.profile ?? EMPTY_PROFILE),
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:run?.game.roomState.budgetBias ?? 0,difficulty:2,
    ...(options.gated && (index === 0 || isShrine(index)) && !isBoss(index) ? {searchOffers:true as const} : {}),
  });
  const side = favouredSide(options.memory);
  function shape(index:number, result:StretchPlan, build:Build):StripCommit {
    const base = result.rooms[index%3];
    if (isBoss(index)) return {index,key:result.key,plan:{...base,walls:CHAMBER_WALLS,waves:[]},landmark:'bell'};
    if (isShrine(index)) return {index,key:result.key,plan:{...base,walls:[],waves:[]},landmark:'shrine',offers:result.offers};
    return {index,key:result.key,plan:side ? fortify(base,side,build) : base};
  }
  const opening = request(0), first = planner(opening);
  const initial = [0,1,2].map(index => shape(index,first,opening.build));
  const run = createStrip(seed,initial,options);
  const inputs:Input[] = [], commits:RecordedCommit[] = [];
  const pending = new Map<number,{key:string;req:PlanRequest;plan?:StretchPlan}>();
  let worker:PlanWorker|null = null, disposed = false, deferred = false, inputCount=0, replayAvailable=true;

  function stopRecording():void { replayAvailable=false; inputs.length=0; commits.length=0; }

  function dropWorker(): void { worker?.terminate(); worker = null; }
  try {
    worker = makeWorker();
    if (worker) {
      worker.onmessage = ({data}) => {
        if (disposed || data.key !== data.plan.key) return;
        const saved = pending.get(data.plan.revision);
        if (saved && saved.key === data.key && !saved.plan) saved.plan = data.plan;
      };
      worker.onerror = dropWorker;
    }
  } catch { worker = null; }

  function prefetch(index:number): void {
    if ((!options.gated && index >= STRIP_CHUNKS) || index < nextChunkIndex(run) || pending.has(index)) return;
    const req = request(index,run);
    pending.set(index,{key:requestKey(req),req});
    try { worker?.postMessage({req}); } catch { dropWorker(); }
  }
  if (!options.gated) prefetch(3);

  return {
    run,seed,initial,inputs,commits,options,
    get deferred() { return deferred; },
    get inputCount() { return inputCount; },
    get replayAvailable() { return replayAvailable; },
    step(input) {
      if (disposed || run.finished || run.game.status === 'dead') return;
      if (options.gated && run.game.paused && !input.pause) return;
      const closed = run.windowsClosed;
      if (options.gated && inputs.length >= STRIP_SETTINGS.stream.replayInputs) stopRecording();
      if (replayAvailable) inputs.push({...input});
      inputCount++;
      stepStrip(run,input);
      // A gated clear supplies its snapshot before the player can reach the next seam.
      // The opening prefix is immutable, so room w updates the first uncommitted room w+3.
      if (options.gated) for (let window=closed; window<run.windowsClosed; window++) prefetch(window+3);
      while (nextChunkIndex(run) <= stripLookahead(run)) {
        const index = nextChunkIndex(run);
        if (!pending.has(index)) prefetch(index);
        const saved = pending.get(index)!;
        // A late live worker keeps its request. The committed prefix's cap remains solid.
        if (worker && !saved.plan) { deferred = true; break; }
        const result = saved.plan ?? planner(saved.req);
        const commit = shape(index,result,saved.req.build);
        commitChunk(run,commit);
        if (options.gated && commits.length >= STRIP_SETTINGS.stream.replayCommits) stopRecording();
        if (replayAvailable) commits.push({afterInput:inputs.length-1,...commit});
        pending.delete(index);
      }
      // Window w requests chunk w+3, with the profile that window just updated. After the commits,
      // so a step that both enters a chunk and closes its window still looks ahead.
      if (!options.gated) for (let window=closed+1; window<=run.windowsClosed; window++) prefetch(window+3);
    },
    dispose() { disposed = true; pending.clear(); dropWorker(); },
  };
}
