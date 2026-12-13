import { ENEMIES, weaponTable } from './content.ts';
import { distance, lineOfSight } from './geometry.ts';
import { siltBerms } from './siltMason.ts';
import { DT, enemyAirborne } from './simulation.ts';
import type { Enemy, Game } from './simulation.ts';
import type { WindowLog } from './strip.ts';

const LIVE_TICKS=300, PLAN_TICKS=540, MAX_ROWS=128;
interface Episode {
  startTick:number; lastActiveTick:number; cadenceTicks:number; triggers:number;
  readyGapBefore:number; closed:boolean;
}
interface Attack {
  id:number; tick:number; targetsAtRelease:number; targets:Set<number>;
}
interface RoomEvidence {
  room:number; eligibleTicks:number; readyTicks:number; multiTargetAttacks:number;
  targets:number; readyTick?:number; gap:number; episodes:Episode[]; attacks:Attack[];
}
export interface LiveAttackEvidence {
  burst:number; split:number; shortEpisodes:number; multiTargetAttacks:number; clusteredAttacks:number;
}
export interface AttackEvidenceSummary extends LiveAttackEvidence {
  version:1; room:number; eligibleTicks:number; readyTicks:number; totalMultiTargetAttacks:number;
  episodes:Episode[];
  attacks:{id:number;tick:number;targetsAtRelease:number;targetsHit:number}[];
}

const rooms=new WeakMap<Game,RoomEvidence>();
const origins=new WeakMap<object,Attack>();

export function beginAttackEvidence(game:Game,room:number):void {
  rooms.set(game,{room,eligibleTicks:0,readyTicks:0,multiTargetAttacks:0,targets:0,gap:0,episodes:[],attacks:[]});
}

function countTargets(game:Game,home:number,reach:number,lobMinimum?:number):number {
  const {player}=game, berms=lobMinimum===undefined?siltBerms(game):[];
  const walls=berms.length?[...game.walls,...berms.map(berm=>berm.rect)]:game.walls;
  let targets=0;
  for(const enemy of game.enemies){
    if(enemy.homeChunk!==home||enemy.hp<=0||enemy.phase==='submerged'||enemy.phase==='reveal'||enemyAirborne(enemy))continue;
    const range=distance(player,enemy), radius=ENEMIES[enemy.kind].radius;
    if(range<=reach+radius&&(lobMinimum===undefined?lineOfSight(player,enemy,walls):range+radius>=lobMinimum))targets++;
  }
  return targets;
}

export function sampleAttackEvidence(game:Game,held:boolean,released:boolean):void {
  const room=rooms.get(game), {player}=game, weapon=player.build?.weapon;
  if(!room||!weapon)return;
  const def=weaponTable(game.liveKit,game.renewedKit)[weapon];
  const mods=player.build?.mods, splash=game.renewedKit?53:48;
  const reach=weapon==='mortar'?260+splash:
    weapon==='chakram'?(game.hookDiskKit&&mods?.includes('shortHook')?158:246):def.speed*def.life;
  const arming=game.renewedKit?(mods?.includes('lowArch')?88:108):90;
  room.targets=countTargets(game,room.room,reach,weapon==='mortar'?arming-splash:undefined);
  const armedRing=weapon==='chakram'&&(game.hookDisc||game.projectiles.some(shot=>
    shot.owner==='player'&&shot.source==='chakram'&&shot.life>0));
  const ready=room.targets>0&&player.dodgeTime<=0&&!armedRing&&player.shotCooldown<=1e-8&&player.attackReleaseTick===undefined;
  if(room.targets>0)room.eligibleTicks++;
  if(ready){room.readyTicks++;room.readyTick=game.tick;}
  const episode=room.episodes.at(-1);
  if(!episode)return;
  if(held&&room.targets>0&&!episode.closed){
    episode.lastActiveTick=game.tick;
    room.gap=0;
  }else if(ready&&!held&&!(released&&weapon==='lance')){
    room.gap++;
    if(room.gap>=Math.max(10,Math.ceil(episode.cadenceTicks/3)))episode.closed=true;
  }
}

export function readyAttackOpportunity(game:Game,home:number):number|undefined {
  const room=rooms.get(game);
  return room?.room===home&&room.readyTick===game.tick?room.targets:undefined;
}

/** One accepted attack, independent of its projectile count and without allocating a combat ID. */
export function startAttackEvidence(game:Game,reach?:number):Attack|undefined {
  const room=rooms.get(game);
  if(!room)return;
  const targetsAtRelease=reach===undefined?room.targets:countTargets(game,room.room,reach);
  const attack:Attack={id:game.nextId,tick:game.tick,targetsAtRelease,targets:new Set()};
  room.attacks.push(attack);
  if(room.attacks.length>MAX_ROWS)room.attacks.shift();
  if(targetsAtRelease===0)return attack;
  if(targetsAtRelease>=2)room.multiTargetAttacks++;
  const cadenceTicks=Math.max(1,Math.ceil(game.player.shotCooldown/DT-1e-8));
  let episode=room.episodes.at(-1);
  if(!episode||episode.closed){
    episode={startTick:game.tick,lastActiveTick:game.tick,cadenceTicks,triggers:0,readyGapBefore:room.gap,closed:false};
    room.episodes.push(episode);
    if(room.episodes.length>MAX_ROWS)room.episodes.shift();
  }
  episode.triggers++;
  episode.lastActiveTick=game.tick;
  episode.cadenceTicks=Math.max(episode.cadenceTicks,cadenceTicks);
  room.gap=0;
  return attack;
}

export function tagAttack<T extends object>(hitCarrier:T,attack:Attack|undefined):T {
  if(attack)origins.set(hitCarrier,attack);
  return hitCarrier;
}

export function attackOrigin(hitCarrier:object|null|undefined):Attack|undefined {
  return hitCarrier?origins.get(hitCarrier):undefined;
}

export function observeAttackHit(game:Game,enemy:Enemy,origin:Attack|undefined):void {
  const room=rooms.get(game);
  if(origin&&room&&enemy.homeChunk===room.room&&room.attacks.includes(origin))origin.targets.add(enemy.id);
}

const short=(e:Episode)=>e.lastActiveTick-e.startTick<=Math.max(30,2*e.cadenceTicks)&&e.triggers<=3;
function burstStrength(episodes:readonly Episode[],since:number):Pick<LiveAttackEvidence,'burst'|'shortEpisodes'> {
  let shortEpisodes=0;
  for(let index=episodes.length-1;index>=0;index--){
    const episode=episodes[index];
    if(episode.startTick<since||!short(episode))break;
    if(episode.closed)shortEpisodes++;
  }
  return {shortEpisodes,burst:shortEpisodes>=2?Math.min(1,.65+.15*(shortEpisodes-2)):0};
}

function strengths(room:RoomEvidence,tick:number,horizon:number):LiveAttackEvidence {
  const recent=tick-horizon;
  const attacks=room.attacks.filter(attack=>attack.tick>=recent);
  const multiTargetAttacks=attacks.filter(attack=>attack.targetsAtRelease>=2).length;
  const clusteredAttacks=attacks.filter(attack=>attack.targets.size>=2).length;
  const eligibleClusters=attacks.filter(attack=>attack.targetsAtRelease>=2&&attack.targets.size>=2).length;
  return {...burstStrength(room.episodes,recent),multiTargetAttacks,clusteredAttacks,
    split:eligibleClusters>=2?Math.min(1,.70+.15*(eligibleClusters-2)):0};
}

export function liveAttackEvidence(game:Game,home:number):LiveAttackEvidence|undefined {
  const room=rooms.get(game);
  return room?.room===home?strengths(room,game.tick,LIVE_TICKS):undefined;
}

export function liveSplitAttacks(game:Game,home:number):AttackEvidenceSummary['attacks'] {
  const room=rooms.get(game);
  if(room?.room!==home)return [];
  return room.attacks.flatMap(({id,tick,targetsAtRelease,targets})=>
    tick>=game.tick-LIVE_TICKS&&targetsAtRelease>=2&&targets.size>=2?
      [{id,tick,targetsAtRelease,targetsHit:targets.size}]:[]);
}

export function readAttackEvidence(game:Game,home:number,finish=false):AttackEvidenceSummary|undefined {
  const room=rooms.get(game);
  if(room?.room!==home)return;
  if(finish)rooms.delete(game);
  return {version:1,room:home,...strengths(room,game.tick,PLAN_TICKS),eligibleTicks:room.eligibleTicks,
    readyTicks:room.readyTicks,totalMultiTargetAttacks:room.multiTargetAttacks,
    episodes:room.episodes.map(episode=>({...episode})),attacks:room.attacks.map(({id,tick,targetsAtRelease,targets})=>
      ({id,tick,targetsAtRelease,targetsHit:targets.size}))};
}

/** Only the latest completed ordinary room can renew burst evidence for future plans. */
export function planningBurst(windows:readonly WindowLog[],tick:number):number {
  for(let index=windows.length-1;index>=0;index--){
    const window=windows[index];
    if(window.landmark||window.died)continue;
    const evidence=window.combat?.attackEvidence;
    return evidence?burstStrength(evidence.episodes,tick-PLAN_TICKS).burst:0;
  }
  return 0;
}
