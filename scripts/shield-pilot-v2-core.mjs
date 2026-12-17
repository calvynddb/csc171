import {ENEMIES} from '../src/crawler/content.ts';
import {STRIP_SETTINGS,scaleFor} from '../src/crawler/difficulty.ts';
import {BOUNDARY,circleHit,collides,diskHit,distance,lineOfSight} from '../src/crawler/geometry.ts';
import {DT} from '../src/crawler/simulation.ts';
import {roomHeight,roomTop} from '../src/crawler/strip.ts';
import {squadPadGeometry} from '../src/crawler/squadPlanner.ts';
import {pikeChargeSeconds} from '../src/crawler/weaponMotion.ts';
import {driverV2} from './paired-bot-v2.mjs';
import {firingLane,prepareSelection,shieldCorridor,shotObserver} from './shield-pilot-core.mjs';
import {verifyInterception} from './shield-pilot-verify.mjs';

const guardRadius=ENEMIES.warden.radius;
const reachTicks=132,holdTicks=36; // Native Warden lifetime, enemies.ts.
const entry=STRIP_SETTINGS.entry;
const entranceTicks=entry.splashTicks+entry.hopTicks+entry.landingTicks;

// Static witness at evaluation or admission, not a prediction of what the player or ally will do.
export function approachWitness(game,chunk,guard,ally,others=[]){
  const p=game.player, range=distance(p,ally), top=roomTop(chunk), bottom=top+roomHeight(chunk);
  const visible=(a,b)=>lineOfSight(a,b,game.walls,game.zones);
  if(p.hp<=p.maxHp*.25||range<126||distance(p,guard)<180||range<180||range>280||
    Math.abs(ally.y-p.y)>STRIP_SETTINGS.live.view||distance(guard,ally)>145||!visible(p,ally)||!visible(guard,ally))return;
  const allyRadius=ENEMIES[ally.kind].radius;
  const turnTicks=Math.ceil((Math.PI-Math.acos(.72))/STRIP_SETTINGS.live.guardTurn/DT);
  const inRoom=(point,margin)=>point.y>=top+margin&&point.y<=bottom-margin;
  if(inRoom(guard,35)&&shieldCorridor(p,guard,ally)&&visible(p,guard))
    return {kind:'already-in-lane',point:guard,ticks:entranceTicks+turnTicks};
  const solids=game.arena?.solids??[...BOUNDARY,...game.walls];
  const blockers=[...game.enemies.filter(e=>e.hp>0),...others];
  const min=Math.max(78,range*.35),max=range-43;
  for(const fraction of [.58,.45,.72]){
    const along=Math.max(min,Math.min(max,range*fraction));
    if(along>max)continue;
    const point={x:p.x+(ally.x-p.x)*along/range,y:p.y+(ally.y-p.y)*along/range};
    const dx=point.x-guard.x,dy=point.y-guard.y;
    // Match the first target the native routine can use before applying stricter swept checks.
    if(!inRoom(point,guardRadius+18)||Array.from({length:6},(_,i)=>i/6+1/6).some(t=>{
      const at={x:guard.x+t*dx,y:guard.y+t*dy};
      return collides(at,guardRadius,game.walls,game.arena)||distance(at,p)<guardRadius+22;
    })||blockers.some(e=>!e.entry&&distance(e,point)<guardRadius+ENEMIES[e.kind].radius+4)||
      distance(ally,point)<guardRadius+allyRadius+4)continue;
    const ticks=entranceTicks+Math.ceil(Math.hypot(dx,dy)/(ENEMIES.warden.speed*scaleFor(game.depth).speed*DT))+turnTicks;
    if(ticks>=reachTicks||!visible(p,point)||solids.some(w=>diskHit(guard,dx,dy,w,guardRadius))||
      circleHit(guard,dx,dy,p,guardRadius+22)!==null||
      blockers.some(e=>circleHit(guard,dx,dy,e,guardRadius+ENEMIES[e.kind].radius+4)!==null)||
      circleHit(guard,dx,dy,ally,guardRadius+allyRadius+4)!==null)return;
    return {kind:'walk',point,ticks};
  }
}

export function prepareV2(request,game,chunk){
  const strict=prepareSelection(request,firingLane(game));
  const reachable=prepareSelection({...request,place(roster,roles,accept){
    if(roles.family!=='screen')return request.place(roster,roles,accept);
    return request.place(roster,roles,pads=>squadPadGeometry(roles,pads,request.player)&&
      !!approachWitness(game,chunk,pads[roles.lead],{...pads[roles.partner],kind:roster[roles.partner].kind}));
  }},firingLane(game));
  return {strict,reachable};
}

export function pilotDriver(persona){
  // Both inherit the same Lance survival movement and aim. Change only firing.
  const drive=driverV2('lance','survival');
  let room,shots=0,count=0,pause=0;
  const stats={ready:0,readyCharge:0,readyPause:0,releases:0,shots:0,pauses:0,completedPauses:0};
  const input=run=>{
    const g=run.game,p=g.player,move=drive(run);
    const current=run.chunks.find(c=>p.y>=roomTop(c)&&p.y<roomTop(c)+roomHeight(c))?.index;
    const fired=Math.max(0,p.shots-shots);
    stats.shots+=fired;
    shots=p.shots;
    if(room!==current){room=current;count=0;pause=0;}
    else if(persona==='burst'&&(count+=fired)>=2){
      count=0;pause=12;stats.pauses++;
    }
    if(move.aimX===undefined)return move;
    const aim={x:move.aimX,y:move.aimY};
    const target=[...g.enemies,g.boss].some(e=>e&&e.hp>0&&!e.entry&&!['reveal','submerged'].includes(e.phase)&&
      e.x===aim.x&&e.y===aim.y);
    const clear=target&&distance(p,aim)<470&&lineOfSight(p,aim,g.walls,g.zones)&&p.dodgeTime<=0&&!move.dodge;
    const ready=clear&&p.shotCooldown<=1e-8;
    const charged=p.charge>=pikeChargeSeconds(p.build?.mods?.includes('channelBeam'),g.renewedKit)-1e-8;
    const release=ready&&charged;
    move.fire=clear&&pause===0&&!release;
    if(ready){
      stats.ready++;
      if(move.fire)stats.readyCharge++;
      else if(pause>0){stats.readyPause++;if(--pause===0)stats.completedPauses++;}
      else if(release)stats.releases++;
    }
    return move;
  };
  return {input,stats};
}

export function observeV2(currentRoom){
  const observer=shotObserver(currentRoom);
  return {...observer,contact(game,shot,target,...args){
    const before=observer.contacts.length;
    observer.contact(game,shot,target,...args);
    if(observer.contacts.length===before)return;
    const {since,engagedTick,leftTick,nativeRole,plantEnabled,allyId}=target.reinforcementScreen;
    const ally=game.enemies.find(e=>e.id===allyId);
    Object.assign(observer.contacts.at(-1),{screenAtContact:{since,engagedTick,leftTick,nativeRole,plantEnabled},
      guardRoom:target.homeChunk,allyRoom:ally?.homeChunk,allyEntered:ally?.entry===undefined&&!!ally});
  }};
}

export function verifyV2(contact,records){
  const {screenAtContact:s,room,tick,guardId,allyId}=contact;
  if(!s?.nativeRole||!s.plantEnabled||!contact.allyEntered||room!==contact.guardRoom||room!==contact.allyRoom||
    ![s.since,s.engagedTick,tick].every(Number.isInteger)||s.leftTick!==undefined||
    s.engagedTick<s.since||s.engagedTick-s.since>=reachTicks||tick<s.engagedTick||tick-s.engagedTick>=holdTicks)return false;
  const matches=records.filter(r=>r.chunk===room&&r.wave===1&&r.binding?.status==='bound'&&
    r.binding.tick===s.since&&r.screen?.guardId===guardId&&r.screen.execution.allyId===allyId);
  if(matches.length!==1)return false;
  const [record]=matches, execution=record.screen.execution;
  if(execution.engagedTick!==s.engagedTick||execution.since!==s.since||
    (execution.leftTick!==undefined&&execution.leftTick<tick)||
    !(record.announcedTick<record.admitAfterTick&&record.admitAfterTick<=s.since)||
    !record.spawned.some(b=>b.actorId===guardId&&b.kind==='warden'&&b.tick===s.since)||
    !record.spawned.some(b=>b.actorId===allyId&&['caster','harrier'].includes(b.kind)&&b.tick===s.since))return false;
  return verifyInterception(contact);
}

export function verifyEvents(contacts,records){
  return contacts.map(contact=>{
    const verified=verifyV2(contact,records), observed=contact.status==='protected-hit';
    return {room:contact.room,tick:contact.tick,shotId:contact.shotId,attackId:contact.attackId,
      guardId:contact.guardId,allyId:contact.allyId,observed,verified,status:observed&&!verified?'unverifiable-provenance':contact.status};
  });
}
