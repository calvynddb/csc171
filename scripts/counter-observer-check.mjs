import {lineOfSight} from '../src/crawler/geometry.ts';

// Second implementation of the project specification. Reads no
// selector, target policy, stored verdict or named attack family. Use the
// original wave ledger for births and attacks, not the proposed formation.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const heading=(a,b)=>a.x===b.x&&a.y===b.y?NaN:Math.atan2(b.y-a.y,b.x-a.x);
const alignment=(a,b)=>Math.cos(a-b);

// Separate, role-independent review data. Never feeds selection or scoring.
// Join projectiles by native attack.projectileIds, never by proximity alone.
export function physicalTrace(){
  const actors={},shots={};
  function frame(game){
    const p=game.player;
    for(const e of game.enemies){
      if(!['barbel','harrier','caster'].includes(e.kind))continue;
      const track=actors[e.id]??={kind:e.kind,points:[]};
      track.points.push([game.tick,e.x,e.y,e.hp,e.phase,p.x,p.y,lineOfSight(e,p,game.walls,game.zones)]);
    }
    for(const s of game.projectiles)if(s.owner==='enemy')shots[s.id]??=[game.tick,s.x,s.y,s.vx,s.vy];
  }
  return {frame,data:{actors,shots}};
}

export function inspectExecution(record,wave,frames,limits={}){
  const {movement=12,outward=8,spacing=82,baitAngle=.76,crossAngle=.62,aim=.82,baitTime=90,crossTime=150}=limits;
  if(!record||!wave)return 'unknown';
  if(record.binding?.status!=='bound')return 'none';
  const roles=record.binding.source==='incidental'?record.incidental:record.squad;
  const actions=roles?.actions;
  if(!actions?.length)return 'unknown';
  const births=actions.map(a=>wave.births.find(b=>b.parentId===undefined&&b.enemyId===a.actorId));
  if(births.some(b=>!b))return 'unknown';
  const [a,b]=births;
  if(!b||a.enemyId===b.enemyId)return 'none';
  const bait=a.kind==='barbel'&&['caster','harrier'].includes(b.kind);
  if(!bait&&!(a.kind==='harrier'&&b.kind==='caster'))return 'none';
  if(!a.player)return 'unknown';
  if(a.tick!==b.tick||record.binding.tick!==a.tick||a.tick<record.admitAfterTick||
    distance(a,b)<spacing||!(alignment(heading(a.player,a),heading(a.player,b))<=(bait?baitAngle:crossAngle)))return 'none';
  const [lead,mate]=actions.map(x=>x.execution);
  if(!lead||!mate)return 'unknown';
  if(lead.releaseTick==null||mate.releaseTick==null)return 'none';
  const attacks=[lead,mate].map((m,i)=>wave.attacks.find(x=>x.enemyId===births[i].enemyId&&
    x.releaseTick===m.releaseTick&&x.warningTick===m.windupTick));
  if(attacks.some(x=>!x)||wave.omittedAttacks||attacks[0].attackId===attacks[1].attackId)return 'unknown';
  if(!attacks.every(x=>a.tick<=x.warningTick&&x.warningTick<x.releaseTick))return 'unknown';
  const [first,second]=attacks;
  // The engine explicitly cancelled the re-angle and fired in place.
  if(!bait&&lead.fallback==='standing-tell'&&lead.reachedTick==null)return 'none';
  const start=frames[a.enemyId]?.[lead.startedTick],end=frames[a.enemyId]?.[lead.reachedTick];
  const hits=attacks.map(x=>frames[x.enemyId]?.[x.releaseTick]);
  if(!start||!end||hits.some(x=>!x)||!(a.tick<=lead.startedTick&&lead.startedTick<lead.reachedTick&&
    lead.reachedTick<=first.warningTick))return 'unknown';
  if(distance(start.at,end.at)<movement)return 'none';
  if(bait){
    if(distance(start.player,end.at)-distance(start.player,start.at)<outward||mate.waitForId!==a.enemyId||
      first.recoveryTick==null||second.warningTick<first.recoveryTick||second.warningTick>=first.closedTick||
      second.releaseTick-first.recoveryTick>baitTime)return 'none';
    if(first.recoveryTick<first.releaseTick)return 'unknown';
  }else{
    if(lead.squad!=='reangle'||mate.waitForId!=null||!hits.every(f=>f.los)||
      Math.abs(first.releaseTick-second.releaseTick)>crossTime||
      !(alignment(...hits.map(f=>heading(f.player,f.at)))<=crossAngle))return 'none';
  }
  for(const i of bait?[1]:[0,1]){
    const f=hits[i];
    if(!f.shots.some(p=>attacks[i].projectileIds?.includes(p.id)&&(p.vx||p.vy)&&
      alignment(Math.atan2(p.vy,p.vx),heading(f.at,f.player))>=aim))return 'none';
  }
  return bait?'bait':'crossfire';
}
