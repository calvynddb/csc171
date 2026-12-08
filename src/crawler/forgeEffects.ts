import type { Game, Enemy } from './simulation.ts';
import type { Projectile, Zone } from './combat.ts';
import { distance, lineOfSight } from './geometry.ts';
import type { Point } from './planner.ts';

export type ForgeEffect='hunterHook'|'redSeal'|'breaker'|'returnStep'|'shockClamp'|'rainWard'|'runner'|'brand'|'verdict'|'lastLight'|'seizeGround';
export interface ForgeEncounter {
  room:number; healCount?:number; interrupt?:true; wave?:true; ward?:true; execute?:true; field?:true;
  usedDodge?:number; rushUntil?:number;
}
const owns=(game:Game,key:ForgeEffect)=>game.player.build?.forgePath?.effects?.includes(key)===true;

export function enterForgeEncounter(game:Game,index:number,combat:boolean):void {
  if(!game.player.build?.forgePath?.effects?.length) return;
  if(!combat) { delete game.forgeEncounter; return; }
  if(game.forgeEncounter?.room!==index) game.forgeEncounter={room:index};
}
const matchRoom=(state:ForgeEncounter,e:Enemy)=>e.homeChunk===undefined||e.homeChunk===state.room;
function cue(game:Game,at:Point,tag:string) {
  game.events.push({type:'forgeLine',x:at.x,y:at.y,tag});
}
export function forgeWeaponDamage(game:Game,enemy:Enemy,shot:Projectile|null,applied:number):number {
  const state=game.forgeEncounter;
  if(!state||!matchRoom(state,enemy)||shot?.owner!=='player'||applied<=0) return applied;
  if(!state.execute&&enemy.hp<=9&&applied<enemy.hp&&owns(game,'verdict')) {
    state.execute=true; cue(game,enemy,'verdict'); return enemy.hp;
  }
  return applied;
}
export function onForgeImpact(game:Game,enemy:Enemy,shot:Projectile|null,applied:number,secondary:(enemy:Enemy,n:number)=>void,place:(zone:Omit<Zone,'id'>)=>void):void {
  const state=game.forgeEncounter,p=game.player;
  if(!state||!matchRoom(state,enemy)||shot?.owner!=='player'||applied<=0) return;
  if(enemy.hp>0) {
    if(!enemy.forgeSnareUntil&&owns(game,'hunterHook')&&enemy.affix!=='anchored') {
      enemy.forgeSnareUntil=game.tick+54; cue(game,enemy,'hunterHook');
    }
    if(enemy.phase==='telegraph'&&enemy.affix!=='anchored'&&!state.interrupt&&owns(game,'breaker')) {
      state.interrupt=true; enemy.phase='recover'; enemy.timer=.5; enemy.hit=false; cue(game,enemy,'breaker');
    }
    if(owns(game,'brand')) {
      enemy.forgeContacts=(enemy.forgeContacts??0)+1;
      if(enemy.forgeContacts===3) { enemy.forgeContacts=0; enemy.marked=Math.max(enemy.marked,2.8); cue(game,enemy,'brand'); }
    }
  }
  if(p.dodgeAt!==undefined&&state.usedDodge!==p.dodgeAt&&game.tick-p.dodgeAt<=48&&p.dodgeCooldown>0&&owns(game,'returnStep')){
    state.usedDodge=p.dodgeAt; p.dodgeCooldown=Math.max(0,p.dodgeCooldown-.45); cue(game,p,'returnStep');
  }
  if(enemy.hp<=0) {
    if((state.healCount??0)<2&&p.hp<p.maxHp&&owns(game,'redSeal')) {
      state.healCount=(state.healCount??0)+1;
      const n=Math.min(2,p.maxHp-p.hp);p.hp+=n;game.healing+=n;cue(game,p,'redSeal');
    }
    if(owns(game,'runner')) {state.rushUntil=game.tick+105;cue(game,p,'runner');}
    if(!state.field&&owns(game,'seizeGround')) {
      state.field=true; place({kind:'forgeField',x:enemy.x,y:enemy.y,r:56,life:2.6,maxLife:2.6,owner:'player',slow:.52,dps:0,blocksSight:false,armIn:0});
      cue(game,enemy,'seizeGround');
    }
  }
  if(!state.wave&&owns(game,'shockClamp')){
    const targets=game.enemies.filter(e=>e!==enemy&&e.hp>0&&matchRoom(state,e)&&!e.entry&&e.phase!=='reveal'&&e.phase!=='submerged'&&distance(e,enemy)<=84&&lineOfSight(enemy,e,game.walls))
      .sort((a,b)=>distance(a,enemy)-distance(b,enemy)||a.id-b.id).slice(0,2);
    if(targets.length) { state.wave=true; cue(game,enemy,'shockClamp'); for(const other of targets) secondary(other,8); }
  }
}
export const forgeStride=(game:Game)=> (game.forgeEncounter?.rushUntil??0)>game.tick ? 1.22:1;

export function stopForgeShot(game:Game,from?:Point):boolean {
  const state=game.forgeEncounter;
  if(!state||state.ward||game.cheats.invulnerable||game.player.invulnerable>0||game.player.dodgeTime>0||!from||!('owner' in from)||from.owner!=='enemy'||!owns(game,'rainWard')) return false;
  state.ward=true; cue(game,game.player,'rainWard');
  return true;
}
export function forgeSurvive(game:Game,damage:number):number {
  const p=game.player,path=p.build?.forgePath;
  if(!path||path.graceSpent||damage<p.hp||!owns(game,'lastLight'))return damage;
  path.graceSpent=true; p.invulnerable=Math.max(p.invulnerable,.8);cue(game,p,'lastLight');
  return Math.max(0,p.hp-1);
}
