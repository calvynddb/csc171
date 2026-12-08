import { RENEWED_WEAPONS, WEAPONS } from './content.ts';
import type { Affix, Build, Kind, Tactic, Weapon } from './content.ts';

/** Weapon mods: live strip only. Offered after a shrine, they change how a weapon plays rather than add a percentage. */
export type WeaponMod = 'ricochetStorm'|'tollWave'|'twinBells'|'needleBurst'|'gatling'|'lungBurst'|'wideFan'|'shellBurst'|'razorEdge'|
  'trident'|'channelBeam'|'harpoon'|'tarPit'|'mineShells'|'tidalSlam'|'twinRings'|'recall'|
  'heavyClapper'|'bankRunner'|'featherFletch'|'splitBamboo'|'breathNotch'|'ironDart'|'longTube'|
  'chokeRake'|'shuckShot'|'pikeCollar'|'deepSluice'|'lowArch'|'hardKiln'|'hookWeight'|'returnWire'|'shortHook';
export interface ModDef { name:string; description:string; weapon:Weapon; tags:Tactic[]; counteredBy:(Kind|Affix)[] }

export const MODS: Record<WeaponMod,ModDef> = {
  ricochetStorm: { name:'Ricochet Storm', description:'The bell-shot rebounds three times, not once.', weapon:'echo', tags:['bank'], counteredBy:['deflecting'] },
  tollWave: { name:'Toll Wave', description:'Every rebound hit tolls a 12-damage ring around the target.', weapon:'echo', tags:['bank','close'], counteredBy:['anchored'] },
  twinBells: { name:'Twin Bells', description:'Two bells ring side by side, each at 60% damage.', weapon:'echo', tags:['burst'], counteredBy:['swarmling'] },
  needleBurst: { name:'Needle Burst', description:'Every eighth dart becomes a five-needle burst.', weapon:'reed', tags:['sustain','close'], counteredBy:['warden'] },
  gatling: { name:'Gatling', description:'Spin-up reaches a blur, but the darts wander.', weapon:'reed', tags:['sustain'], counteredBy:['warden','shellback'] },
  lungBurst: { name:'Lung Burst', description:'Release a fully spun-up stream to spit six darts at once.', weapon:'reed', tags:['burst','static'], counteredBy:['swift'] },
  wideFan: { name:'Wide Fan', description:'Seven shells across a wider arc that flies a little farther.', weapon:'fan', tags:['close'], counteredBy:['lamprey'] },
  shellBurst: { name:'Shell Burst', description:'Shells pierce one enemy.', weapon:'fan', tags:['close','burst'], counteredBy:['deflecting'] },
  razorEdge: { name:'Razor Edge', description:'Shells rebound once and fly farther.', weapon:'fan', tags:['bank','close'], counteredBy:['deflecting'] },
  trident: { name:'Trident', description:'A charged thrust fires three lances in a spread.', weapon:'lance', tags:['burst'], counteredBy:['swarmling'] },
  channelBeam: { name:'Channel Beam', description:'Charges in half a second, but uncharged taps no longer fire.', weapon:'lance', tags:['burst','static'], counteredBy:['swift'] },
  harpoon: { name:'Harpoon', description:'A charged lance yanks its first target toward you.', weapon:'lance', tags:['close','static'], counteredBy:['anchored'] },
  tarPit: { name:'Tar Pit', description:'The mortar leaves a wide, slowing tar pool.', weapon:'mortar', tags:['cover'], counteredBy:['swift'] },
  mineShells: { name:'Mine Shells', description:'Shells land as mines that blast when stepped on.', weapon:'mortar', tags:['cover','static'], counteredBy:['diver'] },
  tidalSlam: { name:'Tidal Slam', description:'A bigger blast that stuns what it hits, at 80% damage.', weapon:'mortar', tags:['burst','cover'], counteredBy:['anchored'] },
  twinRings: { name:'Twin Rings', description:'Throw two chakrams at once.', weapon:'chakram', tags:['strafe'], counteredBy:['swarmling'] },
  recall: { name:'Recall', description:'Fire while the ring is out to snap it back at once.', weapon:'chakram', tags:['strafe','dodge'], counteredBy:['caster'] },
  heavyClapper:{name:'Heavy Clapper',description:'A denser clapper hits harder and travels slower.',weapon:'echo',tags:['burst'],counteredBy:['warden']},
  bankRunner:{name:'Spring Sling',description:'An extra rebound and a faster kick off the first wall.',weapon:'echo',tags:['bank'],counteredBy:['deflecting']},
  featherFletch:{name:'Feather Fletching',description:'Darts reach moving targets sooner.',weapon:'reed',tags:['far'],counteredBy:['swift']},
  splitBamboo:{name:'Split Bamboo',description:'A steadied dart passes through its first target.',weapon:'reed',tags:['burst'],counteredBy:['warden']},
  breathNotch:{name:'Breath Notch',description:'Steady your breath in less time.',weapon:'reed',tags:['sustain'],counteredBy:['shellback']},
  ironDart:{name:'Iron Dart',description:'Heavier darts hit harder at a slower cadence.',weapon:'reed',tags:['burst'],counteredBy:['swarmling']},
  longTube:{name:'Long Tube',description:'The dart flies farther before dropping.',weapon:'reed',tags:['far'],counteredBy:['mirrorCrab']},
  chokeRake:{name:'Narrow Teeth',description:'A tighter sweep concentrates the shells.',weapon:'fan',tags:['burst'],counteredBy:['lamprey']},
  shuckShot:{name:'Outer Teeth',description:'Two extra outer shells fan out while you move.',weapon:'fan',tags:['strafe','close'],counteredBy:['diver']},
  pikeCollar:{name:'Thrust Collar',description:'A longer, heavier quick jab.',weapon:'lance',tags:['close'],counteredBy:['warden']},
  deepSluice:{name:'Deep Sluice',description:'Charged thrusts travel farther and hit harder, with longer recovery.',weapon:'lance',tags:['far','burst'],counteredBy:['swift']},
  lowArch:{name:'Low Cradle',description:'Pots land sooner and can be thrown slightly closer.',weapon:'mortar',tags:['close'],counteredBy:['snapjaw']},
  hardKiln:{name:'Kiln-Fired Clay',description:'A harder impact leaves a weaker damaging pool.',weapon:'mortar',tags:['burst'],counteredBy:['anchored']},
  hookWeight:{name:'Hook Weight',description:'The outbound disc bends farther to the side.',weapon:'chakram',tags:['strafe'],counteredBy:['caster']},
  returnWire:{name:'Return Wire',description:'Catch the returning disc from farther away.',weapon:'chakram',tags:['sustain'],counteredBy:['warden']},
  shortHook:{name:'Short Hook',description:'The disc starts coming back sooner.',weapon:'chakram',tags:['close'],counteredBy:['lamprey']},
};
const HOOK_DISK_MOD_TEXT:Partial<Record<WeaponMod,{name:string;description:string}>>={
  twinRings:{name:'Back Cut',description:'The same disc hits harder on its return. No extra ring.'},
  recall:{name:'Recall',description:'Click again while the disc is going out to call it back early.'},
  hookWeight:{name:'Hook Weight',description:'The disc bends farther to the side on the way out.'},
  returnWire:{name:'Return Wire',description:'Catch the returning disc from farther away.'},
  shortHook:{name:'Short Hook',description:'The disc turns back sooner for faster follow-up throws.'},
};
export const modLabel=(mod:WeaponMod,singleDisk=false)=>singleDisk ? HOOK_DISK_MOD_TEXT[mod]??MODS[mod] : MODS[mod];

export const modsFor = (weapon:Weapon,renewed=false):WeaponMod[] => {
  if (renewed) return [...RENEWED_MODS[weapon]];
  return LEGACY_MODS.filter(mod => MODS[mod].weapon===weapon);
};
const LEGACY_MODS:WeaponMod[] = ['ricochetStorm','tollWave','twinBells','needleBurst','gatling','lungBurst','wideFan','shellBurst','razorEdge',
  'trident','channelBeam','harpoon','tarPit','mineShells','tidalSlam','twinRings','recall'];
const RENEWED_MODS:Record<Weapon,WeaponMod[]> = {
  echo:['ricochetStorm','tollWave','twinBells','heavyClapper','bankRunner'],
  reed:['featherFletch','splitBamboo','breathNotch','ironDart','longTube'],
  fan:['wideFan','shellBurst','razorEdge','chokeRake','shuckShot'],
  lance:['trident','channelBeam','harpoon','pikeCollar','deepSluice'],
  mortar:['tarPit','mineShells','tidalSlam','lowArch','hardKiln'],
  chakram:['twinRings','recall','hookWeight','returnWire','shortHook'],
};
/** True when the live-strip player owns this mod. */
export const hasMod = (game:{liveKit?:true; player:{build:{mods?:WeaponMod[]}|null}}, mod:WeaponMod): boolean =>
  !!game.liveKit && !!game.player.build?.mods?.includes(mod);

/** Weapon prior plus 0.25 per owned mod carrying the tactic (live strip builds only; no mods means no change). */
export const modPrior = (build:Build, tactic:Tactic): number => {
  const base=(build.renewed ? RENEWED_WEAPONS : WEAPONS)[build.weapon].prior[tactic] ?? 0;
  if (!build.mods?.length) return base;
  return Math.min(1,base+0.25*build.mods.filter(mod => MODS[mod].tags.includes(tactic)).length);
};
