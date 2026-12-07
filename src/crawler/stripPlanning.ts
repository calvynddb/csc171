import { counterShare, HEIGHT, isExperimentPlan, makeRng, planPerformance, planRules, planStretch, requestKey, stageStripWaves, stampRoom, WIDTH, withNewOffer } from './planner.ts';
import type { Planner, PlanRequest, StretchPlan } from './planner.ts';
import { favouredSide, fortify } from './stripMemory.ts';
import type { Side } from './stripMemory.ts';
import { generateStripLayout } from './stripLayouts.ts';
import { CHAMBER_WALLS, DT } from './simulation.ts';
import type { Input } from './simulation.ts';
import { chunkAt, commitChunk, createStrip, stepStrip, nextChunkIndex, stripLookahead, LEGACY_OPTIONS, STRIP_CHUNKS, SHRINE_CHUNK, BELL_CHUNK } from './strip.ts';
import { EMPTY_PROFILE } from './profile.ts';
import type { Profile } from './profile.ts';
import type { RoomEntry } from './sessionLog.ts';
import { stripFightDepth, STRIP_SETTINGS } from './difficulty.ts';
import { upgradedBuild } from './meta.ts';
import { dressRoom, stretchRoom } from './rooms.ts';
import type { StripCommit, StripOptions, StripRun } from './strip.ts';
import type { Director } from './studyOrder.ts';

interface StripPlanRequest { req:PlanRequest; strip?:{index:number; side:Side|null}; director?:Director }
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
  /** Receives each closed fight room, including a final room ended by death. */
  onRoom?:(entry:RoomEntry)=>void;
  step(input:Input):void; dispose():void;
}

const isBoss = (index:number,gated:boolean) => gated ? (index+1)%STRIP_SETTINGS.rooms.bossEvery === 0 : index === BELL_CHUNK;
const isShrine = (index:number,gated:boolean) => gated ?
  (index+1-Math.floor((index+1)/STRIP_SETTINGS.rooms.bossEvery))%(STRIP_SETTINGS.rooms.fightsPerShrine+1) === 0 : index === SHRINE_CHUNK;

/** Prepares a combat layout or reserves the authored landmark before committing a chunk. */
export function shapeStripCommit(index:number,result:StretchPlan,req:PlanRequest,gated:boolean,side:Side|null,search:boolean):StripCommit {
  const base = result.rooms[index%3];
  if (isBoss(index,gated)) return {index,key:result.key,plan:{...base,walls:CHAMBER_WALLS,waves:[]},landmark:'bell'};
  if (isShrine(index,gated)) return {index,key:result.key,plan:{...base,walls:[],waves:[]},landmark:'shrine',offers:gated ? withNewOffer(result.offers,req,index) : result.offers};
  const fixed = side ? fortify(base,side,req.build) : base;
  const layout = search ? generateStripLayout(fixed,parseInt(result.key,16)^index,req.build) : fixed;
  if (!gated || req.experiment || isExperimentPlan(result)) return {index,key:result.key,plan:search && layout!==base ? stampRoom(layout,req) : layout};
  const staged = stageStripWaves(layout,req.build,stripFightDepth(index));
  const plan=staged===base ? base : stampRoom(staged,req);
  const dressRng=makeRng(req.seed^index,'room-dress');
  dressRng(); // Theme consumes the first draw; height has its own next draw in the dress stream.
  const roll=dressRng(), weights=STRIP_SETTINGS.rooms.heightWeights;
  const h=index===0 ? HEIGHT : HEIGHT*(roll<weights[0] ? 1 : roll<weights[0]+weights[1] ? 1.5 : 2);
  return {index,key:result.key,plan:dressRoom(stretchRoom(plan,h),index,req.seed)};
}

const directorRequest = (req:PlanRequest,director:Director):PlanRequest => director==='neutral'
  ? {...req,profile:structuredClone(EMPTY_PROFILE),adaptiveBudget:false,budgetBias:0} : req;

/** The live selector keeps the adaptive planner's existing request and output unchanged. */
export function planForDirector(req:PlanRequest,director:Director='adaptive'):StretchPlan {
  return director==='neutral' ? planRules(directorRequest(req,director)) : director==='performance' ? planPerformance(req) : planStretch(req);
}

/** Executes a lookahead request in the worker. Room mode sends only the stretch request. */
export function planInWorker({req,strip,director='adaptive'}:StripPlanRequest):StripPlanReply {
  const planning=directorRequest(req,director), plan = planForDirector(planning,director);
  return {key:plan.key,plan,...(strip ? {commit:shapeStripCommit(strip.index,plan,planning,true,director==='neutral' ? null : strip.side,director!=='neutral')} : {})};
}

/** Owns lookahead and the recording. Worker replies only fill a cache; commits happen between steps. */
export function createStripController(seed:number, makeWorker?:(()=>PlanWorker|null), planner:Planner=planStretch, options:StripOptions=LEGACY_OPTIONS,
  onRoom?:(entry:RoomEntry)=>void): StripController {
  const director=options.director ?? 'adaptive', plan=options.director ? ((req:PlanRequest)=>planForDirector(req,director)) : planner;
  const gated = !!options.gated, side = director==='neutral' ? null : favouredSide(options.memory), search=gated && director!=='neutral';
  const request = (index:number, run?:StripRun):PlanRequest => ({
    seed,runId:1,revision:index,depth:options.gated ? Math.floor(index/STRIP_SETTINGS.rooms.bossEvery)+1 : 1,
    build:run ? structuredClone(run.game.player.build!) : upgradedBuild(options.weapon ?? 'echo',options.upgrades),
    profile:structuredClone(run?.game.profile ?? options.memory?.profile ?? EMPTY_PROFILE),
    frozen:[null,null,null],adaptiveBudget:true,budgetBias:run?.game.roomState.budgetBias ?? 0,difficulty:2,liveStrip:true,
    ...(options.experiment ? {experiment:true} : {}),
    ...(gated && !options.experiment ? {elites:true as const} : {}),
    ...(gated && (index === 0 || isShrine(index,gated)) && !isBoss(index,gated) ? {searchOffers:true as const} : {}),
  });
  const opening = request(0), first = plan(opening);
  if(isExperimentPlan(first)&&!options.experiment) options={...options,experiment:true};
  const initial = [0,1,2].map(index => shapeStripCommit(index,first,opening,gated,side,search));
  const run = createStrip(seed,initial,options);
  const profiles=new Map<number,Profile>(initial.map(commit=>[commit.index,structuredClone(opening.profile)]));
  let lastWindow=-1, fightRoom=0;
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
    pending.set(index,{key:requestKey(directorRequest(req,director)),req});
    try { worker?.postMessage({req,...(gated ? {strip:{index,side}} : {}),...(options.director ? {director} : {})}); } catch { dropWorker(); }
  }
  if (!options.gated) prefetch(3);

  const controller:StripController = {
    run,seed,initial,inputs,commits,options,onRoom,
    get deferred() { return deferred; },
    get inputCount() { return inputCount; },
    get replayAvailable() { return replayAvailable; },
    step(input) {
      if (disposed || run.finished || run.game.status === 'dead') return;
      if (options.gated && run.game.paused && !input.pause) return;
      if (run.modChoice && input.pick===undefined && !input.pause) return;
      const closed = run.windowsClosed;
      if (options.gated && inputs.length >= STRIP_SETTINGS.stream.replayInputs) stopRecording();
      if (replayAvailable) inputs.push({...input});
      inputCount++;
      stepStrip(run,input);
      if ((run.windows.at(-1)?.index ?? -1)>lastWindow) for (const window of run.windows) {
        if (window.index<=lastWindow) continue;
        lastWindow=window.index;
        const profileBefore=profiles.get(window.index)!;
        profiles.delete(window.index);
        if (window.landmark) continue;
        fightRoom++;
        if (!controller.onRoom) continue;
        const {plan}=chunkAt(run,window.index)!;
        const approaches:NonNullable<RoomEntry['approaches']>={},entrySides={left:0,right:0};
        for (const wave of plan.waves) for (const spawn of wave.spawns) {
          const approach=spawn.approach ?? 'chase';
          approaches[approach]=(approaches[approach] ?? 0)+1;
          entrySides[wave.side ?? (spawn.x<WIDTH/2 ? 'left' : 'right')]++;
        }
        controller.onRoom({room:fightRoom,profileBefore:structuredClone(profileBefore),planFeatures:[...window.features],
          predictedLoss:window.predicted,observedLoss:window.observed,clearTimeSec:window.ticks*DT,
          counters:[...plan.counters],counterShare:counterShare(plan),hpBefore:window.entryHp,hpAfter:window.hpAfter,
          died:window.died,approaches,entrySides});
      }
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
        const commit = saved.reply?.commit ?? shapeStripCommit(index,saved.reply?.plan ?? plan(saved.req),
          saved.req,gated,side,search && !makeWorker);
        commitChunk(run,commit);
        profiles.set(index,structuredClone(saved.req.profile));
        if (options.gated && commits.length >= STRIP_SETTINGS.stream.replayCommits) stopRecording();
        if (replayAvailable) commits.push({afterInput:inputs.length-1,...commit});
        pending.delete(index);
      }
      // Window w requests chunk w+3, with the profile that window just updated. After the commits,
      // so a step that both enters a chunk and closes its window still looks ahead.
      if (!options.gated) for (let window=closed+1; window<=run.windowsClosed; window++) prefetch(window+3);
    },
    dispose() { disposed = true; pending.clear(); profiles.clear(); dropWorker(); },
  };
  return controller;
}
