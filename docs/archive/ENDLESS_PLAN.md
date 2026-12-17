# Below the Bell: Endless Descent implementation plan

## 0. Why the game is easy now

All numbers below come from the current source.

| Area | Current values | What that means in play |
|---|---|---|
| Threat volume | `planner.ts:147` budget 4 and 5. Costs are 1/2/3 (`planner.ts:62`). | 2–3 enemies per room and about 5 enemies in a whole descent. |
| Planner targets | `planner.ts:137` aims for 0.10 and 0.20 HP loss. | The director deliberately plans for the player to lose about 30 HP before the boss. |
| Enemy HP | `simulation.ts:192`: Mudskipper 20, Warden 30, Caster 24. | Reed Repeater DPS = 6/0.13 = 46 (64 with Quick Recovery). Shell Fan point-blank = 5×9/0.52 = 87 DPS. Echo = 32 DPS plus a rebound. Most enemies die in under 1 s. |
| Enemy damage | Mudskipper 12 per ~2.5 s cycle (0.72+0.38+1.1+0.3), about 4.8 DPS. Caster 10 per ~2.35 s, about 4.3 DPS. Warden 8. | Player has 100 HP, 0.55 s i-frames after a hit and a +30 heal at the shrine. |
| Chase and kiting | Enemies move at 42 px/s; the player moves at 166 px/s (`simulation.ts:396`, `:524`). Mudskippers stop at 140 px. Casters never move. | Kiting is free. |
| Caster shot | One straight shot at 330 px/s after a 0.95 s telegraph. | The player can strafe 158 px during the warning, against a needed sidestep of about 14 px. |
| Bell Keeper | 180 HP, about 4 s of Reed Repeater fire. No ranged attack. Pulse reaches only 190 px, and minimax scores it −2 when distance > 190. Charge scores −4 vs a dodge. Dodge cooldown is 1.45 s against a boss cooldown of 3.4–4.5 s plus 0.85–1.1 s recovery. | Standing more than 210 px away and dodging charges beats it. The champion snapshot has no player history. |
| Adaptation | The planner sees only `weapon`, `perk` and `slot`. No habit is ever recorded, despite spec §"Combat vocabulary". | Nothing counters how the player actually plays. |
| Pressure structure | One wave per room. No affixes, no depth and no scaling. | Every room plays alike. |

## 1. Target design (shared numbers)

**Flow, endless.** One depth is:

`landing → combat0 → combat1 → shrine → combat2 → boss → stair → depth+1 combat0 …`

- Death shows a summary: depth, kills, the learned profile and the counters used. It then offers a restart at the landing.
- `D = depth − 1`.

**Scaling curves.** These live in `difficulty.ts` and are frozen after P0.

| Quantity | Formula |
|---|---|
| Room budget | `B(d,s) = min(40, 6 + floor(2.2·D) + s)`, where s ∈ {0,1,2}. Depth 1: 6/7/8. Depth 5: 14/15/16. Depth 10: 25/26/27. |
| Wave split | Wave 0 ≤ 55% of B. Waves 1–2 trigger when living cost ≤ 40% or at time t ∈ [6, 14] s, chosen by SA. Max 9 enemies alive. |
| Enemy HP | ×`(1 + 0.14·D)` |
| Enemy damage | ×`min(2.0, 1 + 0.07·D)` |
| Enemy speed | ×`min(1.30, 1 + 0.03·D)` |
| Telegraph | ×`max(0.75, 1 − 0.025·D)`, with an absolute floor of **0.35 s**. |
| Recover | ×`max(0.70, 1 − 0.03·D)`, with a floor of 0.45 s. |
| Reveal | ≥ 0.9 s. |
| Affixes | SA may add an affix when `D ≥ 1`. The affix costs +1 budget. At most `min(0.5, 0.06·D)` of spawns carry one. |
| Loss target | `L(d,s) = min(0.45, 0.14 + 0.025·D) × [0.8, 1.0, 1.3][s]` |
| Boss HP | Keeper 420, Matron 520, Choir 3×180, each ×`(1 + 0.2·D)`. Rotation: `['keeper','matron','choir'][D % 3]`. Phase 2 starts at 50% HP, and from D ≥ 3 phase 2 is always enabled. |
| Player | 100 HP, 166 px/s, dodge 0.18 s / cooldown 1.45 s. Hit i-frames drop from 0.55 to **0.40** s. Clearing a room heals 6. The shrine heals 25% of max HP. |
| Adaptive budget | Production only. If the loss EMA is below `L − 0.08` for 2 rooms, add +1 budget; if above `L + 0.12`, subtract 1. Bounded ±3. `PlanRequest.adaptiveBudget=false` in research mode. |

**Base enemy stats at depth 1.** Values live in `content.ts`.

| Kind | Cost | HP | Speed | Telegraph / active / recover | Damage | Behaviour | Counters (Tactic) | Opening left |
|---|---|---|---|---|---|---|---|---|
| mudskipper | 1 | 34 | 95 | 0.55 / 0.32 / 0.8 | 14 | Lunges at 430 px/s from ≤ 200 px; approaches to 120 px | strafe, far | Lunge lane drawn; long recover |
| warden | 2 | 70 | 70 | 0.5 / 0.2 / 0.8 | 16 | Frontal guard cos > 0.35; turns 2.2 rad/s; bash r 58 | sustain, bank | Flank faster than it turns; mortar or chakram over the guard |
| caster | 3 | 40 | 80 (kites to 260–360) | 0.8 / 0.2 / 0.9 | 12 | 360 px/s shot; 3-shot fan (±0.22 rad) from D ≥ 2 | close, burst | Slower than the player; cover blocks it |
| lamprey | 2 | 22 | 150 | 0.4 / 0.25 / 0.7 | 10 | Paths to `player − aimDir·90` (your back) | far, static, sustain | 22 HP; fragile to any hit |
| acolyte | 3 | 46 | 55 | toll every 5 s, 0.6 s | — | Aura r 120: allies get −20% damage taken and +frontal guard | burst, sustain | Weak alone; kill first ends the aura |
| diver | 3 | 38 | 90 | submerged 1.6 s (untargetable, bubbles); surfaces 0.6 s telegraph; 4-shot radial | 10 | Exposed 1.4 s taking ×1.5 damage | sustain, far | Emergence spot telegraphed |
| siltMortar | 3 | 44 | 0 | marker 1.1 s, r 46 | 16 | Lobs at the player's position and ignores walls and LOS | cover, static | Stationary; marker readable |
| mirrorCrab | 3 | 60 | 60 | turns 1.2 rad/s | 8 claw | Reflects frontal (cos > 0.5) player shots as enemy shots at 50% damage | bank, sustain | Back 120° exposed; lob, chakram and wake pulse are not reflected |
| netWeaver | 2 | 36 | 70 | 0.8 lane | 0 | Net lane 30×300 lasts 3 s: −45% speed, dodge distance ×0.5 | dodge, close | Lane visible; ignores the player outside the lane |
| swarmling ×3 | 2 | 9 each | 140 | 0.3 / 0.15 / 0.5 | 5 | Pack | burst (single-target), static | Dies to any AoE, pellet or pierce |

**Affixes.** Each costs +1.

| Affix | Effect | Counters | Opening |
|---|---|---|---|
| armored | Frontal guard | sustain | Flanks |
| swift | Speed ×1.35 | far | −20% HP |
| deflecting | Bounced shots deal 0 | bank | Direct shots hit full |
| anchored | Immune to wake pulse, stun and knockback | dodge-perk builds | Takes ×1.15 from direct shots |
| vengeful | Death ring r 70 after a 0.5 s telegraph, 12 damage | close, burst | Dodge through it |
| splitting | Splits into 2 swarmlings | burst | Low HP split |

**Arsenal.**

| Weapon | Stats | Prior tactic weights | Counters used against it | Opening kept |
|---|---|---|---|---|
| echo (existing) | 22 damage, cd 0.56, 300 px/s, 1 bounce | bank .6, cover .5, far .4 | mirrorCrab, deflecting, siltMortar | Direct shots, crab back, mortar marker |
| reed (existing) | 7 damage, cd 0.12, 580 px/s | sustain .7, far .5, strafe .5 | warden/armored, diver, lamprey | Flank wardens, diver exposure ×1.5, lamprey 22 HP |
| fan (existing) | 5×10, cd 0.52, life 0.46 | close .8, burst .7 | caster kite, netWeaver, vengeful | Casters slower than the player, net lanes visible, dodge the ring |
| lance (new) | Hold to charge 0.75 s: 55 damage, pierce all, 900 px/s. Tap: 12. | burst .6, static .6, far .5 | swarmling, lamprey, swift | Tap shots kill swarmlings; pierce lines up packs |
| mortar (new) | Lob to cursor, 0.6 s flight, 30 damage r 48, ignores walls, cd 0.9, min range 90 | cover .7, far .6 | lamprey, mudskipper, swift rushers | Rushers telegraph lunges; Wardens and crabs are helpless against it |
| chakram (new) | Out 260 px then returns; 14 damage per pass, pierces, one in flight | strafe .6, mid | acolyte, anchored, mirrorCrab front (chakram is *not* reflected, but is blocked by guard) | Return pass hits the guard's back |

**Perks.** Stackable where noted.

| Perk | Effect | SA counter | Opening |
|---|---|---|---|
| secondEcho (1) | +1 bounce | deflecting | Direct shots |
| quickRecovery (2) | −28% cd per stack, multiplicative | armored, acolyte | Flank |
| wakeStep (1) | Dodge-end pulse 14 damage r 74 | anchored, netWeaver | Anchored takes ×1.15 direct |
| piercing (1) | Shots pierce 1 | Spread pads (≥ 160 px apart) | Spread enemies are isolated |
| heavyShell (1) | Fan +2 pellets; others +15% damage | caster kite | — |
| lanternHeart (3) | +25 max HP | Budget +1 per stack | — |
| undertow (1) | Dodge cd ×0.65 | netWeaver; boss adds dodge replies | Net is visible |
| riptide (1) | +25% damage beyond 220 px | lamprey, swift | Lamprey fragile |
| brineSkin (1) | First hit per room negated | swarmling chip | AoE |
| echoMark (1) | Hit marks 3 s, +20% damage taken | splitting | — |
| bellToll (1) | Every 6th shot stuns 0.4 s | anchored | ×1.15 |
| stillWater (1) | +30% damage after standing still 0.5 s | siltMortar | Marker 1.1 s |

**Items.** One active slot, Q key, offered at the shrine.

| Item | Effect | Counter | Opening |
|---|---|---|---|
| smokeLantern | cd 12; 3 s cloud r 70 blocks enemy LOS | siltMortar (no LOS needed) | — |
| tideWard | cd 14; 1.5 s bubble blocks projectiles | Rushers, warden | — |
| anchorMine | cd 8; 40 damage r 50, arms in 0.5 s | Casters stay far; divers | — |
| blinkShell | cd 10; teleport 140 px, walls respected | Nets cancel blink inside a net | — |

**Shrine.** Offers 3 rewards chosen by SA from the legal pool: perk stack, item or max-HP. The player takes one plus the heal.

**Behaviour profile.** Recorded live every tick by `profile.ts` and folded per room with EMA α = 0.35.

- range histogram while firing: close < 140, mid 140–300, far > 300
- `meanRange`
- `coverShare`: shots with LOS to the nearest threat blocked and a wall within 60 px, divided by opportunities (wall within 80 px). `null` if there were no opportunities.
- `bankShare`: damage from bounced shots, divided by damage dealt
- `accuracy`
- `dodgesPerMin`
- dodge direction shares toward / lateral / away relative to the nearest threat
- `reactiveDodge`: dodges started while a telegraph targets the player, divided by all dodges
- `strafeCW` ∈ [−1, 1]: orbit sign around the target
- `stillFiring`
- `damageTakenBy` per source
- `killOrder`: 0 = nearest-first, 1 = ranged-first
- `itemUses`
- `clearTime`
- `lossFraction`
- `bossReplies`: reply histogram classified at each boss decision point + 1.0 s

`tacticWeights(profile, build)` blends the weapon prior and observed values as `prior·2/(2+rooms) + obs·rooms/(2+rooms)`. Missing (`null`) observations fall back to the prior.

**How SA consumes the profile.**

- `match_i = max over t ∈ ENEMIES[k].counters ∪ AFFIX.counters of w_t`.
- Predictor:
  `pred = clamp(0.011·Σ cost_i·dmgScale(d)·(1+0.6·match_i) + 0.05·simultaneity + 0.04·rangedShare + 0.03·flankShare − 0.04·cover − 0.05·opening − 0.02·perkOpenings − 0.03·healthMargin, 0, 1)`
  - P1 recalibrates the coefficients with `scripts/calibrate-predictor.ts` and publishes them in `planner.ts`.
- Energy:
  `E = mean|pred−L| + 0.5·worst + 0.15·repetition + 0.15·noOpening + 0.2·max(0, counterShare−0.6)/0.4 + 0.10·(1 − habitCoverage)`
  - `habitCoverage` = the share of the top-2 tactic weights countered by at least one enemy in the stretch.
- Hard constraints:
  - geometry is legal
  - each room's budget is spent exactly
  - counter-tagged cost ≤ 0.6·B
  - every counter enemy's `weakTo` intersects the build's tools, or the room has an opening affordance
  - pads ≥ 142 px from ENTRY
  - reveal and telegraph floors are respected
- The planner plans 3 rooms per depth with K = 900 proposals.
  - Temperature: T 0.08 → 0.001, geometric.
  - Moves: shell, cover, swap equal-cost kind, pad, affix toggle, move a spawn between waves, swap equal-cost enemies across rooms, wave timing, swap a shrine offer.
- Replanning happens after every clear and after the shrine. Only unseen rooms change; visited and current rooms are frozen.
- Shrine offers: at least one offer must be in `weakTo` of the dominant counter in combat2. This is the "opening via build".

**How the champion consumes the profile.** Minimax only, deterministic.

- Reply catalog: `stand, strafeL, strafeR, dodgeL, dodgeR, dodgeThrough, retreat, cover, close`.
- Legality removes a dodge on cooldown, a wall-blocked dodge, and cover with no wall within 120 px.
- **Repertoire pruning:**
  - `stand`, `strafeL`, `strafeR` and the legal dodges are always kept.
  - `cover`, `retreat`, `close` and `dodgeThrough` are kept only if `bossReplies` share ≥ 0.08 or fewer than 6 decisions have been observed.
  - Effect: repetitive players face sharper worst cases. The opening is to use an unmodelled reply, which the HUD hints at.
- Charge lead: `aimOffset = 0.25·sign(strafeCW)` rad when |strafeCW| > 0.4. It is baked into the committed and telegraphed lane, so it never reads future input.
- Rollouts: dt 1/30 over the horizon = telegraph + active (≤ 1.6 s).
- Value: `3·dealtFrac − 2·takenFrac − 0.5·recoverExposure + 0.3·position − 0.6·repetition(last 2)`.
- 2-ply search (action, reply, follow-up action, reply) when D ≥ 3 or in phase 2, with a budget of 8 ms p95.

## 2. Contracts (frozen at end of P0)

```ts
// src/crawler/content.ts — types frozen; P3 may tune numeric stats except cost/counters/weakTo
export type Weapon = 'echo'|'reed'|'fan'|'lance'|'mortar'|'chakram';
export type Perk = 'secondEcho'|'quickRecovery'|'wakeStep'|'piercing'|'heavyShell'|'lanternHeart'|'undertow'|'riptide'|'brineSkin'|'echoMark'|'bellToll'|'stillWater';
export type Item = 'smokeLantern'|'tideWard'|'anchorMine'|'blinkShell';
export type Kind = 'mudskipper'|'warden'|'caster'|'lamprey'|'acolyte'|'diver'|'siltMortar'|'mirrorCrab'|'netWeaver'|'swarmling';
export type Affix = 'armored'|'swift'|'deflecting'|'anchored'|'vengeful'|'splitting';
export type BossId = 'keeper'|'matron'|'choir';
export type Tactic = 'close'|'far'|'cover'|'bank'|'dodge'|'strafe'|'burst'|'sustain'|'static'|'item';
export type Tool = Weapon|Perk|Item;
export interface EnemyDef { cost:number; hp:number; speed:number; radius:number; telegraph:number; active:number; recover:number; damage:number; counters:Tactic[]; weakTo:Tool[]; ranged:boolean }
export interface WeaponDef { name:string; description:string; cooldown:number; speed:number; damage:number; life:number; spread:number[]; bounces:number; motion:Projectile['motion']; prior:Partial<Record<Tactic,number>> }
export interface PerkDef { name:string; description:string; maxStacks:number; counteredBy:(Kind|Affix)[] }
export interface ItemDef { name:string; description:string; cooldown:number; counteredBy:(Kind|Affix)[] }
export const ENEMIES: Record<Kind,EnemyDef>; export const AFFIXES: Record<Affix,{cost:1;counters:Tactic[];weakTo:Tool[]}>;
export const WEAPONS: Record<Weapon,WeaponDef>; export const PERKS: Record<Perk,PerkDef>; export const ITEMS: Record<Item,ItemDef>;
export type Reward = { type:'perk'; perk:Perk } | { type:'item'; item:Item } | { type:'heart' };
export interface Build { weapon:Weapon; perks:Partial<Record<Perk,number>>; item:Item|null; maxHp:number }

// src/crawler/difficulty.ts (P0, frozen)
export interface Scale { hp:number; damage:number; speed:number; telegraph:number; recover:number; affixShare:number }
export function scaleFor(depth:number): Scale;
export function roomBudget(depth:number, slot:0|1|2): number;
export function lossTarget(depth:number, slot:0|1|2): number;
export function bossFor(depth:number): BossId;
export const MIN_TELEGRAPH = 0.35, MIN_REVEAL = 0.9, MIN_RECOVER = 0.45;

// src/crawler/profile.ts (P0, frozen)
export interface Profile { rooms:number; range:{close:number;mid:number;far:number}; meanRange:number;
  coverShare:number|null; bankShare:number|null; accuracy:number|null; dodgesPerMin:number;
  dodgeDir:{toward:number;lateral:number;away:number}; reactiveDodge:number|null; strafeCW:number; stillFiring:number;
  damageTakenBy:Partial<Record<DamageSource,number>>; killOrder:number; itemUses:Partial<Record<Item,number>>;
  clearTime:number; lossFraction:number; bossReplies:Partial<Record<Reply,number>>; bossDecisions:number }
export interface LiveStats { /* per-room accumulators, opaque to others */ }
export const EMPTY_PROFILE: Profile;
export function recordTick(game:Game, input:Input): void;            // called by step()
export function foldRoom(profile:Profile, live:LiveStats, entryHp:number): Profile; // EMA α=0.35
export function tacticWeights(profile:Profile, build:Build): Record<Tactic,number>;
export function classifyReply(before:Point, after:Point, boss:Point, dodged:boolean, nearWall:boolean): Reply;

// src/crawler/planner.ts (P1 after P0)
export interface Spawn extends Point { kind:Kind; affix:Affix|null }
export interface Wave { trigger:'entry'|'cleared'|'time'; at:number; spawns:Spawn[]; altPads:Point[] }
export interface RoomPlan { shell:Shell; cover:number; walls:Rect[]; waves:Wave[]; budget:number; target:number;
  opportunity:string; counters:Tactic[]; predictedLoss:number; score:number; fallback:boolean }
export interface PlanRequest { seed:number; runId:number; revision:number; depth:number; build:Build; profile:Profile;
  frozen:(RoomPlan|null)[] /* length 3, non-null = keep */; adaptiveBudget:boolean; budgetBias:number }
export interface StretchPlan { key:string; depth:number; revision:number; rooms:[RoomPlan,RoomPlan,RoomPlan];
  offers:[Reward,Reward,Reward]; energy:number; proposals:number; legalProposals:number; fallback:boolean }
export type Planner = (req:PlanRequest) => StretchPlan;
export function planStretch(req:PlanRequest): StretchPlan;
export function legalRoom(p:RoomPlan, build:Build): boolean;
export function requestKey(req:PlanRequest): string;   // stable hash, used by worker cache
// makeRng, WIDTH, HEIGHT, ENTRY, EXIT, Point, Rect, Shell stay exported here

// src/crawler/champion.ts (P2)
export type BossAction = 'pulse'|'shield'|'charge'|'hold'|'toll'|'sweep'|'summon'|'flood'|'volley';
export type Reply = 'stand'|'strafeL'|'strafeR'|'dodgeL'|'dodgeR'|'dodgeThrough'|'retreat'|'cover'|'close';
export function minimax<A extends string,R extends string>(table:Partial<Record<A,Partial<Record<R,number>>>>, replies:R[], order:readonly A[]): A;
export interface BossSnapshot { id:BossId; depth:number; phase2:boolean; boss:Point; bodies:Point[]; hpFraction:number;
  player:Point&{hp:number;maxHp:number;dodgeCooldown:number;vx:number;vy:number}; walls:Rect[];
  incoming:number; cooldowns:Partial<Record<BossAction,number>>; lastActions:BossAction[]; legal:BossAction[] }
export interface Decision { action:BossAction; aimOffset:number; replies:Reply[]; table:Record<string,Record<string,number>>; plies:1|2; ms?:never }
export function chooseBossAction(s:BossSnapshot, profile:Profile): Decision;

// src/crawler/bosses.ts (P2)
export interface Boss extends Point { id:BossId; hp:number; maxHp:number; phase:'telegraph'|'active'|'recover'; action:BossAction;
  timer:number; angle:number; aimX:number; aimY:number; hit:boolean; decisions:number; lastActions:BossAction[];
  cooldowns:Partial<Record<BossAction,number>>; phase2:boolean; bodies:(Point&{hp:number})[]; hitFlash:number }
export function spawnBoss(id:BossId, depth:number): Boss;
export function updateBoss(game:Game, boss:Boss): void;      // calls chooseBossAction at recover end
export function bossShot(game:Game, boss:Boss, shot:Projectile): 'hit'|'block';

// src/crawler/enemies.ts (P3)
export interface EnemyAI { update(game:Game, e:Enemy):void; onShot?(game:Game, e:Enemy, shot:Projectile):'hit'|'block'|'reflect'|'ignore'; onDeath?(game:Game, e:Enemy):void }
export const ENEMY_AI: Record<Kind,EnemyAI>;

// src/crawler/arsenal.ts (P3)
export const WEAPON_FIRE: Record<Weapon,(game:Game, held:boolean, released:boolean)=>void>;
export const ITEM_USE: Record<Item,(game:Game)=>boolean>;
export function onDodgeEnd(game:Game): void;
export function damageMultiplier(game:Game, target:Enemy|Boss, shot:Projectile): number;
export function onPlayerHit(game:Game, damage:number): number; // brineSkin etc.; returns damage applied

// src/crawler/combat.ts (P0, frozen) — shared primitives
export type DamageSource = Kind|BossId|'projectile'|'zone'|'vengeful';
export interface Projectile extends Point { id:number; vx:number; vy:number; life:number; bounces:number; bounced:boolean; damage:number;
  owner:'player'|'enemy'; source:Weapon|Kind|BossId; motion:'shot'|'pierce'|'lob'|'boomerang'; pierce:number; hitIds:number[];
  tx?:number; ty?:number; flight?:number; t?:number; radius?:number }
export interface Zone extends Point { id:number; kind:'net'|'flood'|'smoke'|'mine'|'mark'|'ward'|'aura'; r:number; w?:number; h?:number; angle?:number;
  life:number; maxLife:number; owner:'player'|'enemy'; slow:number; dps:number; blocksSight:boolean; armIn:number }
export type GameEvent = { type:'shot'|'hit'|'block'|'reflect'|'telegraph'|'death'|'wave'|'clear'|'decision'|'depth'|'item'|'counter'|'playerHit'; x:number; y:number; tag?:string };
export function hurtPlayer(game:Game, damage:number, source:DamageSource): boolean;
export function damageEnemy(game:Game, target:Enemy|Boss, amount:number, shot:Projectile|null): void;
export function spawnProjectile(game:Game, p:Omit<Projectile,'id'|'hitIds'|'bounced'>): Projectile;
export function addZone(game:Game, z:Omit<Zone,'id'>): Zone;
export function emit(game:Game, e:GameEvent): void;
// src/crawler/geometry.ts (P0, frozen): collides, move, wallHit, circleHit, lineOfSight(a,b,walls,zones?), distance, unit, turnToward

// src/crawler/simulation.ts (P0, frozen API)
export type RoomId = 'landing'|'combat'|'shrine'|'boss';
export interface Input { moveX?:number; moveY?:number; aimX?:number; aimY?:number; fire?:boolean; dodge?:boolean; interact?:boolean; item?:boolean; pause?:boolean }
export interface Enemy extends Point { id:number; kind:Kind; affix:Affix|null; hp:number; maxHp:number;
  phase:'reveal'|'idle'|'telegraph'|'active'|'recover'|'submerged'; timer:number; angle:number; aimX:number; aimY:number;
  hit:boolean; vx:number; vy:number; hitFlash:number; stun:number; slow:number; marked:number; scratch:number; born:number }
export interface Player extends Point { hp:number; maxHp:number; build:Build|null; shotCooldown:number; charge:number; itemCooldown:number;
  dodgeCooldown:number; dodgeTime:number; invulnerable:number; dodgeX:number; dodgeY:number; angle:number; vx:number; vy:number; still:number; shots:number; hitFlash:number }
export interface Game { seed:number; runId:number; revision:number; depth:number; slot:0|1|2; room:RoomId;
  status:'playing'|'dead'; paused:boolean; time:number; tick:number; roomTime:number; player:Player; walls:Rect[];
  enemies:Enemy[]; projectiles:Projectile[]; zones:Zone[]; effects:Effect[]; events:GameEvent[]; boss:Boss|null;
  stretch:StretchPlan|null; plan:RoomPlan|null; waveIndex:number; shrineUsed:boolean; doorOpen:boolean; message:string;
  profile:Profile; live:LiveStats; entryHp:number; grossDamage:number; healing:number; kills:number; bellHits:number;
  counterNote:string; rooms:RoomLog[]; combatRng:()=>number; decorationRng:()=>number; planner:Planner;
  cheats:{invulnerable?:boolean}; inputLatch:Record<'interact'|'pause'|'dodge'|'item'|'fire',boolean>; nextId:number }
export interface RoomLog { depth:number; slot:number; target:number; predicted:number; observed:number; cleared:boolean; time:number; fallback:boolean; counters:Tactic[] }
export function createGame(seed?:number, planner?:Planner, cheats?:Game['cheats']): Game;
export function step(game:Game, input?:Input): void;   // clears game.events at start of each step
export function restart(game:Game): void;
export function planRequest(game:Game): PlanRequest|null; // what the next door will request (for worker prefetch)
export function stateHash(game:Game): string;          // FNV-1a over rounded positions/hp/rng-independent state
export const DT = 1/60, PLAYER_RADIUS = 11, DODGE_COOLDOWN = 1.45, RACKS, PRACTICE_BELL, SHRINE_POINTS /* 3 */;
```

RNG streams: `combat`, `loot`, `decoration`, `affix`, plus planner `stretch-${depth}-${replan}` (proposals and acceptance separate).

Simulation, planner, champion, bosses, enemies, arsenal, combat and profile never use `Math.random`, `Date` or `performance`. The Crawler alone measures latency.

## 3. Work packages

### P0: Contracts + sim core refactor (sequential, first). Strong model (Codex high).

**Owns.**

| Status | Files |
|---|---|
| New | `content.ts`, `difficulty.ts`, `profile.ts`, `combat.ts`, `geometry.ts`, `bots.ts` |
| Rewrite | `simulation.ts` |
| Seed stubs, ownership then transfers | `enemies.ts`, `arsenal.ts`, `bosses.ts` |
| Signature changes only | `planner.ts`, `champion.ts` |
| Rewritten | `tests/crawler.test.ts`, `package.json` (`"test": "node --test tests/*.test.ts"`) |

All `src/crawler/` files are listed without the prefix.

**Tasks.**

1. Move geometry helpers verbatim into `geometry.ts`. Add `zones` to `lineOfSight`, which smoke blocks.
2. Build the `combat.ts` projectile core: motions `shot`, `pierce`, `lob` and `boomerang`.
   - `lob` ignores walls and resolves an AoE at `t ≥ flight`. It leaves a `mark` zone during flight.
   - `boomerang` reverses toward the owner at `life/2`. `hitIds` resets on return.
   - Zones tick slow, dps, arm time and life.
3. Port the existing 3 enemies into `ENEMY_AI`. Map the new kinds temporarily: lamprey, swarmling, netWeaver and mirrorCrab use mudskipper AI; acolyte, diver and siltMortar use caster AI.
4. Port the existing weapons into `WEAPON_FIRE`. The new weapons temporarily fire like reed.
5. Port the Bell Keeper to `bosses.ts` with the old 4 actions, mapped to the new champion signature through an adapter.
6. Room flow:
   - Endless depth loop with `slot` and waves. Reinforcements use the first `altPad` that is ≥ 180 px from the player, reveal ≥ `MIN_REVEAL`, and emit a `wave` event.
   - Apply scaling at spawn.
   - Room-clear heal 6. Write a `RoomLog`.
   - `foldRoom` on clear, then replan through `game.planner(planRequest(game))`, freezing visited and current rooms.
   - Shrine takes 3 offers from `stretch.offers`.
   - Item on Q.
   - Lance hold/release uses `fire` latch edges.
7. `planner.ts` adapter: `planStretch` wraps the current per-room SA 3 times with the new budgets.
   - All enemies go in wave 0 with `affix: null`.
   - Offers come from the loot stream.
   - Keep the existing SA code intact for P1.
8. `bots.ts`: export the `walk`, `directionTo` and `attackInput` controllers (moved from the test) plus tactic bots `mobile`, `cover`, `close` and `dodgy`. Each has the signature `(game) => Input`.

**Verification.**

- `npx tsc --noEmit`
- `node --test tests/*.test.ts`
- `tests/crawler.test.ts` must cover:
  - landing → equip → 3 combat rooms + shrine → boss → depth 2, under `cheats.invulnerable`
  - a 3000-tick seeded random-input replay run twice gives an identical `stateHash`
  - monotone `scaleFor` and `roomBudget`; telegraph never below 0.35 at depth 40
  - the close bot yields `profile.range.close > 0.6`; the cover bot yields `coverShare > 0.4`
  - the restart test is preserved
  - no reveal-time damage (the old test is ported)
- The forbidden-API check must return no hits:
  - `rg "Math.random|Date\.|performance\." src/crawler --glob "!Crawler.tsx" --glob "!render.ts" --glob "!art.ts"`
- `npm run build`

### P1: Build-aware SA stretch planner + calibration. Strong model.

**Owns.** `planner.ts`, `planning.worker.ts` (message `{req:PlanRequest}` → `{key, plan}`), `scripts/calibrate-predictor.ts` (new), `tests/planner.test.ts` (new).

**Tasks.**

- Implement the §1 SA inputs, moves, predictor, energy and constraints over 3 rooms, waves and affixes.
- Add 2 new shells, `cistern` and `belfryStair`, with 16 pads.
- Opening affordances per weapon: echo bank, reed lanes, fan pinch, lance line-up (≥ 2 pads collinear within 20 px), mortar cluster behind cover, chakram corridor.
- Add text for `opportunity` and `counters` (for HUD use).
- Fallback catalog: a legal low-pressure plan per budget.
- Calibration script: run `bots.ts` tactic bots over 12 dev seeds × 6 weapons × depths 1, 3, 6 with `cheats` off. Fit coefficients by least squares (plain arrays, no dependency) and print the table. Paste the result into `planner.ts`.

**Verification.** `node --test tests/planner.test.ts` must show:

- Determinism: deep-equal on the same request.
- Legality: seeds 1..20 × 6 weapons × depths 1, 3, 7. Exact budgets, counterShare ≤ 0.6, every counter enemy has an opening.
- A frozen room is unchanged after a replan.
- Tiny-kit enumeration: SA's best ≥ the brute-force optimum, and SA reaches it on 9 of 10 seeds.
- Counterfactual at the same seed: a close-heavy profile vs a far-heavy one changes the counter sets (close → caster/netWeaver present; far → lamprey/diver present).
- A weapon-only profile at depth 1 gives 3 distinct shells across echo/reed/fan.
- Latency: p95 < 60 ms over 50 plans, measured in the test only.

Also: `npx tsc --noEmit`, `node scripts/calibrate-predictor.ts`. Rerun the calibration after P3 merges.

### P2: Minimax champion + 3 bosses. Strong model.

**Owns.** `champion.ts`, `bosses.ts`, `tests/champion.test.ts` (new).

**Tasks.**

- Bosses:
  - Keeper: pulse ring 0→230 with a 40° gap marked in the telegraph, shield, charge, hold; phase 2 adds toll (3 staggered rings) and sweep (120° arc r 110).
  - Matron: volley (5-shot fan), flood (3 lanes, 1 safe, 8 dps + slow), summon (2 swarmling packs on visible pads, 1 s reveal), hold; phase 2 adds summoning an acolyte.
  - Choir: 3 bodies with individual HP. Group actions: volley, a pulse in sync, one body charges, two shield one. Killing a body removes the actions that depend on it.
- Phase-based values and cooldowns are the §1 values. Telegraphs ≥ 0.45 s.
- Implement §1 legal replies, repertoire pruning, rollouts, 2-ply search and charge lead. Ties use fixed `order`. No RNG.
- Record `bossReplies` through `classifyReply` (imported from `profile.ts`) 1.0 s after each decision. Bosses write `game.profile.bossReplies` and `bossDecisions` only.

**Verification.** `node --test tests/champion.test.ts` must show:

- The old fixture: `minimax({charge:{stand:6,dodge:-4},pulse:{stand:2,dodge:1}}, ['stand','dodge'], order)` returns `pulse`; with `['stand']` it returns `charge`.
- A profile with no cover → `cover` reply pruned and the decision differs from the full catalog on the scripted snapshot.
- The committed angle and aim do not change while the player moves during the telegraph.
- Each boss is beaten by `bots.ts` at depth 1 and depth 4 without cheats on seed 171, within 9000 ticks.
- A repeat-one-reply bot loses more HP than a mixed bot at depth 4.
- Decision p95 < 8 ms.
- `npx tsc --noEmit`

### P3: Enemies, affixes, weapons, perks, items. Strong/mid model (Codex).

**Owns.** `enemies.ts`, `arsenal.ts`, `content.ts` (numeric tuning only; types, keys, `cost`, `counters` and `weakTo` are frozen), `tests/combat.test.ts` (new).

**Tasks.** Implement every §1 enemy, affix, weapon, perk and item with its stated counter and opening. Use only `combat.ts`/`geometry.ts` primitives and emit events for telegraphs. Each enemy damage path must pass through `telegraph` ≥ `max(MIN_TELEGRAPH, scaled)`.

**Verification.** `node --test tests/combat.test.ts` must show:

- Generic over all `Kind` × depths 1 and 10: the first player damage tick > reveal + telegraph ticks.
- Lance charged shot pierces 3 lined dummies; tap does 12.
- Mortar hits behind a wall; no damage within 90 px arming.
- Chakram hits the same target twice (out and back).
- mirrorCrab reflects a frontal reed shot and takes a rear shot.
- deflecting takes 0 from a bounced echo shot and full from a direct one.
- A submerged diver ignores shots; when exposed it takes ×1.5.
- A net halves dodge distance.
- The acolyte aura reduces damage by 20% and ends on its death.
- vengeful ring telegraph ≥ 0.5 s.
- Each perk and item changes its stated number; the old wakeStep test is ported.

Also `npx tsc --noEmit`.

### P4: Sprites, animation, render, HUD, worker wiring. Small model (Haiku) is fine.

**Owns.** `art.ts`, `render.ts`, `Crawler.tsx`, `crawler.css`.

**Tasks.**

- Procedural pixel sprites, drawn on canvas through a frame cache of offscreen canvases per (id, frame).
  - Frame counts: idle 2, walk 4, telegraph 2 (crouch + flash), active 1, recover 1 (slumped), death 4 (dissolve, from the `death` event), hit flash from `hitFlash`.
  - Player: 4-frame walk, dodge smear, muzzle flash per weapon.
  - 10 enemy silhouettes, 3 bosses at 48 px, an affix overlay (outline colour plus glyph).
- Telegraph art for: mortar marker filling over the flight time, net lane, diver bubbles, flood lanes with the safe lane highlighted, crab reflect arc, acolyte aura, Keeper pulse gap, sweep arc, vengeful ring, charge lead lane.
- Use only `danger`/`amber`/`mint` plus one new `cobalt` for player zones.
- Screen shake of ≤ 4 px, disabled under `prefers-reduced-motion`. Add a reduced-flashing toggle.
- HUD:
  - depth, room slot pips
  - build list: perk stacks, item cooldown on Q
  - boss bar per body
  - a "The deep has learned: …" line from `game.counterNote` and the top-2 `tacticWeights`
  - death summary with depth, kills and `rooms` table
  - best depth in `localStorage`, UI only
- Audio from `game.events` replaces the frame diffing.
- Worker prefetch: on a `clear` event or shrine pick, post `planRequest(game)`. `game.planner` returns the cached plan when `requestKey` matches, else falls back to sync `planStretch`. Discard results whose `revision`/`runId` is stale.
- `?inspect` dataset adds depth, slot, `stateHash` and plan key.
- `?gallery` renders every sprite × frame × phase on one canvas for visual checks.
- Add Q to the controls footer.

**Verification.**

- `npx tsc --noEmit` and `npm run build`.
- `npm run dev`, then open `http://localhost:3000/?gallery` and `/?seed=171&inspect`.
- Manual checklist:
  - every kind and boss is drawn with distinct telegraphs
  - pause/blur works
  - death → restart works
  - depth 2 is reachable
  - reduced motion is honoured

## 4. Order and model routing

| Package | Timing | Model | Note |
|---|---|---|---|
| P0 | Alone, first | Strong | Merge gate: all checks green. |
| P1 | Parallel after P0 | Strong | — |
| P2 | Parallel after P0 | Strong | — |
| P3 | Parallel after P0 | Strong/mid (Codex) | — |
| P4 | Parallel after P0 | Haiku | — |

P1–P4 touch disjoint files. Nobody edits `geometry.ts`, `combat.ts`, `difficulty.ts`, `profile.ts`, `simulation.ts` or `bots.ts` after P0. If a contract gap appears, it goes back to a P0 follow-up.

**Post-merge.**

- `node --test tests/*.test.ts`, `npm run build`
- P1 reruns `node scripts/calibrate-predictor.ts` and pastes the coefficients.
- Then one manual playtest through depth 3.

I skipped the research directors A/B (the spec's experiment) and the fork/branch rooms. The `Planner` injection is kept so both can be added later.

Not checked: whether `node --test` expands the glob on Windows `cmd`. If it does not, list the 4 test files explicitly in the `package.json` test script. The calibration coefficients and the 60 ms / 8 ms latency budgets are estimates until measured.