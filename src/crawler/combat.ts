import { shieldPilotHooks } from './shieldPilotHooks.ts';
import { forgeSurvive, forgeWeaponDamage, onForgeImpact, stopForgeShot } from './forgeEffects.ts';
import { forgeDamage } from './forgePath.ts';
import { simpleRelicScale } from './simpleRelics.ts';
import { hasMod } from './mods.ts';
import { attackOrigin, observeAttackHit, tagAttack } from './attackEvidence.ts';
import { observeEnemyDeath } from './firstKillObservation.ts';
import { traceAttackContact, traceNativePhase, tracePlayerHit } from './decisionTrace.ts';
import { ENEMIES } from './content.ts';
import type { Weapon, Kind, BossId } from './content.ts';
import type { Point } from './planner.ts';
import type { Game, Enemy, Player } from './simulation.ts';
import { DT, PLAYER_RADIUS, PRACTICE_BELL, enemyAirborne } from './simulation.ts';
import { noteRoomRelicCoverImpact } from './roomRelics.ts';
import { notePlayerRelicSourceDefeated, notePlayerRelicWeaponHit, playerRelicIncoming, playerRelicWeaponDamage, shellStopsShot } from './playerRelics.ts';
import { applyWeaponRelicHit, reduceWeaponRelicDamage } from './weaponRelics.ts';
import type { Boss } from './bosses.ts';
import { bossArmor, bossShot, markBossCastHit, noteBossBurst, repulseDamageScale } from './bosses.ts';
import { ENEMY_AI, plantOnBlock, enemyArmor, hasAcolyteAura, hunterDamage } from './enemies.ts';
import { damageMultiplier, onPlayerHit } from './arsenal.ts';
import { rushHolder, rushOutcome } from './rush.ts';
import { BOUNDARY, circleHit, distance, unit, wallHit, waypoint } from './geometry.ts';
import type { WallHit } from './geometry.ts';
import { absorbReefShot, answerCountertine, forgeLineWall, tickLineForge, ventDartImpact } from './forgeLine.ts';
import type { LineForgeShot } from './forgeLine.ts';
import { damageSluiceKey, sluiceKeyHit, sluiceKeys, splashSluiceKeys } from './sluiceTender.ts';

import { chipSiltBerm, siltBerms, splashSiltBerms } from './siltMason.ts';
import type { SiltMasonBarrier } from './siltMason.ts';

export type DamageSource = Kind|BossId|'projectile'|'zone'|'vengeful';
export interface Projectile extends Point { id:number; vx:number; vy:number; life:number; bounces:number; bounced:boolean; damage:number;
  owner:'player'|'enemy'; source:Weapon|Kind|BossId|'lanternFish'; motion:'shot'|'pierce'|'lob'|'boomerang'; pierce:number; hitIds:number[];
  tx?:number; ty?:number; flight?:number; t?:number; radius?:number; curve?:number;
  forgeForm?:'wallringer'|'pendulum'|'bankKiln'|'coldKiln'|'wallPin'|'orbitHitch';
  forgePhase?:'hung'|'staged'|'rolling'|'pinned'|'orbit'; forgeArmed?:boolean;
  /** Enemy shots, live strip: shooter id (-1 boss), cast number and whether it hurt the player. */
  lineForge?:LineForgeShot;
  ownerId?:number; cast?:number; landed?:boolean; bossCast?:number; /** Live strip enemy orb turn rate, radians/s. */ homing?:number }
export interface HookDisc extends Projectile {
  phase:'outbound'|'return'; phaseTick:number; releaseTick:number; angle:number; prevX:number; prevY:number;
  reach:number; distance:number; recallArmed:boolean; detour?:Point & {until:number};
  forgeUntil?:number; orbitUsed?:true; orbitSide?:number;
}
export interface Zone extends Point { id:number; kind:'net'|'flood'|'smoke'|'mine'|'mark'|'ward'|'aura'|'forgeField'; r:number; w?:number; h?:number; angle?:number;
  /** Tactical live strip: the attack keeps its pressure reservation while this hazard remains. */ ownerId?:number;
  life:number; maxLife:number; owner:'player'|'enemy'; slow:number; dps:number; blocksSight:boolean; armIn:number; dmg?:number;
  floodpot?:true; bossCast?:number; pendingCast?:true; sluiceCurrent?:true; siltBerm?:true }
export type GameEvent = { type:'forgeLine'|'bossBrace'|'bossRepulse'|'shot'|'hit'|'block'|'reflect'|'telegraph'|'death'|'wave'|'clear'|'decision'|'depth'|'item'|'counter'|'playerHit'|'discThrow'|'discBank'|'discCatch'|'armorHit'|'menderHeal'|'forgeLatch'|'forgeRecall'; x:number; y:number; tag?:string; amount?:number; fromX?:number; fromY?:number };

export function emit(game:Game, e:GameEvent): void { game.events.push(e); }

function applyPlayerDamage(game:Game, damage:number, source:DamageSource, invulnerability:number, from?:Point): boolean {
  const player = game.player;
  if (game.cheats.invulnerable || player.invulnerable > 0 || player.dodgeTime > 0 || game.status === 'dead' || player.hp <= 0 || damage <= 0) return false;
  if(game.relicKit&&answerCountertine(game,source,from)) return false;
  damage*=simpleRelicScale(game,'hardCoat');
  const raw=Math.max(0,onPlayerHit(game,game.relicKit?reduceWeaponRelicDamage(game,damage):damage));
  const sourceId=from&&'ownerId' in from&&typeof from.ownerId==='number'?from.ownerId:undefined;
  const resolved=game.relicKit?playerRelicIncoming(game,raw,source,from,sourceId):raw;
  if(raw>0&&resolved===0) { player.invulnerable=invulnerability; return true; }
  return commitPlayerDamage(game,resolved,source,invulnerability);
}

function commitPlayerDamage(game:Game,damage:number,source:DamageSource,invulnerability?:number):boolean {
  const player=game.player, effective=forgeSurvive(game,damage), applied=Math.min(player.hp,effective);
  if (applied <= 0) return false;
  player.hp -= applied;
  player.hitFlash = 0.12;
  if(invulnerability!==undefined) player.invulnerable = effective<damage?Math.max(player.invulnerable,invulnerability):invulnerability;
  game.grossDamage += applied;
  game.live.damageTaken += applied;
  game.live.damageTakenBy[source] = (game.live.damageTakenBy[source] ?? 0)+applied;
  game.effects.push({kind:'hit',x:player.x,y:player.y,radius:22,life:0.3,maxLife:0.3});
  emit(game,{type:'playerHit',x:player.x,y:player.y,tag:source});
  return true;
}

export function payRelicDamageDebt(game:Game,damage:number,source:DamageSource):void {
  if(game.relicKit) commitPlayerDamage(game,damage,source);
}

export function hurtPlayer(game:Game, damage:number, source:DamageSource,from?:Point): boolean {
  return applyPlayerDamage(game,damage,source,0.4,from);
}

export function damageEnemy(game:Game, target:Enemy|Boss, amount:number, shot:Projectile|null, floodpotPool=false, carrier?:Projectile|Zone): void {
  if (target.hp <= 0 || amount <= 0 || ('kind' in target && enemyAirborne(target))) return;
  amount*=simpleRelicScale(game,'heavyStrike')*forgeDamage(game.player.build);
  const armor='kind' in target ? enemyArmor(game,target,shot) : bossArmor(game,target,shot);
  const ward=!!(game.simpleKit&&shot&&'kind' in target&&hasAcolyteAura(game,target));
  const raw=Math.max(0,amount*(shot ? damageMultiplier(game,target,shot) : 1)*('kind' in target ? hunterDamage(game,target,shot) : repulseDamageScale(game,target))*armor);
  const dealt=Math.min(target.hp,game.relicKit?playerRelicWeaponDamage(game,target,shot,raw):raw);
  const applied='kind' in target?forgeWeaponDamage(game,target,shot,dealt):dealt;
  const nearest = game.enemies.filter(enemy => enemy.hp > 0).sort((a,b) => distance(a,game.player)-distance(b,game.player))[0];
  target.hp -= applied;
  const hitCarrier=carrier??shot;
  if(applied>0&&'kind' in target&&hitCarrier?.owner==='player'){
    const origin=attackOrigin(hitCarrier);
    observeAttackHit(game,target,origin);
    tracePlayerHit(game,target,origin);
    // Direct projectile contacts only. A sidestep, splash or elapsed time alone is no answer.
    if(shot&&shot===hitCarrier){
      const role=target.reinforcementMove;
      if(role?.recoveryFirstId!==undefined&&shot.id>=role.recoveryFirstId&&role.stage==='released'&&target.phase==='recover')
        role.recoveryHit??={tick:game.tick,shotId:shot.id};
      for(const guard of game.enemies){
        const screen=guard.reinforcementScreen;
        if(!screen?.nativeRole||screen.allyId!==target.id||screen.blockTick===undefined||
          game.tick<=screen.blockTick||screen.afterBlockId===undefined||shot.id<screen.afterBlockId||
          (screen.endBlockId!==undefined&&shot.id>=screen.endBlockId)||game.tick-screen.blockTick>60)continue;
        const offLine=Math.abs((guard.x-shot.x)*shot.vy-(guard.y-shot.y)*shot.vx);
        if(offLine>ENEMIES.warden.radius*Math.hypot(shot.vx,shot.vy))
          screen.partnerHit??={tick:game.tick,shotId:shot.id};
      }
    }
  }
  if(target.hp<=0&&'kind' in target){
    observeEnemyDeath(game,target);
    traceNativePhase(game,target,'death');
  }
  if(game.relicKit) {
    notePlayerRelicWeaponHit(game,target,shot);
    if(target.hp<=0) notePlayerRelicSourceDefeated(game,target);
    applyWeaponRelicHit(game,target,shot,applied);
  }
  if (!('kind' in target) && target.hp>0) noteBossBurst(game,target,applied);
  if ('kind' in target && applied>0 && target.hp>0) ENEMY_AI[target.kind].onHit?.(game,target);
  target.hitFlash = 0.12;
  game.live.damage += applied;
  if (game.renewedKit && applied>0) {
    if (floodpotPool) game.live.poolDamage = (game.live.poolDamage ?? 0)+applied;
    else if (shot?.owner==='player' && shot.source==='mortar') {
      game.live.impactDamage = (game.live.impactDamage ?? 0)+applied;
      game.live.impactContacts = (game.live.impactContacts ?? 0)+1;
    }
  }
  if (shot) {
    game.live.hitShots.add(shot.id);
    if (shot.bounced) game.live.bouncedDamage += applied;
  }
  game.effects.push({kind:'hit',x:target.x,y:target.y,radius:18,life:0.2,maxLife:0.2});
  emit(game,{type:'hit',x:target.x,y:target.y,tag:'kind' in target ? target.kind : target.id,amount:applied});
  if(applied>0 && (armor<1||ward))
    emit(game,{type:'armorHit',x:target.x,y:target.y,tag:ward&&armor===1?'acolyte':'kind' in target ? target.kind : target.variant??target.id,amount:applied});
  if (target.hp <= 0) {
    game.kills++;
    game.live.kills++;
    if ('kind' in target && ENEMIES[target.kind].ranged && nearest !== target) game.live.rangedFirst++;
    if ('kind' in target) ENEMY_AI[target.kind].onDeath?.(game,target);
    emit(game,{type:'death',x:target.x,y:target.y,tag:'kind' in target ? target.kind : target.id});
    game.effects.push({kind:'death',x:target.x,y:target.y,radius:26,life:0.4,maxLife:0.4});
  }
  if('kind' in target) onForgeImpact(game,target,shot,applied,(enemy,n)=>damageEnemy(game,enemy,n,null,false,hitCarrier??undefined),zone=>addZone(game,zone));
}

export function spawnProjectile(game:Game, p:Omit<Projectile,'id'|'hitIds'|'bounced'>): Projectile {
  const shot:Projectile = {...p,id:game.nextId++,hitIds:[],bounced:false};
  if (shot.motion === 'lob') {
    shot.flight ??= 0.6;
    shot.t = 0;
    shot.tx ??= shot.x+shot.vx*shot.flight;
    shot.ty ??= shot.y+shot.vy*shot.flight;
    shot.vx = (shot.tx-shot.x)/shot.flight;
    shot.vy = (shot.ty-shot.y)/shot.flight;
    addZone(game,{kind:'mark',x:shot.tx,y:shot.ty,r:shot.radius ?? 48,life:shot.flight,maxLife:shot.flight,owner:shot.owner,slow:0,dps:0,blocksSight:false,armIn:0});
  } else if (shot.motion === 'boomerang') {
    shot.flight ??= shot.life/2;
    shot.t = 0;
  }
  game.projectiles.push(shot);
  emit(game,{type:'shot',x:shot.x,y:shot.y,tag:shot.owner});
  return shot;
}

export function addZone(game:Game, z:Omit<Zone,'id'>, carrier?:Projectile): Zone {
  const zone = {...z,id:game.nextId++};
  game.zones.push(zone);
  return tagAttack(zone,attackOrigin(carrier));
}

export function inZone(point:Point, zone:Zone): boolean {
  if (zone.w === undefined || zone.h === undefined) return distance(point,zone) <= zone.r;
  const angle = zone.angle ?? 0, dx = point.x-zone.x, dy = point.y-zone.y;
  const x = dx*Math.cos(angle)+dy*Math.sin(angle), y = -dx*Math.sin(angle)+dy*Math.cos(angle);
  return Math.abs(x) <= zone.w/2 && Math.abs(y) <= zone.h/2;
}

function damageBossArea(game:Game, contains:(point:Point)=>boolean, amount:number, shot:Projectile|null, floodpotPool=false): void {
  const boss = game.boss;
  if (!boss || boss.hp <= 0) return;
  const bodies = boss.bodies.length ? boss.bodies.filter(body => body.hp > 0) : [boss];
  for (const body of bodies) {
    if (!contains(body)) continue;
    // bossShot owns body-specific defenses. Zone contacts carry no weapon hit.
    const contact:Projectile = shot ? {...shot,x:body.x,y:body.y} : {
      x:body.x,y:body.y,id:-4,vx:0,vy:0,life:0,bounces:0,bounced:false,damage:amount,
      owner:'player',source:game.player.build?.weapon ?? 'reed',motion:'lob',pierce:0,hitIds:[],
    };
    if (bossShot(game,boss,contact) === 'hit') {
      damageEnemy(game,boss,amount,shot ? contact : null,floodpotPool);
    }
  }
}

export function tickZones(game:Game): void {
  if(game.lineForge) tickLineForge(game);
  for (const enemy of game.enemies) enemy.slow = (enemy.forgeSnareUntil??0)>game.tick?.4:0;
  for (const zone of game.zones) {
    if (zone.pendingCast) {
      // An announced net is a promise, not a deployed hazard. A living cast owns it until release.
      const caster=game.enemies.find(enemy=>enemy.id===zone.ownerId)??game.parked?.find(enemy=>enemy.id===zone.ownerId);
      if (!caster || caster.hp<=0 || caster.phase!=='telegraph' || caster.scratch!==zone.id) zone.life=0;
      continue;
    }
    zone.life -= DT;
    zone.armIn = Math.max(0,zone.armIn-DT);
    if (zone.life <= 0 || zone.armIn > 0) continue;
    if (zone.owner === 'enemy' && inZone(game.player,zone) && zone.dps > 0 &&
      applyPlayerDamage(game,zone.dps*DT,'zone',0)) markBossCastHit(game,zone.bossCast);
    if (zone.owner === 'player') {
      const targets = game.enemies.filter(enemy => !enemyAirborne(enemy) && enemy.phase !== 'submerged' && enemy.hp > 0 && inZone(enemy,zone));
      const bossInside = !!game.boss && (game.boss.bodies.length ? game.boss.bodies.filter(body => body.hp > 0) : [game.boss]).some(body => inZone(body,zone));
      if (zone.kind === 'mine' && (targets.length || bossInside)) {
        for (const target of targets) damageEnemy(game,target,zone.dmg ?? 40,null,zone.floodpot,zone);
        damageBossArea(game,point => inZone(point,zone),zone.dmg ?? 40,null,zone.floodpot);
        zone.life = 0;
      } else {
        for (const target of targets) {
          target.slow = Math.max(target.slow,zone.slow);
          if (zone.dps > 0) damageEnemy(game,target,zone.dps*DT,null,zone.floodpot,zone);
        }
        if (zone.dps > 0) damageBossArea(game,point => inZone(point,zone),zone.dps*DT,null,zone.floodpot);
      }
    }
  }
  game.zones = game.zones.filter(zone => zone.life > 0);
}

function restForgeObject(game:Game,shot:Projectile,phase:'hung'|'staged') {
  shot.forgePhase=phase; shot.vx=0; shot.vy=0; shot.life=14;
  shot.forgeArmed=!game.inputLatch.fire;
  emit(game,{type:'forgeLatch',x:shot.x,y:shot.y,tag:shot.forgeForm});
}

/** Remote triggers consume the original prop, not a new shot. */
export function resolveForgeObject(game:Game,shot:Projectile) {
  if(shot.life<=0) return;
  emit(game,{type:'forgeRecall',x:shot.x,y:shot.y,tag:shot.forgeForm});
  if(shot.forgePhase==='staged') { detonate(game,shot); return; }
  if(shot.forgePhase!=='hung') return;
  const radius=shot.radius??80;
  for(const target of game.enemies) if(target.phase!=='submerged' && !enemyAirborne(target) &&
    distance(shot,target)<=radius+ENEMIES[target.kind].radius) damageEnemy(game,target,shot.damage,shot);
  damageBossArea(game,point=>distance(shot,point)<=radius+25,shot.damage,shot);
  if(game.room==='landing' && distance(shot,PRACTICE_BELL)<=radius+23) game.bellHits++;
  game.effects.push({kind:'bell',x:shot.x,y:shot.y,radius,life:.48,maxLife:.48});
  shot.life=0;
}

function detonate(game:Game, shot:Projectile): void {
  shot.x = shot.tx ?? shot.x;
  shot.y = shot.ty ?? shot.y;
  const radius = shot.radius ?? 48;
  if (shot.owner === 'enemy') {
    if (distance(shot,game.player) <= radius+PLAYER_RADIUS) {
      traceAttackContact(game,undefined,shot);
      if(hurtPlayer(game,shot.damage,shot.source as DamageSource)){
        shot.landed = true;
        markBossCastHit(game,shot.bossCast);
      }
    }
  } else {
    splashSluiceKeys(game,shot,radius,shot.damage);
    splashSiltBerms(game,shot,radius,shot.damage);
    for (const target of game.enemies.filter(enemy => !enemyAirborne(enemy) && enemy.phase !== 'submerged')) {
      if (distance(shot,target) <= radius+ENEMIES[target.kind].radius) {
        damageEnemy(game,target,shot.damage,shot);
        if (game.liveKit && shot.source === 'mortar' && hasMod(game,'tidalSlam') && target.affix !== 'anchored') target.stun = Math.max(target.stun,0.4);
      }
    }
    damageBossArea(game,point => distance(shot,point) <= radius+25,shot.damage,shot);
  }
  if (game.liveKit && shot.owner === 'player' && shot.source === 'mortar') {
    const base = {x:shot.x,y:shot.y,owner:'player' as const,blocksSight:false,
      ...(game.renewedKit ? {floodpot:true as const} : {})};
    const kilnFactor = hasMod(game,'hardKiln') ? 0.4 : 1;
    if (hasMod(game,'mineShells')) addZone(game,{...base,kind:'mine',r:50,life:8,maxLife:8,slow:0,dps:0,armIn:0.3,dmg:30},shot);
    else if (hasMod(game,'tarPit')) addZone(game,{...base,kind:'flood',r:64,life:3.5,maxLife:3.5,slow:0.5,dps:6*kilnFactor,armIn:0},shot);
    else if (game.renewedKit) addZone(game,{...base,kind:'flood',r:radius,life:1.6,maxLife:1.6,slow:0.2,dps:5*kilnFactor,armIn:0},shot);
    else addZone(game,{...base,kind:'flood',r:radius,life:2,maxLife:2,slow:0,dps:10,armIn:0},shot);
  }
  game.effects.push({kind:'wake',x:shot.x,y:shot.y,radius,life:0.3,maxLife:0.3});
  shot.life = 0;
}

const HOOK_RADIUS=8;
const HOOK_RANGE=246, SHORT_HOOK_RANGE=158, HOOK_RETURN_SPEED=500, HOOK_OUT_SPEED=475;
const HOOK_MAX_TICKS=204;
function discWalls(game:Game) {
  const base=game.arena?.solids ?? [...BOUNDARY,...game.walls], berms=siltBerms(game);
  return berms.length?[...base,...berms.map(b=>b.rect)]:base;
}
function discWall(game:Game,at:Point,dx:number,dy:number) {
  let soon:(WallHit&{berm?:SiltMasonBarrier})|null=null;
  for(const wall of game.arena?.solids ?? [...BOUNDARY,...game.walls]) {
    const hit=wallHit(at,dx,dy,wall,HOOK_RADIUS);
    if(hit && (!soon || hit.t<soon.t-1e-7)) soon=hit;
    else if(hit && soon && Math.abs(hit.t-soon.t)<1e-7) { soon.nx ||= hit.nx; soon.ny ||= hit.ny; }
  }
  for(const berm of siltBerms(game)){
    const hit=wallHit(at,dx,dy,berm.rect,HOOK_RADIUS);
    if(hit&&(!soon||hit.t<soon.t-1e-7))soon={...hit,berm};
  }
  return soon;
}
export function releaseHookDisc(game:Game,damage:number,held:boolean):HookDisc {
  const p=game.player, angle=p.angle, ux=Math.cos(angle),uy=Math.sin(angle);
  const form=game.relicKit?p.build?.forgeForm:undefined;
  const tune=game.relicKit?p.build?.forgeTune:undefined;
  const pinned=form==='wallPin', orbit=form==='orbitHitch';
  // The hand is forward of the collider. Clip that offset too, so throwing tight to a wall still comes back.
  const wall=discWall(game,p,ux*13,uy*13);
  const hand=wall ? Math.max(0,13*wall.t-.08) : 13;
  const x=p.x+ux*hand,y=p.y+uy*hand;
  const disc:HookDisc={x,y,prevX:x,prevY:y,angle,vx:ux*HOOK_OUT_SPEED,vy:uy*HOOK_OUT_SPEED,releaseTick:game.tick,
    phase:'outbound',phaseTick:game.tick,distance:0,
    reach:(hasMod(game,'shortHook')?SHORT_HOOK_RANGE:HOOK_RANGE)+(pinned?(tune==='deepHook'?86:76):0),
    curve:(p.vy<-10?-1:1)*(hasMod(game,'hookWeight')?1.72:.92)*(pinned?.65:1)*(tune==='deepHook'?1.25:1),
    ...(pinned||orbit?{forgeForm:form}:{}),
    recallArmed:!held,life:HOOK_MAX_TICKS*DT,id:game.nextId++,hitIds:[],bounces:0,bounced:false,damage,
    owner:'player',source:'chakram',motion:'boomerang',pierce:0,radius:HOOK_RADIUS};
  game.hookDisc=disc;
  emit(game,{type:'shot',x,y,tag:'player'});
  emit(game,{type:'discThrow',x,y,tag:'chakram'});
  return disc;
}
/** Manual recall, planned hook and a solid hit share the same one-way phase transition. */
export function turnHookDisc(game:Game,disc:HookDisc,bank=false) {
  if(disc.phase==='return') return;
  disc.phase='return'; disc.phaseTick=game.tick; disc.hitIds=[];
  if(bank) {
    disc.bounced=true;
    emit(game,{type:'discBank',x:disc.x,y:disc.y,tag:'chakram'});
  }
}
function recoverHookDisc(game:Game,at:Point) {
  delete game.hookDisc;
  game.player.shotCooldown=0;
  emit(game,{type:'discCatch',x:at.x,y:at.y,tag:'chakram'});
}
/** First cut each eligible target once on this leg; the swept disk cannot reach beyond a wall/catch. */
function cutHookPath(game:Game,disc:HookDisc,dx:number,dy:number,limit:number):{t:number;id:number}|undefined {
  const targets:{t:number;id:number;point:Point;target?:Enemy|Boss;sluiceOwner?:Enemy}[]=[];
  const add=(id:number,point:Point,radius:number,target?:Enemy|Boss)=>{
    if(disc.hitIds.includes(id)) return;
    const t=circleHit(disc,dx,dy,point,radius+HOOK_RADIUS);
    if(t!==null && t<=limit+1e-8) targets.push({t,id,point,target});
  };
  for(const e of game.enemies) if(e.hp>0 && e.phase!=='submerged' && !enemyAirborne(e)) add(e.id,e,ENEMIES[e.kind].radius,e);
  const boss=game.boss;
  if(boss && boss.hp>0) {
    if(boss.bodies.length) boss.bodies.forEach((body,i)=>{ if(body.hp>0) add(-100-i,body,25,boss); });
    else add(-1,boss,25,boss);
  }
  if(game.room==='landing') add(-3,PRACTICE_BELL,23);
  for(const {enemy,key} of sluiceKeys(game)) {
    if(disc.hitIds.includes(key.id))continue;
    const t=sluiceKeyHit(disc,dx,dy,key,HOOK_RADIUS);
    if(t!==null&&t<=limit+1e-8)targets.push({t,id:key.id,point:key,sluiceOwner:enemy});
  }
  targets.sort((a,b)=>a.t-b.t||a.id-b.id);
  for(const hit of targets) {
    disc.hitIds.push(hit.id);
    if(hit.sluiceOwner){damageSluiceKey(game,hit.sluiceOwner,disc.damage);continue;}
    const target=hit.target;
    if(!target) {
      game.bellHits++;
      game.effects.push({kind:'bell',...PRACTICE_BELL,radius:48,life:.65,maxLife:.65});
      continue;
    }
    const response='kind' in target ? ENEMY_AI[target.kind].onShot?.(game,target,disc)??'hit' : bossShot(game,target,disc);
    if(response==='hit') damageEnemy(game,target,disc.damage,disc);
    else if(response==='block' || response==='reflect') {
      emit(game,{type:'block',x:hit.point.x,y:hit.point.y});
      game.effects.push({kind:'block',x:hit.point.x,y:hit.point.y,radius:25,life:.2,maxLife:.2});
      // A shield can send it back but never converts your physical disk into an enemy bullet.
      if(disc.phase==='outbound') return hit;
    }
  }
}
export function recallPinnedHook(game:Game,disc:HookDisc) {
  if(disc.forgePhase!=='pinned') return;
  delete disc.forgePhase; delete disc.forgeUntil;
  turnHookDisc(game,disc);
  emit(game,{type:'forgeRecall',x:disc.x,y:disc.y,tag:'wallPin'});
}
/** Fixed-tick physical flight. A loaded, reachable return always uses the swept disk. */
export function advanceHookDisc(game:Game) {
  const disc=game.hookDisc;
  if(!disc) return;
  const p=game.player, bounds=game.arena?.bounds;
  if(game.tick-disc.releaseTick>=(disc.forgeForm==='wallPin'?HOOK_MAX_TICKS+230:HOOK_MAX_TICKS) || bounds && (disc.y<bounds.y-12 || disc.y>bounds.y+bounds.h+12)) {
    // Safety net when a room unloads or an impassable gate cuts the player off from the item. No damage on recovery.
    recoverHookDisc(game,p);
    return;
  }
  disc.prevX=disc.x; disc.prevY=disc.y;
  disc.life=Math.max(DT,disc.life-DT);
  if(disc.forgePhase==='pinned') {
    if(game.tick<(disc.forgeUntil??0)) return;
    recallPinnedHook(game,disc);
  }
  if(disc.forgeForm==='orbitHitch' && disc.phase==='return' && !disc.orbitUsed && p.dodgeAt===game.tick && distance(disc,p)<160) {
    disc.forgePhase='orbit'; disc.forgeUntil=game.tick+22; disc.orbitUsed=true; disc.hitIds=[];
    const relative=unit(disc.x-p.x,disc.y-p.y);
    disc.orbitSide=relative.x*p.dodgeY-relative.y*p.dodgeX<0?-1:1;
    emit(game,{type:'forgeRecall',x:disc.x,y:disc.y,tag:'orbitHitch'});
  }
  if(disc.forgePhase==='orbit' && game.tick>=(disc.forgeUntil??0)) delete disc.forgePhase;
  const orbiting=disc.forgePhase==='orbit';
  const returning=disc.phase==='return', speed=orbiting?430:returning?HOOK_RETURN_SPEED:HOOK_OUT_SPEED;
  let length=Math.min(speed*DT,returning?Infinity:disc.reach-disc.distance);
  const directWall=returning&&!orbiting ? discWall(game,disc,p.x-disc.x,p.y-disc.y) : null;
  if(orbiting) {
    const radial=unit(disc.x-p.x,disc.y-p.y), sideways=disc.orbitSide??1;
    const inward=Math.max(-.9,Math.min(.9,(distance(disc,p)-73)/45));
    disc.angle=Math.atan2(radial.x*sideways-radial.y*inward,-radial.y*sideways-radial.x*inward);
  } else if(returning) {
    let target:Point=p;
    if(directWall) {
      // Only pathfind while cover stands between the disk and its owner; all movement still sweeps against solids.
      if(!disc.detour || distance(disc,disc.detour)<5 || game.tick>disc.detour.until) {
        const walls=discWalls(game);
        const route=waypoint(disc,p,HOOK_RADIUS+1,walls,game.arena?{...game.arena,solids:walls}:undefined);
        disc.detour={x:route.x,y:route.y,until:game.tick+5};
      }
      target=disc.detour;
    } else if(disc.detour) delete disc.detour;
    const dist=distance(disc,target);
    if(dist>1e-8) disc.angle=Math.atan2(target.y-disc.y,target.x-disc.x);
    length=Math.min(length,dist);
  } else disc.angle+=disc.curve!*DT;
  const ux=Math.cos(disc.angle),uy=Math.sin(disc.angle),dx=ux*length,dy=uy*length;
  disc.vx=ux*speed; disc.vy=uy*speed;
  const wall=discWall(game,disc,dx,dy);
  const catchRadius=(hasMod(game,'returnWire')?23:12)+(game.relicKit&&p.build?.forgeTune==='quickCatch'?8:0);
  const catchT=returning&&!orbiting&&!directWall ? circleHit(disc,dx,dy,p,catchRadius) : null;
  const stop=Math.min(wall?.t??1,catchT??1);
  const blocked=cutHookPath(game,disc,dx,dy,stop);
  const travel=blocked?.t??stop;
  disc.x+=dx*travel; disc.y+=dy*travel;
  disc.distance+=length*travel;
  if(blocked!==undefined) {
    turnHookDisc(game,disc,true);
    // The same shield contact must not score from the opposite direction while still overlapping.
    disc.hitIds.push(blocked.id);
  } else if(catchT!==null && catchT<=(wall?.t??1)) {
    recoverHookDisc(game,disc);
  } else if(wall && wall.t<=stop) {
    const bermId=wall.berm?.owner.siltMason?.zoneId;
    if(wall.berm&&bermId!==undefined&&!disc.hitIds.includes(bermId)){
      chipSiltBerm(game,wall.berm,disc.damage);
      disc.hitIds.push(bermId);
    }
    disc.x+=wall.nx*.1; disc.y+=wall.ny*.1;
    if(orbiting) { delete disc.forgePhase; delete disc.detour; }
    else if(returning) delete disc.detour;
    else if(disc.forgeForm==='wallPin'&&!wall.berm) {
      disc.forgePhase='pinned'; disc.forgeUntil=game.tick+240; disc.phaseTick=game.tick;
      disc.vx=0; disc.vy=0; disc.recallArmed=!game.inputLatch.fire;
      emit(game,{type:'forgeLatch',x:disc.x,y:disc.y,tag:'wallPin'});
    } else turnHookDisc(game,disc,true);
  } else if(!returning && disc.distance>=disc.reach-1e-7) turnHookDisc(game,disc);
}

/** Optional passive observation before newly released projectiles move. */
export const projectileFrameObservers=new WeakMap<Game,(game:Game)=>void>();

/** Sweeps each segment to the first wall/actor. A rebound consumes remaining step time. */
export function advanceProjectiles(game:Game): void {
  projectileFrameObservers.get(game)?.(game);
  const pilot=shieldPilotHooks.get(game);
  pilot?.frame?.(game);
  if (game.hookDiskKit) advanceHookDisc(game);
  for (const shot of game.projectiles) {
    if (shot.life<=0 && shot.forgeForm) continue;
    if (shot.forgePhase==='hung' || shot.forgePhase==='staged') {
      const bounds=game.arena?.bounds;
      if(bounds && (shot.y<bounds.y || shot.y>bounds.y+bounds.h)) shot.life=0;
      else shot.life-=DT;
      continue;
    }
    if (shot.forgePhase==='rolling') {
      shot.vx*=.987; shot.vy*=.987;
      if(shot.life<=DT || Math.hypot(shot.vx,shot.vy)<48) { detonate(game,shot); continue; }
    }
    if (game.liveKit && shot.owner==='enemy' && shot.homing && shot.life>0) {
      const speed=Math.hypot(shot.vx,shot.vy),angle=Math.atan2(shot.vy,shot.vx),aim=Math.atan2(game.player.y-shot.y,game.player.x-shot.x);
      const difference=Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle)),turned=angle+Math.max(-shot.homing*DT,Math.min(shot.homing*DT,difference));
      shot.vx=Math.cos(turned)*speed; shot.vy=Math.sin(turned)*speed;
    }
    if (game.liveKit && game.player.build?.perks.lodestone && shot.owner === 'player' && shot.motion === 'shot' && shot.life > 0) {
      let nearest:Enemy|undefined, reach = 200;
      for (const enemy of game.enemies) {
        if (enemy.hp <= 0 || enemy.phase === 'submerged' || enemyAirborne(enemy)) continue;
        const d = distance(shot,enemy);
        if (d < reach || (d === reach && (!nearest || enemy.id < nearest.id))) { nearest = enemy; reach = d; }
      }
      if (nearest) {
        const speed = Math.hypot(shot.vx,shot.vy), angle = Math.atan2(shot.vy,shot.vx);
        const aim = Math.atan2(nearest.y-shot.y,nearest.x-shot.x), difference = Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle));
        const turned = angle+Math.max(-1.5*DT,Math.min(1.5*DT,difference));
        shot.vx = Math.cos(turned)*speed; shot.vy = Math.sin(turned)*speed;
      }
    }
    if (shot.motion === 'lob') {
      shot.t = (shot.t ?? 0)+DT;
      shot.life -= DT;
      shot.x += shot.vx*DT;
      shot.y += shot.vy*DT;
      if (shot.t+1e-8 >= (shot.flight ?? 0.6)) {
        if(shot.forgeForm==='coldKiln') {
          shot.x=shot.tx??shot.x; shot.y=shot.ty??shot.y;
          restForgeObject(game,shot,'staged');
        } else detonate(game,shot);
      }
      continue;
    }
    if (shot.motion === 'boomerang') {
      const previous = shot.t ?? 0;
      shot.t = previous+DT;
      if (previous < (shot.flight ?? 0) && shot.t >= (shot.flight ?? 0)) shot.hitIds = [];
      if (shot.t >= (shot.flight ?? 0)) {
        const owner = shot.owner === 'player' ? game.player : game.enemies.find(enemy => enemy.kind === shot.source);
        if (owner) {
          const direction = unit(owner.x-shot.x,owner.y-shot.y), speed = Math.hypot(shot.vx,shot.vy);
          shot.vx = direction.x*speed; shot.vy = direction.y*speed;
          const catchRadius = game.renewedKit && hasMod(game,'returnWire') ? 24 : 8;
          if (distance(shot,owner) < speed*DT+catchRadius) {
            shot.life = 0;
            if (game.liveKit && owner === game.player) game.player.shotCooldown = 0;
            if (game.choreographedKit && owner === game.player) emit(game,{type:'discCatch',x:shot.x,y:shot.y});
            continue;
          }
        }
      } else if (shot.curve) {
        const angle = Math.atan2(shot.vy,shot.vx)+shot.curve*DT, speed = Math.hypot(shot.vx,shot.vy);
        shot.vx = Math.cos(angle)*speed; shot.vy = Math.sin(angle)*speed;
      }
    }
    shot.life -= DT;
    let remaining = DT;
    for (let contact=0; contact<32 && remaining>1e-7 && shot.life>0; contact++) {
      const dx = shot.vx*remaining, dy = shot.vy*remaining;
      const sweep=shot.forgePhase==='rolling'?8:3;
      let wall:(WallHit&{berm?:SiltMasonBarrier})|null = null;
      for (const candidate of game.arena?.solids ?? [...BOUNDARY,...game.walls]) {
        const hit = wallHit(shot,dx,dy,candidate,sweep);
        if (hit && (!wall || hit.t < wall.t-1e-7)) wall = hit;
        else if (hit && wall && Math.abs(hit.t-wall.t) < 1e-7) { wall.nx ||= hit.nx; wall.ny ||= hit.ny; }
      }
      for(const berm of siltBerms(game)){
        const hit=wallHit(shot,dx,dy,berm.rect,sweep);
        if(hit&&(!wall||hit.t<wall.t-1e-7))wall={...hit,berm};
      }
      let actor:Enemy|Boss|Player|Point|null = null, actorT = 2;
      const bodies = game.boss?.bodies ?? [];
      const actorId = (target:Point):number => target === game.player ? -2 : target === game.boss ? -1 :
        bodies.includes(target as Point & {hp:number}) ? -100-bodies.indexOf(target as Point & {hp:number}) : 'id' in target ? (target as Enemy).id : -3;
      const targets:(Enemy|Boss|Player|Point)[] = shot.owner === 'enemy' ? [game.player] : [
        ...game.enemies.filter(enemy => enemy.hp > 0 && !enemyAirborne(enemy) && enemy.phase !== 'submerged'),
        ...(game.boss && game.boss.hp > 0 ? bodies.length ? bodies.filter(body => body.hp > 0) : [game.boss] : []),...(game.room === 'landing' ? [PRACTICE_BELL] : []),
      ];
      for (const target of targets) {
        const id = actorId(target);
        if (shot.hitIds.includes(id)) continue;
        const radius = target === game.boss || bodies.includes(target as Point & {hp:number}) ? 25 : target === PRACTICE_BELL ? 23 : target === game.player ? PLAYER_RADIUS : ENEMIES[(target as Enemy).kind].radius;
        const t = circleHit(shot,dx,dy,target,radius+sweep);
        if (t !== null && t < actorT) { actorT = t; actor = target; }
      }
      if (shot.owner==='enemy'&&(absorbReefShot(game,shot,dx,dy,Math.min(actorT,wall?.t??2)) || (game.relicKit&&shellStopsShot(game,shot,dx,dy,Math.min(actorT,wall?.t??2))))) { shot.life=0; break; }
      let sluice:ReturnType<typeof sluiceKeys>[number]|undefined, sluiceT=Math.min(actorT,wall?.t??2);
      if(shot.owner==='player') for(const entry of sluiceKeys(game)){
        if(shot.hitIds.includes(entry.key.id))continue;
        const t=sluiceKeyHit(shot,dx,dy,entry.key,sweep);
        if(t!==null&&t<sluiceT){sluice=entry;sluiceT=t;}
      }
      if(sluice){
        shot.x+=dx*sluiceT;shot.y+=dy*sluiceT;
        if(shot.forgePhase==='rolling'){detonate(game,shot);break;}
        shot.hitIds.push(sluice.key.id);damageSluiceKey(game,sluice.enemy,shot.damage);
        if(shot.motion!=='pierce'&&shot.motion!=='boomerang'&&shot.pierce<=0)shot.life=0;
        if(shot.pierce>0)shot.pierce--;
        remaining*=1-sluiceT;
      } else if (actor && actorT <= (wall?.t ?? 2)) {
        const from=pilot?{x:shot.x,y:shot.y}:undefined;
        shot.x += dx*actorT; shot.y += dy*actorT;
        if (shot.forgePhase==='rolling') { detonate(game,shot); break; }
        const id = actorId(actor);
        shot.hitIds.push(id);
        let result:'hit'|'block'|'reflect'|'ignore' = 'hit';
        if (actor === game.player) {
          if (game.zones.some(zone => zone.kind === 'ward' && zone.owner === 'player' && zone.armIn <= 0 && inZone(actor!,zone))) result = 'block';
          else if(stopForgeShot(game,shot)) result='block';
          else {
            traceAttackContact(game,undefined,shot);
            if(hurtPlayer(game,shot.damage,shot.source as DamageSource,shot)){
              shot.landed = true;
              markBossCastHit(game,shot.bossCast);
            }
          }
        } else if (actor === PRACTICE_BELL) {
          game.bellHits++;
          game.effects.push({kind:'bell',...PRACTICE_BELL,radius:48,life:0.65,maxLife:0.65});
        } else {
          const target = bodies.includes(actor as Point & {hp:number}) ? game.boss! : actor as Enemy|Boss;
          result = 'kind' in target ? ENEMY_AI[target.kind].onShot?.(game,target,shot) ?? 'hit' : bossShot(game,target,shot);
          if (result === 'hit') {
            damageEnemy(game,target,shot.damage,shot);
            if(shot.lineForge&&'kind' in target) ventDartImpact(game,shot,target);
          }
          else if (result === 'block' || result === 'reflect') {
            if(result==='block'&&'kind' in target&&target.kind==='warden')plantOnBlock(game,target,shot);
            emit(game,{type:result,x:target.x,y:target.y});
            game.effects.push({kind:'block',x:target.x,y:target.y,radius:25,life:0.2,maxLife:0.2});
          }
          if (result === 'reflect') { shot.owner = 'enemy'; shot.source = (target as Enemy).kind; shot.damage *= 0.5; shot.vx *= -1; shot.vy *= -1; }
        }
        const piercing = shot.motion === 'pierce' || shot.motion === 'boomerang' || shot.pierce > 0;
        const pilotLife=shot.life;
        if ((result === 'block' && shot.motion !== 'boomerang') || (result === 'hit' && !piercing)) shot.life = 0;
        if(from&&pilot?.contact&&shot.owner==='player'&&'kind' in actor)
          pilot.contact(game,{...shot,life:pilotLife},actor,result,remaining*(1-actorT),shot.life<=0,from);
        if (result === 'hit' && shot.pierce > 0) shot.pierce--;
        remaining *= 1-actorT;
      } else if (wall) {
        shot.x += dx*wall.t; shot.y += dy*wall.t;
        if(game.relicKit && shot.owner==='enemy') noteRoomRelicCoverImpact(game,shot,wall);
        if(wall.berm&&shot.owner==='player'&&shot.forgePhase!=='rolling')chipSiltBerm(game,wall.berm,shot.damage);
        if(shot.lineForge&&!wall.berm) forgeLineWall(game,shot,wall);
        if (shot.forgeForm==='wallringer' && shot.owner==='player'&&!wall.berm) { restForgeObject(game,shot,'hung'); break; }
        if (shot.forgePhase==='rolling' && shot.bounces<=0) { detonate(game,shot); break; }
        if (shot.bounces <= 0) { shot.life = 0; break; }
        if (!shot.bounced && game.renewedKit && shot.owner==='player' && shot.source==='echo') {
          const kick = hasMod(game,'bankRunner') ? 1.42 : 1.2;
          shot.vx *= kick; shot.vy *= kick;
        }
        shot.bounces--; shot.bounced = true;
        if (wall.nx) shot.vx = -shot.vx;
        if (wall.ny) shot.vy = -shot.vy;
        shot.x += wall.nx*0.05; shot.y += wall.ny*0.05;
        remaining *= 1-wall.t;
      } else {
        shot.x += dx; shot.y += dy; remaining = 0;
      }
    }
  }
  pilot?.frameEnd?.(game);
  if (game.rushOn) for (const shot of game.projectiles) {
    if (shot.life <= 0 && shot.owner === 'enemy' && shot.ownerId !== undefined) rushOutcome(rushHolder(game,shot.ownerId),shot.cast ?? 0,!!shot.landed);
  }
  game.projectiles = game.projectiles.filter(shot => shot.life > 0);
}
