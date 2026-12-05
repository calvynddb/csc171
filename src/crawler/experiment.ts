// Headless harness shared by the experiment runner, calibration and replay tests.
import { SETTINGS, STRIP_SETTINGS } from './difficulty.ts';
import { stripBot } from './bots.ts';
import { createStripController } from './stripPlanning.ts';
import { LEGACY_OPTIONS } from './strip.ts';
import type { StripOptions, WindowLog } from './strip.ts';
import type { Weapon } from './content.ts';
import { DIRECTORS, makeRng, planRules, requestKey } from './planner.ts';
import type { PlanRequest, Planner, StretchPlan } from './planner.ts';
import type { Profile } from './profile.ts';
import { EMPTY_PROFILE } from './profile.ts';
import { createGame, DT, enterSlot, equipWeapon, stateHash, step } from './simulation.ts';
import type { Game, Input } from './simulation.ts';
import { walk } from './bots.ts';
import type { BotParams } from './bots.ts';

export type Director = 'A'|'B'|'C';
export type Bot = (game:Game, params?:BotParams) => Input;
export interface PlanCall { call:number; ms:number; latencyFallback:boolean; seedFallback:boolean; plan:StretchPlan }
export interface Options { adapt?:boolean; budgetMs?:number; forced?:ReadonlySet<number> }
export interface Start { seed:number; weapon:Weapon; depth:number; slot:0|1|2; profile:Profile }
export interface Replay { version:1; start:Start; director:Director; adapt:boolean; forced:number[]; inputs:Input[]; hash:string }

/** Every director sees the same research request: fixed budgets and, unless adapting, skill 1. */
export function experimentPlanner(director:Director, {adapt=false,budgetMs=Infinity,forced=new Set<number>()}:Options={}) {
  const log:PlanCall[] = [], memo = new Map<string,{plan:StretchPlan;ms:number}>();
  const planner:Planner = req => {
    const research:PlanRequest = {...req,adaptiveBudget:false,experiment:true,
      profile:{...req.profile,skill:adapt ? req.profile.skill : 1},...(adapt && director !== 'A' ? {skillAware:true} : {})};
    const call = log.length, key = requestKey(research);
    let made = memo.get(key);
    if (!made) {
      const from = performance.now(), plan = DIRECTORS[director](research);
      made = {plan,ms:performance.now()-from}; memo.set(key,made);
    }
    let {plan} = made;
    const latencyFallback = forced.has(call) || made.ms > budgetMs;
    if (latencyFallback) {
      const rules = planRules(research);
      plan = {...rules,fallback:true,rooms:rules.rooms.map((room,i) => research.frozen[i] ? room : {...room,fallback:true}) as StretchPlan['rooms']};
    }
    log.push({call,ms:made.ms,latencyFallback,seedFallback:made.plan.fallback,plan});
    return plan;
  };
  return {planner,log};
}

/** A planned combat slot from a clean entry state: no carry, no shop. */
export function startGame(start:Start, planner:Planner, cheats:Game['cheats']={}):Game {
  const game = createGame(start.seed,planner,cheats);
  game.depth = start.depth;
  game.profile = structuredClone(start.profile);
  equipWeapon(game,start.weapon);
  enterSlot(game,start.slot);
  return game;
}

/** Plays until `done`, death or the tick limit. Returns false only on timeout. */
export function play(game:Game, bot:Bot, params:BotParams, done:(game:Game)=>boolean, seconds:number, inputs?:Input[]):boolean {
  for (let tick=0; tick<seconds/DT; tick++) {
    const input = game.doorOpen || game.room !== 'combat' ? walk(game) : bot(game,params);
    inputs?.push(input);
    step(game,input);
    if (game.status === 'dead' || done(game)) return true;
  }
  return false;
}

/** Habit data shared by all directors: rooms 1-2 of a depth-1 floor planned by B. */
export function warmProfile(seed:number, weapon:Weapon, bot:Bot, params:BotParams):Profile {
  const game = startGame({seed,weapon,depth:1,slot:0,profile:EMPTY_PROFILE},experimentPlanner('B').planner);
  play(game,bot,params,g => g.rooms.length >= 2,2*SETTINGS.experiment.maxRoomSeconds);
  return {...structuredClone(game.profile),skill:1};
}

export function record(start:Start, director:Director, bot:Bot, options:Options={}, seconds:number=SETTINGS.experiment.maxRoomSeconds) {
  const {planner,log} = experimentPlanner(director,options), inputs:Input[] = [];
  const game = startGame(start,planner);
  const finished = play(game,bot,SETTINGS.bots.default,g => g.rooms.length >= 1,seconds,inputs);
  const replay:Replay = {version:1,start,director,adapt:!!options.adapt,forced:log.filter(c => c.latencyFallback).map(c => c.call),inputs,hash:stateHash(game)};
  return {game,replay,finished};
}

export function replay(rec:Replay):Game {
  const game = startGame(rec.start,experimentPlanner(rec.director,{adapt:rec.adapt,forced:new Set(rec.forced)}).planner);
  for (const input of rec.inputs) step(game,input);
  return game;
}

/** One headless strip run over the first `chunks` windows. A timeout drops the open window. */
export function runStrip(seed:number, weapon:Weapon, bot:Bot, params:BotParams, planner:Planner,
  options:StripOptions={...LEGACY_OPTIONS,tide:true,living:true}, chunks:number=STRIP_SETTINGS.run.chunks) {
  const from = performance.now(), controller = createStripController(seed,undefined,planner,{...options,weapon}), {run} = controller;
  const drive = stripBot(bot);
  for (let tick=0; tick<STRIP_SETTINGS.run.maxSeconds/DT && run.windowsClosed < chunks && run.game.status !== 'dead'; tick++) controller.step(drive(run.game,params));
  const timedOut = run.windowsClosed < chunks && run.game.status !== 'dead';
  return {windows:run.windows.filter(w => !w.landmark),timedOut,died:run.game.status === 'dead',ticks:run.game.tick,ms:performance.now()-from};
}

/** Strip research requests: v2, fixed budgets, skill 1. */
export const fitPlanner = (base:Planner):Planner =>
  req => base({...req,difficulty:2,experiment:true,adaptiveBudget:false,profile:{...req.profile,skill:1}});

export interface Paired { n:number; diff:number; low:number; high:number }
/** Mean paired difference with a 95% interval that resamples whole seeds. */
export function pairedBootstrap(pairs:{seed:number;diff:number}[], draws:number=SETTINGS.experiment.bootstrap):Paired {
  const bySeed = new Map<number,number[]>();
  for (const {seed,diff} of pairs) bySeed.set(seed,[...(bySeed.get(seed) ?? []),diff]);
  const groups = [...bySeed.values()].map(d => ({sum:d.reduce((a,b) => a+b,0),n:d.length})), rng = makeRng(1,'bootstrap');
  const means = Array.from({length:draws},() => {
    let sum = 0, n = 0;
    for (let i=0; i<groups.length; i++) { const g = groups[Math.floor(rng()*groups.length)]; sum += g.sum; n += g.n; }
    return sum/n;
  }).sort((a,b) => a-b);
  return {n:pairs.length,diff:pairs.reduce((sum,p) => sum+p.diff,0)/pairs.length,low:means[Math.floor(0.025*draws)],high:means[Math.floor(0.975*draws)]};
}
