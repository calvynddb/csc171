// Adapter for the vendored pixelfx effects (MIT, see LICENSE and NOTICE.md here). Same frame shape as ../vfx.
// Each entry is an effect module; spawn one with createFx(mod,{x,y,angle,seed,palette,...}) (core/fx.js).
/* eslint-disable */
// @ts-ignore
import * as hitSpark from './fx/impacts/hit-spark.js';
// @ts-ignore
import * as critHit from './fx/impacts/crit-hit.js';
// @ts-ignore
import * as bluntHit from './fx/impacts/blunt-hit.js';
// @ts-ignore
import * as ricochet from './fx/impacts/ricochet.js';
// @ts-ignore
import * as parry from './fx/impacts/parry.js';
// @ts-ignore
import * as shieldBlock from './fx/impacts/shield-block.js';
// @ts-ignore
import * as groundSlam from './fx/impacts/ground-slam.js';
// @ts-ignore
import * as hitFlash from './fx/impacts/hit-flash.js';
// @ts-ignore
import * as mortarBurst from './fx/explosions/small-explosion.js';
// @ts-ignore
import * as smokeBomb from './fx/explosions/smoke-bomb.js';
// @ts-ignore
import * as poof from './fx/spawn/poof.js';
// @ts-ignore
import * as shatterDeath from './fx/spawn/shatter-death.js';
// @ts-ignore
import * as disintegrate from './fx/spawn/disintegrate.js';
// @ts-ignore
import * as soulRise from './fx/spawn/soul-rise.js';
// @ts-ignore
import * as summonRise from './fx/spawn/summon-rise.js';
// @ts-ignore
import * as burning from './fx/status/burning.js';
// @ts-ignore
import * as poisoned from './fx/status/poisoned.js';
// @ts-ignore
import * as frozen from './fx/status/frozen.js';
// @ts-ignore
import * as slowed from './fx/status/slowed.js';
// @ts-ignore
import * as stunned from './fx/status/stunned.js';
// @ts-ignore
import * as bleeding from './fx/status/bleeding.js';
// @ts-ignore
import * as haste from './fx/status/haste.js';
// @ts-ignore
import * as rage from './fx/status/rage.js';
// @ts-ignore
import * as splash from './fx/water/splash.js';
// @ts-ignore
import * as ripples from './fx/water/ripples.js';
// @ts-ignore
import * as waterBubbles from 'pixelfx/fx/water/bubbles';
// @ts-ignore
import * as geyser from './fx/water/geyser.js';
// @ts-ignore
import * as waterJet from './fx/water/water-jet.js';
// @ts-ignore
import * as whirlpool from './fx/water/whirlpool.js';
// @ts-ignore
import * as waveCrash from './fx/water/wave-crash.js';
// @ts-ignore
import * as drip from './fx/water/drip.js';
// @ts-ignore
import * as collectBurst from './fx/pickups/collect-burst.js';
// @ts-ignore
import * as heartPickup from './fx/pickups/heart-pickup.js';
// @ts-ignore
import * as lootBeam from './fx/pickups/loot-beam.js';
// @ts-ignore
import * as powerStar from './fx/pickups/power-star.js';
// @ts-ignore
import * as potion from './fx/pickups/potion.js';
// @ts-ignore
import * as damageNumber from './fx/ui/damage-number.js';
// @ts-ignore
import * as critNumber from './fx/ui/crit-number.js';
// @ts-ignore
import * as comboCounter from './fx/ui/combo-counter.js';
// @ts-ignore
import * as levelUp from './fx/ui/level-up.js';
// @ts-ignore
import * as heal from './fx/holy/heal.js';
// @ts-ignore
import * as divineShield from './fx/holy/divine-shield.js';
// @ts-ignore
import * as blessing from './fx/holy/blessing.js';
// @ts-ignore
import * as torch from './fx/fire/torch.js';
// @ts-ignore
import * as brazier from './fx/fire/brazier.js';
// @ts-ignore
import * as candle from './fx/fire/candle.js';
// @ts-ignore
import * as sparkArc from './fx/lightning/spark-arc.js';
// @ts-ignore
import * as chainLightning from './fx/lightning/chain-lightning.js';
// @ts-ignore
import * as spearSweep from './fx/melee/spear-sweep.js';
// @ts-ignore
import * as swordSlash from './fx/melee/sword-slash.js';
// @ts-ignore
import * as thrust from './fx/melee/thrust.js';
// @ts-ignore
import * as muzzlePistol from './fx/projectiles/muzzle-pistol.js';
// @ts-ignore
import * as muzzleShotgun from './fx/projectiles/muzzle-shotgun.js';
// @ts-ignore
import * as muzzleSmg from './fx/projectiles/muzzle-smg.js';
// @ts-ignore
import * as bulletTracer from './fx/projectiles/bullet-tracer.js';
// @ts-ignore
import * as energyDisc from './fx/projectiles/energy-disc.js';
// @ts-ignore
import * as spellCharge from './fx/arcane/spell-charge.js';
// @ts-ignore
import { createFx as coreCreateFx, createFrame, composite } from './core/index.js';
export type PixelFxModule = any;
export interface PixelFx { update(dt:number):void; draw(frame:any,layer?:'back'|'front'):void; stop():void; done():boolean; t:number }
// Use the upstream particles over our own baked water and vent layers.
const bubbles = {meta:waterBubbles.meta,draw:waterBubbles.draw};
export const PFX = { hitSpark, critHit, bluntHit, ricochet, parry, shieldBlock, groundSlam, hitFlash, mortarBurst, smokeBomb, poof, shatterDeath, disintegrate, soulRise, summonRise, burning, poisoned, frozen, slowed, stunned, bleeding, haste, rage, splash, ripples, bubbles, geyser, waterJet, whirlpool, waveCrash, drip, collectBurst, heartPickup, lootBeam, powerStar, potion, damageNumber, critNumber, comboCounter, levelUp, heal, divineShield, blessing, torch, brazier, candle, sparkArc, chainLightning, spearSweep, swordSlash, thrust, muzzlePistol, muzzleShotgun, muzzleSmg, bulletTracer, energyDisc, spellCharge } as const;
export type PixelFxName = keyof typeof PFX;
/** Start an effect: `spawnPixelFx('hitSpark',{x,y,angle,seed})`. */
export const createPixelFx = (name:PixelFxName, o:Record<string,unknown>):PixelFx => coreCreateFx(PFX[name] as PixelFxModule, o);
export { createFrame, composite };
