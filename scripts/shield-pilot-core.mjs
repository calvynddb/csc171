import {ENEMIES} from '../src/crawler/content.ts';
import {BOUNDARY,circleHit,distance,lineOfSight,wallHit} from '../src/crawler/geometry.ts';
import {DT,enemyAirborne} from '../src/crawler/simulation.ts';
import {siltBerms} from '../src/crawler/siltMason.ts';
import {sluiceKeys} from '../src/crawler/sluiceTender.ts';
import {climbReserve,squadBudget} from '../src/crawler/singleReinforcement.ts';
import {squadPadGeometry} from '../src/crawler/squadPlanner.ts';

const pool=['barbel','caster','diver','harrier','lamprey','mudskipper','snapjaw','warden'];
const pairs={screen:[['warden'],['caster','harrier']],bait:[['barbel'],['caster','harrier','diver']]};
const key=spawns=>JSON.stringify(spawns);

// Placement qualifies independently of the objective. A Screen needs a straight firing
// corridor through the guard toward the partner and the runtime's path/escape checks.
export function shieldCorridor(player,guard,ally){
  const reach=distance(player,ally);
  const along=reach&&((guard.x-player.x)*(ally.x-player.x)+(guard.y-player.y)*(ally.y-player.y))/reach;
  return reach>=126&&along>=72&&along<=reach-42&&
    Math.abs((guard.x-player.x)*(ally.y-player.y)-(guard.y-player.y)*(ally.x-player.x))/reach<=ENEMIES.warden.radius-4;
}

export function prepareSelection(request,clearLane=()=>true){
  const placements=new Map(),{start,player,maxBodies}=request;
  const cost=squadBudget(start);
  const position=roster=>{
    const id=key(roster);
    if(placements.has(id))return placements.get(id);
    const offers={};
    placements.set(id,offers);
    if(roster.length>maxBodies||squadBudget(roster)!==cost||
      roster.filter(s=>s.kind==='warden').length>Math.max(1,start.filter(s=>s.kind==='warden').length)||
      roster.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length>start.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length)return offers;
    for(const [family,[leads,partners]] of Object.entries(pairs)){
      for(const [lead,a] of roster.entries()){
        if(a.affix||a.intent||!leads.includes(a.kind))continue;
        for(const [partner,b] of roster.entries()){
          if(partner===lead||b.affix||b.intent||!partners.includes(b.kind))continue;
          const roles={family,lead,partner};
          const pads=request.place(roster,roles,points=>squadPadGeometry(roles,points,player)&&
            (family!=='screen'||shieldCorridor(player,points[lead],points[partner])&&
              clearLane(player,points[lead])&&clearLane(points[lead],points[partner])));
          if(pads){ offers[family]={...roles,spawns:roster,pads}; break; }
        }
        if(offers[family])break;
      }
    }
    return offers;
  };
  return (signals={})=>{
    const strength={screen:signals.sustain??0,bait:signals.close??0};
    const best=roster=>Object.values(position(roster)).filter(x=>strength[x.family]>=.24)
      .sort((a,b)=>strength[b.family]-strength[a.family])[0];
    const objective=roster=>{
      const offer=best(roster);
      return offer?strength[offer.family]:0;
    };
    // One complete ascent step keeps the exact same evaluated prefix and tie order.
    const search=climbReserve(start,pool,()=>true,objective,undefined,1);
    const selected=best(search.squad);
    const feasible={screen:0,bait:0};
    for(const offers of placements.values())for(const family of Object.keys(offers))feasible[family]++;
    return {evaluations:search.evaluated+1,feasible,defaultRoster:start.map(s=>s.kind),
      selected:selected?{...selected,score:objective(search.squad)}:undefined};
  };
}

export function scene(game){
  return {walls:[...(game.arena?.solids??[...BOUNDARY,...game.walls]),...siltBerms(game).map(b=>b.rect)].map(w=>({...w})),
    actors:game.enemies.filter(e=>e.hp>0&&!enemyAirborne(e)&&e.phase!=='submerged')
      .map(e=>({id:e.id,x:e.x,y:e.y,hp:e.hp,kind:e.kind,entry:!!e.entry,radius:ENEMIES[e.kind].radius+3})),
    unsupported:!!(game.boss?.hp>0||game.room==='landing'||sluiceKeys(game).length)};
}

export function segment(position,vx,vy,time,world,hitIds,allyId){
  if(world.unsupported)return {status:'unverifiable'};
  const dx=vx*time,dy=vy*time;
  let wall=Infinity;
  for(const rect of world.walls){
    const hit=wallHit(position,dx,dy,rect,3);
    if(hit&&hit.t<wall-1e-7)wall=hit.t;
  }
  let target,first=Infinity;
  for(const actor of world.actors){
    if(hitIds.includes(actor.id))continue;
    const t=circleHit(position,dx,dy,actor,actor.radius);
    if(t!==null&&t<first){ first=t;target=actor; }
  }
  if(target&&first<=wall)return {status:target.id===allyId?(target.entry?'unverifiable':'protected-hit'):'other-actor',actorId:target.id,t:first};
  if(wall<Infinity)return {status:'wall',t:wall};
  return {status:'in-flight',next:{x:position.x+dx,y:position.y+dy}};
}

// A normal body hit still consumes a non-piercing shot. The native shield is
// an on-contact rule on that body, so its suppression never removes the body.
export function replayStart(contact){
  if(!contact.stopped)return {status:'continued'};
  if(contact.unsupported)return {status:'unverifiable'};
  if(contact.motion!=='pierce'&&contact.pierce<=0)return {status:'guard-body'};
  return segment(contact.origin,contact.vx,contact.vy,contact.remaining,contact.world,contact.hitIds,contact.allyId);
}

export function shotObserver(currentRoom){
  const contacts=[],pending=[],continuing=new Map();
  let checked=[];
  const record=(shot,world,time,tick)=>{
    const position=shot.position;
    const result=segment(position,shot.vx,shot.vy,time,world,shot.hitIds,shot.allyId);
    shot.frames.push({tick,position,time,world,result});
    if(result.next)shot.position=result.next;
    else shot.status=result.status==='wall'&&shot.bounces?'unverifiable':result.status==='other-actor'?'unverifiable':result.status;
  };
  return {contacts,
    contact(game,shot,target,result,remaining,stopped,from){
      if(result==='hit'&&continuing.get(shot.id)?.allyId===target.id){
        const contact=continuing.get(shot.id);
        contact.actualAllyHitTick=game.tick;
        continuing.delete(shot.id);
      }
      const screen=target.reinforcementScreen;
      if(result!=='block'||target.kind!=='warden'||!screen?.plantEnabled||screen.engagedTick===undefined||
        screen.leftTick!==undefined||game.tick-screen.engagedTick>=36)return;
      const contact={room:target.homeChunk,tick:game.tick,shotId:shot.id,attackId:shot.attackId,
        from,guardId:target.id,allyId:screen.allyId,engagedTick:screen.engagedTick,stopped,motion:shot.motion,
        pierce:shot.pierce,bounces:shot.bounces,life:shot.life,remaining,origin:{x:shot.x,y:shot.y},position:{x:shot.x,y:shot.y},
        vx:shot.vx,vy:shot.vy,hitIds:[...shot.hitIds],world:scene(game),frames:[],
        unsupported:!['shot','pierce'].includes(shot.motion)||!!(shot.forgeForm||shot.lineForge||game.player.build?.perks.lodestone)};
      // The collision hook supplies the pre-stop life, including this tick's decrement.
      contacts.push(contact);
      const outcome=replayStart(contact);
      contact.initial=outcome;
      contact.status=outcome.status==='wall'&&contact.bounces?'unverifiable':outcome.status==='other-actor'?'unverifiable':outcome.status;
      if(outcome.next){
        contact.position=outcome.next;
        pending.push(contact);
      } else if(outcome.status==='continued')continuing.set(shot.id,contact);
    },
    frame(game){
      checked=[];
      if(!pending.length)return;
      const world=scene(game);
      for(let i=pending.length-1;i>=0;i--){
        const shot=pending[i];
        if(game.tick===shot.tick)continue;
        if(shot.room!==currentRoom()||game.tick!==shot.tick+shot.frames.length+1||
          !world.actors.some(a=>a.id===shot.allyId))shot.status='unverifiable';
        else if(shot.life-DT*(game.tick-shot.tick)<=0)shot.status='expired';
        else {
          record(shot,world,DT,game.tick);
          checked.push(shot);
        }
        if(shot.status!=='in-flight')pending.splice(i,1);
      }
    },
    frameEnd(game){
      if(!checked.length)return;
      const end=scene(game);
      for(const shot of checked){
        const frame=shot.frames.at(-1);
        frame.endWorld=end;
        const endResult=segment(frame.position,shot.vx,shot.vy,frame.time,end,shot.hitIds,shot.allyId);
        if(JSON.stringify(endResult)!==JSON.stringify(frame.result)){
          shot.status='unverifiable';
          const index=pending.indexOf(shot);
          if(index!==-1)pending.splice(index,1);
        }
      }
    },
    finish(){
      for(const shot of pending)shot.status='unverifiable';
    }
  };
}

export const firingLane=game=>(a,b)=>lineOfSight(a,b,game.arena?.solids??game.walls,game.zones);
