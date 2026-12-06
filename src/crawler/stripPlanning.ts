import { planStretch, requestKey, stampRoom } from './planner.ts';
import type { Planner, PlanRequest, StretchPlan } from './planner.ts';
import { favouredSide, fortify } from './stripMemory.ts';
import type { Side } from './stripMemory.ts';
import { generateStripLayout } from './stripLayouts.ts';
import { CHAMBER_WALLS } from './simulation.ts';
import type { Input } from './simulation.ts';
import { commitChunk, createStrip, stepStrip, nextChunkIndex, stripLookahead, LEGACY_OPTIONS, STRIP_CHUNKS, SHRINE_CHUNK, BELL_CHUNK } from './strip.ts';
import { EMPTY_PROFILE } from './profile.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { upgradedBuild } from './meta.ts';
import type { StripCommit, StripOptions, StripRun } from './strip.ts';

interface StripPlanRequest { req:PlanRequest; strip?:{index:number; side:Side|null} }
export interface StripPlanReply { key:string; plan:StretchPlan; commit?:StripCommit }
export interface PlanWorker {
  onmessage:((event:{data:StripPlanReply})=>void)|null;
  onerror:((event:unknown)=>void)|null;
  postMessage(message:StripPlanRequest):void;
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

const isBoss = (index:number,gated:boolean) => gated ? (index+1)%STRIP_SETTINGS.rooms.bossEvery === 0 : index === BELL_CHUNK;
const isShrine = (index:number,gated:boolean) => gated ?
  (index+1-Math.floor((index+1)/STRIP_SETTINGS.rooms.bossEvery))%(STRIP_SETTINGS.rooms.fightsPerShrine+1) === 0 : index === SHRINE_CHUNK;

/** Prepares a combat layout or reserves the authored landmark before committing a chunk. */
export function shapeStripCommit(index:number,result:StretchPlan,req:PlanRequest,gated:boolean,side:Side|null,search:boolean):StripCommit {
  const base = result.rooms[index%3];
  if (isBoss(index,gated)) return {index,key:result.key,plan:{...base,walls:CHAMBER_WALLS,waves:[]},landmark:'bell'};
  if (isShrine(index,gated)) return {index,key:result.key,plan:{...base,walls:[],waves:[]},landmark:'shrine',offers:result.offers};
  const fixed = side ? fortify(base,side,req.build) : base;
  if (!search) return {index,key:result.key,plan:fixed};
  const layout = generateStripLayout(fixed,parseInt(result.key,16)^index,req.build);
  return {index,key:result.key,plan:layout===base ? base : stampRoom(layout,req)};
}

/** Executes a lookahead request in the worker. Room mode sends only the stretch request. */
export function planInWorker({req,strip}:StripPlanRequest):StripPlanReply {
  const plan = planStretch(req);
  return {key:plan.key,plan,...(strip ? {commit:shapeStripCommit(strip.index,plan,req,true,strip.side,true)} : {})};
}

/** Owns lookahead and the recording. Worker replies only fill a cache; commits happen between steps. */
export function createStripController(seed:number, makeWorker?:(()=>PlanWorker|null), planner:Planner=planStretch, options:StripOptions=LEGACY_OPTIONS): StripController {
  const gated = !!options.gated, side = favouredSide(options.memory);
  const request = (index:number, run?:StripRun):PlanRequest => ({
    seed,runId:1,revision:index,depth:options.gated ? Math.floor(index/STRIP_SETTINGS.rooms.bossEvery)+1 : 1,
    build:run ? structuredClone(run.game.player.build!) : upgradedBuild(options.weapon ?? 'echo',options.upgrades),
    profile:structuredClone(run?.game.profile ?? options.memory?.profile ?? EMPTY_PROFILE),
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:run?.game.roomState.budgetBias ?? 0,difficulty:2,
    ...(gated && (index === 0 || isShrine(index,gated)) && !isBoss(index,gated) ? {searchOffers:true as const} : {}),
  });
  const opening = request(0), first = planner(opening);
  const initial = [0,1,2].map(index => shapeStripCommit(index,first,opening,gated,side,gated));
  const run = createStrip(seed,initial,options);
  const inputs:Input[] = [], commits:RecordedCommit[] = [];
  const pending = new Map<number,{key:string;req:PlanRequest;reply?:StripPlanReply}>();
  let worker:PlanWorker|null = null, disposed = false, deferred = false, inputCount=0, replayAvailable=true;

  function stopRecording():void { replayAvailable=false; inputs.length=0; commits.length=0; }

  function dropWorker(): void { worker?.terminate(); worker = null; }
  try {
    worker = makeWorker?.() ?? null;
    if (worker) {
      worker.onmessage = ({data}) => {
        if (disposed || data.key !== data.plan.key) return;
        const saved = pending.get(data.plan.revision);
        if (saved && saved.key === data.key && !saved.reply &&
          (!data.commit || (data.commit.index === data.plan.revision && data.commit.key === data.key))) saved.reply = data;
      };
      worker.onerror = dropWorker;
    }
  } catch { worker = null; }

  function prefetch(index:number): void {
    if ((!options.gated && index >= STRIP_CHUNKS) || index < nextChunkIndex(run) || pending.has(index)) return;
    const req = request(index,run);
    pending.set(index,{key:requestKey(req),req});
    try { worker?.postMessage({req,...(gated ? {strip:{index,side}} : {})}); } catch { dropWorker(); }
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
        if (worker && !saved.reply) { deferred = true; break; }
        // Headless callers are synchronous. A failed live worker keeps the fixed-shell fallback.
        const commit = saved.reply?.commit ?? shapeStripCommit(index,saved.reply?.plan ?? planner(saved.req),
          saved.req,gated,side,gated && !makeWorker);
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
