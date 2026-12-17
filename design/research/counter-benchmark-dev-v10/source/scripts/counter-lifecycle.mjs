import {attackPressure} from '../src/crawler/enemies.ts';
import {distance,lineOfSight} from '../src/crawler/geometry.ts';

// Observe transitions at the denial/cancellation site and immediately before projectile resolution.
export function lifecycle(){
  const events=[],last=new Map(),done=new Set();
  function record(game,e,reason){
    const m=e.reinforcementMove,p=game.player;
    if(!m?.squad||done.has(e.id))return;
    const slots=[...attackPressure(game)],los=lineOfSight(e,p,game.walls,game.zones);
    const key=JSON.stringify([m.stage,e.phase,e.hp,e.stun>0,los,e.pressureWait,slots,m.readyTick,m.startedTick,
      m.prepositionTick,m.reachedTick,m.pursuitTick,m.fallbackTick,game.tick===p.dodgeAt]);
    const prev=last.get(e.id);
    if(key===prev?.key&&(!reason||reason===prev.reason))return;
    last.set(e.id,{key,reason});
    events.push({tick:game.tick,id:e.id,room:e.homeChunk,kind:e.kind,role:m.squad,lead:m.waitForId,
      stage:m.stage,phase:e.phase,reason,hp:e.hp,stun:e.stun,xy:[e.x,e.y],player:[p.x,p.y],dodge:p.dodgeAt,
      range:distance(e,p),los,queued:e.pressureWait,slots,ready:m.readyTick,reached:m.reachedTick,pursuit:m.pursuitTick});
    if(m.stage==='aborted'||m.stage==='recovered')done.add(e.id);
  }
  return {events,record,frame(game){for(const e of game.enemies)if(e.reinforcementMove?.squad)record(game,e);}};
}
