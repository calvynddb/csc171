import type { WeaponMod } from './mods.ts';
import type { Projectile } from './combat.ts';
import { STRIP_SETTINGS } from './difficulty.ts';

export type Weapon = 'echo'|'reed'|'fan'|'lance'|'mortar'|'chakram';
export type Perk = 'secondEcho'|'quickRecovery'|'wakeStep'|'piercing'|'heavyShell'|'lanternHeart'|'undertow'|'riptide'|'brineSkin'|'echoMark'|'bellToll'|'stillWater'|'runningTide'|'shoalBite'|'ebbPact'|'backwash'|'heldBreath'|'pressureShell'|'huntersTally'|'skippingStone'|'bellDebt'|'saltCrust'|'secondTide'|'barnaclePlate'|'undercurrent'|'lodestone';
export type Item = 'smokeLantern'|'tideWard'|'anchorMine'|'blinkShell'|'drowningBell'|'tideDraught'|'barnaclePair'|'lanternFish'|'cursedPearl'|'pearlMagnet';
export type Kind = 'mudskipper'|'warden'|'caster'|'lamprey'|'acolyte'|'diver'|'siltMortar'|'mirrorCrab'|'netWeaver'|'swarmling'|'barbel'|'harrier'|'snapjaw'|'bellows'|'shellDrake'|'mender';
export type Affix = 'armored'|'swift'|'deflecting'|'anchored'|'vengeful'|'splitting'|'tidebound'|'ripple'|'shellback';
export type Hunter = 'tidebound'|'ripple'|'shellback';
export type BossId = 'keeper'|'matron'|'choir';
export type Tactic = 'close'|'far'|'cover'|'bank'|'dodge'|'strafe'|'burst'|'sustain'|'static'|'item';
export type Tool = Weapon|Perk|Item;
export interface EnemyDef { cost:number; hp:number; speed:number; radius:number; telegraph:number; active:number; recover:number; damage:number; counters:Tactic[]; weakTo:Tool[]; ranged:boolean }
export interface WeaponDef { name:string; description:string; cooldown:number; speed:number; damage:number; life:number; spread:number[]; bounces:number; motion:Projectile['motion']; prior:Partial<Record<Tactic,number>> }
export interface PerkDef { name:string; description:string; maxStacks:number; counteredBy:(Kind|Affix)[] }
export interface ItemDef { name:string; description:string; cooldown:number; counteredBy:(Kind|Affix)[] }
export type Reward = { type:'perk'; perk:Perk } | { type:'item'; item:Item } | { type:'heart' };
import type { ForgeFormId, ForgeTuneId, RelicId, SimpleRelicId } from './relicCatalog.ts';
import type { ForgePath } from './forgePath.ts';
export interface Build { forgePath?:ForgePath; weapon:Weapon; perks:Partial<Record<Perk,number>>; item:Item|null; maxHp:number; power?:number; /** Live strip only. */ mods?:WeaponMod[]; renewed?:true; relics?:RelicId[]; simpleRelics?:SimpleRelicId[]; forgeForm?:ForgeFormId; forgeTune?:ForgeTuneId }

export const ENEMIES: Record<Kind,EnemyDef> = {
  mudskipper: { cost:1, hp:34, speed:95, radius:15, telegraph:0.55, active:0.42, recover:0.8, damage:14, counters:['strafe','far'], weakTo:['fan','mortar','wakeStep'], ranged:false },
  warden: { cost:2, hp:70, speed:70, radius:17, telegraph:0.5, active:0.2, recover:0.8, damage:16, counters:['sustain','bank'], weakTo:['mortar','chakram','wakeStep'], ranged:false },
  caster: { cost:3, hp:40, speed:92, radius:15, telegraph:0.8, active:0.2, recover:0.9, damage:12, counters:['close','burst'], weakTo:['echo','reed','lance'], ranged:true },
  lamprey: { cost:2, hp:22, speed:150, radius:11, telegraph:0.4, active:0.25, recover:0.7, damage:10, counters:['far','static','sustain'], weakTo:['fan','wakeStep','mortar'], ranged:false },
  acolyte: { cost:3, hp:46, speed:55, radius:15, telegraph:0.6, active:0.2, recover:0.9, damage:0, counters:['burst','sustain'], weakTo:['lance','mortar','echo'], ranged:true },
  diver: { cost:3, hp:38, speed:90, radius:15, telegraph:0.6, active:0.2, recover:1.4, damage:10, counters:['sustain','far'], weakTo:['fan','lance','mortar'], ranged:true },
  siltMortar: { cost:3, hp:44, speed:0, radius:16, telegraph:1.1, active:0.2, recover:0.9, damage:16, counters:['cover','static'], weakTo:['reed','lance','chakram'], ranged:true },
  mirrorCrab: { cost:3, hp:60, speed:60, radius:17, telegraph:0.5, active:0.2, recover:0.8, damage:8, counters:['bank','sustain'], weakTo:['mortar','chakram','wakeStep'], ranged:false },
  netWeaver: { cost:2, hp:36, speed:70, radius:15, telegraph:0.8, active:0.2, recover:0.9, damage:0, counters:['dodge','close'], weakTo:['echo','reed','lance'], ranged:true },
  swarmling: { cost:2, hp:9, speed:140, radius:8, telegraph:0.3, active:0.15, recover:0.5, damage:5, counters:['burst','static'], weakTo:['fan','mortar','chakram','piercing','wakeStep'], ranged:false },
  barbel: { ...STRIP_SETTINGS.live.barbel, counters:['close'], weakTo:['echo','reed','lance'], ranged:false },
  harrier: { ...STRIP_SETTINGS.live.harrier, counters:['strafe'], weakTo:['echo','reed','lance'], ranged:true },
  snapjaw: { ...STRIP_SETTINGS.live.snapjaw, counters:['dodge'], weakTo:['fan','mortar','wakeStep'], ranged:false },
  bellows: { ...STRIP_SETTINGS.live.bellows, counters:['sustain'], weakTo:['mortar','chakram','wakeStep'], ranged:true },
  shellDrake: { ...STRIP_SETTINGS.live.shellDrake, counters:['cover','static'], weakTo:['reed','lance','chakram'], ranged:true },
  mender: { cost:3, hp:42, speed:88, radius:14, telegraph:0.85, active:0.22, recover:0.9, damage:7, counters:['sustain'], weakTo:['echo','reed','lance'], ranged:true },
};

export const AFFIXES: Record<Affix,{cost:number;counters:Tactic[];weakTo:Tool[]}> = {
  armored: { cost:1, counters:['sustain'], weakTo:['mortar','chakram','wakeStep'] },
  swift: { cost:1, counters:['far'], weakTo:['fan','wakeStep'] },
  deflecting: { cost:1, counters:['bank'], weakTo:['reed','fan','lance','mortar','chakram'] },
  anchored: { cost:1, counters:['dodge'], weakTo:['echo','reed','fan','lance','mortar','chakram'] },
  vengeful: { cost:1, counters:['close','burst'], weakTo:['echo','reed','lance','undertow'] },
  splitting: { cost:1, counters:['burst'], weakTo:['fan','mortar','chakram','piercing','wakeStep'] },
  tidebound: { cost:2, counters:['close'], weakTo:['echo','reed','lance'] },
  ripple: { cost:2, counters:['dodge'], weakTo:['echo','reed','fan','lance','mortar','chakram'] },
  shellback: { cost:2, counters:['sustain'], weakTo:['echo','reed','fan','lance','mortar','chakram'] },
};

export const HUNTERS:Record<Hunter,{name:string;color:string;answer:string}> = {
  tidebound:{name:'Tidebound',color:'#71d8dc',answer:'it leaves slowing tide rings; shoot from range'},
  ripple:{name:'Ripple',color:'#cc9dff',answer:'it aims at your dodge landing; punish its recovery'},
  shellback:{name:'Shellback',color:'#f0bb69',answer:'it shrugs off sustained fire; pause to hurt it'},
};
export const isHunter = (affix:Affix|null):affix is Hunter => affix==='tidebound' || affix==='ripple' || affix==='shellback';

export const WEAPONS: Record<Weapon,WeaponDef> = {
  echo: { name:'Echo Bell', description:'A slow bell-shot rebounds once off stone.', cooldown:0.56, speed:300, damage:22, life:2.5, spread:[0], bounces:1, motion:'shot', prior:{bank:0.6,cover:0.5,far:0.4} },
  reed: { name:'Reed Blowpipe', description:'Rapid darts reward steady tracking.', cooldown:0.12, speed:580, damage:7, life:1.2, spread:[0], bounces:0, motion:'shot', prior:{sustain:0.7,far:0.5,strafe:0.5} },
  fan: { name:'Shell Fan', description:'Five short-range shells spread across an aisle.', cooldown:0.52, speed:420, damage:10, life:0.46, spread:[-0.3,-0.15,0,0.15,0.3], bounces:0, motion:'shot', prior:{close:0.8,burst:0.7} },
  lance: { name:'Brine Lance', description:'A long piercing thrust of brine.', cooldown:0.75, speed:900, damage:55, life:1.2, spread:[0], bounces:0, motion:'pierce', prior:{burst:0.6,static:0.6,far:0.5} },
  mortar: { name:'Silt Mortar', description:'Lobs a mud shell in an arc that bursts on landing.', cooldown:0.9, speed:300, damage:30, life:0.6, spread:[0], bounces:0, motion:'lob', prior:{cover:0.7,far:0.6} },
  chakram: { name:'Tide Chakram', description:'A spinning ring that curves back to your hand.', cooldown:1, speed:400, damage:14, life:2, spread:[0], bounces:0, motion:'boomerang', prior:{strafe:0.6} },
};

/** Live strip only: slower weapons pay with damage, and a few carry a quirk (see arsenal.ts, combat.ts). Fan is unchanged. */
export const LIVE_WEAPONS: Record<Weapon,WeaponDef> = {
  ...WEAPONS,
  echo:{...WEAPONS.echo,damage:34,cooldown:0.62,description:'A slow bell-shot rebounds once off stone; the rebound hits half again as hard.'},
  reed:{...WEAPONS.reed,damage:6,cooldown:0.13,description:'Darts spin up the longer you hold fire, from slow to a blur.'},
  lance:{...WEAPONS.lance,damage:70,cooldown:0.85},
  mortar:{...WEAPONS.mortar,damage:48,cooldown:1.1,description:'Lobs a mud shell that bursts into a burning brine puddle.'},
  chakram:{...WEAPONS.chakram,damage:22,cooldown:0.9,description:'A spinning ring that hits going out and coming back (harder). Catching it resets your cooldown.'},
};
/** Stable weapon IDs keep earlier replays and existing save slots readable. */
export const RENEWED_WEAPONS:Record<Weapon,WeaponDef> = {
  echo:{...LIVE_WEAPONS.echo,name:'Bell Sling',
    description:'Sling a bronze clapper. It gains speed and force on the first stone rebound.',
    damage:27,cooldown:0.7,speed:340,prior:{bank:0.8,cover:0.5,far:0.4}},
  reed:{...LIVE_WEAPONS.reed,name:'Bamboo Dart Pipe',
    description:'Fire deliberate darts. Hold briefly to steady your breath and strengthen the next shot.',
    damage:26,cooldown:0.56,speed:540,prior:{burst:0.55,far:0.65,sustain:0.3}},
  fan:{...LIVE_WEAPONS.fan,name:'Shell Rake',
    description:'Rake a short lane with three heavy shells. Moving widens the sweep.',
    damage:17,cooldown:0.68,spread:[-0.21,0,0.21],life:0.38,prior:{close:0.8,burst:0.7,strafe:0.45}},
  lance:{...LIVE_WEAPONS.lance,name:'Sluice Pike',
    description:'Tap and release for a short jab. Hold and release for a long piercing surge.',
    damage:56,cooldown:0.88,speed:780,prior:{burst:0.75,far:0.55,close:0.35}},
  mortar:{...LIVE_WEAPONS.mortar,name:'Clay Floodpot',
    description:'Pitch clay over cover. The burst leaves a shallow pool and needs room to land.',
    damage:39,cooldown:1.12,life:0.56,prior:{cover:0.8,far:0.55,burst:0.45}},
  chakram:{...LIVE_WEAPONS.chakram,name:'Hook Disc',
    description:'Hook around a target, then move to draw the disc back through it. A catch readies the next throw.',
    damage:28,cooldown:1.6,speed:375,prior:{strafe:0.8,dodge:0.4,close:0.35}},
};
export const weaponTable = (live?:boolean,renewed?:boolean):Record<Weapon,WeaponDef> => renewed ? RENEWED_WEAPONS : live ? LIVE_WEAPONS : WEAPONS;

export const PERKS: Record<Perk,PerkDef> = {
  secondEcho: { name:'Second Echo', description:'Each shot gets one additional wall rebound.', maxStacks:1, counteredBy:['deflecting'] },
  quickRecovery: { name:'Quick Recovery', description:'Shot cooldown is 28% shorter per stack.', maxStacks:2, counteredBy:['armored','acolyte'] },
  wakeStep: { name:'Wake Step', description:'Ending a dodge pulses for 14 damage within 74 pixels.', maxStacks:1, counteredBy:['anchored','netWeaver'] },
  piercing: { name:'Piercing', description:'Shots pierce one enemy.', maxStacks:1, counteredBy:[] },
  heavyShell: { name:'Heavy Shell', description:'Two extra fan pellets, or 15% more damage.', maxStacks:1, counteredBy:['caster'] },
  lanternHeart: { name:'Lantern Heart', description:'Gain 25 maximum health.', maxStacks:3, counteredBy:[] },
  undertow: { name:'Undertow', description:'Dodge cooldown is 35% shorter.', maxStacks:1, counteredBy:['netWeaver'] },
  riptide: { name:'Riptide', description:'Deal 25% more damage beyond 220 pixels.', maxStacks:1, counteredBy:['lamprey','swift'] },
  brineSkin: { name:'Brine Skin', description:'Negate the first hit in each room.', maxStacks:1, counteredBy:['swarmling'] },
  echoMark: { name:'Echo Mark', description:'Hits mark targets for 3 seconds and 20% extra damage.', maxStacks:1, counteredBy:['splitting'] },
  bellToll: { name:'Bell Toll', description:'Every sixth shot stuns for 0.4 seconds.', maxStacks:1, counteredBy:['anchored'] },
  stillWater: { name:'Still Water', description:'Deal 30% more damage after standing still for half a second.', maxStacks:1, counteredBy:['siltMortar'] },
  runningTide: { name:'Running Tide', description:'Deal 20% more damage while you keep moving.', maxStacks:1, counteredBy:['netWeaver','swift'] },
  shoalBite: { name:'Shoal Bite', description:'Deal 20% more damage within 90 pixels, 10% less beyond 220.', maxStacks:2, counteredBy:['warden','swarmling'] },
  ebbPact: { name:'Ebb Pact', description:'Deal 4% more damage for every 10% health you have lost.', maxStacks:1, counteredBy:['acolyte','shellback'] },
  backwash: { name:'Backwash', description:'Deal 35% more damage for 0.8 seconds after a dodge.', maxStacks:1, counteredBy:['anchored','netWeaver'] },
  heldBreath: { name:'Held Breath', description:'Your first shot after a full second of quiet hits 60% harder.', maxStacks:1, counteredBy:['swarmling','splitting'] },
  pressureShell: { name:'Pressure Shell', description:'Deal 25% more damage while at or above 80% health.', maxStacks:1, counteredBy:['lamprey'] },
  huntersTally: { name:"Hunter's Tally", description:'Deal 3% more damage per kill, up to 30%.', maxStacks:1, counteredBy:['warden'] },
  skippingStone: { name:'Skipping Stone', description:'Shots gain one wall rebound; bounced hits deal 25% more damage.', maxStacks:1, counteredBy:['deflecting'] },
  bellDebt: { name:'Bell Debt', description:'Deal 30% more damage; offerings no longer heal you.', maxStacks:1, counteredBy:['acolyte'] },
  saltCrust: { name:'Salt Crust', description:'Take 10% less damage per stack.', maxStacks:2, counteredBy:['caster'] },
  secondTide: { name:'Second Tide', description:'Once per run, survive a lethal hit with 30% health and 1.5 seconds of invulnerability.', maxStacks:1, counteredBy:['swarmling'] },
  barnaclePlate: { name:'Barnacle Plate', description:'Gain 35 maximum health; dodge cooldown is 20% longer.', maxStacks:1, counteredBy:['netWeaver'] },
  undercurrent: { name:'Undercurrent', description:'Ending a dodge leaves a slowing flood for 2 seconds.', maxStacks:1, counteredBy:['anchored'] },
  lodestone: { name:'Lodestone', description:'Shots turn toward nearby enemies at up to 1.5 radians per second.', maxStacks:1, counteredBy:['mirrorCrab'] },
};

/** Offered only in live strip play through offerNew; the room and experiment pools never see these. */
export const NEW_PERKS: readonly Perk[] = ['runningTide','shoalBite','ebbPact','backwash','heldBreath','pressureShell','huntersTally','skippingStone','bellDebt','saltCrust','secondTide','barnaclePlate','undercurrent','lodestone'];
export const NEW_ITEMS: readonly Item[] = ['drowningBell','tideDraught','barnaclePair','lanternFish','cursedPearl','pearlMagnet'];

export const ITEMS: Record<Item,ItemDef> = {
  smokeLantern: { name:'Smoke Lantern', description:'Create a sight-blocking cloud for 3 seconds.', cooldown:12, counteredBy:['siltMortar'] },
  tideWard: { name:'Tide Ward', description:'Block enemy projectiles for 1.5 seconds.', cooldown:14, counteredBy:['mudskipper','lamprey','warden'] },
  anchorMine: { name:'Anchor Mine', description:'Arm a 40-damage mine after half a second.', cooldown:8, counteredBy:['caster','diver'] },
  blinkShell: { name:'Blink Shell', description:'Blink 140 pixels along your aim.', cooldown:10, counteredBy:['netWeaver'] },
  drowningBell: { name:'Drowning Bell', description:'Toll a pulse that hurts and stuns everything within 110 pixels.', cooldown:15, counteredBy:['warden','anchored'] },
  tideDraught: { name:'Tide Draught', description:'Drink the tide to restore 20 health.', cooldown:22, counteredBy:['lamprey'] },
  barnaclePair: { name:'Barnacle Pair', description:'Seed two 28-damage mines side by side.', cooldown:11, counteredBy:['caster','diver'] },
  lanternFish: { name:'Lantern Fish', description:'Fire an 18-damage shot at each of the three nearest enemies.', cooldown:14, counteredBy:['deflecting'] },
  cursedPearl: { name:'Cursed Pearl', description:'Spend 10 health to deal 60% more damage for 3 seconds.', cooldown:16, counteredBy:['lamprey'] },
  pearlMagnet: { name:'Pearl Magnet', description:'Pull nearby enemies toward your aim and stun them for 0.3 seconds.', cooldown:13, counteredBy:['anchored'] },
};
