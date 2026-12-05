import type { Projectile } from './combat.ts';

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
export type Reward = { type:'perk'; perk:Perk } | { type:'item'; item:Item } | { type:'heart' };
export interface Build { weapon:Weapon; perks:Partial<Record<Perk,number>>; item:Item|null; maxHp:number; power?:number }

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
};

export const AFFIXES: Record<Affix,{cost:1;counters:Tactic[];weakTo:Tool[]}> = {
  armored: { cost:1, counters:['sustain'], weakTo:['mortar','chakram','wakeStep'] },
  swift: { cost:1, counters:['far'], weakTo:['fan','wakeStep'] },
  deflecting: { cost:1, counters:['bank'], weakTo:['reed','fan','lance','mortar','chakram'] },
  anchored: { cost:1, counters:['dodge'], weakTo:['echo','reed','fan','lance','mortar','chakram'] },
  vengeful: { cost:1, counters:['close','burst'], weakTo:['echo','reed','lance','undertow'] },
  splitting: { cost:1, counters:['burst'], weakTo:['fan','mortar','chakram','piercing','wakeStep'] },
};

export const WEAPONS: Record<Weapon,WeaponDef> = {
  echo: { name:'Echo Bell', description:'A slow bell-shot rebounds once off stone.', cooldown:0.56, speed:300, damage:22, life:2.5, spread:[0], bounces:1, motion:'shot', prior:{bank:0.6,cover:0.5,far:0.4} },
  reed: { name:'Reed Repeater', description:'Rapid straight shots reward steady tracking.', cooldown:0.12, speed:580, damage:7, life:1.2, spread:[0], bounces:0, motion:'shot', prior:{sustain:0.7,far:0.5,strafe:0.5} },
  fan: { name:'Shell Fan', description:'Five short-range shells spread across an aisle.', cooldown:0.52, speed:420, damage:10, life:0.46, spread:[-0.3,-0.15,0,0.15,0.3], bounces:0, motion:'shot', prior:{close:0.8,burst:0.7} },
  lance: { name:'Brine Lance', description:'A charged piercing lance. The prototype fires straight shots.', cooldown:0.75, speed:900, damage:55, life:1.2, spread:[0], bounces:0, motion:'pierce', prior:{burst:0.6,static:0.6,far:0.5} },
  mortar: { name:'Silt Mortar', description:'A lobbed shell. The prototype fires straight shots.', cooldown:0.9, speed:300, damage:30, life:0.6, spread:[0], bounces:0, motion:'lob', prior:{cover:0.7,far:0.6} },
  chakram: { name:'Tide Chakram', description:'A returning blade. The prototype fires straight shots.', cooldown:1, speed:400, damage:14, life:2, spread:[0], bounces:0, motion:'boomerang', prior:{strafe:0.6} },
};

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
};

export const ITEMS: Record<Item,ItemDef> = {
  smokeLantern: { name:'Smoke Lantern', description:'Create a sight-blocking cloud for 3 seconds.', cooldown:12, counteredBy:['siltMortar'] },
  tideWard: { name:'Tide Ward', description:'Block enemy projectiles for 1.5 seconds.', cooldown:14, counteredBy:['mudskipper','lamprey','warden'] },
  anchorMine: { name:'Anchor Mine', description:'Arm a 40-damage mine after half a second.', cooldown:8, counteredBy:['caster','diver'] },
  blinkShell: { name:'Blink Shell', description:'Blink 140 pixels along your aim.', cooldown:10, counteredBy:['netWeaver'] },
};
