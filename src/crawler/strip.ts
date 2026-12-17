import { coordinatedReserve, rangePriority } from './coordinatedReserve.ts';
import type { PilotRequest } from './shieldPilotHooks.ts';
import { shieldPilotHooks } from './shieldPilotHooks.ts';
import { ENTRY, EXIT, HEIGHT, WIDTH, drawModOffer } from './planner.ts';
import type { WeaponMod } from './mods.ts';
import { syncPlayerRelicRoom } from './playerRelics.ts';
import { captureRoomRelicActors, stepRoomRelics, interactRoomRelic } from './roomRelics.ts';
import type { RoomRelicState } from './roomRelics.ts';
import { FORGE_FORMS, FORGE_TUNES, RELICS, offerRelics, validForge } from './relicCatalog.ts';
import { SIMPLE_RELICS, offerSimpleRelics } from './relicCatalog.ts';
import type { RelicId, SimpleRelicId } from './relicCatalog.ts';
import { claimSimpleRelic, healAfterSimpleClear } from './simpleRelics.ts';
import { enterForgeEncounter } from './forgeEffects.ts';
import { FORGE_DEPTH, forgeRank, installForgePicks } from './forgePath.ts';
import { modLabel } from './mods.ts';
import type { Point, Rect, RoomPlan, Spawn } from './planner.ts';
import { createGame, foldOutcome, hashValue, logDeath, spawnEnemy, stateHash, stepActors, applyReward, SHRINE_POINTS, DT, PLAYER_RADIUS } from './simulation.ts';
import type { Enemy, Game, Input, ReinforcementMove } from './simulation.ts';
import { emit } from './combat.ts';
import { AFFIXES, ENEMIES, WEAPONS } from './content.ts';
import type { Reward, Weapon } from './content.ts';
import { procession, type Encounter } from './bossFootwork.ts';
import { bossVariantAt, spawnBoss } from './bosses.ts';
import { bossFor, MIN_REVEAL, stripFightDepth, STRIP_SETTINGS } from './difficulty.ts';
import { createLiveStats, updateFit } from './profile.ts';
import { collides, distance, lineOfSight, move } from './geometry.ts';
import type { ArenaGeometry } from './geometry.ts';
import type { StripMemory } from './stripMemory.ts';
import { upgradedBuild } from './meta.ts';
import type { Upgrade } from './meta.ts';
import type { Director } from './studyOrder.ts';
import { stepTraps } from './traps.ts';
import type { RoomCombat } from './sessionLog.ts';
import { dominanceBudget, dominantRoom, expandDominanceRoom, nextDominanceStreak } from './dominance.ts';
import type { DominanceBoost } from './dominance.ts';
import { stageSingleReinforcement, singleWaveReady, squadBudget } from './singleReinforcement.ts';
import { planSquad, squadPadGeometry } from './squadPlanner.ts';
import type { SquadRoles } from './squadPlanner.ts';
import { startDecisionTrace, traceScreen, traceAuxPhases, traceBirth, traceDecision, traceLateEvidence, traceQualification, traceReadyOpportunity, traceRoom, traceRoomClear, traceSquadSearch, traceTimingReady, traceVeto } from './decisionTrace.ts';
import { canDeploySluice, createSluiceTender } from './sluiceTender.ts';
import { createChainFerry } from './chainFerry.ts';
import { createWickkeeper } from './wickkeeper.ts';
import { createSiltMason } from './siltMason.ts';
import type { FormationChoice, FormationSpace } from './reinforcementFormations.ts';
import { assertTrialSeed } from './trialVersion.ts';
import { pacedTier, pacedBias } from './pressurePacing.ts';
import type { RoomPacing } from './pressurePacing.ts';
import { readReinforcementPressure } from './reinforcementAwareness.ts';
import { decideReinforcement, detectReinforcement, RESEARCH_PRESSURE_DELAY, RESEARCH_REINFORCEMENT_TELL, recentRange, sampleReinforcement } from './researchReinforcement.ts';
import type { PairedResearchArm, ResearchReinforcementRecord, ResearchReinforcementState } from './researchReinforcement.ts';
import { createCloseControl, observeCloseControl } from './closeControl.ts';
import { beginAttackEvidence, liveAttackEvidence, readAttackEvidence } from './attackEvidence.ts';
import { beginFirstKillObservation, readFirstKillObservation } from './firstKillObservation.ts';
import { continuePairedReward, enterPairedReward, pairedLimit, recordPairedFight, resolvePairedReward } from './pairedRewards.ts';
import type { PairedRewardOptions, PairedRewardState } from './pairedRewards.ts';

export const STRIP_CHUNKS = 24;
const WALL = 24, GAP = { left:352, right:448 };
/** Open gate dimensions, also used by the strip layout validator. */
export { WALL as STRIP_WALL, GAP as STRIP_GATE_GAP };
const ENCOUNTER_CAP = 9, ENTRY_SAFE = 142, PAD_SAFE = 180, FINISH_REACH = 24;
/** Strip bosses carry 2.5x hp, and more against fast weapons so a reed stream cannot melt them. */
function bossHpScale(weapon?:Weapon):number {
  const def = weapon ? WEAPONS[weapon] : undefined;
  return 2.5*Math.max(1,def ? def.damage*def.spread.length/def.cooldown/45 : 1);
}
const SLEEP_STUN = 1e6, ROLES = ['patrol','sleeper','ambush'] as const;
const SLEEPER_SIGHT = 170, PATROL_SIGHT = 220, AMBUSH_REACH = 96, PATROL_SPEED = 50, PATROL_MIN_X = 96, PATROL_MAX_X = 704;
export const SHRINE_CHUNK = 12, BELL_CHUNK = STRIP_CHUNKS-1, SHRINE_REACH = 60, BELL_ORIGIN = {x:400,y:132};
export const TIDE_DELAY = 4, TIDE_SPEED = 40, TIDE_LEAD = 192, TIDE_DPS = 12;
/** South face of the bell chamber's jamb: water never enters the chamber. */
export const TIDE_FLOOR = HEIGHT*(2-STRIP_CHUNKS)+WALL;

export interface StripOptions { tide:boolean; /** Modern free play has canals, not a pursuing tide. */ dryRun?:true; living:boolean; memory:StripMemory|null; weapon?:Weapon; gated?:boolean;
  upgrades?:Record<Upgrade,number>; entrance?:Point; director?:Director; experiment?:true; /** Human play: open a weapon-mod pop-up at each shrine. Bots and tests leave it off. */ mods?:true;
  /** Opt-in live playtest for reduced opening pressure after a hard room. */ peakRelief?:true;
  /** Free-play adaptive search uses counter outcomes from the current run. */ counterLearning?:true;
  /** Free play: add a maneuvering court to standard fight rooms. */ roomier?:true;
  /** New single physical Hook Disk; study and legacy playback keep the original kit. */ hookDisk?:true;
  /** New combat reads in free play only. */ combatPacing?:true; keeperNavigation?:true; keeperToll?:true; keeperAreas?:true; keeperEscape?:true; keeperPace?:true; keeperReposition?:true; keeperPolicy?:true; reserveCoordination?:true; reservePriority?:true; priorityTrial?:true; coordinatedTrial?:true; warningCleanup?:true; /** Separate shrine powers and weapon forge in free play. */ relics?:true; /** Simple rewards and progressive Forge in newer free play. */ simpleKit?:true; evolvedForge?:true; pairedResearch?:PairedResearchArm; firstKillObservation?:true; attackEvidence?:true; decisionTrace?:true; /** Current two-timescale director, opt-in for replay safety. */ liveReinforcement?:true; closeControlEvidence?:true; tacticControlEvidence?:true; reinforcementMoves?:true; reinforcementFormations?:true; reinforcementFallbacks?:true; dominanceBudget?:true; singleReinforcement?:true; tacticalSquads?:true; specialistSquads?:true; teammateCover?:true; plantedScreen?:true; nativeRoles?:true; rosterSafety?:true; executionPlan?:true; pressurePacing?:true; descentTrial?:true; birthBinding?:true; art14?:true; practiceBoss?:Encounter }
export interface StripOptions { hunterFirst?:true; rulesOnly?:true; matchedRewards?:PairedRewardOptions; devTripletPlanner?:'hill'|'walk'|'depth' }
export interface WindowLog { index:number; weapon:Weapon; landmark:boolean; target:number; predicted:number;
  observed:number; entryHp:number; hpAfter?:number; ticks:number; endTick:number; died:boolean; features:number[];
  predictionError?:number; healingTotal?:number; triggerTotal?:number; combat?:RoomCombat }
export const LEGACY_OPTIONS:StripOptions = {tide:false,living:false,memory:null};
export const tideEnabled=(options:StripOptions):boolean=>options.tide&&!options.dryRun;
export interface Dormant { id:number; role:'patrol'|'sleeper'|'ambush'; dir:1|-1 }

export interface StripChunk { index:number; plan:RoomPlan; entered:boolean; encounterTicks:number; cursors:number[]; activated:boolean[]; top?:number;
  dominanceBoost?:DominanceBoost;
  dominanceBefore?:number;
  squadUnspent?:number;
  dominanceClear?:{qualified:boolean;streakAfter:number};
  landmark?:'shrine'|'bell'; offers?:[Reward,Reward,Reward]; used?:boolean; gateOpen?:boolean; modTaken?:true; trapTicks?:number[]; relicOffers?:RelicId[]; relicTaken?:RelicId; relics?:RoomRelicState; simpleOffers?:SimpleRelicId[]; simpleTaken?:SimpleRelicId }
export interface StripRun {
  game:Game;
  /** Live strip: a weapon-mod offer is open; the sim waits for `Input.pick`. */
  modChoice?:{index:number;choices:WeaponMod[]};
  forgeChoice?:{index:number;weapon:Weapon};
  pairedRewards?:PairedRewardState;
  chunks:StripChunk[];        // contiguous retained range, indexed by chunk.index
  parked:Enemy[];             // same array as game.parked: mutate in place
  furthestChunk:number;
  windowsClosed:number;
  windows:WindowLog[];        // derived data, one row per closed window
  finished:boolean;
  options:StripOptions;
  tideY:number;
  /** Live gated tide state is absent from legacy and experiment replays. */
  tideContact?:number;
  tideStart?:number;
  notice?:{text:string;until:number};
  furthestY:number;
  sideTicks:{west:number;east:number};
  dormant:Dormant[];
  researchReinforcement?:ResearchReinforcementState;
  dominanceStreak?:number;
  pacing?:Record<number,RoomPacing>;
  /** Present only for runs leaving the descent. The gate closes behind the player. */
  descentOpen?:boolean;
}
export interface StripCommit { index:number; key:string; plan:RoomPlan; landmark?:'shrine'|'bell'; offers?:[Reward,Reward,Reward] }

/** Chunk 0 is southmost. A seam's exact y belongs to the chunk north of it. */
export function chunkIndexAt(worldY:number,endless=false,chunks?:readonly StripChunk[]): number {
  if (chunks?.some(chunk => chunk.top !== undefined)) {
    const first=chunks[0], last=chunks.at(-1)!;
    const found=chunks.find(chunk => roomTop(chunk)<worldY && worldY<=roomTop(chunk)+roomHeight(chunk));
    const index=found?.index ?? (worldY>roomTop(first)+roomHeight(first) ?
      first.index+Math.floor((roomTop(first)+roomHeight(first)-worldY)/HEIGHT) :
      last.index+1+Math.floor((roomTop(last)-worldY)/HEIGHT));
    return Math.max(0,Math.min(endless === true ? Infinity : STRIP_CHUNKS-1,index));
  }
  return Math.max(0,Math.min(endless === true ? Infinity : STRIP_CHUNKS-1,Math.floor((HEIGHT-worldY)/HEIGHT)));
}

export function toWorld(index:number, point:Point): Point { return {x:point.x,y:point.y-HEIGHT*index}; }
export const roomHeight = (chunk:{plan:{h?:number}}):number => chunk.plan.h ?? HEIGHT;
export const roomTop = (chunk:{index:number;top?:number}):number => chunk.top ?? -HEIGHT*chunk.index;
export const roomPoint = (chunk:{index:number;top?:number},point:Point):Point => ({x:point.x,y:point.y+roomTop(chunk)});

/** Looks up an absolute room index in the retained contiguous range. */
export function chunkAt(run:StripRun, index:number):StripChunk|undefined {
  return run.chunks[index-(run.chunks[0]?.index ?? 0)];
}

/** The next absolute index, independent of how much cleared history is retained. */
export function nextChunkIndex(run:StripRun):number { return (run.chunks.at(-1)?.index ?? -1)+1; }

/** Last demanded successor, with the legacy finite experiment cap. */
export function stripLookahead(run:StripRun):number {
  return run.options.gated ? run.furthestChunk+2 : Math.min(STRIP_CHUNKS-1,run.furthestChunk+2);
}

/** R1 north gate slab, shared by strip collision and drawing. */
export function stripGate(index:number,top=-HEIGHT*index): Rect {
  return {x:GAP.left,y:top-WALL,w:GAP.right-GAP.left,h:WALL*2};
}

/** Chunks form a contiguous retained range. Plans are read, never offset in place. */
export function buildStripArena(chunks:readonly StripChunk[], endless=false, descentOpen?:boolean): ArenaGeometry {
  const retained=chunks[0]?.index ?? 0, first=retained===0 && descentOpen!==undefined ? -1 : retained, last=chunks.at(-1)?.index ?? 0;
  const top = chunks.length ? roomTop(chunks.at(-1)!) : -HEIGHT*last;
  const bottom = first === -1 ? HEIGHT*2 : chunks.length ? roomTop(chunks[0])+roomHeight(chunks[0]) : HEIGHT;
  const height = bottom-top, complete = !endless && last === STRIP_CHUNKS-1;
  const perimeter:Rect[] = [
    {x:-40,y:top-40,w:40+WALL,h:height+80},{x:WIDTH-WALL,y:top-40,w:40+WALL,h:height+80},
    {x:-40,y:bottom-WALL,w:WIDTH+80,h:WALL+40},
    // End wall, or a temporary cap just outside the committed prefix.
    complete ? {x:-40,y:top-40,w:WIDTH+80,h:WALL+40} : {x:-40,y:top-64,w:WIDTH+80,h:64},
  ];
  if (first === -1) {
    perimeter.push({x:0,y:HEIGHT-WALL,w:GAP.left,h:WALL*2},{x:GAP.right,y:HEIGHT-WALL,w:WIDTH-GAP.right,h:WALL*2});
    if (!descentOpen) perimeter.push(stripGate(-1));
  }
  for (const chunk of chunks) {
    const index=chunk.index;
    if (!endless && index >= STRIP_CHUNKS-1) continue;
    const y = roomTop(chunk)-WALL;
    perimeter.push({x:0,y,w:GAP.left,h:WALL*2},{x:GAP.right,y,w:WIDTH-GAP.right,h:WALL*2});
    if (chunk.gateOpen === false) perimeter.push(stripGate(index,roomTop(chunk)));
  }
  const cover = chunks.flatMap(chunk => chunk.plan.walls.map(wall => ({...wall,...roomPoint(chunk,wall)})));
  return {perimeter,solids:[...perimeter,...cover],bounds:{x:0,y:top,w:WIDTH,h:height},
    ...(chunks.some(chunk => chunk.top !== undefined) ? {rooms:chunks.map(chunk => ({top:roomTop(chunk),h:roomHeight(chunk)}))} : {})};
}

export function commitChunk(run:StripRun, commit:StripCommit): void {
  if (commit.index !== nextChunkIndex(run) || (!run.options.gated && commit.index >= STRIP_CHUNKS)) throw new Error('Chunk '+commit.index+' is not the next uncommitted chunk');
  const {landmark,offers} = commit;
  const previous=run.chunks.at(-1), top=(previous ? roomTop(previous) : HEIGHT)-(commit.plan.h ?? HEIGHT);
  const plan=structuredClone(commit.plan);
  if (run.options.dryRun && plan.quirk==='lowTide') delete plan.quirk;
  run.chunks.push({index:commit.index,plan,entered:false,encounterTicks:0,cursors:[],activated:[],
    ...(top !== -HEIGHT*commit.index ? {top} : {}),
    ...(run.options.gated ? {gateOpen:landmark === 'shrine'} : {}),
    ...(landmark ? {landmark} : {}),...(offers ? {offers:structuredClone(offers)} : {})});
  run.game.arena = buildStripArena(run.chunks,!!run.options.gated,run.descentOpen);
  run.game.walls = run.game.arena.solids;
}

export function createStrip(seed:number, initial:readonly StripCommit[], options:StripOptions=LEGACY_OPTIONS, legacyCombat=false, renewedCombat=true, choreographedCombat=renewedCombat, adaptiveBossCombat=choreographedCombat, coordinatedCombat=adaptiveBossCombat): StripRun {
  if(options.descentTrial)assertTrialSeed(seed);
  if (!initial.length) throw new Error('A strip needs chunk 0');
  const game = createGame(seed), parked:Enemy[] = [];
  if (options.memory?.profile) game.profile = structuredClone(options.memory.profile);
  game.player.build = upgradedBuild(options.weapon ?? 'echo',options.upgrades);
  game.player.hp = game.player.maxHp = game.entryHp = game.player.build.maxHp;
  if (options.upgrades) game.carry = {upgrades:structuredClone(options.upgrades),profile:null,death:null};
  if (options.gated && !options.experiment) { game.rushOn = true; game.liveKit = true; }
  if(options.rosterSafety&&game.liveKit&&(!options.pairedResearch||options.descentTrial))game.rosterRooms={};
  if(game.liveKit&&options.keeperNavigation)game.keeperNavigation=true;
  if(game.liveKit&&options.keeperToll&&(!options.pairedResearch||options.descentTrial))game.keeperToll=true;
  if(game.keeperToll&&options.keeperAreas)game.keeperAreas=true;
  if(game.keeperAreas&&options.keeperEscape)game.keeperEscape=true;
  if(game.keeperEscape&&options.keeperPace)game.keeperPace=true;
  if(game.keeperPace&&options.descentTrial&&options.keeperReposition)game.keeperReposition=true;
  if(game.keeperReposition&&options.keeperPolicy)game.keeperPolicy=true;
  if (game.liveKit && !legacyCombat) game.tacticalKit = true;
  if (game.tacticalKit && renewedCombat) {
    game.renewedKit = true;
    if (choreographedCombat) game.choreographedKit = true;
    if (adaptiveBossCombat) game.adaptiveBossKit = true;
    if (coordinatedCombat) game.coordinatedKit = true;
    if (options.hookDisk && options.mods && choreographedCombat) game.hookDiskKit = true;
    if (options.combatPacing && options.mods && choreographedCombat) game.combatPacingKit = true;
    if (options.warningCleanup && options.mods && choreographedCombat) game.warningCleanup = true;
    if (options.relics && options.mods && choreographedCombat) {
    game.relicKit = true;
    if(options.simpleKit&&!options.experiment) game.simpleKit = true;
  }
    game.player.build.renewed = true;
  }
  Object.assign(game,{room:'combat',boss:null,plan:null,doorOpen:false,parked,
    message:options.gated ? 'Clear every wave to open the north gate.' : 'Head north. You may pass enemies by.'});
  const entrance = options.entrance ?? ENTRY;
  Object.assign(game.player,entrance,{invulnerable:0.8});
  const run:StripRun = {game,chunks:[],parked,furthestChunk:0,windowsClosed:0,windows:[],finished:false,
    options,tideY:entrance.y+TIDE_LEAD,furthestY:entrance.y,sideTicks:{west:0,east:0},dormant:[],
    ...(options.entrance ? {descentOpen:true} : {}),
    ...(options.matchedRewards&&options.pairedResearch&&options.gated&&!options.experiment?{pairedRewards:{entries:[],fights:[],ordinaryClears:0}}:{}),
    ...(options.pressurePacing&&options.executionPlan&&options.gated&&(!options.pairedResearch||options.descentTrial)&&!options.experiment?{pacing:{}}:{}),
    ...(options.dominanceBudget&&(!options.decisionTrace||options.descentTrial)&&options.gated&&!options.experiment&&options.pairedResearch!=='depth'?{dominanceStreak:0}:{}),
    ...(options.gated && (options.pairedResearch||options.liveReinforcement) ? {researchReinforcement:{samples:[],records:[],
      ...(options.liveReinforcement?{flex:true as const,windows:new Map() }:{})}} : {}),
    ...(options.gated && !options.experiment && !options.dryRun ? {tideY:entrance.y+STRIP_SETTINGS.tide.lead,
      tideStart:entrance.y+STRIP_SETTINGS.tide.lead,tideContact:0} : {})};
  if(options.decisionTrace&&options.pairedResearch&&options.gated&&!options.experiment)startDecisionTrace(game,options.pairedResearch);
  for (const commit of initial) commitChunk(run,commit);
  advanceEncounter(run);
  openGates(run);
  return run;
}

/** Enemies two or more chunks from the player sleep, by actual position. */
function reconcile(run:StripRun): void {
  const game = run.game, here = chunkIndexAt(game.player.y,!!run.options.gated,run.chunks);
  const near = (enemy:Enemy) => Math.abs(chunkIndexAt(enemy.y,!!run.options.gated,run.chunks)-here) <= 1;
  const waking = run.parked.filter(near), sleeping = game.enemies.filter(enemy => !near(enemy));
  if (!waking.length && !sleeping.length) return;
  // updateAura recreates a waking acolyte's zone.
  game.zones = game.zones.filter(zone => zone.kind !== 'aura' || !sleeping.some(enemy => enemy.kind === 'acolyte' && enemy.scratch === zone.id));
  game.enemies = [...game.enemies.filter(near),...waking].sort((a,b) => a.id-b.id);
  run.parked.splice(0,run.parked.length,...run.parked.filter(enemy => !near(enemy)),...sleeping);
}

function placement(run:StripRun, spawn:Spawn, pad:Point, range:number, flooded=false): boolean {
  if (!flooded && tideEnabled(run.options) && pad.y > run.tideY) return false;
  const game = run.game, radius = ENEMIES[spawn.kind].radius;
  return distance(pad,game.player) >= range && !collides(pad,radius,game.walls,game.arena) &&
    [...game.enemies,...game.parked ?? []].every(enemy => enemy.hp <= 0 || distance(enemy,pad) >= ENEMIES[enemy.kind].radius+radius+2);
}

function activeBodyCap(run:StripRun,chunk:StripChunk):number {
  const {game}=run,home=chunk.index,prior=run.windows.at(-1);
  const relief=game.coordinatedKit && run.options.peakRelief && !chunk.landmark && chunk.encounterTicks*DT<5 &&
    prior?.index===home-1 && !prior.landmark && !prior.died && prior.observed>0.18;
  return (game.tacticalKit ? STRIP_SETTINGS.tactical.bodies[Math.min(2,stripFightDepth(home)-1)] : ENCOUNTER_CAP)-(relief?1:0);
}

const singleReinforcement=(run:StripRun,chunk:StripChunk)=>!!(run.options.singleReinforcement&&run.options.gated&&
  !run.options.experiment&&!chunk.landmark&&(run.options.decisionTrace||run.options.pairedResearch!=='depth')&&run.options.liveReinforcement);

function waveBodyCount(run:StripRun,chunk:StripChunk,index:number):number {
  return run.researchReinforcement?.windows?.get(chunk.index)?.get(index)?.formationSpawns?.length??chunk.plan.waves[index].spawns.length;
}

// Sample the space between nearby staging pads. Every sample must still pass
// the ordinary placement, approach, exit and live admission checks.
export function reserveApproachPads(pads:Point[]):Point[]{
  const result=pads.slice();
  for(const [i,a] of pads.entries())for(const b of pads.slice(i+1)){
    if(distance(a,b)>230)continue;
    const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    if(result.every(p=>distance(p,mid)>=45))result.push(mid);
    if(result.length>=pads.length+16)return result;
  }
  return result;
}

function formationPads(run:StripRun,chunk:StripChunk,pads:readonly Point[],squad:readonly Spawn[],formation?:FormationChoice, accepts?:(points:readonly Point[])=>boolean,requiredSlots:readonly number[]=[],preferApproach=false):Point[]|undefined {
  if(squad.length>activeBodyCap(run,chunk)-livingIn(run,chunk.index)().length)return;
  const gateSafe=pads.filter(p=>p.y>=roomTop(chunk)+42&&p.y<=roomTop(chunk)+roomHeight(chunk)-42);
  const available=squad.map(spawn=>gateSafe.filter(p=>placement(run,spawn,p,PAD_SAFE)));
  if(available.some(list=>list.length===0))return;
  const screen=formation?.kind==='shield-screen'?formation:undefined;
  const roles=screen?[screen.guardSlot,screen.allySlot]:requiredSlots;
  if(requiredSlots.length>=2&&(preferApproach||shieldPilotHooks.get(run.game)?.reserveCoordinationV7)){
    for(const i of requiredSlots){
      const band=squad[i].kind==='barbel'?190:i===roles[0]?210:240;
      const gap=(p:Point)=>Math.abs(distance(p,run.game.player)-band);
      available[i].sort((a,b)=>gap(a)-gap(b));
    }
  }
  const order=[...roles,...[...squad.keys()].filter(i=>!roles.includes(i)).sort((a,b)=>available[a].length-available[b].length)];
  const chosen:(Point|undefined)[]=Array(squad.length).fill(undefined);
  let explored=0;
  const seek=(depth:number):boolean=>{
    // Reject a bad role geometry before enumerating unrelated filler pads.
    if(accepts&&depth===(requiredSlots.length||order.length)&&!accepts(chosen as Point[]))return false;
    if(depth===order.length)return true;
    const slot=order[depth],radius=ENEMIES[squad[slot].kind].radius;
    for(const pad of available[slot]) {
      if(++explored>384)return false;
      if(chosen.some((p,i)=>p&&distance(pad,p)<radius+ENEMIES[squad[i].kind].radius+12))continue;
      if(slot===screen?.allySlot) {
        const front=chosen[screen.guardSlot]!;
        if(distance(pad,front)>145||!lineOfSight(pad,front,run.game.walls,run.game.zones))continue;
      }
      chosen[slot]=pad;
      if(seek(depth+1))return true;
      chosen[slot]=undefined;
    }
    return false;
  };
  return seek(0)?chosen as Point[]:undefined;
}

function formationSpace(run:StripRun,chunk:StripChunk,index:number):FormationSpace {
  const pads=chunk.plan.waves[index].altPads.map(p=>roomPoint(chunk,p));
  return {maxBodies:Math.max(0,activeBodyCap(run,chunk)-livingIn(run,chunk.index)().length),
    canPlace:(squad,formation)=>!!formationPads(run,chunk,pads,squad,formation)};
}

type WaveSquad = NonNullable<ResearchReinforcementRecord['squad']>;

// Prefer an existing legal placement that survives ordinary movement during the tell.
// The forecast ranks pads; the live scheduler still decides whether they are safe.
function placementPreference(run:StripRun,request:PilotRequest){
  const {game}=run,{vx,vy}=game.player,chunk=chunkAt(run,request.room);
  if(!chunk||!Number.isFinite(vx)||!Number.isFinite(vy)||Math.hypot(vx,vy)<1)return undefined;
  const samples:Point[]=[];
  const position={...request.player};
  for(let i=0;i<2;i++){
    const seconds=RESEARCH_REINFORCEMENT_TELL*DT/2;
    move(position,vx*seconds,vy*seconds,PLAYER_RADIUS,game.walls,game.arena);
    samples.push({...position});
  }
  if(distance(request.player,position)<1)return undefined;
  return (spawns:Spawn[],roles:SquadRoles,pads:readonly Point[])=>samples.every(at=>
    // Matches the live reinforcement minimum distance in strip admission.
    pads.every(p=>!p||distance(at,p)>=180)&&squadPadGeometry(roles,pads,at)&&
    squadViable({...run,game:{...game,player:{...game.player,...at}}},chunk,spawns,pads,roles));
}

// Rank an already legal pair by clearance for the actual compact move and its support shot.
// Never precommit the move. Enemies still recheck the live player and obstacles on their turn.
export function readyPair(game:Game,spawns:Spawn[],roles:SquadRoles,pads:readonly Point[]){
  if(roles.partner===undefined)return false;
  const a=pads[roles.lead],b=pads[roles.partner],p=game.player;
  const kind=spawns[roles.lead].kind,other=spawns[roles.partner].kind;
  const d=distance(a,p),dx=(a.x-p.x)/d,dy=(a.y-p.y)/d;
  const side=(b.y-p.y)*dx-(b.x-p.x)*dy>0?-1:1;
  const bait=roles.family==='bait',start=bait?STRIP_SETTINGS.live.barbel.reach:d;
  const at=(out:number,shift:number)=>({x:p.x+dx*(start+out)-dy*shift,y:p.y+dy*(start+out)+dx*shift});
  const end=bait?at(16,side*18):at(-20,side*45);
  if(distance(b,p)>(STRIP_SETTINGS.live.engage[other]??240)-12||!lineOfSight(b,p,game.walls,game.zones))return false;
  for(let i=1;i<=5;i++){
    const pt=at((bait?16:-20)*i/5,side*(bait?18:45)*i/5);
    if(collides(pt,ENEMIES[kind].radius,game.walls,game.arena))return false;
  }
  return lineOfSight(end,p,game.walls,game.zones)&&
    (bait||distance(end,p)<=(STRIP_SETTINGS.live.engage.harrier??240))&&
    squadPadGeometry(roles,pads.map((pad,i)=>i===roles.lead?end:pad),p);
}

export function squadViable(run:StripRun,chunk:StripChunk,spawns:readonly Spawn[],pads:readonly Point[],roles:SquadRoles):boolean {
  const {game}=run,player=game.player;
  const clear=(a:Point,b:Point,r:number)=>{
    const steps=Math.max(1,Math.ceil(distance(a,b)/18));
    for(let i=1;i<=steps;i++) {
      const at={x:a.x+(b.x-a.x)*i/steps,y:a.y+(b.y-a.y)*i/steps};
      if(at.y<roomTop(chunk)+35||at.y>roomTop(chunk)+roomHeight(chunk)-35||collides(at,r,game.walls,game.arena))return false;
    }
    return true;
  };
  const indices=[roles.lead,roles.partner,roles.follow].filter((i):i is number=>i!==undefined);
  if(roles.family==='open-gate')return true;
  const screened=roles.family==='screen'||roles.family==='procession';
  if(screened&&roles.partner!==undefined&&(distance(pads[roles.lead],pads[roles.partner])>145||
    !lineOfSight(pads[roles.lead],pads[roles.partner],game.walls,game.zones)))return false;
  // An escape must be traversable on foot and not run straight toward a starting threat.
  const exits=Array.from({length:12},(_,i)=>{
    const angle=i*Math.PI/6;return {x:player.x+Math.cos(angle)*84,y:player.y+Math.sin(angle)*84};
  });
  if(!exits.some(end=>clear(player,end,PLAYER_RADIUS)&&indices.every(i=>distance(end,pads[i])>=distance(player,pads[i])-44)))return false;
  if(run.options.nativeRoles&&screened&&roles.partner!==undefined){
    const guard=pads[roles.lead],ally=pads[roles.partner],range=distance(player,ally);
    if(!lineOfSight(player,ally,game.walls,game.zones)||range<126)return false;
    // Mirror the native guard's three approach targets. Require a walkable flank
    // whose shot line misses the planted body, not merely an open escape tile.
    const dx=(ally.x-player.x)/range,dy=(ally.y-player.y)/range;
    if(![.58,.45,.72].some(f=>{
      const t=Math.max(78,range*.35,Math.min(range-43,range*f));
      const at={x:player.x+dx*t,y:player.y+dy*t};
      return t<=range-43&&distance(guard,at)<=145&&clear(guard,at,ENEMIES.warden.radius)&&
        exits.some(e=>clear(player,e,PLAYER_RADIUS)&&lineOfSight(e,ally,game.walls,game.zones)&&
          Math.abs((at.x-e.x)*(ally.y-e.y)-(at.y-e.y)*(ally.x-e.x))>(ENEMIES.warden.radius+5)*distance(e,ally));
    }))return false;
  }
  return indices.every(i=>{
    if(screened&&i===roles.lead)return true;
    const start=pads[i],kind=spawns[i].kind,info=ENEMIES[kind];
    const range=distance(start,player), reach=STRIP_SETTINGS.live.engage[kind]??(info.ranged?240:kind==='mudskipper'?200:100);
    if(run.options.nativeRoles&&(roles.family==='crossfire'||roles.family==='bait'||screened)){
      if(info.ranged)return range<=reach&&Math.abs(start.y-player.y)<=STRIP_SETTINGS.live.view&&lineOfSight(start,player,game.walls,game.zones);
      if(kind==='barbel'||kind==='lamprey'){
        const target=kind==='barbel'?STRIP_SETTINGS.live.barbel.reach:100;
        const at={x:player.x+(start.x-player.x)*target/range,y:player.y+(start.y-player.y)*target/range};
        return range-target<=info.speed*1.6&&clear(start,at,info.radius)&&lineOfSight(at,player,game.walls,game.zones);
      }
    }
    if(kind==='siltMortar'||kind==='shellDrake')return range<=reach;
    // For a charge or bait, prove at least a short walk toward reach. For a shooter,
    // prove an actual open perch with at most one short sidestep.
    const direct=(at:Point)=>lineOfSight(at,player,game.walls,game.zones);
    if(range<=reach&&direct(start))return true;
    const dx=(player.x-start.x)/Math.max(1,range),dy=(player.y-start.y)/Math.max(1,range);
    const step=Math.min(info.ranged?98:195,Math.max(46,range-reach+24));
    return [0,-.65,.65].some(turn=>{
      const cos=Math.cos(turn),sin=Math.sin(turn);
      const at={x:start.x+(dx*cos-dy*sin)*step,y:start.y+(dx*sin+dy*cos)*step};
      return clear(start,at,info.radius)&&direct(at)&&distance(at,player)<=reach+(info.ranged?0:28);
    });
  });
}

type Specialist = NonNullable<WaveSquad['specialists']>[number];

/** A specialist replaces one admitted, equal-cost body. No extra enemy or spend. */
export function bindSquadSpecialist(run:StripRun,decision:ResearchReinforcementRecord):Specialist|undefined {
  const s=decision.squad, d=decision.detection, game=run.game;
  if(!s||s.fallback||s.tenderSlot!==undefined||!run.options.specialistSquads||run.options.experiment||
     run.options.pairedResearch==='depth'||decision.arm!=='adaptive'||s.family==='open-gate'||
     d.pressure?.high||game.player.hp<=game.player.maxHp*.25||s.specialists?.length)return;
  const depth=stripFightDepth(decision.chunk), candidates:Specialist[]=[];
  const roles=[s.lead,s.partner,s.follow].filter((i):i is number=>i!==undefined);
  const ids=decision.spawned.map(x=>x.actorId), found=ids.map(id=>game.enemies.find(e=>e.id===id&&e.hp>0));
  const current=d.signals??{}, lane=Math.max(current.static??0,current.sustain??0,current.cover??0,current.bank??0);
  const motion=Math.max(current.far??0,current.strafe??0,current.dodge??0);
  const screened=s.family==='screen'||s.family==='procession';
  for(const slot of [...new Set([...roles,...found.keys()])]){
    const e=found[slot];
    if(!e||e.affix||e.hunter)continue;
    if(depth>=5&&e.kind==='lamprey'&&(s.family==='procession'||s.family==='crossfire'||s.family==='split')&&motion>=.35){
      const execution=createChainFerry(game,e);
      if(execution)candidates.push({kind:'chainFerry',slot,actorId:e.id,execution});
    }
    if(depth>=4&&!screened&&e.kind==='caster'&&roles.includes(slot)&&roles.length>=2&&
      (s.family==='crossfire'||s.family==='bait'||s.family==='split')){
      for(const i of roles){
        const ally=found[i];
        if(i===slot||!ally||ally.affix||ENEMIES[ally.kind].damage<=0)continue;
        const execution=createWickkeeper(game,e,ally.id);
        if(execution){candidates.push({kind:'wickkeeper',slot,actorId:e.id,execution});break;}
      }
    }
    if(depth>=3&&(e.kind==='mudskipper'||e.kind==='barbel')&&lane>=.35&&
      (s.family==='sweep'||s.family==='split'||s.family==='crossfire')){
      const execution=createSiltMason(game,e);
      if(execution)candidates.push({kind:'siltMason',slot,actorId:e.id,execution});
    }
  }
  const history=run.researchReinforcement?.records.slice(-5).flatMap(r=>r===decision?[]:r.squad?.specialists?.map(x=>x.kind)??[])??[];
  const used=(kind:Specialist['kind'])=>history.filter(k=>k===kind).length;
  candidates.sort((a,b)=>used(a.kind)-used(b.kind));
  const pick=candidates[0];
  if(!pick)return;
  const e=found[pick.slot]!;
  if(pick.kind==='chainFerry')e.chainFerry=pick.execution;
  else if(pick.kind==='siltMason')e.siltMason=pick.execution;
  else e.wickkeeper=pick.execution;
  s.specialists=[pick];
  return pick;
}

export function bindSquad(run:StripRun,decision:ResearchReinforcementRecord):void {
  const s=decision.squad;
  if(!s||s.fallback||s.actions)return;
  const game=run.game,actor=(slot?:number)=>slot===undefined?undefined:
    game.enemies.find(e=>e.id===decision.spawned[slot]?.actorId&&e.hp>0);
  const screened=(s.family==='screen'||s.family==='procession')&&s.spawns[s.lead]?.kind==='warden';
  const native=run.options.nativeRoles&&['crossfire','bait','screen'].includes(s.family);
  const specialist=native?undefined:bindSquadSpecialist(run,decision);
  const leadSlot=specialist?.kind==='wickkeeper'?specialist.slot:screened?s.partner:s.lead;
  const lead=actor(leadSlot),guard=screened?actor(s.lead):undefined;
  if(!lead||leadSlot===undefined)return;
  s.actions=[];
  if(guard){
    const shield={allyId:lead.id,since:game.tick,...(native?{nativeRole:true as const}:{})};
    guard.reinforcementScreen=shield;decision.screen={guardId:guard.id,execution:shield};
  }
  const link=(slot:number|undefined,waitForId?:number)=>{
    const e=actor(slot);
    if(slot===undefined||!e)return;
    if(e.sluiceTender){s.tender=e.sluiceTender;return;}
    if(e.chainFerry||e.siltMason||e.wickkeeper){
      if(waitForId!==undefined)e.specialistWait={actorId:waitForId,since:game.tick};
      return;
    }
    const mode=native&&screened?'native':e.kind==='harrier'&&s.family!=='open-gate'?'reangle':e.kind==='barbel'&&s.family==='bait'?'feint':'native';
    const pilot=shieldPilotHooks.get(game);
    const reacquire=native&&(mode==='reangle'&&(run.pacing||pilot?.harrierReacquire)||mode==='feint'&&(run.options.reserveCoordination||pilot?.baitReentry));
    const execution:ReinforcementMove={kind:mode==='feint'?'baitClose':waitForId?'flankFar':'shiftAngle',
      ...(native?{nativeRole:true as const}:{}),...(reacquire?{reacquire:true as const}:{}),
      ...(native&&(run.options.reserveCoordination||pilot?.reserveCoordinationV6)&&['bait','crossfire'].includes(s.family)?{reserveCoordinationV6:true as const,...(run.options.reserveCoordination?{reserveCoordinationV8:true as const}:{})}:{}),
      squad:mode,stage:'pending',since:game.tick,fallbackEnabled:true,...(waitForId===undefined?{}:{waitForId})};
    e.reinforcementMove=execution;
    s.actions!.push({slot,actorId:e.id,execution});
  };
  link(leadSlot);
  if(specialist?.kind==='wickkeeper'){
    const target=[s.lead,s.partner,s.follow].find(i=>actor(i)?.id===specialist.execution.allyId);
    if(target!==undefined){link(target,lead.id);
      for(const slot of [s.lead,s.partner,s.follow])if(slot!==undefined&&slot!==leadSlot&&slot!==target)link(slot,actor(target)?.id);
    }
  } else {
    const second=screened?s.follow:s.partner;
    link(second,native&&s.family==='crossfire'?undefined:lead.id);
    if(!screened&&s.follow!==second)link(s.follow,actor(second)?.id??lead.id);
  }
}

// Both arms use the same actual birth geometry, independent of the director label.
export function bindPlantedScreen(game:Game,actors:Enemy[],record?:ResearchReinforcementRecord):void {
  for(const guard of actors){
    if(guard.kind!=='warden'||guard.hp<=0)continue;
    const ally=actors.find(e=>(e.kind==='caster'||e.kind==='harrier')&&e.hp>0&&guard.homeChunk===e.homeChunk&&
      (!guard.reinforcementScreen||guard.reinforcementScreen.allyId===e.id)&&distance(guard,e)<=145&&
      squadPadGeometry({family:'screen',lead:0,partner:1},[guard,e],game.player)&&lineOfSight(guard,e,game.walls,game.zones));
    if(!ally)continue;
    guard.reinforcementScreen??={allyId:ally.id,since:game.tick};
    guard.reinforcementScreen.plantEnabled=true;
    if(record){
      guard.reinforcementScreen.nativeRole=true;
      record.screen={guardId:guard.id,execution:guard.reinforcementScreen};
    }
    traceScreen(game,guard);
    return;
  }
}

function bindScreen(run:StripRun,decision:ResearchReinforcementRecord):void {
  const f=decision.formation;
  if(f?.kind!=='shield-screen'||decision.formationFallback||decision.screen)return;
  const guardId=decision.spawned[f.guardSlot]?.actorId, allyId=decision.spawned[f.allySlot]?.actorId;
  if(guardId===undefined||allyId===undefined)return;
  const guard=run.game.enemies.find(enemy=>enemy.id===guardId&&enemy.hp>0);
  const ally=run.game.enemies.find(enemy=>enemy.id===allyId&&enemy.hp>0);
  if(!guard||!ally)return;
  const execution={allyId,since:run.game.tick};guard.reinforcementScreen=execution;
  decision.screen={guardId,execution};
}

// A default wave may incidentally supply native partners. Never move, add or replace a birth here.
export function bindTrialPartners(run:StripRun,chunk:StripChunk,record:ResearchReinforcementRecord,spawns:Spawn[]){
  if(run.options.birthBinding){
    if(record.binding)return;
    const game=run.game,tick=game.tick;
    record.binding={tick,status:'evaluated'};
    if(record.spawned.some(b=>b.tick!==tick)){record.binding.status='expired';return;}
    if(!spawns.length||spawns.length!==record.spawned.length||
      new Set(record.spawned.map(b=>b.actorId)).size!==spawns.length||
      record.spawned.some(b=>!game.enemies.some(e=>e.id===b.actorId&&e.kind===b.kind&&e.hp>0&&
        e.homeChunk===chunk.index&&e.x===b.x&&e.y===b.y))){record.binding.status='missing';return;}
    if(record.detection.pressure?.high||game.player.hp<=game.player.maxHp*.25){record.binding.status='pressure';return;}
    const selected=record.squad;
    if(selected&&!selected.fallback&&['screen','bait','crossfire'].includes(selected.family)){
      if(selected.partner===undefined||!squadPadGeometry(selected,record.spawned,game.player)||
         !squadViable(run,chunk,spawns,record.spawned,selected)){record.binding.status='expired';return;}
      bindSquad(run,record);
      record.binding={tick,status:'bound',source:'selected'};
      return;
    }
    record.binding.status='no-match';
  }
  if(!run.options.descentTrial||record.incidental||record.detection.pressure?.high||
    record.squad&&!record.squad.fallback&&record.squad.family!=='open-gate')return;
  const pads=record.spawned.map(({x,y})=>({x,y}));
  for(const [lead,a] of record.spawned.entries())for(const [partner,b] of record.spawned.entries()){
    if(lead===partner||spawns[lead]?.affix||spawns[partner]?.affix)continue;
    const family=a.kind==='warden'&&['caster','harrier'].includes(b.kind)?'screen':
      a.kind==='harrier'&&['caster','lamprey'].includes(b.kind)?'crossfire':
      a.kind==='barbel'&&['harrier','caster','diver','snapjaw'].includes(b.kind)?'bait':undefined;
    if(!family)continue;
    const roles:SquadRoles={family,lead,partner};
    if(!squadPadGeometry(roles,pads,run.game.player)||!squadViable(run,chunk,spawns,pads,roles))continue;
    record.incidental={...roles,spawns,pads,score:0};
    const local={...record,squad:record.incidental};
    bindSquad(run,local);
    if(local.screen)record.screen=local.screen;
    if(run.options.birthBinding)record.binding={tick:run.game.tick,status:'bound',source:'incidental'};
    return;
  }
}

function reservePads(run:StripRun,chunk:StripChunk,pads:Point[],side?:'left'|'right'){
  flankPads(pads,run.game.player.x,side);
  // Spread the second position without conditioning on tactics or species.
  if(run.options.descentTrial&&pads.length>2){
    const key=run.game.seed*37+chunk.index*73;
    pads.unshift(...pads.splice(key%pads.length,1));
    const anchor=pads[0],target=96+(key%220);
    const score=(p:Point)=>Math.abs(distance(anchor,p)-target);
    pads.splice(1,pads.length-1,...pads.slice(1).sort((a,b)=>score(a)-score(b)));
  }
  return pads;
}

function flankPads(pads:Point[],playerX:number,preferredSide?:'left'|'right'):Point[] {
  const flank=(pad:Point)=>((pad.x<ENTRY.x)!==(playerX<ENTRY.x)?1000:0)+Math.abs(pad.x-ENTRY.x);
  const preference=(pad:Point)=>preferredSide===(pad.x<ENTRY.x?'left':'right')?2000:0;
  return pads.sort((a,b)=>preference(b)+flank(b)-preference(a)-flank(a));
}

/** Admits wave `index` from its cursor and returns the first position spawned. */
function admit(run:StripRun, chunk:StripChunk, index:number, research?:ResearchReinforcementRecord): Point|undefined {
  const game = run.game, {plan,index:home} = chunk, wave = plan.waves[index], living = livingIn(run,home);
  // Frozen by stun: enemies.ts returns early, so the reveal and swarm packs wait for the wake-up.
  const dormant = run.options.living && !run.options.gated && index === 0;
  // Reinforcements flank: the outermost pad across from the player first.
  const flanking = run.options.living && wave.trigger !== 'entry';
  const pads = wave.altPads.map(pad => roomPoint(chunk,pad));
  if(flanking)reservePads(run,chunk,pads,research?.preferredSide);
  let next = chunk.cursors[index] ?? 0, first:Point|undefined;
  // Completed admissions are revisited for accounting. Never rebind a past wave.
  if(run.options.birthBinding&&index===1&&next>0&&next>=(research?.formationSpawns??wave.spawns).length)return;
  const cap=activeBodyCap(run,chunk);
  let reserved:Point[]|undefined;
  const atomic=index===1&&singleReinforcement(run,chunk);
  if(research?.formationSpawns&&next===0){
    const s=research.squad;
    const pilot=shieldPilotHooks.get(game),pilotAdmit=pilot?.admit;
    const pressured=()=>detectReinforcement(run.researchReinforcement!,game.tick,game.live,
      {currentHp:game.player.hp,maxHp:game.player.maxHp,entryHp:game.entryHp},undefined,liveAttackEvidence(game,home)).pressure?.high;
    reserved=s?(!run.options.nativeRoles||!['screen','bait','crossfire'].includes(s.family)||
      (squadPadGeometry(s,s.pads,game.player)&&squadViable(run,chunk,s.spawns,s.pads,s)))&&s.pads.every((point,i)=>placement(run,s.spawns[i],point,PAD_SAFE))&&
      (!pilotAdmit||(!pressured()&&pilotAdmit(s,home)))?s.pads:undefined:
      formationPads(run,chunk,pads,research.formationSpawns,research.formation);
    // One same-roster placement retry at admission after the room-wide tell.
    const coordinated=run.options.reserveCoordination&&s&&(s.family==='bait'||s.family==='crossfire');
    if(!reserved&&s&&(coordinated||pilot?.reseat)&&atomic&&game.tick===research.admitAfterTick){
      const high=pressured();
      const replacement=high?undefined:formationPads(run,chunk,coordinated||pilot?.reserveCoordinationV7?reserveApproachPads(pads):pads,s.spawns,undefined,
        chosen=>squadPadGeometry(s,chosen,game.player)&&squadViable(run,chunk,s.spawns,chosen,s),
        [s.lead,s.partner,s.follow].filter((slot):slot is number=>slot!==undefined),!!coordinated);
      reserved=replacement&&(!pilotAdmit||pilotAdmit({...s,pads:replacement},home))?replacement:undefined;
      pilot?.reseat?.({room:home,wave:index,tick:game.tick,family:s.family,original:s.pads,
        outcome:reserved?'reseated':high?'pressure':'no-legal-pads',...(reserved?{replacement:reserved}:{})});
      if(reserved)s.pads=reserved;
    }
    if(!reserved) {
      if(atomic&&(game.tick<research.admitAfterTick+30||!formationPads(run,chunk,pads,wave.spawns))){
        traceVeto(game,home,index,'admission-geometry');
        return;
      }
      // No partial formation leaves the gate dependent on a body that cannot land.
      research.formationFallback=true;research.reason='formation-fallback';research.chosen=research.baseline.slice();
      if(research.coverage)research.coverage='unsafe-landing';
      research.scoreAfter=research.scoreBefore;research.threatAfter=research.threatBefore;
      if(s)s.fallback='stale-placement';
      delete research.formationSpawns;delete research.response;
    }
  }
  const roster=research?.formationSpawns??wave.spawns;
  if(atomic&&next===0){
    reserved??=formationPads(run,chunk,pads,roster);
    if(!reserved){traceVeto(game,home,index,'admission-geometry');return;}
  }
  while (next < roster.length && living().length < cap) {
    const original=roster[next], chosen=research?.chosen[next];
    const spawn=chosen&&chosen!==original.kind ? {...original,kind:chosen} : original, authored=roomPoint(chunk,spawn);
    let position = reserved?.[next]??(wave.trigger === 'entry' && placement(run,spawn,authored,ENTRY_SAFE) ? authored :
      pads.find(pad => placement(run,spawn,pad,PAD_SAFE)));
    // R1 water can overtake a locked room. Pending enemies still need a safe landing.
    if (!position && run.options.gated && tideEnabled(run.options)) position =
      wave.trigger === 'entry' && placement(run,spawn,authored,ENTRY_SAFE,true) ? authored :
        pads.find(pad => placement(run,spawn,pad,PAD_SAFE,true));
    if (!position) break;
    const enemy = spawnEnemy(game,spawn,position,home);
    if(enemy.kind==='mender')game.rosterRooms?.[home]?.admitted.push(enemy.id);
    if(run.options.decisionTrace)traceBirth(game,home,index,enemy,roster,next,research?.formationFallback,research?.chosen);
    if(research?.squad?.tenderSlot===next&&!research.squad.fallback&&canDeploySluice(game,enemy))enemy.sluiceTender=createSluiceTender();
    if(research?.response?.slot===next&&run.options.reinforcementMoves) {
      const execution={kind:research.response.kind,stage:'pending' as const,since:game.tick,
        ...(run.options.reinforcementFallbacks?{fallbackEnabled:true as const}:{})};
      enemy.reinforcementMove=execution;
      research.response.actorId=enemy.id;research.response.execution=execution;
    }
    if(research) {
      research.firstSpawnTick??=game.tick;
      research.lastSpawnTick=game.tick;
      research.spawned.push({tick:game.tick,kind:enemy.kind,x:enemy.x,y:enemy.y,
        ...(run.options.liveReinforcement?{side:enemy.x<ENTRY.x?'left' as const:'right' as const}:{}),
        ...(research.formation||research.squad||run.options.plantedScreen?{actorId:enemy.id}:{})});
    }
    if (run.options.gated && !chunk.landmark) {
      const side = research&&run.options.liveReinforcement ? (position.x<ENTRY.x?'left':'right') :
        (spawn as Spawn & {side?:'left'|'right'}).side ?? wave.side;
      enemy.entry = {side:side === 'left' || side === 'right' ? side : spawn.x < WIDTH/2 ? 'left' : 'right',tick:0};
    }
    if (dormant && enemy.affix !== 'anchored') {
      const role = ROLES[next%3];
      enemy.stun = SLEEP_STUN;
      if (role === 'ambush') enemy.phase = 'submerged';
      run.dormant.push({id:enemy.id,role,dir:next%2 ? -1 : 1});
    }
    first ??= position;
    next++;
  }
  if(run.options.descentTrial&&research&&index===1&&next===roster.length)bindTrialPartners(run,chunk,research,roster);
  if(research?.squad&&!research.incidental&&next===roster.length&&
    (!run.options.birthBinding||!['screen','bait','crossfire'].includes(research.squad.family)))bindSquad(run,research);
  if(research?.formation&&(!run.options.birthBinding||research.binding?.status==='bound'))bindScreen(run,research);
  if(run.options.plantedScreen&&research&&(!run.options.descentTrial||research.screen)&&index===1&&!chunk.landmark&&next===roster.length)
    bindPlantedScreen(game,game.enemies.filter(e=>research.spawned.some(b=>b.actorId===e.id)),run.options.nativeRoles?research:undefined);
  chunk.cursors[index] = next;
  if (first || roster.length === 0) chunk.activated[index] = true;
  return first;
}

function livingIn(run:StripRun, home:number): ()=>Enemy[] {
  return () => [...run.game.enemies,...run.parked].filter(enemy => enemy.hp > 0 && enemy.homeChunk === home);
}

/** Only the player's chunk runs its wave clock. Living strips also pre-place the next entry wave. */
function advanceEncounter(run:StripRun,input?:Input): void {
  if (run.descentOpen) return;
  const game = run.game, chunk = chunkAt(run,chunkIndexAt(game.player.y,!!run.options.gated,run.chunks));
  if (!chunk) return;
  const first = !chunk.entered;
  if(run.options.evolvedForge&&first) enterForgeEncounter(game,chunk.index,chunk.landmark!=='shrine');
  if (first) {
    const plannedBudget=chunk.plan.budget;
    const hasMender=()=>chunk.plan.waves.some(w=>w.spawns.some(s=>s.kind==='mender'));
    if(game.rosterRooms&&!chunk.landmark){
      const depth=stripFightDepth(chunk.index);
      game.rosterRooms[chunk.index]={menderBeat:!!game.simpleKit&&depth>=4&&(depth-4)%3===0,
        planned:hasMender(),staged:false,admitted:[],swarmChildren:0,deniedPacks:0,unsafeTurns:{}};
    }
    chunk.entered = true;
    if(run.pairedRewards){
      if(chunk.landmark==='shrine')
        enterPairedReward(run.pairedRewards,run.options.matchedRewards!,game,chunk.index,isForgeStop(chunk)?'forge':'shrine');
      else if(!chunk.landmark) recordPairedFight(run.pairedRewards,game,chunk.index);
    }
    if(run.options.firstKillObservation&&run.options.pairedResearch&&run.options.gated&&!run.options.experiment&&!chunk.landmark)
      beginFirstKillObservation(game,chunk.index);
    if(run.options.attackEvidence&&run.options.pairedResearch&&run.options.gated&&!run.options.experiment&&!chunk.landmark)
      beginAttackEvidence(game,chunk.index);
    if(run.options.teammateCover&&run.options.gated&&!run.options.experiment&&(run.options.pairedResearch!=='depth'||run.options.descentTrial)){
      if(chunk.landmark)delete game.teammateCover;
      else game.teammateCover={home:chunk.index,warnings:{},coverWarnings:0,handoffs:0};
    }
    if(!chunk.landmark&&run.dominanceStreak!==undefined)chunk.dominanceBefore=run.dominanceStreak;
    if(singleReinforcement(run,chunk)&&game.player.build){
      const base=chunk.plan,streak=run.pacing&&game.player.hp<=.25*game.player.maxHp?0:run.dominanceStreak??0;
      chunk.plan=stageSingleReinforcement(base,game.player.build,streak,activeBodyCap(run,chunk),
        (run.options.decisionTrace||run.options.tacticalSquads)&&chunk.index>=STRIP_SETTINGS.rooms.bossEvery?2:0,
        (run.options.reserveCoordination||shieldPilotHooks.get(game)?.reserveCoordinationV6===true)&&stripFightDepth(chunk.index)>=3);
      if(run.options.tacticalSquads&&dominanceBudget(base.budget,streak)>chunk.plan.budget)chunk.squadUnspent=dominanceBudget(base.budget,streak)-chunk.plan.budget;
      if(run.pacing)run.pacing[chunk.index]={base:base.budget,staged:chunk.plan.budget,tier:streak};
      if(chunk.plan.budget>base.budget)chunk.dominanceBoost={streak,baseBudget:base.budget,budget:chunk.plan.budget,appliedTick:game.tick};
    } else if(!chunk.landmark&&run.dominanceStreak&&game.player.build){
      const base=chunk.plan;
      const stronger=expandDominanceRoom(base,game.player.build.weapon,run.dominanceStreak,chunk.index);
      if(stronger!==base){
        chunk.plan=stronger;
        chunk.dominanceBoost={streak:run.dominanceStreak,baseBudget:base.budget,budget:stronger.budget,appliedTick:game.tick};
      }
    }
    const rosterRoom=game.rosterRooms?.[chunk.index];
    if(rosterRoom)rosterRoom.staged=hasMender();
    if(run.options.decisionTrace&&!chunk.landmark)traceRoom(game,chunk.index,plannedBudget,chunk.plan,activeBodyCap(run,chunk));
    if(game.relicKit && chunk.landmark==='shrine' && !isForgeStop(chunk)) {
      if(game.simpleKit) chunk.simpleOffers=offerSimpleRelics(game.seed,chunk.index,game.player.build?.simpleRelics);
      else chunk.relicOffers=offerRelics(game.seed,chunk.index,game.player.build?.relics);
    }
    if (run.options.gated) {
      const {previousDodge} = game.live;
      game.live = {...createLiveStats(true),previousDodge};
      game.entryHp = game.player.hp;
      game.depth = Math.floor(chunk.index/STRIP_SETTINGS.rooms.bossEvery)+1;
      if (chunk.landmark !== 'bell') game.boss = null;
    }
  } else chunk.encounterTicks++;
  run.furthestChunk = Math.max(run.furthestChunk,chunk.index);
  if (chunk.landmark === 'bell' && !game.boss && (!run.options.gated || chunk.gateOpen === false)) {
    const preview=run.options.art14?(chunk.index===0&&run.options.practiceBoss||procession[(game.depth-1)%procession.length]):undefined;
    const variant = preview ? preview==='sluiceRegent'||preview==='floodSmith'?preview:undefined : game.adaptiveBossKit ? bossVariantAt(game.depth) : undefined;
    game.boss = spawnBoss(preview==='choir'?'choir':preview==='matron'||variant === 'floodSmith' ? 'matron' : run.options.gated ? 'keeper' : bossFor(1),
      run.options.gated ? game.depth : 1,run.options.gated ? bossHpScale(game.player.build?.weapon ?? run.options.weapon) : 1,variant);
    if(preview) {
      game.boss.feet={top:roomTop(chunk),ticks:0,walking:false};
      for(const body of game.boss.bodies)body.y+=roomTop(chunk);
    }
    if (!run.options.gated) game.bossPolicy = 'script';
    Object.assign(game.boss,roomPoint(chunk,BELL_ORIGIN),{aimX:ENTRY.x,aimY:roomPoint(chunk,ENTRY).y});
  }
  const {plan,index:home} = chunk, time = chunk.encounterTicks*DT, living = livingIn(run,home);
  const research=!chunk.landmark ? run.researchReinforcement : undefined;
  if(research) {
    if(run.options.closeControlEvidence&&research.closeControl?.room!==home)research.closeControl=createCloseControl(home,run.options.tacticControlEvidence===true);
    const player=game.player, weapon=player.build&&WEAPONS[player.build.weapon];
    const exposed=!!(research.flex&&input&&!first&&weapon&&game.enemies.some(e=>e.homeChunk===home&&e.hp>0&&!e.entry&&
      e.phase!=='reveal'&&distance(e,player)<=weapon.speed*weapon.life+ENEMIES[e.kind].radius&&lineOfSight(player,e,game.walls,game.zones)));
    sampleReinforcement(research,home,game.tick,game.live,exposed,!!input?.fire||game.events.some(e=>e.type==='shot'&&e.tag==='player'));
    const observed=research.windows?.get(home)?.get(1);
    if(observed?.squad&&!observed.squad.fallback&&!observed.squad.after){
      const firstTell=Math.min(observed.squad.tender?.warnTick??Infinity,
        ...observed.squad.actions?.map(a=>a.execution.windupTick??Infinity)??[],
        ...observed.squad.specialists?.map(a=>(a.kind==='wickkeeper'?a.execution.windupTick:a.execution.warnTick)??Infinity)??[]);
      if(game.tick>=firstTell+195&&game.player.build){
        const after=detectReinforcement(research,game.tick,game.live,{currentHp:player.hp,maxHp:player.maxHp,entryHp:game.entryHp},undefined,liveAttackEvidence(game,home));
        observed.squad.after={fromTick:after.fromTick,toTick:after.toTick,habit:after.habit,signals:after.signals};
      }
    }
  }
  const arm=run.options.pairedResearch??(run.options.liveReinforcement?'adaptive':undefined);
  for (let index=0; index<plan.waves.length; index++) {
    const wave = plan.waves[index];
    const previousDone = index === 0 || (chunk.cursors[index-1] ?? 0) >= waveBodyCount(run,chunk,index-1);
    const livingCost = living().reduce((sum,enemy) => sum+ENEMIES[enemy.kind].cost+(enemy.affix ? AFFIXES[enemy.affix].cost : 0),0);
    const cleared = run.options.gated && !run.options.experiment && wave.trigger === 'cleared';
    const single=index===1&&singleReinforcement(run,chunk);
    const openingCost=single?squadBudget(plan.waves[0].spawns):0;
    const tactical=single&&run.options.tacticalSquads===true&&(!run.options.decisionTrace||arm==='adaptive');
    const space=single?formationSpace(run,chunk,index):undefined;
    const baselineFits=()=>space!.canPlace(wave.spawns);
    const timingEligible=single&&previousDone&&singleWaveReady(time,livingCost,openingCost);
    // Both matched arms need the default roster to fit before either can announce the reserve.
    const matchedGate=run.options.decisionTrace&&timingEligible&&!chunk.activated[index];
    const defaultPads=matchedGate?formationPads(run,chunk,reservePads(run,chunk,wave.altPads.map(p=>roomPoint(chunk,p))),wave.spawns):undefined;
    const matchedFits=matchedGate?!!defaultPads:undefined;
    if(matchedGate)traceTimingReady(game,home,index);
    const geometry=()=>({livingCost,openingCost,bodySlots:space?.maxBodies??0,padCount:wave.altPads.length,
      player:{x:game.player.x,y:game.player.y},defaultFits:matchedFits??(!!space&&baselineFits()),...(defaultPads?{defaultPads}:{})});
    const trigger = wave.trigger === 'entry' || (previousDone && (single ?
      timingEligible&&(matchedFits??(livingCost===0||baselineFits()||
        tactical&&chunk.encounterTicks%15===0&&space!.maxBodies>=Math.ceil(squadBudget(wave.spawns)/3))) :
      cleared ? living().length === 0 : livingCost <= 0.4*plan.budget || (wave.trigger === 'time' && time >= wave.at)));
    let decision=research?.windows ? research.windows.get(home)?.get(index) :
      research?.records.find(r=>r.chunk===home&&r.wave===index);
    const detect=(shared=true)=>{
      const {hp,maxHp}=game.player, {profile,entryHp}=game;
      const prior=shared&&profile.rooms>0?{close:profile.range.close,far:profile.range.far,static:profile.stillFiring,
        sustain:profile.fireShare,cover:profile.coverShare??0,dodge:Math.min(1,profile.dodgesPerMin/65)}:undefined;
      return detectReinforcement(research!,game.tick,game.live,{currentHp:hp,maxHp,entryHp},prior,liveAttackEvidence(game,home));
    };
    const qualify=(atDecision=false)=>{
      if(run.options.decisionTrace&&research&&game.player.build&&index>0&&!chunk.activated[index])
        traceQualification(game,home,index,game.player.build,stripFightDepth(home),
          home>=STRIP_SETTINGS.rooms.bossEvery,()=>detect(false),atDecision);
    };
    qualify();
    const pacing=single?run.pacing?.[home]:undefined;
    const pending=pacing?.reserve;
    if(pending&&!decision&&pending.expiredTick===undefined&&game.tick>=pending.deadline)pending.expiredTick=game.tick;
    if(!chunk.activated[index] && !trigger && !decision) {
      if(timingEligible&&matchedFits===false)traceVeto(game,home,index,'default-geometry',geometry());
      continue;
    }
    if(run.options.decisionTrace&&research&&decision&&arm==='adaptive')traceLateEvidence(game,home,index,()=>detect(false));
    if(research && arm && game.player.build && index>0 &&
      wave.trigger!=='entry' && wave.spawns.length>0 && !chunk.activated[index] && (chunk.cursors[index]??0)===0 && !decision) {
      const earlier=research.windows?.get(home);
      const detection=detect();
      if(single&&livingCost>0&&detection.pressure?.high){
        // One wait per reserve. Expiry cancels adaptation, never brings a wave forward.
        if(pacing&&!pending)pacing.reserve={firstTick:game.tick,deadline:game.tick+195,cost:squadBudget(wave.spawns),initial:detection};
        if(run.options.decisionTrace)traceVeto(game,home,index,'pressure',geometry(),detection.pressure);
        continue;
      }
      const outcome=pending?(detection.pressure?.high?'relief':pending.expiredTick!==undefined?'expired':
        !detection.habit||pending.initial.habit!==detection.habit||pending.cost!==squadBudget(wave.spawns)?'changed':'revalidated'):undefined;
      const fallback=arm==='adaptive'&&(outcome==='changed'||outcome==='expired');
      if(fallback&&livingCost>0&&!baselineFits()){
        pending!.geometryDeferrals=(pending!.geometryDeferrals??0)+1;
        continue;
      }
      const search=run.options.decisionTrace?traceSquadSearch():undefined;
      const pilot=shieldPilotHooks.get(game);
      decision=decideReinforcement(arm,home,plan,index,game.player.build,(fallback||pilot)?{...detection,habit:null,signals:{}}:detection,game.player.x,earlier,!tactical&&run.options.reinforcementMoves===true,
        space??(run.options.reinforcementFormations&&arm==='adaptive'?formationSpace(run,chunk,index):undefined),
        run.options.reinforcementFallbacks===true,single,search?.observeFlex);
      if(search){
        decision.announcedTick=game.tick+(detection.pressure?.high?RESEARCH_PRESSURE_DELAY:0);
        decision.admitAfterTick=decision.announcedTick+RESEARCH_REINFORCEMENT_TELL;
      }
      if(single)decision.budgetSplit={opening:openingCost,reserve:squadBudget(wave.spawns),...(chunk.squadUnspent?{unspent:chunk.squadUnspent}:{})};
      if(fallback){decision.detection=detection;decision.reason='baseline-candidate';decision.coverage='baseline-candidate';}
      const coordinated=run.options.reserveCoordination&&tactical&&arm==='adaptive'&&!detection.pressure?.high;
      if((pilot||coordinated)&&space&&!fallback){
        const original=wave.altPads.map(p=>roomPoint(chunk,p));
        const pads=coordinated||pilot?.reserveCoordinationV7?reserveApproachPads(original):original;
        const request:PilotRequest={room:home,wave:index,tick:game.tick,start:wave.spawns,
          player:{x:game.player.x,y:game.player.y},depth:stripFightDepth(home),maxBodies:space.maxBodies,pads,detection:detect(false),
          place:(spawns,roles,accepts)=>{
            if(coordinated&&game.rosterRooms?.[home]){
              const packs=spawns.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length;
              if(packs&&(packs>1||spawns.length+2>space.maxBodies||living().some(e=>e.kind==='swarmling'||e.affix==='splitting')))return;
            }
            return formationPads(run,chunk,pads,spawns,undefined,
              chosen=>accepts(chosen)&&squadViable(run,chunk,spawns,chosen,roles),
              roles.partner===undefined?[roles.lead]:[roles.lead,roles.partner],!!coordinated);
          }};
        if(run.options.reservePriority||pilot?.reservePriority){
          const range=recentRange(research,game.tick,game.live);
          if(range)request.rangeEvidence={...range,original:request.detection.signals};
          request.ready=(ss,roles,points)=>readyPair(game,ss,roles,points);
          request.detection={...request.detection,signals:rangePriority(request.detection.signals??{},range?.strength??0)};
        }
        const proposed=pilot?pilot.select(request):coordinatedReserve(request,placementPreference(run,request));
        if(proposed){
          decision.squad=proposed;
          decision.formationSpawns=proposed.spawns;
          decision.chosen=proposed.spawns.map(s=>s.kind);
          decision.reason='squad-response';
          decision.coverage='selected';
          delete decision.response;
          delete decision.formation;
        }
      }
      if(tactical&&decision.budgetSplit&&!fallback&&!decision.squad){
        const pads=wave.altPads.map(p=>roomPoint(chunk,p));
        const current=game.player, budget=squadBudget(wave.spawns);
        const witnesses=new Map<string,boolean>();
        const currentSignals=detection.signals??{}, depth=stripFightDepth(home);
        const motionEvidence=Math.max(currentSignals.far??0,currentSignals.strafe??0,currentSignals.dodge??0);
        const rail=new Map<string,boolean>();
        const rolePair=(spawns:readonly Spawn[],roles:SquadRoles)=>[roles.lead,roles.partner,roles.follow]
          .filter((i):i is number=>i!==undefined&&!spawns[i].affix);
        const nativeRole=(roles:SquadRoles)=>run.options.nativeRoles&&['crossfire','bait','screen'].includes(roles.family);
        const canDraftFerry=(roles:SquadRoles)=>!nativeRole(roles)&&depth>=5&&motionEvidence>=.35&&['crossfire','procession','split'].includes(roles.family);
        const canDraftWick=(roles:SquadRoles)=>!nativeRole(roles)&&depth>=4&&['crossfire','bait','split'].includes(roles.family);
        const drafted=research.records.slice(-5).flatMap(r=>r.squad?.specialists?.map(x=>x.kind)??[]);
        const uses=(kind:Specialist['kind'])=>drafted.filter(k=>k===kind).length;
        const proposed=planSquad({nativeRoles:run.options.nativeRoles,start:wave.spawns,build:game.player.build,detection,depth:stripFightDepth(home),
          postBoss:home>=STRIP_SETTINGS.rooms.bossEvery,maxBodies:space!.maxBodies,player:{x:current.x,y:current.y},
          place:(spawns,accepts,roles)=>formationPads(run,chunk,pads,spawns,undefined,accepts,
            [roles.lead,roles.partner,roles.follow].filter((i):i is number=>i!==undefined)),
          viable:(spawns,chosen,roles)=>{
            const key=roles.family+':'+[roles.lead,roles.partner,roles.follow].map(i=>i===undefined?'':`${spawns[i].kind}/${chosen[i].x}/${chosen[i].y}`).join(':');
            const seen=witnesses.get(key);if(seen!==undefined)return seen;
            const viable=squadViable(run,chunk,spawns,chosen,roles);witnesses.set(key,viable);return viable;
          },
          legal:squad=>{
            if(squadBudget(squad)!==budget)return false;
            const room=game.rosterRooms?.[home];
            if(!room)return true;
            // Keep the cost ledger unchanged. Reserve body slots for potential offspring.
            const packs=squad.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length;
            if(packs&&(packs>1||squad.length+2>space!.maxBodies||living().some(e=>e.kind==='swarmling'||e.affix==='splitting'))){
              room.deniedPacks++;return false;
            }
            return true;
          },
          ...(search?{observe:search.observe}:{}),
          ...(run.options.specialistSquads&&!detection.pressure?.high ? {
            specialistPriority:(spawns:readonly Spawn[],roles:SquadRoles)=>Math.max(
              canDraftFerry(roles)&&rolePair(spawns,roles).some(i=>spawns[i].kind==='lamprey')?.17/(1+uses('chainFerry')):0,
              canDraftWick(roles)&&roles.partner!==undefined&&rolePair(spawns,roles).some(i=>spawns[i].kind==='caster')?.16/(1+uses('wickkeeper')):0),
            specialistPlacement:(spawns:readonly Spawn[],positions:readonly Point[],roles:SquadRoles)=>rolePair(spawns,roles).some(i=>{
              const at=positions[i];
              if(spawns[i].kind==='lamprey'&&canDraftFerry(roles)){
                const key=at.x+'/'+at.y, seen=rail.get(key);
                if(seen!==undefined)return seen;
                const allowed=!!createChainFerry(game,at);rail.set(key,allowed);return allowed;
              }
              return spawns[i].kind==='caster'&&canDraftWick(roles)&&rolePair(spawns,roles).some(j=>i!==j&&
                distance(at,positions[j])<=310&&lineOfSight(at,positions[j],game.walls,game.zones));
            })
          }:{}),
          previous:research.records.slice(-3).flatMap(r=>r.squad&&!r.squad.fallback?[r.squad.family]:[])});
        if(proposed){
          const tender=proposed.family==='sweep'&&home>=5&&proposed.spawns[proposed.lead]?.kind==='siltMortar'&&
            canDeploySluice(game,proposed.pads[proposed.lead]);
          decision.squad={...proposed,...(tender?{tenderSlot:proposed.lead}:{})};
          decision.formationSpawns=proposed.spawns;decision.chosen=proposed.spawns.map(s=>s.kind);
          decision.reason=proposed.family==='open-gate'?(detection.pressure?.high?'pressure-relief':detection.habit?'baseline-candidate':'insufficient-evidence'):'squad-response';
          decision.coverage=proposed.family==='open-gate'?(detection.pressure?.high?'pressure':detection.habit?'baseline-candidate':'no-evidence'):'selected';
          delete decision.response;delete decision.formation;
        } else {
          if(search)traceVeto(game,home,index,'no-legal-counter');
          if(livingCost>0&&!(matchedFits??baselineFits()))continue;
        }
      }
      if(search){
        qualify(true);
        traceDecision(game,decision,wave.spawns,geometry(),search.audit,game.player.build,
          stripFightDepth(home),home>=STRIP_SETTINGS.rooms.bossEvery);
      }
      if(pending){pending.decisionTick=game.tick;pending.outcome=outcome;}
      research.records.push(decision);
      if(research.windows) {
        if(earlier)earlier.set(index,decision);
        else research.windows.set(home,new Map([[index,decision]]));
      }
    }
    if(decision && game.tick<decision.admitAfterTick) continue;
    const reinforcement = (cleared||single) && !chunk.activated[index];
    const position = admit(run,chunk,index,decision);
    if (position) emit(game,{type:'wave',...(run.options.living && wave.trigger !== 'entry' ? position : roomPoint(chunk,{...ENTRY,y:ENTRY.y+roomHeight(chunk)-HEIGHT})),tag:String(index)});
    if (position && reinforcement) {
      game.message = 'Reinforcements';
      run.notice = {text:game.message,until:game.time+STRIP_SETTINGS.director.secondWave.messageSeconds};
    }
  }
  const ahead = chunkAt(run,chunk.index+1);
  if (run.options.living && !run.options.gated && first && ahead?.plan.waves[0]?.trigger === 'entry') admit(run,ahead,0);
}

/** R1 gate transition is locked -> open once every wave and home enemy is finished. */
function openGates(run:StripRun): void {
  let changed = false;
  for (const chunk of run.chunks) {
    if (chunk.gateOpen !== false || !chunk.entered) continue;
    if (chunk.landmark === 'bell' && (!run.game.boss || run.game.boss.hp > 0)) continue;
    if (chunk.plan.waves.some((_wave,index) => (chunk.cursors[index] ?? 0) < waveBodyCount(run,chunk,index))) continue;
    if (livingIn(run,chunk.index)().length) continue;
    chunk.gateOpen = true;
    traceRoomClear(run.game,chunk.index);
    if(run.dominanceStreak!==undefined&&!chunk.landmark&&chunk.index===chunkIndexAt(run.game.player.y,true,run.chunks)&&run.game.player.build) {
      const {live,entryHp,player}=run.game;
      const qualified=dominantRoom({weapon:player.build!.weapon,
        budget:chunk.plan.budget,waves:chunk.plan.waves.length,seconds:chunk.encounterTicks*DT,
        grossLoss:live.damageTaken,entryHp,kills:live.kills});
      const pacing=run.pacing?.[chunk.index];
      if(pacing){
        const {high}=readReinforcementPressure({currentHp:player.hp,maxHp:player.maxHp,entryHp,recentDamage:live.damageTaken});
        run.dominanceStreak=pacedTier(run.dominanceStreak,qualified,high);
        pacing.clear={high,qualified,tierAfter:run.dominanceStreak};
      }else run.dominanceStreak=nextDominanceStreak(run.dominanceStreak,qualified);
      chunk.dominanceClear={qualified,streakAfter:run.dominanceStreak};
    }
    if(run.options.gated&&!chunk.landmark&&chunk.index===chunkIndexAt(run.game.player.y,true,run.chunks)) healAfterSimpleClear(run.game);
    if (run.options.gated && !run.options.experiment && tideEnabled(run.options)) {
      const tide = stepTide({y:run.tideY,contact:run.tideContact ?? 0},{playerY:run.game.player.y,hp:run.game.player.hp,
        time:run.game.time,dt:0,paused:false,clear:true,startY:run.tideStart!});
      run.tideY = tide.y; run.tideContact = tide.contact;
      run.game.message = 'Room clear. The tide recedes.';
      run.notice = {text:run.game.message,until:run.game.time+STRIP_SETTINGS.tide.messageSeconds};
    }
    if (chunk.landmark === 'bell') {
      emit(run.game,{type:'clear',x:run.game.boss!.x,y:run.game.boss!.y});
      run.game.message = 'The bell falls. Continue north.';
    }
    changed = true;
  }
  if (changed) {
    run.game.arena = buildStripArena(run.chunks,!!run.options.gated,run.descentOpen);
    run.game.walls = run.game.arena.solids;
  }
}

/** Wakes sleepers on damage or approach and walks dormant patrols. Parked records are kept untouched. */
function updateDormant(run:StripRun): void {
  const game = run.game, player = game.player;
  run.dormant = run.dormant.filter(record => {
    const enemy = game.enemies.find(enemy => enemy.id === record.id);
    if (!enemy) return run.parked.some(enemy => enemy.id === record.id);
    if (enemy.entry) return true;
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

export interface TideState { y:number; contact:number }
export interface TideInput { playerY:number; hp:number; time:number; dt:number; paused:boolean; startY:number; clear?:boolean; protected?:boolean }

/** Pure live tide step. Contact grace freezes with a locked gate and resets on leaving the water. */
export function stepTide(state:TideState,input:TideInput,rate=1):TideState & {drain:number} {
  const settings=STRIP_SETTINGS.tide;
  if (input.paused) return {...state,drain:0};
  let y=input.clear ? Math.min(input.startY,state.y+settings.pushBack) : state.y;
  if (input.time>=settings.delay) {
    const speed=settings.speed*rate*Math.max(settings.minSpeed,Math.min(settings.maxSpeed,(y-input.playerY)/settings.reference));
    y-=speed*input.dt;
  }
  const contact=input.playerY>y ? state.contact+input.dt : 0;
  const exposed=Math.max(0,contact-settings.grace)-Math.max(0,state.contact-settings.grace);
  const drain=input.protected ? 0 : Math.max(0,Math.min(settings.dps*exposed,input.hp-settings.minHp));
  return {y,contact,drain};
}

/** Legacy strips keep their monotonic tide. Tide damage remains outside adaptation's enemy loss. */
function advanceTide(run:StripRun): void {
  const game = run.game, player = game.player;
  run.furthestY = Math.min(run.furthestY,player.y);
  if (run.options.gated && !run.options.experiment) {
    const chunk=chunkAt(run,chunkIndexAt(player.y,true,run.chunks));
    const tide=stepTide({y:run.tideY,contact:run.tideContact ?? 0},{playerY:player.y,hp:player.hp,time:game.time,dt:DT,
      startY:run.tideStart!,paused:chunk?.gateOpen===false,
      protected:(!!run.options.entrance && player.y>HEIGHT) || player.dodgeTime>0 || game.cheats.invulnerable},game.liveKit&&chunk?.plan.quirk==='lowTide'?0.5:1);
    run.tideY=tide.y; run.tideContact=tide.contact;
    if (tide.drain>0) { player.hp-=tide.drain; game.grossDamage+=tide.drain; }
    return;
  }
  const limit = run.options.gated ? -Infinity : Math.max(run.furthestY+TIDE_LEAD,TIDE_FLOOR);
  if (game.time >= TIDE_DELAY) run.tideY = Math.max(limit,run.tideY-TIDE_SPEED*DT);
  if ((run.options.entrance && player.y > HEIGHT) || player.y <= run.tideY || player.dodgeTime > 0 || game.cheats.invulnerable) return;
  const drain = Math.min(TIDE_DPS*DT,player.hp-1);
  if (drain > 0) { player.hp -= drain; game.grossDamage += drain; }
}

/** Records the open window, which covers chunk `windowsClosed`. */
function logWindow(run:StripRun, died:boolean): void {
  const game = run.game, {plan,landmark,dominanceBoost,dominanceBefore,dominanceClear} = chunkAt(run,run.windowsClosed)!;
  const previous = run.windows.at(-1), live = game.live, build = game.player.build!;
  const healingDuring = game.healing-(previous?.healingTotal ?? 0);
  const control=run.researchReinforcement?.closeControl;
  const firstKill=readFirstKillObservation(game,run.windowsClosed,true);
  const attackEvidence=readAttackEvidence(game,run.windowsClosed,true);
  const combat:RoomCombat | undefined = game.renewedKit ? {
    profileAtEntryRooms:game.profile.rooms,peakActiveEnemies:live.peakActiveEnemies ?? 0,enemyAttacks:{...live.enemyAttacks},
    damageTakenBy:{...live.damageTakenBy},healingDuring,clearHealing:0,
    priorShrineHealing:previous?.landmark && chunkAt(run,previous.index)?.landmark==='shrine' ? previous.combat?.healingDuring ?? 0 : 0,
    activeMods:[...build.mods ?? []],firingShare:live.firing/Math.max(1,live.ticks),
    weaponTriggers:game.player.shots-(previous?.triggerTotal ?? 0),
    ...(firstKill?{firstKill}:{}),
    ...(attackEvidence?{attackEvidence}:{}),
    ...(game.teammateCover?.home===run.windowsClosed?{teammateCover:{firstEnemyDeathTick:game.teammateCover.firstEnemyDeathTick,
      firstEnemyDeathBeforeTeammateWarning:game.teammateCover.firstEnemyDeathBeforeTeammateWarning,
      coverWarnings:game.teammateCover.coverWarnings,handoffs:game.teammateCover.handoffs}}:{}),
    ...(run.dominanceStreak!==undefined&&!landmark?{dominance:{baseBudget:dominanceBoost?.baseBudget??plan.budget,
      appliedBudget:plan.budget,streakBefore:dominanceBefore??0,qualified:dominanceClear?.qualified??false,
      streakAfter:died?0:dominanceClear?.streakAfter??0}}:{}),
    ...(control?.room===run.windowsClosed&&!landmark?{closeControl:{closeFinishes:control.closeFinishes,
      quickDenials:control.quickDenials,closeTicksToFinish:control.closeTicksToFinish},
      ...(control.tactic?{tacticControl:{...control.tactic}}:{})}:{}),
    ...(build.weapon==='mortar' ? {floodpot:{impactDamage:live.impactDamage ?? 0,lingeringDamage:live.poolDamage ?? 0,
      impactContacts:live.impactContacts ?? 0,insideArmingSeconds:(live.insideArmingTicks ?? 0)*DT}} : {}),
  } : undefined;
  const observed=live.damageTaken/Math.max(1,game.entryHp);
  run.windows.push({index:run.windowsClosed,weapon:build.weapon,landmark:!!landmark,target:plan.target,predicted:plan.predictedLoss,
    observed,entryHp:game.entryHp,hpAfter:Math.max(0,game.player.hp),
    ticks:run.options.gated ? game.live.ticks : game.tick-(run.windows.at(-1)?.endTick ?? 0),
    endTick:game.tick,died,features:[...plan.features ?? []],
    ...(game.coordinatedKit && !landmark && !dominanceBoost ? {predictionError:plan.predictedLoss-observed} : {}),
    ...(combat ? {combat,healingTotal:game.healing,triggerTotal:game.player.shots} : {})});
  if (run.options.gated && run.windows.length > STRIP_SETTINGS.stream.windowLogs) run.windows.shift();
}

const predictedBase = (plan:RoomPlan) => plan.features?.reduce((sum,value,index)=>sum+value*STRIP_SETTINGS.predictor[index],0) ?? NaN;

/** Gated rooms close on clear. Legacy strips retain their forward distance windows. */
function closeWindows(run:StripRun): void {
  const game = run.game;
  while (chunkAt(run,run.windowsClosed)) {
    const chunk = chunkAt(run,run.windowsClosed)!, {plan,landmark} = chunk;
    const complete = run.options.gated ? chunk.entered && (landmark === 'shrine' ? chunk.used || run.furthestChunk>chunk.index : chunk.gateOpen === true) :
      game.player.y <= ENTRY.y-HEIGHT*(run.windowsClosed+1);
    if (!complete) break;
    logWindow(run,false);
    const before=game.roomState.budgetBias;
    if (!landmark) foldOutcome(game,plan,game.live.damageTaken/Math.max(1,game.entryHp),run.options.gated ? predictedBase(plan) : undefined,
      !!run.options.gated&&!run.options.experiment,stripFightDepth(chunk.index),!!chunk.dominanceBoost);
    if(run.options.descentTrial&&run.options.pairedResearch==='depth')game.roomState.budgetBias=0;
    const pacing=run.pacing?.[chunk.index];
    if(pacing?.clear){
      const requested=game.roomState.budgetBias,applied=pacedBias(before,requested,pacing.clear.high);
      game.roomState.budgetBias=applied;
      pacing.bias={before,requested,applied};
    }
    const window = run.windows.at(-1)!;
    if (window.combat) {
      window.combat.clearHealing = game.healing-window.healingTotal!;
      window.healingTotal = game.healing;
    }
    const {previousDodge} = game.live;
    game.live = {...createLiveStats(!!run.options.gated),previousDodge};
    game.entryHp = game.player.hp;
    run.windowsClosed++;
    if(!landmark&&run.pairedRewards&&++run.pairedRewards.ordinaryClears===pairedLimit(run.options.matchedRewards)){
      run.finished=true;
      break;
    }
  }
}

// Presentation metadata derives from successful selection and is not serialized or hashed.
const chosenOfferings=new WeakMap<StripChunk,number>();
export const chosenOffering=(chunk:StripChunk)=>chosenOfferings.get(chunk);

/** Alternate existing safe stops; their room topology and replay commits need no remap. */
export function shrineRelics(run:StripRun,chunk:StripChunk):RelicId[] {
  return chunk.used ? chunk.relicOffers??[] : offerRelics(run.game.seed,chunk.index,run.game.player.build?.relics);
}
export type ShrineRelicId=RelicId|SimpleRelicId;
const rewardRelics={...RELICS,...SIMPLE_RELICS};
export const shrineRelic=(id:ShrineRelicId)=>rewardRelics[id];
export function shrineOptions(run:StripRun,chunk:StripChunk):ShrineRelicId[] {
  return run.game.simpleKit
    ? chunk.simpleOffers??offerSimpleRelics(run.game.seed,chunk.index,run.game.player.build?.simpleRelics)
    : shrineRelics(run,chunk);
}
export function isForgeStop(chunk:Pick<StripChunk,'landmark'|'index'>) {
  const nonBoss=chunk.index+1-Math.floor((chunk.index+1)/STRIP_SETTINGS.rooms.bossEvery);
  return chunk.landmark==='shrine' && (nonBoss/(STRIP_SETTINGS.rooms.fightsPerShrine+1))%2===0;
}

/** One offering per shrine, taken by pressing interact beside its pedestal. */
function takeOffering(run:StripRun): void {
  if(run.pairedRewards)return;
  const game = run.game, chunk = chunkAt(run,chunkIndexAt(game.player.y,!!run.options.gated,run.chunks));
  if (chunk?.landmark !== 'shrine' || chunk.used) return;
  if(game.relicKit) {
    const build=game.player.build;
    if(!build) return;
    if(isForgeStop(chunk)) {
      if(distance(roomPoint(chunk,SHRINE_POINTS[1]),game.player)<SHRINE_REACH) {
        if(game.simpleKit&&forgeRank(build)>=(run.options.art14?3:FORGE_DEPTH)) game.message='Your weapon has reached its ultimate form.';
        else run.forgeChoice={index:chunk.index,weapon:build.weapon};
      }
      return;
    }
    const offered=shrineOptions(run,chunk);
    const choice=SHRINE_POINTS.findIndex((point,i)=>(offered[i]!==undefined||(!offered.length&&i===1)) && distance(roomPoint(chunk,point),game.player)<SHRINE_REACH);
    if(choice<0) return;
    const relic=offered[choice];
    if(game.simpleKit) {
      chunk.simpleOffers=offered as SimpleRelicId[];
      if(relic) {
        if(!claimSimpleRelic(game,relic as SimpleRelicId)) return;
        chunk.simpleTaken=relic as SimpleRelicId;
      }
    } else {
      chunk.relicOffers=offered as RelicId[];
      if(relic&&!build.relics?.includes(relic as RelicId)) (build.relics??=[]).push(relic as RelicId);
      if(relic) chunk.relicTaken=relic as RelicId;
    }
    chunk.used=true;
    chosenOfferings.set(chunk,choice);
    if(!game.simpleKit||!relic) game.player.hp=Math.min(game.player.maxHp,game.player.hp+10);
    game.message=relic?shrineRelic(relic).name+' claimed.':'The shrine restores some vitality.';
    return;
  }
  const index = SHRINE_POINTS.findIndex(point => distance(roomPoint(chunk,point),game.player) < SHRINE_REACH);
  if (index < 0) return;
  const name = applyReward(game,chunk.offers![index]);
  if (name === null) return;
  chunk.used = true;
  chosenOfferings.set(chunk,index);
  game.message = name+' received.';
  if (game.liveKit && run.options.mods && game.status === 'playing' && game.player.build && STRIP_SETTINGS.rooms.modEveryShrine) {
    const choices = drawModOffer(game.player.build,game.seed,chunk.index,game.renewedKit);
    if (choices.length) run.modChoice = {index:chunk.index,choices};
  }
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
  if(run.pairedRewards?.current) {
    game.events=[];
    if(game.paused)return;
    if(input.pairedRewardPicks)resolvePairedReward(run.pairedRewards,game,input.pairedRewardPicks);
    else if(input.pairedRewardContinue){
      const {index}=run.pairedRewards.current;
      continuePairedReward(run.pairedRewards,game);
      if(!run.pairedRewards.current){
        chunkAt(run,index)!.used=true;
        closeWindows(run);
      }
    }
    return;
  }
  if (run.forgeChoice) {
    game.events=[];
    if(input.forgeLeave) { delete run.forgeChoice; return; }
    const {weapon,index}=run.forgeChoice, build=game.player.build;
    if(game.simpleKit) {
      const name=build?.weapon===weapon?installForgePicks(weapon,build,input.forgePicks,!!run.options.evolvedForge,run.options.art14):undefined;
      if(name) {
        chunkAt(run,index)!.used=true;
        game.message=name+' forged.';
        delete run.forgeChoice;
      }
      return;
    }
    if(build?.weapon===weapon && validForge(weapon,input.forgeForm,input.forgeTune)) {
      build.forgeForm=input.forgeForm!; build.forgeTune=input.forgeTune!;
      chunkAt(run,index)!.used=true;
      game.message=FORGE_FORMS[build.forgeForm].name+' / '+FORGE_TUNES[build.forgeTune].name+' equipped.';
      delete run.forgeChoice;
    }
    return;
  }
  if (run.modChoice) {
    game.events = [];
    const choice = run.modChoice.choices[input.pick ?? -1];
    if (choice) {
      (game.player.build!.mods ??= []).push(choice);
      chunkAt(run,run.modChoice.index)!.modTaken = true;
      game.message = modLabel(choice,!!game.hookDiskKit).name+' gained.';
      delete run.modChoice;
    }
    return;
  }
  if (game.status === 'playing') reconcile(run);
  const interact = !!input.interact && !game.inputLatch.interact;
  const trapProtected=game.player.dodgeTime>0||game.player.invulnerable>0;
  if(game.relicKit) syncPlayerRelicRoom(game,run.descentOpen?-1:chunkIndexAt(game.player.y,true,run.chunks));
  const relicActors=captureRoomRelicActors(run);
  const control=run.researchReinforcement?.closeControl, actorsBefore=game.enemies;
  if (!stepActors(game,input,!!game.liveKit && (!!run.options.mods || !!run.options.pairedResearch))) return;
  if(run.options.decisionTrace){
    traceAuxPhases(game,actorsBefore);
    traceReadyOpportunity(game,chunkIndexAt(game.player.y,!!run.options.gated,run.chunks));
  }
  if(run.options.reinforcementMoves)for(const e of actorsBefore) {
    const move=e.reinforcementMove;
    if(e.hp<=0&&move&&move.stage!=='aborted'&&move.stage!=='recovered') {
      move.stage='aborted';move.reason='interrupted';move.abortTick=game.tick;
    }
  }
  if(control&&control.room===chunkIndexAt(game.player.y,!!run.options.gated,run.chunks)&&
    !chunkAt(run,control.room)?.landmark)observeCloseControl(control,actorsBefore,game.tick,game.player);
  if (game.liveKit) stepTraps(run,trapProtected);
  if (run.descentOpen && game.player.y <= HEIGHT-WALL-PLAYER_RADIUS) {
    run.descentOpen = false;
    game.arena = buildStripArena(run.chunks,!!run.options.gated,false);
    game.walls = game.arena.solids;
  }
  if (game.player.x < 376) run.sideTicks.west++;
  else if (game.player.x > 424) run.sideTicks.east++;
  if (game.player.hp <= 0) {
    game.status = 'dead';
    if(run.dominanceStreak!==undefined)run.dominanceStreak=0;
    logDeath(game);
    const open = chunkAt(run,run.windowsClosed);
    if (open && (!run.options.gated || open.entered)) logWindow(run,true);
    if (run.options.gated && open?.entered && !open.landmark && !open.dominanceBoost) {
      const tuning=STRIP_SETTINGS.director.fit;
      const fit=game.profile.fit ?? {scale:game.profile.skill,bias:0},observed=game.live.damageTaken/Math.max(1,game.entryHp);
      game.profile.fit=run.options.experiment ? updateFit(fit,predictedBase(open.plan),observed) :
        updateFit(fit,predictedBase(open.plan),observed,tuning.scaleClamp,tuning.logGain,tuning.ratioFloor);
      game.profile.skill=game.profile.fit.scale;
    }
    game.message = (run.options.dryRun ? 'You fell in the undercroft. ' : 'The tide takes you. ')+game.kills+' kills.';
    return;
  }
  reconcile(run);
  updateDormant(run);
  if (tideEnabled(run.options)) advanceTide(run);
  if (interact&&!interactRoomRelic(run)) takeOffering(run);
  if (!run.options.gated) closeWindows(run);
  advanceEncounter(run,input);
  openGates(run);
  stepRoomRelics(run,relicActors);
  if (run.options.gated) closeWindows(run);
  if (run.options.gated) {
    // Retiring cleared rooms also bounds geometry scans, dormant reconciliation and draw work.
    const first = Math.min(run.windowsClosed,run.furthestChunk-STRIP_SETTINGS.stream.keepBehind);
    const remove = Math.max(0,first-run.chunks[0].index);
    if (remove) {
      run.chunks.splice(0,remove);
      run.parked.splice(0,run.parked.length,...run.parked.filter(enemy => (enemy.homeChunk ?? chunkIndexAt(enemy.y,true,run.chunks)) >= first));
      const ids = new Set([...game.enemies,...run.parked].map(enemy => enemy.id));
      run.dormant = run.dormant.filter(record => ids.has(record.id));
      game.arena = buildStripArena(run.chunks,true,run.descentOpen);
      game.walls = game.arena.solids;
    }
    return;
  }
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
  // Experiment and observer flags are replay metadata.
  const options={...rest.options}; delete options.experiment; delete options.firstKillObservation; delete options.attackEvidence;
  return hashValue({combat:stateHash(game),...rest,options});
}
