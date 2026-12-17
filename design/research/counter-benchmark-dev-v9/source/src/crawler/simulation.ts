import { simpleRelicScale } from './simpleRelics.ts';
import { APPROACH, approachAllowed, ENTRY, EXIT, HEIGHT, makeRng, planStretch } from './planner.ts';
import type { Approach, Point, Rect, PlanRequest, Planner, RoomPlan, Spawn, StretchPlan } from './planner.ts';
import { sampleAttackEvidence } from './attackEvidence.ts';
import { AFFIXES, ENEMIES, ITEMS, PERKS, WEAPONS, isHunter } from './content.ts';
import type { Affix, Build, Item, Kind, Perk, Reward, Tactic, Weapon } from './content.ts';
import type { LineForgeState } from './forgeLine.ts';
import type { ForgeFormId, ForgeTuneId } from './relicCatalog.ts';
import type { Rush } from './rush.ts';
import type { Boss } from './bosses.ts';
import type { BossSnapshot, Decision } from './champion.ts';
import { spawnBoss, updateBoss } from './bosses.ts';
import type { DamageSource, GameEvent, HookDisc, Projectile, Zone } from './combat.ts';
import { forgeStride } from './forgeEffects.ts';
import type { ForgeEncounter } from './forgeEffects.ts';
import { forgeDodge } from './forgePath.ts';
import { aimAtRelicDecoy, onPlayerRelicDodge, stepPlayerRelics } from './playerRelics.ts';
import { stepWeaponRelics } from './weaponRelics.ts';
import { advanceProjectiles, damageEnemy, emit, inZone, payRelicDamageDebt, tickZones } from './combat.ts';
import { ENEMY_AI, planTeammateCover } from './enemies.ts';
import type { TeammateCover } from './enemies.ts';
import { ITEM_USE, onDodgeEnd, WEAPON_FIRE } from './arsenal.ts';
import type { Profile, LiveStats } from './profile.ts';
import type { Carry } from './meta.ts';
import { upgradedBuild } from './meta.ts';
import { createLiveStats, EMPTY_PROFILE, foldRoom, recordTick, updateFit } from './profile.ts';
import { collides, distance, move, unit } from './geometry.ts';
import type { ArenaGeometry } from './geometry.ts';
import { bossFor, MIN_REVEAL, scaleFor, STRIP_SETTINGS } from './difficulty.ts';
export { collides } from './geometry.ts';
export { advanceProjectiles } from './combat.ts';
export { WEAPONS, PERKS } from './content.ts';

export const DT = 1/60, PLAYER_RADIUS = 11, DODGE_COOLDOWN = 1.45;
export const RACKS:(Point & {weapon:Weapon})[] = [
  {weapon:'echo',x:260,y:270},{weapon:'reed',x:400,y:270},{weapon:'fan',x:540,y:270},
  {weapon:'lance',x:190,y:195},{weapon:'mortar',x:610,y:195},{weapon:'chakram',x:610,y:345},
];
export const PRACTICE_BELL = {x:400,y:150};
export const SHRINE_POINTS = [{x:260,y:224},{x:400,y:224},{x:540,y:224}];
export const CHAMBER_WALLS:Rect[] = [{x:250,y:158,w:44,h:66},{x:506,y:158,w:44,h:66}];
export const LANDMARK_WALLS:Rect[] = [{x:0,y:0,w:90,h:HEIGHT},{x:710,y:0,w:90,h:HEIGHT}];
export type RoomId = 'landing'|'combat'|'shrine'|'boss';
export interface Input { moveX?:number; moveY?:number; sprint?:boolean; aimX?:number; aimY?:number; fire?:boolean; dodge?:boolean; interact?:boolean; item?:boolean; pause?:boolean; /** Zero-based card index in a weapon-mod offer. */ pick?:number; forgeForm?:ForgeFormId; forgeTune?:ForgeTuneId; forgePicks?:readonly [string,string]; forgeLeave?:true }
export interface Input { pairedRewardPicks?:readonly string[]; pairedRewardContinue?:true }
export interface ReinforcementMove {
  reserveCoordinationV6?:true; reserveCoordinationV8?:true; prepositionStart?:number; prepositionTick?:number;
  reacquire?:true; pursuitTick?:number; nativeRole?:true; recoveryStart?:number; recoveryFirstId?:number; recoveryHit?:{tick:number;shotId:number};
  squad?:'reangle'|'feint'|'native'; waitForId?:number; targetX?:number; targetY?:number; reachedTick?:number; readyTick?:number;
  kind:'baitClose'|'flankFar'|'shiftAngle'; stage:'pending'|'move'|'windup'|'released'|'recovered'|'aborted'; since:number;
  startedTick?:number; windupTick?:number; releaseTick?:number; recoverTick?:number; abortTick?:number;
  reason?:'expired'|'blocked'|'interrupted'; x?:number; y?:number;
  fallbackEnabled?:true; fallback?:'alternate-lane'|'standing-tell'; fallbackTick?:number; retryUsed?:true;
  failedX?:number; failedY?:number;
}
export interface Enemy extends Point { id:number; kind:Kind; affix:Affix|null; hp:number; maxHp:number;
  phase:'reveal'|'idle'|'telegraph'|'active'|'recover'|'submerged'; timer:number; angle:number; aimX:number; aimY:number;
  hit:boolean; vx:number; vy:number; hitFlash:number; stun:number; slow:number; marked:number; scratch:number; born:number; homeChunk?:number;
  /** R7 reserves x/y as the landing pad while presentation draws the side-water hop. */
  entry?:{side:'left'|'right';tick:number};
  reinforcementMove?:ReinforcementMove;
  sluiceTender?:import('./sluiceTender.ts').SluiceTenderState;
  chainFerry?:import('./chainFerry.ts').ChainFerryState;
  wickkeeper?:import('./wickkeeper.ts').WickkeeperState;
  siltMason?:import('./siltMason.ts').SiltMasonState;
  specialistWait?:{actorId:number;since:number}; specialistFallback?:true;
  reinforcementScreen?:{nativeRole?:true;blockShotId?:number;afterBlockId?:number;endBlockId?:number;partnerHit?:{tick:number;shotId:number};allyId:number;since:number;engagedTick?:number;leftTick?:number;plantEnabled?:true;blockTick?:number;plantAngle?:number;releaseTick?:number;interruptionTick?:number};
  /** Live strip only: speed-up memory, see rush.ts. */
  rush?:Rush;
  /** Live strip attack tracking, charged volleys and delayed follow-ups. */
  lock?:number; charge?:number; castAt?:number; volley?:{left:number;timer:number}; landings?:Point[];
  /** Tactical live strip: planned preference, committed action and deterministic turn waiting. */
  forgeSnareUntil?:number; forgeContacts?:number;
  intent?:'close'|'sustain'|'strafe'|'static'; action?:'shove'|'charge'|'aimed'|'spread'|'mend'; pressureWait?:number; mendReadyAt?:number; warningDuration?:number;
  /** Planned movement. Absent means chase. `flankSign` and `engaged` are set lazily by enemies.ts. */
  approach?:Approach; flankSign?:1|-1; engaged?:boolean;
  hunter?:{cooldown:number;windup:number;opening:number;shots:number;shotTimer:number;aimX:number;aimY:number;pauseOpened:boolean} }
export interface Player extends Point { hp:number; maxHp:number; build:Build|null; shotCooldown:number; charge:number; itemCooldown:number;
  dodgeCooldown:number; dodgeTime:number; invulnerable:number; dodgeX:number; dodgeY:number; angle:number; vx:number; vy:number; still:number; shots:number; hitFlash:number;
  /** Set only once the matching new perk is owned, so older state hashes are unchanged. */
  backwashUntil?:number; lastShot?:number; tideSpent?:boolean; curseUntil?:number; /** Live strip reed spin-up, 0..1. */ spin?:number; dodgeAt?:number;
  attackReleaseTick?:number;
  hunterMemory?:{fireAgo:number;pause:number;fired:boolean;lastDodge?:{x:number;y:number;dx:number;dy:number}} }
export interface Effect extends Point { kind:'bell'|'wake'|'hit'|'block'|'death'; life:number; maxLife:number; radius:number }
export interface RosterRoom {
  menderBeat:boolean; planned:boolean; staged:boolean; admitted:number[];
  swarmChildren:number; deniedPacks:number; unsafeTurns:Partial<Record<Kind,number>>;
}
export interface Game { rosterRooms?:Record<number,RosterRoom>; teammateCover?:TeammateCover; seed:number; runId:number; revision:number; depth:number; slot:0|1|2; room:RoomId;
  status:'playing'|'dead'; paused:boolean; time:number; tick:number; roomTime:number; player:Player; walls:Rect[];
  enemies:Enemy[]; projectiles:Projectile[]; zones:Zone[]; effects:Effect[]; events:GameEvent[]; boss:Boss|null;
  stretch:StretchPlan|null; plan:RoomPlan|null; waveIndex:number; shrineUsed:boolean; doorOpen:boolean; message:string;
  profile:Profile; live:LiveStats; entryHp:number; grossDamage:number; healing:number; kills:number; bellHits:number;
  counterNote:string; rooms:RoomLog[]; combatRng:()=>number; decorationRng:()=>number; planner:Planner;
  /** Strip only; absent in room games. `parked` is the strip's dormant list, for encounter caps. */
  arena?:ArenaGeometry; parked?:Enemy[]; /** Live strip only: attackers cast faster after misses. */ rushOn?:boolean; /** Live strip only: rebalanced weapons, mods and new perks. */ liveKit?:true;
  /** Absent in room games, experiments and older recordings. */ tacticalKit?:true;
  /** Weapon and coordination overhaul, scoped to current live strip. */ renewedKit?:true;
  choreographedKit?:true;
  adaptiveBossKit?:true;
  coordinatedKit?:true;
  /** Free-play single physical Hook Disk; not an entry in the ordinary projectile pool. */
  hookDiskKit?:true; hookDisc?:HookDisc; lineForge?:LineForgeState;
  /** Free-play attack commitment and close-pressure boss response. */ combatPacingKit?:true; keeperNavigation?:true; keeperToll?:true; keeperAreas?:true; keeperEscape?:true; keeperPace?:true; keeperReposition?:true; keeperPolicy?:true; warningCleanup?:true; relicKit?:true; simpleKit?:true; forgeEncounter?:ForgeEncounter;
  cheats:{invulnerable?:boolean}; carry?:Carry; inputLatch:Record<'interact'|'pause'|'dodge'|'item'|'fire',boolean>; nextId:number; roomState:RoomState;
  /** Champion experiment hooks. */
  bossPolicy?:'script'|'mcts'; onBossDecision?:(snapshot:BossSnapshot,decision:Decision)=>void }
export interface DeathDetail { seed:number; runId:number; room:'combat'|'boss'; weapon:Weapon; perks:Partial<Record<Perk,number>>; item:Item|null; maxHp:number;
  killedBy:string; attack:string|null; enemies:string[]; damageTaken:number; damageTakenBy:Partial<Record<DamageSource,number>>; kills:number }
export interface RoomLog { depth:number; slot:number; target:number; predicted:number; observed:number; cleared:boolean; time:number; fallback:boolean; counters:Tactic[]; death?:DeathDetail; weapon:Weapon; features:number[] }

// Wave cursors are simulation-owned. Plans stay immutable while rooms are played.
export interface RoomState { cursors:number[]; activated:boolean[]; budgetBias:number; nettedDodge:boolean }

export function createGame(seed=171, planner:Planner=planStretch, cheats:Game['cheats']={}, carry?:Carry): Game {
  const game:Game = {
    seed,runId:1,revision:0,depth:1,slot:0,room:'landing',status:'playing',paused:false,time:0,tick:0,roomTime:0,
    player:{x:400,y:354,hp:100,maxHp:100,build:null,shotCooldown:0,charge:0,itemCooldown:0,dodgeCooldown:0,dodgeTime:0,invulnerable:0,dodgeX:0,dodgeY:-1,angle:-Math.PI/2,vx:0,vy:0,still:0,shots:0,hitFlash:0},
    walls:LANDMARK_WALLS,enemies:[],projectiles:[],zones:[],effects:[],events:[],boss:null,stretch:null,plan:null,
    waveIndex:0,shrineUsed:false,doorOpen:false,message:'Choose a weapon at a rack. Try it on the practice bell.',
    profile:structuredClone(EMPTY_PROFILE),live:createLiveStats(),entryHp:100,grossDamage:0,healing:0,kills:0,bellHits:0,counterNote:'',rooms:[],
    combatRng:makeRng(seed,'combat'),decorationRng:makeRng(seed,'decoration'),planner,cheats:{...cheats},
    inputLatch:{interact:false,pause:false,dodge:false,item:false,fire:false},nextId:1,
    roomState:{cursors:[],activated:[],budgetBias:0,nettedDodge:false},
  };
  if (carry) { game.carry = carry; game.profile = structuredClone(carry.profile ?? EMPTY_PROFILE); }
  return game;
}

export function restart(game:Game, carry?:Carry): void {
  const runId = game.runId+1, revision = game.revision+1;
  const fresh = createGame(game.seed,game.planner,game.cheats,carry);
  Object.assign(game,fresh,{runId,revision});
}

export function planRequest(game:Game):PlanRequest|null {
  if (!game.player.build) return null;
  const nextDepth = game.room === 'boss' && game.doorOpen;
  const through = game.room === 'landing' || nextDepth ? -1 : game.room === 'combat' ? game.slot : game.room === 'shrine' ? 1 : 2;
  return {
    seed:game.seed,runId:game.runId,revision:game.revision+(nextDepth ? 1 : 0),depth:game.depth+(nextDepth ? 1 : 0),
    build:structuredClone(game.player.build),profile:structuredClone(game.profile),
    frozen:[0,1,2].map(slot => slot <= through ? game.stretch?.rooms[slot] ?? null : null),
    adaptiveBudget:true,budgetBias:game.roomState.budgetBias,
  };
}

function replan(game:Game): void {
  const request = planRequest(game);
  if (request) game.stretch = game.planner(request);
}

export function equipWeapon(game:Game, weapon:Weapon): void {
  if (game.room !== 'landing' || game.status === 'dead') return;
  game.player.build = upgradedBuild(weapon,game.carry?.upgrades);
  const maxHp = game.player.build.maxHp;
  game.player.maxHp = game.player.hp = maxHp;
  if (game.carry?.profile) {
    const carried = game.carry.profile;
    game.profile = {...structuredClone(carried),rooms:game.carry.death?.death?.weapon===weapon ? carried.rooms : Math.min(2,carried.rooms)};
  }
  game.player.shotCooldown = 0;
  delete game.player.attackReleaseTick;
  game.player.charge = 0;
  game.doorOpen = true;
  game.revision++;
  replan(game);
  game.message = WEAPONS[weapon].name+' equipped. Cross the arch when ready.';
}

/** P2 may use this same constructor for boss summons. */
export function spawnEnemy(game:Game, spawn:Spawn, position:Point=spawn, homeChunk?:number):Enemy {
  const hp = ENEMIES[spawn.kind].hp*scaleFor(game.depth).hp*(spawn.affix === 'swift' ? 0.8 : isHunter(spawn.affix) ? 1.6 : 1);
  const enemy:Enemy = {
    x:position.x,y:position.y,kind:spawn.kind,affix:spawn.affix,id:game.nextId++,hp,maxHp:hp,
    phase:'reveal',timer:MIN_REVEAL,angle:Math.PI/2,aimX:game.player.x,aimY:game.player.y,hit:false,
    vx:0,vy:0,hitFlash:0,stun:0,slow:0,marked:0,scratch:0,born:game.time,
  };
  if (isHunter(spawn.affix)) {
    enemy.hunter={cooldown:spawn.affix==='tidebound' ? 0 : 2,windup:0,opening:0,shots:0,shotTimer:0,aimX:game.player.x,aimY:game.player.y,pauseOpened:false};
    game.player.hunterMemory ??= {fireAgo:Infinity,pause:0,fired:false};
  }
  if (homeChunk !== undefined) enemy.homeChunk = homeChunk;
  if (game.tacticalKit && spawn.intent) enemy.intent = spawn.intent;
  if (spawn.approach && spawn.approach !== 'chase' && approachAllowed(spawn.kind,spawn.approach)) {
    enemy.approach = spawn.approach;
    // An ambusher waits submerged (untargetable) until enemies.ts wakes it.
    if (spawn.approach === 'ambush') { enemy.phase = 'submerged'; enemy.timer = APPROACH.ambushWake; }
  }
  game.enemies.push(enemy);
  return enemy;
}

/** Water telegraph and flight have no combat body. Landing is vulnerable. */
export function enemyAirborne(enemy:Enemy):boolean {
  return !!enemy.entry && enemy.entry.tick < STRIP_SETTINGS.entry.splashTicks+STRIP_SETTINGS.entry.hopTicks;
}

function advanceEntry(enemy:Enemy):void {
  if (!enemy.entry) return;
  // splash -> hop -> vulnerable landing -> AI. Stun never stalls an entrance.
  const {splashTicks,hopTicks,landingTicks} = STRIP_SETTINGS.entry;
  enemy.entry.tick++;
  if (enemy.entry.tick >= splashTicks+hopTicks+landingTicks) {
    delete enemy.entry;
    if (enemy.stun <= 0 && enemy.phase === 'reveal') { enemy.phase = 'idle'; enemy.timer = STRIP_SETTINGS.entry.idleDelay; }
  }
  enemy.vx = enemy.vy = 0;
}

function activateWaves(game:Game): void {
  if (!game.plan) return;
  const state = game.roomState;
  for (let index=0; index<game.plan.waves.length; index++) {
    const wave = game.plan.waves[index], cursor = state.cursors[index] ?? 0;
    const previousDone = index === 0 || (state.cursors[index-1] ?? 0) >= game.plan.waves[index-1].spawns.length;
    const livingCost = game.enemies.filter(enemy => enemy.hp > 0).reduce((sum,enemy) => sum+ENEMIES[enemy.kind].cost+(enemy.affix ? AFFIXES[enemy.affix].cost : 0),0);
    const trigger = wave.trigger === 'entry' || (previousDone && (livingCost <= 0.4*game.plan.budget || (wave.trigger === 'time' && game.roomTime >= wave.at)));
    if (!state.activated[index] && !trigger) continue;
    const reinforcement = game.roomTime > DT || index > 0;
    let spawned = 0, next = cursor;
    while (next < wave.spawns.length && game.enemies.filter(enemy => enemy.hp > 0).length < 9) {
      const spawn = wave.spawns[next];
      let position:Point = spawn;
      if (reinforcement) {
        const pad = wave.altPads.find(pad => distance(pad,game.player) >= 180 && !collides(pad,ENEMIES[spawn.kind].radius,game.walls) &&
          game.enemies.every(enemy => enemy.hp <= 0 || distance(enemy,pad) >= ENEMIES[enemy.kind].radius+ENEMIES[spawn.kind].radius+2));
        if (!pad) break;
        position = pad;
      }
      spawnEnemy(game,spawn,position);
      next++; spawned++;
    }
    state.cursors[index] = next;
    if (spawned || wave.spawns.length === 0) state.activated[index] = true;
    if (spawned) emit(game,{type:'wave',x:ENTRY.x,y:ENTRY.y,tag:String(index)});
  }
  game.waveIndex = state.cursors.filter((cursor,index) => cursor >= game.plan!.waves[index].spawns.length).length;
}

function enterRoom(game:Game, room:RoomId): void {
  game.room = room; game.roomTime = 0;
  game.projectiles = []; game.zones = []; game.effects = []; game.enemies = []; game.boss = null; game.plan = null;
  game.waveIndex = 0; game.live = createLiveStats(); game.entryHp = game.player.hp;
  game.roomState.cursors = []; game.roomState.activated = [];
  game.roomState.nettedDodge = false;
  Object.assign(game.player,ENTRY,{dodgeTime:0,invulnerable:0.8,vx:0,vy:0,charge:0,still:0});
  game.doorOpen = false;
  if (room === 'combat') {
    game.plan = game.stretch!.rooms[game.slot];
    game.walls = game.plan.walls;
    game.counterNote = game.plan.counters.join(', ');
    game.message = game.plan.opportunity;
    activateWaves(game);
  } else if (room === 'shrine') {
    game.walls = LANDMARK_WALLS;
    game.shrineUsed = false;
    game.message = 'Choose one offering and restore a quarter of your maximum health.';
  } else if (room === 'boss') {
    game.walls = CHAMBER_WALLS;
    game.boss = spawnBoss(bossFor(game.depth),game.depth);
    game.message = 'Read the committed warning, then use the recovery.';
  } else game.walls = LANDMARK_WALLS;
}

/** Experiment entry: start a planned combat slot without walking the earlier rooms. */
export function enterSlot(game:Game, slot:0|1|2): void { game.slot = slot; enterRoom(game,'combat'); }

function heal(game:Game, amount:number): void {
  const restored = Math.min(amount,game.player.maxHp-game.player.hp);
  game.player.hp += restored; game.healing += restored;
}

/** Grants one offering and heals a quarter. Null when nothing could be applied. */
export function applyReward(game:Game, reward:Reward): string|null {
  const build = game.player.build;
  if (!build) return null;
  let name:string;
  if (reward.type === 'perk') {
    const count = build.perks[reward.perk] ?? 0;
    if (count >= PERKS[reward.perk].maxStacks) return null;
    build.perks[reward.perk] = count+1;
    if (reward.perk === 'lanternHeart') build.maxHp += 25;
    if (game.liveKit && reward.perk === 'barnaclePlate') build.maxHp += 35;
    name = PERKS[reward.perk].name;
  } else if (reward.type === 'item') {
    build.item = reward.item; game.player.itemCooldown = 0; name = ITEMS[reward.item].name;
  } else { build.maxHp += 25; name = 'Lantern Heart'; }
  game.player.maxHp = build.maxHp;
  heal(game,game.liveKit && build.perks.bellDebt ? 0 : game.player.maxHp*0.25);
  return name;
}

function takeReward(game:Game, index:number): void {
  const reward = game.stretch?.offers[index];
  if (game.shrineUsed || !reward) return;
  const name = applyReward(game,reward);
  if (name === null) return;
  game.shrineUsed = true; game.doorOpen = true; game.revision++;
  replan(game);
  game.message = name+' received. The north arch is open.';
}

function interaction(game:Game): void {
  if (game.room === 'landing') {
    const rack = RACKS.find(rack => distance(rack,game.player) < 56);
    if (rack) equipWeapon(game,rack.weapon);
  } else if (game.room === 'shrine' && !game.shrineUsed) {
    const index = SHRINE_POINTS.findIndex(point => distance(point,game.player) < 60);
    if (index >= 0) takeReward(game,index);
  }
}

export function prompt(game:Game):string {
  if (game.status === 'dead') return 'Restart at Lantern Landing';
  if (game.room === 'landing') {
    const rack = RACKS.find(rack => distance(rack,game.player) < 56);
    return rack ? 'E · Equip '+WEAPONS[rack.weapon].name : game.player.build ? 'Cross the north arch to descend' : 'Walk to a weapon rack';
  }
  if (game.room === 'shrine' && !game.shrineUsed) {
    const index = SHRINE_POINTS.findIndex(point => distance(point,game.player) < 60), offer = game.stretch?.offers[index];
    const name = offer?.type === 'perk' ? PERKS[offer.perk].name : offer?.type === 'item' ? ITEMS[offer.item].name : 'maximum health';
    return index >= 0 ? 'E · Take '+name+' + heal' : 'Approach a tide offering';
  }
  return game.doorOpen ? game.room === 'boss' ? 'Take the north stair to the next depth' : 'Continue through the north arch' : 'Clear the room to open the arch';
}

function finishCombat(game:Game): void {
  const plan = game.plan!;
  game.doorOpen = true;
  const observed = game.live.damageTaken/Math.max(1,game.entryHp);
  game.rooms.push({depth:game.depth,slot:game.slot,target:plan.target,predicted:plan.predictedLoss,observed,cleared:true,time:game.roomTime,fallback:plan.fallback,counters:[...plan.counters],weapon:game.player.build!.weapon,features:[...(plan.features ?? [])]});
  foldOutcome(game,plan,observed);
  game.revision++;
  replan(game);
  game.message = game.slot === 1 ? 'The tide shrine waits beyond the arch.' : game.slot === 2 ? 'The bell waits beyond the arch.' : 'The next passage is open.';
  emit(game,{type:'clear',x:game.player.x,y:game.player.y});
}

/** Profile, heal, skill and budget update shared by cleared rooms and strip distance windows. */
export function foldOutcome(game:Game, plan:RoomPlan, observed:number, predictedBase?:number,liveStrip=false,stripDepth=game.depth,keepBaselineFit=false): void {
  game.profile = foldRoom(game.profile,game.live,game.entryHp);
  heal(game,6+4*(game.carry?.upgrades.mending ?? 0));
  // Extra dominance waves are a distinct intervention, not a baseline-fit sample.
  if(keepBaselineFit)return;
  // skill < 1: the player loses less than predicted, so rooms grow. It settles where observed matches predicted.
  // The first room outweighs the neutral prior, so it moves skill and budget harder.
  const first = game.profile.rooms === 1, gain = first ? 0.7 : 0.35;
  if (predictedBase!==undefined) {
    const tuning=STRIP_SETTINGS.director.fit;
    const fit=liveStrip ? updateFit(game.profile.fit ?? {scale:game.profile.skill,bias:0},predictedBase,observed,tuning.scaleClamp,tuning.logGain,tuning.ratioFloor) :
      updateFit(game.profile.fit ?? {scale:game.profile.skill,bias:0},predictedBase,observed);
    game.profile.fit=fit; game.profile.skill=fit.scale;
  } else {
    const ratio = Math.min(3,observed/Math.max(0.03,plan.predictedLoss));
    game.profile.skill = Math.max(0.25,Math.min(3,game.profile.skill*(1-gain+gain*ratio)));
    if (game.profile.fit) game.profile.fit={scale:game.profile.skill,bias:0};
  }
  const state = game.roomState, pressure = Math.min(plan.target*2,observed);
  if(liveStrip) {
    const tuning=STRIP_SETTINGS.director.bias;
    const e=Math.max(tuning.errorClamp[0],Math.min(tuning.errorClamp[1],(plan.target-observed)/plan.target));
    const step=(Math.round(tuning.gain*e)+(e>0 ? Math.floor(stripDepth/tuning.depthEvery) : 0))*(first ? tuning.firstMultiplier : 1);
    state.budgetBias=Math.max(tuning.clamp[0],Math.min(tuning.clamp[1],state.budgetBias+step));
    return;
  }
  const step = (observed < plan.target*0.5 ? 1+Math.floor(game.depth/3) : pressure > plan.target*1.5 ? -2 : 0)*(first ? 2 : 1);
  state.budgetBias = Math.max(-3,Math.min(12,state.budgetBias+step));
}

function useExit(game:Game): void {
  if (Math.abs(game.player.x-EXIT.x) >= 48 || game.player.y >= 58 || !game.doorOpen) return;
  if (game.room === 'landing' && game.player.build) { game.slot = 0; enterRoom(game,'combat'); }
  else if (game.room === 'combat') {
    if (game.slot === 0) { game.slot = 1; enterRoom(game,'combat'); }
    else if (game.slot === 1) enterRoom(game,'shrine');
    else enterRoom(game,'boss');
  } else if (game.room === 'shrine' && game.shrineUsed) { game.slot = 2; enterRoom(game,'combat'); }
  else if (game.room === 'boss' && game.boss && game.boss.hp <= 0) {
    const request = planRequest(game)!;
    game.depth = request.depth; game.revision = request.revision;
    game.stretch = game.planner(request);
    game.slot = 0; enterRoom(game,'combat');
    emit(game,{type:'depth',x:game.player.x,y:game.player.y,tag:String(game.depth)});
  }
}

/** Input latching through dead-enemy filtering, shared with the strip. False when no tick advanced. */
export const PLAYER_WALK_SPEED=166, PLAYER_SPRINT_SPEED=215;

export function stepActors(game:Game, input:Input={}, allowSprint=false): boolean {
  game.events = [];
  const pressed = (key:keyof Game['inputLatch']) => !!input[key] && !game.inputLatch[key];
  const pause = pressed('pause'), interact = pressed('interact'), dodge = pressed('dodge'), item = pressed('item');
  const released = !input.fire && game.inputLatch.fire;
  game.inputLatch = {interact:!!input.interact,pause:!!input.pause,dodge:!!input.dodge,item:!!input.item,fire:!!input.fire};
  if (pause && game.status !== 'dead') game.paused = !game.paused;
  if (game.paused || game.status === 'dead') return false;
  game.time += DT; game.tick++; game.roomTime += DT;
  const player = game.player;
  player.shotCooldown = Math.max(0,player.shotCooldown-DT);
  player.itemCooldown = Math.max(0,player.itemCooldown-DT);
  player.dodgeCooldown = Math.max(0,player.dodgeCooldown-DT);
  player.invulnerable = Math.max(0,player.invulnerable-DT);
  player.hitFlash = Math.max(0,player.hitFlash-DT);
  if (input.aimX !== undefined && input.aimY !== undefined) player.angle = Math.atan2(input.aimY-player.y,input.aimX-player.x);
  const movement = unit(input.moveX ?? 0,input.moveY ?? 0), before = {x:player.x,y:player.y};
  const hostileZones = game.zones.filter(zone => zone.owner === 'enemy' && zone.life > 0 && zone.armIn <= 0 && inZone(player,zone));
  const slow = Math.max(0,...hostileZones.map(zone => zone.slow));
  const netted = hostileZones.some(zone => zone.kind === 'net');
  if (dodge && player.dodgeCooldown <= 0 && player.dodgeTime <= 0) {
    player.dodgeTime = 0.18;
    game.roomState.nettedDodge = netted;
    player.dodgeCooldown = DODGE_COOLDOWN*(player.build?.perks.undertow ? 0.65 : 1)*(1-0.08*(game.carry?.upgrades.stride ?? 0))*(game.liveKit && player.build?.perks.barnaclePlate ? 1.2 : 1);
    player.dodgeCooldown *= simpleRelicScale(game,'quickStep')*forgeDodge(player.build);
    player.dodgeX = movement.x || movement.y ? movement.x : Math.cos(player.angle);
    player.dodgeY = movement.x || movement.y ? movement.y : Math.sin(player.angle);
    if (game.liveKit) player.dodgeAt = game.tick;
    if (player.hunterMemory) player.hunterMemory.lastDodge={x:player.x,y:player.y,dx:player.dodgeX,dy:player.dodgeY};
    if(game.relicKit) onPlayerRelicDodge(game,before);
  }
  if (player.dodgeTime > 0) {
    const dodgeScale = (game.roomState.nettedDodge ? 0.5 : 1)*simpleRelicScale(game,'longStep');
    move(player,player.dodgeX*510*DT*dodgeScale,player.dodgeY*510*DT*dodgeScale,PLAYER_RADIUS,game.walls,game.arena);
    player.dodgeTime = Math.max(0,player.dodgeTime-DT);
    if (player.dodgeTime === 0) onDodgeEnd(game);
  } else {
    const speed=(allowSprint && input.sprint ? PLAYER_SPRINT_SPEED : PLAYER_WALK_SPEED)*simpleRelicScale(game,'lightBoots')*forgeStride(game);
    move(player,movement.x*speed*DT*(1-slow),movement.y*speed*DT*(1-slow),PLAYER_RADIUS,game.walls,game.arena);
  }
  if(game.relicKit) stepPlayerRelics(game,before,allowSprint&&!!input.sprint,(damage,source)=>payRelicDamageDebt(game,damage,source));
  player.vx = (player.x-before.x)/DT; player.vy = (player.y-before.y)/DT;
  player.still = distance(player,before) < 0.01 ? player.still+DT : 0;
  if(game.relicKit) stepWeaponRelics(game,allowSprint&&!!input.sprint&&player.dodgeTime<=0,(target,amount)=>damageEnemy(game,target,amount,null));
  if (interact) interaction(game);
  if (item && player.build?.item && player.itemCooldown <= 0 && ITEM_USE[player.build.item](game)) {
    player.itemCooldown = ITEMS[player.build.item].cooldown;
    emit(game,{type:'item',x:player.x,y:player.y,tag:player.build.item});
  }
  sampleAttackEvidence(game,!!input.fire,released);
  const shotsBefore=player.shots;
  if (player.build) WEAPON_FIRE[player.build.weapon](game,!!input.fire,released,input);
  if (player.hunterMemory) {
    player.hunterMemory.fireAgo=player.shots>shotsBefore ? 0 : player.hunterMemory.fireAgo+DT;
    if (player.shots>shotsBefore) player.hunterMemory.fired=true;
    player.hunterMemory.pause=input.fire ? 0 : player.hunterMemory.pause+DT;
  }
  tickZones(game);
  if(game.teammateCover)planTeammateCover(game);
  for (const enemy of game.enemies) {
    const old = {x:enemy.x,y:enemy.y};
    enemy.hitFlash = Math.max(0,enemy.hitFlash-DT);
    if (enemy.entry) {
      advanceEntry(enemy);
      continue;
    }
    const oldPhase=enemy.phase;
    ENEMY_AI[enemy.kind].update(game,enemy);
    if(game.relicKit) aimAtRelicDecoy(game,enemy,oldPhase);
    enemy.vx = (enemy.x-old.x)/DT; enemy.vy = (enemy.y-old.y)/DT;
  }
  for (const enemy of game.parked ?? []) advanceEntry(enemy);
  if (game.boss) { game.boss.hitFlash = Math.max(0,game.boss.hitFlash-DT); updateBoss(game,game.boss); }
  advanceProjectiles(game);
  recordTick(game,input);
  game.effects = game.effects.filter(effect => { effect.life -= DT; return effect.life > 0; });
  game.enemies = game.enemies.filter(enemy => enemy.hp > 0);
  return true;
}

/** Exactly one fixed simulation step. Browser time and rendering never enter this module. */
export function step(game:Game, input:Input={}): void {
  if (!stepActors(game,input)) return;
  const player = game.player;
  if (player.hp <= 0) {
    game.status = 'dead';
    if (game.room === 'combat' || game.room === 'boss') logDeath(game);
    game.message = 'Depth '+game.depth+' · '+game.kills+' kills. Restart at Lantern Landing.';
    return;
  }
  if (game.room === 'combat' && !game.doorOpen) {
    activateWaves(game);
    if (game.enemies.length === 0 && game.waveIndex >= (game.plan?.waves.length ?? 0)) finishCombat(game);
  }
  if (game.boss && game.boss.hp <= 0 && !game.doorOpen) {
    game.doorOpen = true;
    game.profile = foldRoom(game.profile,game.live,game.entryHp);
    heal(game,6+4*(game.carry?.upgrades.mending ?? 0));
    game.effects.push({kind:'bell',x:game.boss.x,y:game.boss.y,radius:180,life:1.6,maxLife:1.6});
    game.message = 'The bell falls. The stair descends to depth '+(game.depth+1)+'.';
    emit(game,{type:'clear',x:game.boss.x,y:game.boss.y});
  }
  useExit(game);
}

export function logDeath(game:Game): void {
  const plan = game.plan, build = game.player.build!;
  const hit = game.events.filter(event => event.type === 'playerHit').pop();
  const enemies = [...game.enemies.map(enemy => enemy.kind+(enemy.affix ? ` (${enemy.affix})` : '')), ...(game.boss ? [game.boss.id] : [])];
  game.rooms.push({depth:game.depth,slot:game.slot,target:plan?.target ?? 0,predicted:plan?.predictedLoss ?? 0,observed:1,cleared:false,time:game.roomTime,fallback:plan?.fallback ?? false,counters:[...(plan?.counters ?? [])],weapon:build.weapon,features:[...(plan?.features ?? [])],
    death:{seed:game.seed,runId:game.runId,room:game.room as 'combat'|'boss',weapon:build.weapon,perks:{...build.perks},item:build.item,maxHp:game.player.maxHp,
      killedBy:hit?.tag ?? 'unknown',attack:game.boss?.action ?? null,enemies,damageTaken:game.live.damageTaken,damageTakenBy:{...game.live.damageTakenBy},kills:game.kills}});
}

export function stateHash(game:Game):string {
  const {combatRng,decorationRng,planner,carry,...state} = game;
  // Applied hit amounts are presentation metadata; preserve hashes from before that field existed.
  const events=state.events.map(({amount: _amount,...event})=>event);
  return hashValue({state:{...state,events}});
}

export function hashValue(input:unknown):string {
  const rounded = JSON.stringify(input,(_key,value) => {
    if (typeof value === 'number') return Math.round(value*10000)/10000;
    if (value instanceof Set) return [...value].sort((a,b) => a-b);
    return value;
  });
  let hash = 2166136261;
  for (const char of rounded) hash = Math.imul(hash ^ char.charCodeAt(0),16777619);
  return (hash >>> 0).toString(16).padStart(8,'0');
}
