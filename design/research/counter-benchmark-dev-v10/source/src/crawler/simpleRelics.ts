import type { Game } from './simulation.ts';
import { SIMPLE_RELIC_CAP, SIMPLE_RELICS } from './relicCatalog.ts';
import type { SimpleRelicId } from './relicCatalog.ts';

function ownsSimpleRelic(game:Game,id:SimpleRelicId):boolean {
  return !!game.simpleKit && !!game.player.build?.simpleRelics?.includes(id);
}

function restoreSimpleHp(game:Game,amount:number):number {
  const restored=Math.max(0,Math.min(amount,game.player.maxHp-game.player.hp));
  game.player.hp+=restored;
  game.healing+=restored;
  return restored;
}

export function claimSimpleRelic(game:Game,id:SimpleRelicId):boolean {
  const {player}=game,build=player.build;
  if(!game.simpleKit || !build || game.status!=='playing' || player.hp<=0 || !Object.hasOwn(SIMPLE_RELICS,id))return false;
  const owned=build.simpleRelics ?? [];
  if(owned.length>=SIMPLE_RELIC_CAP || owned.includes(id))return false;
  build.simpleRelics=[...owned,id];
  if(id==='deepBreath') {
    build.maxHp+=20;
    player.maxHp=build.maxHp;
    restoreSimpleHp(game,20);
  } else if(id==='mendingSalts') restoreSimpleHp(game,35);
  return true;
}

const SIMPLE_SCALES={hardCoat:.9,heavyStrike:1.12,lightBoots:1.12,quickStep:.8,longStep:1.18} as const;
export function simpleRelicScale(game:Game,id:keyof typeof SIMPLE_SCALES):number {
  return ownsSimpleRelic(game,id) ? SIMPLE_SCALES[id] : 1;
}

/** Called exactly once by the gated combat-completion transition. */
export function healAfterSimpleClear(game:Game):number {
  return game.player.hp>0 && game.status==='playing' && ownsSimpleRelic(game,'quietRest') ? restoreSimpleHp(game,5) : 0;
}

