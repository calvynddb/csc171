import { ENTRY, EXIT, HEIGHT, WIDTH } from './planner.ts';
import type { Point, Rect, RoomPlan, Spawn } from './planner.ts';
import { createGame, foldOutcome, hashValue, logDeath, spawnEnemy, stateHash, stepActors, applyReward, SHRINE_POINTS, DT } from './simulation.ts';
import type { Enemy, Game, Input } from './simulation.ts';
import { emit } from './combat.ts';
import { ENEMIES } from './content.ts';
import type { Reward, Weapon } from './content.ts';
import { spawnBoss } from './bosses.ts';
import { bossFor, MIN_REVEAL } from './difficulty.ts';
import { createLiveStats } from './profile.ts';
import { collides, distance, lineOfSight, move } from './geometry.ts';
import type { ArenaGeometry } from './geometry.ts';
import type { StripMemory } from './stripMemory.ts';

export const STRIP_CHUNKS = 24;
const WALL = 24, GAP = { left:352, right:448 };
const ENCOUNTER_CAP = 9, ENTRY_SAFE = 142, PAD_SAFE = 180, FINISH_REACH = 24;
const SLEEP_STUN = 1e6, ROLES = ['patrol','sleeper','ambush'] as const;
const SLEEPER_SIGHT = 170, PATROL_SIGHT = 220, AMBUSH_REACH = 96, PATROL_SPEED = 50, PATROL_MIN_X = 96, PATROL_MAX_X = 704;
export const SHRINE_CHUNK = 12, BELL_CHUNK = STRIP_CHUNKS-1, SHRINE_REACH = 60, BELL_ORIGIN = {x:400,y:132};
export const TIDE_DELAY = 4, TIDE_SPEED = 40, TIDE_LEAD = 192, TIDE_DPS = 12;
/** South face of the bell chamber's jamb: water never enters the chamber. */
export const TIDE_FLOOR = HEIGHT*(2-STRIP_CHUNKS)+WALL;

export interface StripOptions { tide:boolean; living:boolean; memory:StripMemory|null; weapon?:Weapon }
export interface WindowLog { index:number; weapon:Weapon; landmark:boolean; target:number; predicted:number;
  observed:number; entryHp:number; ticks:number; endTick:number; died:boolean; features:number[] }
export const LEGACY_OPTIONS:StripOptions = {tide:false,living:false,memory:null};
export interface Dormant { id:number; role:'patrol'|'sleeper'|'ambush'; dir:1|-1 }

export interface StripChunk { index:number; plan:RoomPlan; entered:boolean; encounterTicks:number; cursors:number[]; activated:boolean[];
  landmark?:'shrine'|'bell'; offers?:[Reward,Reward,Reward]; used?:boolean }
export interface StripRun {
  game:Game;
  chunks:StripChunk[];        // contiguous committed prefix
  parked:Enemy[];             // same array as game.parked: mutate in place
  furthestChunk:number;
  windowsClosed:number;
  windows:WindowLog[];        // derived data, one row per closed window
  finished:boolean;
  options:StripOptions;
  tideY:number;
  furthestY:number;
  sideTicks:{west:number;east:number};
  dormant:Dormant[];
}
export interface StripCommit { index:number; key:string; plan:RoomPlan; landmark?:'shrine'|'bell'; offers?:[Reward,Reward,Reward] }

/** Chunk 0 is southmost. A seam's exact y belongs to the chunk north of it. */
export function chunkIndexAt(worldY:number): number {
  return Math.max(0,Math.min(STRIP_CHUNKS-1,Math.floor((HEIGHT-worldY)/HEIGHT)));
}

export function toWorld(index:number, point:Point): Point { return {x:point.x,y:point.y-HEIGHT*index}; }

/** Chunks must be the contiguous prefix 0..n-1. Plans are read, never offset in place. */
export function buildStripArena(chunks:readonly StripChunk[]): ArenaGeometry {
  const top = -HEIGHT*(chunks.length-1), height = HEIGHT*chunks.length, complete = chunks.length === STRIP_CHUNKS;
  const perimeter:Rect[] = [
    {x:-40,y:top-40,w:40+WALL,h:height+80},{x:WIDTH-WALL,y:top-40,w:40+WALL,h:height+80},
    {x:-40,y:HEIGHT-WALL,w:WIDTH+80,h:WALL+40},
    // End wall, or a temporary cap just outside the committed prefix.
    complete ? {x:-40,y:top-40,w:WIDTH+80,h:WALL+40} : {x:-40,y:top-64,w:WIDTH+80,h:64},
  ];
  for (let index=0; index<Math.min(chunks.length,STRIP_CHUNKS-1); index++) {
    const y = -HEIGHT*index-WALL;
    perimeter.push({x:0,y,w:GAP.left,h:WALL*2},{x:GAP.right,y,w:WIDTH-GAP.right,h:WALL*2});
  }
  const cover = chunks.flatMap(chunk => chunk.plan.walls.map(wall => ({...wall,...toWorld(chunk.index,wall)})));
  return {perimeter,solids:[...perimeter,...cover],bounds:{x:0,y:top,w:WIDTH,h:height}};
}

export function commitChunk(run:StripRun, commit:StripCommit): void {
  if (commit.index !== run.chunks.length || commit.index >= STRIP_CHUNKS) throw new Error('Chunk '+commit.index+' is not the next uncommitted chunk');
  const {landmark,offers} = commit;
  run.chunks.push({index:commit.index,plan:structuredClone(commit.plan),entered:false,encounterTicks:0,cursors:[],activated:[],
    ...(landmark ? {landmark} : {}),...(offers ? {offers:structuredClone(offers)} : {})});
  run.game.arena = buildStripArena(run.chunks);
  run.game.walls = run.game.arena.solids;
}

export function createStrip(seed:number, initial:readonly StripCommit[], options:StripOptions=LEGACY_OPTIONS): StripRun {
  if (!initial.length) throw new Error('A strip needs chunk 0');
  const game = createGame(seed), parked:Enemy[] = [];
  if (options.memory?.profile) game.profile = structuredClone(options.memory.profile);
  game.player.build = {weapon:options.weapon ?? 'echo',perks:{},item:null,maxHp:100};
  Object.assign(game,{room:'combat',boss:null,plan:null,doorOpen:false,parked,message:'Head north. You may pass enemies by.'});
  Object.assign(game.player,ENTRY,{invulnerable:0.8});
  const run:StripRun = {game,chunks:[],parked,furthestChunk:0,windowsClosed:0,windows:[],finished:false,
    options,tideY:ENTRY.y+TIDE_LEAD,furthestY:ENTRY.y,sideTicks:{west:0,east:0},dormant:[]};
  for (const commit of initial) commitChunk(run,commit);
  advanceEncounter(run);
  return run;
}

/** Enemies two or more chunks from the player sleep, by actual position. */
function reconcile(run:StripRun): void {
  const game = run.game, here = chunkIndexAt(game.player.y);
  const near = (enemy:Enemy) => Math.abs(chunkIndexAt(enemy.y)-here) <= 1;
  const waking = run.parked.filter(near), sleeping = game.enemies.filter(enemy => !near(enemy));
  if (!waking.length && !sleeping.length) return;
  // updateAura recreates a waking acolyte's zone.
  game.zones = game.zones.filter(zone => zone.kind !== 'aura' || !sleeping.some(enemy => enemy.kind === 'acolyte' && enemy.scratch === zone.id));
  game.enemies = [...game.enemies.filter(near),...waking].sort((a,b) => a.id-b.id);
  run.parked.splice(0,run.parked.length,...run.parked.filter(enemy => !near(enemy)),...sleeping);
}

function placement(run:StripRun, spawn:Spawn, pad:Point, range:number): boolean {
  if (run.options.tide && pad.y > run.tideY) return false;
  const game = run.game, radius = ENEMIES[spawn.kind].radius;
  return distance(pad,game.player) >= range && !collides(pad,radius,game.walls,game.arena) &&
    [...game.enemies,...game.parked ?? []].every(enemy => enemy.hp <= 0 || distance(enemy,pad) >= ENEMIES[enemy.kind].radius+radius+2);
}

/** Admits wave `index` from its cursor and returns the first position spawned. */
function admit(run:StripRun, chunk:StripChunk, index:number): Point|undefined {
  const game = run.game, {plan,index:home} = chunk, wave = plan.waves[index], living = livingIn(run,home);
  // Frozen by stun: enemies.ts returns early, so the reveal and swarm packs wait for the wake-up.
  const dormant = run.options.living && index === 0;
  // Reinforcements flank: the outermost pad across from the player first.
  const flanking = run.options.living && wave.trigger !== 'entry';
  const flank = (pad:Point) => ((pad.x < ENTRY.x) !== (game.player.x < ENTRY.x) ? 1000 : 0)+Math.abs(pad.x-ENTRY.x);
  const pads = wave.altPads.map(pad => toWorld(home,pad));
  if (flanking) pads.sort((a,b) => flank(b)-flank(a));
  let next = chunk.cursors[index] ?? 0, first:Point|undefined;
  while (next < wave.spawns.length && living().length < ENCOUNTER_CAP) {
    const spawn = wave.spawns[next], authored = toWorld(home,spawn);
    const position = wave.trigger === 'entry' && placement(run,spawn,authored,ENTRY_SAFE) ? authored :
      pads.find(pad => placement(run,spawn,pad,PAD_SAFE));
    if (!position) break;
    const enemy = spawnEnemy(game,spawn,position,home);
    if (dormant && enemy.affix !== 'anchored') {
      const role = ROLES[next%3];
      enemy.stun = SLEEP_STUN;
      if (role === 'ambush') enemy.phase = 'submerged';
      run.dormant.push({id:enemy.id,role,dir:next%2 ? -1 : 1});
    }
    first ??= position;
    next++;
  }
  chunk.cursors[index] = next;
  if (first || wave.spawns.length === 0) chunk.activated[index] = true;
  return first;
}

function livingIn(run:StripRun, home:number): ()=>Enemy[] {
  return () => [...run.game.enemies,...run.parked].filter(enemy => enemy.hp > 0 && enemy.homeChunk === home);
}

/** Only the player's chunk runs its wave clock. Living strips also pre-place the next entry wave. */
function advanceEncounter(run:StripRun): void {
  const game = run.game, chunk = run.chunks[chunkIndexAt(game.player.y)];
  if (!chunk) return;
  const first = !chunk.entered;
  if (first) chunk.entered = true; else chunk.encounterTicks++;
  run.furthestChunk = Math.max(run.furthestChunk,chunk.index);
  if (chunk.landmark === 'bell' && !game.boss) {
    game.boss = spawnBoss(bossFor(1),1);
    // shortcut: the minimax costs 16 ms median against 118 strip solids; drop this once it culls walls to the chamber.
    game.bossPolicy = 'script';
    Object.assign(game.boss,toWorld(BELL_CHUNK,BELL_ORIGIN),{aimX:ENTRY.x,aimY:toWorld(BELL_CHUNK,ENTRY).y});
  }
  const {plan,index:home} = chunk, time = chunk.encounterTicks*DT, living = livingIn(run,home);
  for (let index=0; index<plan.waves.length; index++) {
    const wave = plan.waves[index];
    const previousDone = index === 0 || (chunk.cursors[index-1] ?? 0) >= plan.waves[index-1].spawns.length;
    const livingCost = living().reduce((sum,enemy) => sum+ENEMIES[enemy.kind].cost+(enemy.affix ? 1 : 0),0);
    const trigger = wave.trigger === 'entry' || (previousDone && (livingCost <= 0.4*plan.budget || (wave.trigger === 'time' && time >= wave.at)));
    if (!chunk.activated[index] && !trigger) continue;
    const position = admit(run,chunk,index);
    if (position) emit(game,{type:'wave',...(run.options.living && wave.trigger !== 'entry' ? position : toWorld(home,ENTRY)),tag:String(index)});
  }
  const ahead = run.chunks[chunk.index+1];
  if (run.options.living && first && ahead?.plan.waves[0]?.trigger === 'entry') admit(run,ahead,0);
}

/** Wakes sleepers on damage or approach and walks dormant patrols. Parked records are kept untouched. */
function updateDormant(run:StripRun): void {
  const game = run.game, player = game.player;
  run.dormant = run.dormant.filter(record => {
    const enemy = game.enemies.find(enemy => enemy.id === record.id);
    if (!enemy) return run.parked.some(enemy => enemy.id === record.id);
    const ambush = record.role === 'ambush';
    const reach = ambush ? AMBUSH_REACH : record.role === 'sleeper' ? SLEEPER_SIGHT : PATROL_SIGHT;
    if (enemy.hp < enemy.maxHp || (distance(enemy,player) <= reach && (ambush || lineOfSight(enemy,player,game.walls)))) {
      enemy.stun = 0;
      if (ambush) { enemy.phase = 'reveal'; enemy.timer = MIN_REVEAL; }
      return false;
    }
    if (record.role === 'patrol') {
      const x = enemy.x, step = PATROL_SPEED*DT;
      move(enemy,record.dir*step,0,ENEMIES[enemy.kind].radius,game.walls,game.arena);
      // Only an outward heading turns at a bound, so a patrol spawned outside it does not jitter.
      if (Math.abs(enemy.x-x) < step/2 || (record.dir < 0 ? enemy.x < PATROL_MIN_X : enemy.x > PATROL_MAX_X)) record.dir = record.dir > 0 ? -1 : 1;
      enemy.angle = record.dir > 0 ? 0 : Math.PI;
      enemy.vx = record.dir*PATROL_SPEED;
    }
    return true;
  });
}

/** Monotonic waterline. Drains gross health only, never below 1: adaptation measures enemy pressure. */
function advanceTide(run:StripRun): void {
  const game = run.game, player = game.player;
  run.furthestY = Math.min(run.furthestY,player.y);
  if (game.time >= TIDE_DELAY) run.tideY = Math.max(run.furthestY+TIDE_LEAD,run.tideY-TIDE_SPEED*DT,TIDE_FLOOR);
  if (player.y <= run.tideY || player.dodgeTime > 0 || game.cheats.invulnerable) return;
  const drain = Math.min(TIDE_DPS*DT,player.hp-1);
  if (drain > 0) { player.hp -= drain; game.grossDamage += drain; }
}

/** Records the open window, which covers chunk `windowsClosed`. */
function logWindow(run:StripRun, died:boolean): void {
  const game = run.game, {plan,landmark} = run.chunks[run.windowsClosed];
  run.windows.push({index:run.windowsClosed,weapon:game.player.build!.weapon,landmark:!!landmark,target:plan.target,predicted:plan.predictedLoss,
    observed:game.live.damageTaken/Math.max(1,game.entryHp),entryHp:game.entryHp,ticks:game.tick-(run.windows.at(-1)?.endTick ?? 0),
    endTick:game.tick,died,features:[...plan.features ?? []]});
}

/** One forward window per 448 px north of the start; each pays out once. */
function closeWindows(run:StripRun): void {
  const game = run.game;
  while (game.player.y <= ENTRY.y-HEIGHT*(run.windowsClosed+1) && run.chunks[run.windowsClosed]) {
    const {plan,landmark} = run.chunks[run.windowsClosed];
    logWindow(run,false);
    if (!landmark) foldOutcome(game,plan,game.live.damageTaken/Math.max(1,game.entryHp));
    const {previousDodge} = game.live;
    game.live = {...createLiveStats(),previousDodge};
    game.entryHp = game.player.hp;
    run.windowsClosed++;
  }
}

/** One offering per shrine, taken by pressing interact beside its pedestal. */
function takeOffering(run:StripRun): void {
  const game = run.game, chunk = run.chunks[chunkIndexAt(game.player.y)];
  if (chunk?.landmark !== 'shrine' || chunk.used) return;
  const index = SHRINE_POINTS.findIndex(point => distance(toWorld(chunk.index,point),game.player) < SHRINE_REACH);
  if (index < 0) return;
  const name = applyReward(game,chunk.offers![index]);
  if (name === null) return;
  chunk.used = true;
  game.message = name+' received.';
}

/** One fixed step of the strip. Commits are the controller's job, between steps. */
export function stepStrip(run:StripRun, input:Input): void {
  const game = run.game;
  if (run.finished) { game.events = []; return; }
  // Pause is a one-shot command here: neither pausing nor resuming advances combat before controls are sampled.
  if (input.pause) {
    game.events = [];
    if (game.status !== 'dead') game.paused = !game.paused;
    return;
  }
  if (game.status === 'playing') reconcile(run);
  const interact = !!input.interact && !game.inputLatch.interact;
  if (!stepActors(game,input)) return;
  if (game.player.x < 376) run.sideTicks.west++;
  else if (game.player.x > 424) run.sideTicks.east++;
  if (game.player.hp <= 0) {
    game.status = 'dead';
    logDeath(game);
    if (run.chunks[run.windowsClosed]) logWindow(run,true);
    game.message = 'The tide takes you. '+game.kills+' kills.';
    return;
  }
  reconcile(run);
  updateDormant(run);
  if (run.options.tide) advanceTide(run);
  if (interact) takeOffering(run);
  closeWindows(run);
  advanceEncounter(run);
  if (run.chunks.length < STRIP_CHUNKS) return;
  const bell = run.chunks[BELL_CHUNK].landmark === 'bell';
  if (bell ? game.boss && game.boss.hp <= 0 : distance(game.player,toWorld(BELL_CHUNK,EXIT)) <= FINISH_REACH) {
    run.finished = true;
    game.message = bell ? 'The bell falls.' : 'You reached the north marker.';
  }
}

export function stripHash(run:StripRun): string {
  // windows are derived from the hashed state; leaving them out keeps stored replays valid.
  const {game,windows,...rest} = run;
  return hashValue({combat:stateHash(game),...rest});
}
