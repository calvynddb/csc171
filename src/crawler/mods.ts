import { WEAPONS } from './content.ts';
import type { Affix, Build, Kind, Tactic, Weapon } from './content.ts';

/** Weapon mods: live strip only. Offered after a shrine, they change how a weapon plays rather than add a percentage. */
export type WeaponMod = 'ricochetStorm'|'tollWave'|'twinBells'|'needleBurst'|'gatling'|'lungBurst'|'wideFan'|'shellBurst'|'razorEdge'|
  'trident'|'channelBeam'|'harpoon'|'tarPit'|'mineShells'|'tidalSlam'|'twinRings'|'recall';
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
};
export const modsFor = (weapon:Weapon): WeaponMod[] => (Object.keys(MODS) as WeaponMod[]).filter(mod => MODS[mod].weapon===weapon);
/** True when the live-strip player owns this mod. */
export const hasMod = (game:{liveKit?:true; player:{build:{mods?:WeaponMod[]}|null}}, mod:WeaponMod): boolean =>
  !!game.liveKit && !!game.player.build?.mods?.includes(mod);

/** Weapon prior plus 0.25 per owned mod carrying the tactic (live strip builds only; no mods means no change). */
export const modPrior = (build:Build, tactic:Tactic): number => {
  const base=WEAPONS[build.weapon].prior[tactic] ?? 0;
  if (!build.mods?.length) return base;
  return Math.min(1,base+0.25*build.mods.filter(mod => MODS[mod].tags.includes(tactic)).length);
};
