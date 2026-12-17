import { shieldPilotHooks } from './shieldPilotHooks.ts';
import { planningBurst } from './attackEvidence.ts';
import { counterShare, draftMender, HEIGHT, isExperimentPlan, makeRng, planBestOfRandomWalk, planPerformance, planRules, planningSeed, planStretch, requestKey, stageStripWaves, stampRoom, WIDTH, withNewOffer } from './planner.ts';
import type { CounterEvidence, Planner, PlanRequest, StretchPlan } from './planner.ts';
import { AFFIXES, ENEMIES } from './content.ts';
import type { Kind, Weapon } from './content.ts';
import { favouredSide, fortify } from './stripMemory.ts';
import type { Side } from './stripMemory.ts';
import { generateStripLayout } from './stripLayouts.ts';
import { CHAMBER_WALLS, DT } from './simulation.ts';
import type { Input } from './simulation.ts';
import { chunkAt, commitChunk, createStrip, stepStrip, nextChunkIndex, stripLookahead, LEGACY_OPTIONS, STRIP_CHUNKS, SHRINE_CHUNK, BELL_CHUNK } from './strip.ts';
import { planResearchDepth, researchDepthRequest } from './researchDepth.ts';
import { finish, stretchProblem } from './planner.ts';
import { search as researchSearch } from './search.ts';
import { SETTINGS } from './difficulty.ts';
import { EMPTY_PROFILE } from './profile.ts';
import type { Profile } from './profile.ts';
import type { RoomEntry } from './sessionLog.ts';
import { stripFightDepth, STRIP_SETTINGS } from './difficulty.ts';
import { upgradedBuild } from './meta.ts';
import { dressRoom, roomTheme, stretchRoom } from './rooms.ts';
import type { StripCommit, StripOptions, StripRun, WindowLog } from './strip.ts';
import type { Director } from './studyOrder.ts';
import { squadBudget, stageSingleReinforcement } from './singleReinforcement.ts';

interface StripPlanRequest { req:PlanRequest; strip?:{index:number; side:Side|null; roomier?:true}; director?:Director; pairedResearch?:StripOptions['pairedResearch']; decisionTrace?:true; devTripletPlanner?:StripOptions['devTripletPlanner'] }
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
export function shapeStripCommit(index:number,result:StretchPlan,req:PlanRequest,gated:boolean,side:Side|null,search:boolean,roomier?:true,sharedDevTerrain=false):StripCommit {
  const base = result.rooms[index%3];
  if (isBoss(index,gated)) return {index,key:result.key,plan:{...base,walls:CHAMBER_WALLS,waves:[]},landmark:'bell'};
  if (isShrine(index,gated)) return {index,key:result.key,plan:{...base,walls:[],waves:[]},landmark:'shrine',offers:gated ? withNewOffer(result.offers,req,index) : result.offers};
  const fixed = side ? fortify(base,side,req.build) : base;
  const liveTheme=gated && !req.experiment && !isExperimentPlan(result) && index>=2 && !isBoss(index,gated) && !isShrine(index,gated)
    ? roomTheme(req.seed,index) : undefined;
  const layoutInput=liveTheme ? {...fixed,theme:liveTheme} : fixed;
  const layout = search || liveTheme ? generateStripLayout(layoutInput,planningSeed(req,result.key)^index,req.build,search) : fixed;
  if (!gated || req.experiment || isExperimentPlan(result)) return {index,key:result.key,plan:search && layout!==base ? stampRoom(layout,req) : layout};
  const stageLayout=sharedDevTerrain?{...layoutInput,walls:[],traps:[]}:layout;
  const staged = draftMender(stageStripWaves(stageLayout,req.build,stripFightDepth(index)),req,stripFightDepth(index));
  const plan=staged===base ? base : stampRoom(staged,req);
  const dressRng=makeRng(req.seed^index,'room-dress');
  dressRng(); // Theme consumes the first draw; height has its own next draw in the dress stream.
  const roll=dressRng(), weights=STRIP_SETTINGS.rooms.heightWeights;
  const plannedHeight=index===0 ? HEIGHT : HEIGHT*(roll<weights[0] ? 1 : roll<weights[0]+weights[1] ? 1.5 : 2);
  // Add a quarter of the base height, leaving the longest rooms and landmarks alone.
  const h=roomier ? Math.min(HEIGHT*2,plannedHeight+HEIGHT/4) : plannedHeight;
  const dressed={...dressRoom(stretchRoom(plan,h),index,req.seed,req.simpleKit===true)};
  if (sharedDevTerrain||stripFightDepth(index)<=3) { delete dressed.traps; delete dressed.quirk; }
  if ((sharedDevTerrain||stripFightDepth(index)>3)&&req.counterEvidence) dressed.counterEvidence=req.counterEvidence;
  return {index,key:result.key,plan:dressed};
}

/** Warnings and direct HP loss only. Support, interrupted attacks and misses are not individually attributable. */
export function recentCounterEvidence(windows:readonly WindowLog[],weapon:Weapon):CounterEvidence|undefined {
  const totals:Partial<Record<Kind,{rooms:number;attacks:number;loss:number}>>={};
  for (const window of windows.filter(window=>!window.landmark && !window.died).slice(-6)) {
    if (window.weapon!==weapon || !window.combat) continue;
    for (const [key,attacks] of Object.entries(window.combat.enemyAttacks)) {
      if (key==='acolyte' || !attacks) continue;
      const kind=key as Kind;
      const count=totals[kind] ??= {rooms:0,attacks:0,loss:0};
      count.rooms++;
      count.attacks+=attacks;
      count.loss+=(window.combat.damageTakenBy[kind] ?? 0)/Math.max(1,window.entryHp);
    }
  }
  const samples=Object.entries(totals).filter(([,count])=>count.rooms>=2 && count.attacks>=3);
  return samples.length ? Object.fromEntries(samples.map(([kind,{attacks,loss}])=>[kind,{attacks,loss}])) : undefined;
}

const directorRequest = (req:PlanRequest,director:Director):PlanRequest => director==='neutral'
  ? {...req,profile:structuredClone(EMPTY_PROFILE),adaptiveBudget:false,budgetBias:0} : req;

/** The live selector keeps the adaptive planner's existing request and output unchanged. */
export function planForDirector(req:PlanRequest,director:Director='adaptive'):StretchPlan {
  return director==='neutral' ? planRules(directorRequest(req,director)) : director==='performance' ? planPerformance(req) : planStretch(req);
}

const pairedRequest=(req:PlanRequest):PlanRequest=>({...req,adaptiveBudget:false,budgetBias:0,counterEvidence:undefined});
function planPaired(req:PlanRequest, mode:NonNullable<StripOptions['pairedResearch']>):StretchPlan {
  const reference=planResearchDepth(req);
  if(mode==='depth'||req.revision===0) return reference;
  const game=stretchProblem(req);
  const sameBudget=(candidate:{rooms:StretchPlan['rooms']})=>candidate.rooms.every((r,i)=>r.budget===reference.rooms[i].budget);
  const evaluate:typeof game.evaluate=candidate=>sameBudget(candidate)?game.evaluate(candidate):null;
  if(evaluate(game.initial)===null) return reference;
  const best=researchSearch('hill',{...game,evaluate},planningSeed(req,game.key),{evaluations:SETTINGS.proposals,ms:Infinity});
  const plan=finish(req,game.key,best.best,game.counters,game.fallback);
  return sameBudget(plan)?{...plan,proposals:best.evaluations,legalProposals:best.legal}:reference;
}

function shapePairedCommit(index:number,plan:StretchPlan,req:PlanRequest,mode:NonNullable<StripOptions['pairedResearch']>,roomier?:true,decisionTrace?:true):StripCommit {
  // The geometry RNG and landmark offers must not reseed from the live profile.
  // Keep the actual key on the result for worker response matching.
  const neutral=researchDepthRequest(req);
  const shape=(chosen:StretchPlan)=>shapeStripCommit(index,{...chosen,key:requestKey(neutral)},neutral,true,null,true,roomier);
  let commit=shape(plan);
  if(mode==='adaptive'&&index>=3&&commit.landmark==='shrine') commit=shape(planResearchDepth(req));
  if(mode==='adaptive'&&index>=3&&!commit.landmark) {
    const control=shape(planResearchDepth(req));
    const reserves=({plan}:StripCommit)=>plan.waves.map(w=>[
      w.trigger,w.spawns.reduce((sum,s)=>sum+ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0),0),
    ]);
    const depth=stripFightDepth(index), cap=STRIP_SETTINGS.tactical.bodies[Math.min(2,depth-1)];
    const staged=({plan}:StripCommit)=>stageSingleReinforcement(plan,req.build,0,cap,
      index>=STRIP_SETTINGS.rooms.bossEvery?2:0).waves.map(w=>[w.trigger,w.at,squadBudget(w.spawns)]);
    if(JSON.stringify(reserves(commit))!==JSON.stringify(reserves(control))||
      decisionTrace&&JSON.stringify(staged(commit))!==JSON.stringify(staged(control))) commit=control;
  }
  return {...commit,key:plan.key};
}

function devTripletDepthRequest(raw:PlanRequest):PlanRequest {
  const {executionPlan,reservePriority,...request}=raw;
  return researchDepthRequest(request);
}

/** Executes a lookahead request in the worker. Room mode sends only the stretch request. */
export function planInWorker({req,strip,director='adaptive',pairedResearch,decisionTrace,devTripletPlanner}:StripPlanRequest):StripPlanReply {
  const planning=pairedResearch ? pairedRequest(req) : directorRequest(req,director), plan = devTripletPlanner==='walk'?planBestOfRandomWalk(planning):devTripletPlanner==='depth'?planResearchDepth(planning)
    : pairedResearch ? planPaired(planning,pairedResearch) : planForDirector(planning,director);
  return {key:plan.key,plan,...(strip ? {commit:pairedResearch ? shapePairedCommit(strip.index,plan,planning,pairedResearch,strip.roomier,decisionTrace)
    : shapeStripCommit(strip.index,plan,planning,true,director==='neutral' ? null : strip.side,director!=='neutral',strip.roomier,!!devTripletPlanner)} : {})};
}

export interface PreparedOpening { signature:string; initial:StripCommit[]; experiment:boolean }
export interface OpeningJob { opening:{seed:number; options:StripOptions; ticket:number} }
export interface OpeningReply { opening:PreparedOpening; ticket:number }

function integratedOptions(options:StripOptions) {
  return options.hunterFirst && options.mods && options.gated && !options.experiment && !options.pairedResearch &&
    !options.descentTrial && !options.devTripletPlanner && (!options.director || options.director==='adaptive')
    ? {hunterFirst:true as const,...(options.rulesOnly?{rulesOnly:true as const}:{})} : {};
}

function openingRequest(seed:number,options:StripOptions):PlanRequest {
  const live=!!options.gated&&!options.experiment;
  return {
    seed,runId:1,revision:0,depth:1,
    build:{...upgradedBuild(options.weapon??'echo',options.upgrades),...(live?{renewed:true as const}:{})},
    profile:structuredClone(options.memory?.profile??EMPTY_PROFILE),frozen:[null,null,null],
    adaptiveBudget:true,budgetBias:0,difficulty:2,liveStrip:true,
    ...(options.experiment?{experiment:true}:options.simpleKit&&options.gated?{simpleKit:true as const}:{}),
    ...integratedOptions(options),...(live?{elites:true as const}:{}),...(options.gated?{searchOffers:true as const}:{}),
  };
}
function openingSignature(req:PlanRequest,options:StripOptions) {
  const director=options.director??'adaptive';
  return JSON.stringify([requestKey(directorRequest(req,director)),director,!!options.gated,!!options.roomier,
    director==='neutral'?null:favouredSide(options.memory),...(options.decisionTrace?[options.pairedResearch,true]:[])]);
}
import { assertTrialSeed } from './trialVersion.ts';
export function prepareStripOpening(seed:number,options:StripOptions,planner:Planner=planStretch):PreparedOpening {
  if(options.descentTrial)assertTrialSeed(seed);
  const raw=openingRequest(seed,options), director=options.director??'adaptive';
  const opening=options.pairedResearch?pairedRequest(raw):raw;
  const first=options.pairedResearch?planPaired(opening,options.pairedResearch):options.director?planForDirector(opening,director):planner(opening), gated=!!options.gated;
  const side=director==='neutral'?null:favouredSide(options.memory);
  return {signature:openingSignature(opening,options),experiment:isExperimentPlan(first),
    initial:[0,1,2].map(index=>options.pairedResearch ? shapePairedCommit(index,first,opening,options.pairedResearch,options.roomier,options.decisionTrace)
      : shapeStripCommit(index,first,opening,gated,side,gated&&director!=='neutral',options.roomier))};
}

/** Owns lookahead and the recording. Worker replies only fill a cache; commits happen between steps. */
export function createStripController(seed:number, makeWorker?:(()=>PlanWorker|null), planner:Planner=planStretch, options:StripOptions=LEGACY_OPTIONS,
  onRoom?:(entry:RoomEntry)=>void, prepared?:PreparedOpening): StripController {
  const director=options.director ?? 'adaptive', paired=options.descentTrial&&options.pairedResearch==='adaptive'?undefined:options.pairedResearch;
  const plan=options.devTripletPlanner==='walk'?planBestOfRandomWalk:options.devTripletPlanner==='depth'?planResearchDepth
    : paired ? ((req:PlanRequest)=>planPaired(req,paired)) : options.director ? ((req:PlanRequest)=>planForDirector(req,director)) : planner;
  const gated = !!options.gated, side = director==='neutral' ? null : favouredSide(options.memory), search=gated && director!=='neutral';
  const request = (index:number, run?:StripRun):PlanRequest => {
    const blind=run&&shieldPilotHooks.has(run.game);
    const evidence=gated && options.counterLearning && !options.experiment && director==='adaptive' && run
      ? recentCounterEvidence(run.windows,run.game.player.build!.weapon) : undefined;
    return {
      seed,runId:1,revision:index,depth:options.gated ? Math.floor(index/STRIP_SETTINGS.rooms.bossEvery)+1 : 1,
      build:run ? structuredClone(run.game.player.build!) : {...upgradedBuild(options.weapon ?? 'echo',options.upgrades),
        ...(gated && !options.experiment ? {renewed:true as const} : {})},
      profile:structuredClone(blind?EMPTY_PROFILE:run?.game.profile ?? options.memory?.profile ?? EMPTY_PROFILE),
      frozen:[null,null,null],adaptiveBudget:!blind,budgetBias:blind?0:run?.game.roomState.budgetBias ?? 0,difficulty:2,liveStrip:true,
      ...(options.experiment ? {experiment:true} : options.simpleKit && gated ? {simpleKit:true as const} : {}),
      ...integratedOptions(options),...(gated && !options.experiment ? {elites:true as const} : {}),
      ...(gated && (index === 0 || isShrine(index,gated)) && !isBoss(index,gated) ? {searchOffers:true as const} : {}),
      ...(options.executionPlan && options.rosterSafety && gated && !paired && !options.experiment && director==='adaptive' &&
        !isBoss(index,gated) && !isShrine(index,gated) ? {executionPlan:true as const,...(options.reservePriority?{reservePriority:true as const}:{})} : {}),
      ...(evidence ? {counterEvidence:evidence} : {}),
      ...(run&&gated&&paired==='adaptive'&&options.attackEvidence&&!options.experiment
        ? {attackBurst:planningBurst(run.windows,run.game.tick)} : {}),
    };
  };
  const opening=openingRequest(seed,options);
  const ready=prepared?.signature===openingSignature(opening,options)?prepared:prepareStripOpening(seed,options,planner);
  if(ready.experiment&&!options.experiment) options={...options,experiment:true};
  const initial=options.art14&&options.practiceBoss?[...ready.initial]:ready.initial;
  if(options.art14&&options.practiceBoss) {
    const first=initial[0];
    initial[0]={index:0,key:first.key,landmark:'bell',plan:{...first.plan,h:448,walls:CHAMBER_WALLS,waves:[]}};
  }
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
    const raw = request(index,run), req=paired ? pairedRequest(raw) : raw;
    const planning=options.devTripletPlanner==='depth'?devTripletDepthRequest(req):req;
    pending.set(index,{key:requestKey(directorRequest(planning,director)),req:planning});
    try { worker?.postMessage({req:planning,...(options.devTripletPlanner?{devTripletPlanner:options.devTripletPlanner}:{}),...(gated ? {strip:{index,side,...(options.roomier ? {roomier:true as const} : {})}} : {}),...(options.director ? {director} : {}),...(paired ? {pairedResearch:paired,decisionTrace:options.decisionTrace} : {})}); } catch { dropWorker(); }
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
      if (run.pairedRewards?.current && !input.pairedRewardPicks && !input.pairedRewardContinue && !input.pause) return;
      if (run.modChoice && input.pick===undefined && !input.pause) return;
      if (run.forgeChoice && !input.forgeForm && !input.forgeTune && !input.forgePicks && !input.forgeLeave && !input.pause) return;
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
          died:window.died,approaches,entrySides,...(window.combat ? {combat:window.combat} : {}),
          ...(window.predictionError===undefined ? {} : {predictionError:window.predictionError})});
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
        const commit = saved.reply?.commit ?? (paired ? shapePairedCommit(index,saved.reply?.plan ?? plan(saved.req),saved.req,paired,options.roomier,options.decisionTrace)
          : shapeStripCommit(index,saved.reply?.plan ?? plan(saved.req),saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner));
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
