import { HEIGHT, WIDTH } from './planner.ts';
import type { Planner, Point, Rect } from './planner.ts';
import type { Weapon } from './content.ts';
import { RENEWED_WEAPONS } from './content.ts';
import { distance, move, unit } from './geometry.ts';
import { createGame, DT, PLAYER_RADIUS, RACKS } from './simulation.ts';
import type { Game, Input } from './simulation.ts';
import { buy, carryProfile, saveMeta, upgradedBuild } from './meta.ts';
import type { Meta, MetaStorage, Upgrade } from './meta.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { createStripController } from './stripPlanning.ts';
import type { PlanWorker, StripController, PreparedOpening } from './stripPlanning.ts';
import type { StripOptions, StripRun } from './strip.ts';

// R6 authored lobby, in the chunk immediately south of passage zero.
export const DESCENT_ENTRY = {x:400,y:HEIGHT+354};
export const DESCENT_GATE = {x:400,y:HEIGHT+24};
export const DESCENT_SHOP = {x:175,y:HEIGHT+350};
export const DESCENT_RACKS = RACKS.map(rack => ({...rack,y:rack.y+HEIGHT}));
export const DESCENT_REACH = 56, DESCENT_GATE_REACH = 64;
const WALK_SPEED = 166;

export interface Descent { game:Game; meta:Meta; gateOpen:boolean; shopOpen:boolean }
export type DescentTarget = (Point & {type:'shop'}) | (Point & {type:'weapon';weapon:Weapon});

export function createDescent(seed:number, meta:Meta):Descent {
  const game = createGame(seed), wall = 24;
  game.renewedKit = true;
  Object.assign(game.player,DESCENT_ENTRY);
  const perimeter:Rect[] = [
    {x:0,y:HEIGHT-wall,w:WIDTH,h:wall*2},
    {x:0,y:HEIGHT,w:wall,h:HEIGHT},
    {x:WIDTH-wall,y:HEIGHT,w:wall,h:HEIGHT},
    {x:0,y:2*HEIGHT-wall,w:WIDTH,h:wall*2},
  ];
  game.arena = {perimeter,solids:perimeter,bounds:{x:0,y:HEIGHT,w:WIDTH,h:HEIGHT}};
  game.walls = perimeter;
  game.message = 'Visit the shopkeeper, choose a weapon, then approach the north gate.';
  game.player.maxHp = game.player.hp = 100+10*meta.upgrades.vigor;
  return {game,meta:structuredClone(meta),gateOpen:false,shopOpen:false};
}

export function nearbyDescent({game}:Descent):DescentTarget|null {
  if (distance(game.player,DESCENT_SHOP) < DESCENT_REACH) return {...DESCENT_SHOP,type:'shop'};
  const rack = DESCENT_RACKS.find(point => distance(game.player,point) < DESCENT_REACH);
  return rack ? {...rack,type:'weapon'} : null;
}

export function equipDescent(descent:Descent, weapon:Weapon):boolean {
  const target = nearbyDescent(descent);
  if (descent.gateOpen || target?.type !== 'weapon' || target.weapon !== weapon) return false;
  const player = descent.game.player;
  player.build = upgradedBuild(weapon,descent.meta.upgrades);
  player.hp = player.maxHp = player.build.maxHp;
  descent.game.message = RENEWED_WEAPONS[weapon].name+' equipped. Approach the north gate.';
  return true;
}

export function interactDescent(descent:Descent):void {
  if (descent.gateOpen || descent.game.paused) return;
  const target = nearbyDescent(descent);
  if (target?.type === 'shop') descent.shopOpen = true;
  if (target?.type === 'weapon') equipDescent(descent,target.weapon);
}

export function purchaseDescent(descent:Descent, id:Upgrade, storage?:MetaStorage):boolean {
  if (!descent.shopOpen || nearbyDescent(descent)?.type !== 'shop' || descent.gateOpen) return false;
  const next = buy(descent.meta,id);
  if (!next) return false;
  descent.meta = next;
  const player = descent.game.player;
  if (player.build) player.build = upgradedBuild(player.build.weapon,next.upgrades);
  player.hp = player.maxHp = 100+10*next.upgrades.vigor;
  saveMeta(next,storage);
  return true;
}

/** Lobby movement never advances the combat clock, habits, RNG or planner. */
export function stepDescent(descent:Descent, input:Input):void {
  const game = descent.game, player = game.player;
  game.events = [];
  if (input.pause) { game.paused = !game.paused; return; }
  const interact = !!input.interact && !game.inputLatch.interact;
  game.inputLatch.interact = !!input.interact;
  if (game.paused || descent.shopOpen || descent.gateOpen) return;
  const movement = unit(input.moveX ?? 0,input.moveY ?? 0), before = {x:player.x,y:player.y};
  move(player,movement.x*WALK_SPEED*DT,movement.y*WALK_SPEED*DT,PLAYER_RADIUS,game.walls,game.arena);
  player.vx = (player.x-before.x)/DT; player.vy = (player.y-before.y)/DT;
  if (input.aimX !== undefined && input.aimY !== undefined) player.angle = Math.atan2(input.aimY-player.y,input.aimX-player.x);
  if (interact) interactDescent(descent);
}

/** The sole handoff to combat snapshots the purchased levels and chosen weapon. */
export function startDescent(descent:Descent, options:StripOptions, makeWorker?:()=>PlanWorker|null, planner?:Planner, prepared?:PreparedOpening):StripController|null {
  const {game} = descent;
  if (descent.gateOpen || descent.shopOpen || game.paused || !game.player.build || distance(game.player,DESCENT_GATE) > DESCENT_GATE_REACH) return null;
  const controller = createStripController(game.seed,makeWorker,planner,{...options,
    weapon:game.player.build.weapon,upgrades:{...descent.meta.upgrades},entrance:{x:game.player.x,y:game.player.y}},undefined,prepared);
  descent.gateOpen = true;
  return controller;
}

export function stripEarnings(run:StripRun):number {
  return run.game.kills+3*run.windowsClosed+10*Math.floor(run.windowsClosed/STRIP_SETTINGS.rooms.bossEvery);
}

const paid = new WeakMap<StripRun,number>();
/** Banking at a boss and later at death only awards the newly earned shards. */
export function bankDescent(meta:Meta, run:StripRun):Meta {
  const total = stripEarnings(run), previous = paid.get(run) ?? 0;
  paid.set(run,total);
  return {...meta,shards:meta.shards+Math.max(0,total-previous),profile:carryProfile(run.game),
    death:run.game.rooms.filter(room => room.death).pop() ?? meta.death};
}
