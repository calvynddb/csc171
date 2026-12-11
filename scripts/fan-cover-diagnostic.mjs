import { createStrip,stepStrip,LEGACY_OPTIONS,roomPoint,roomHeight } from '../src/crawler/strip.ts';
import { ENEMIES } from '../src/crawler/content.ts';
import { collides,distance,lineOfSight,unit,waypoint } from '../src/crawler/geometry.ts';
import { planInWorker } from '../src/crawler/stripPlanning.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { pairedBootstrap } from '../src/crawler/experiment.ts';
import { squadBudget } from '../src/crawler/singleReinforcement.ts';
const longer=process.argv.includes('--long-burst');
const seeds=Array.from({length:12},(_,i)=>1001+i), indices=[0,3,6];
const degrees=(x,y)=>Math.atan2(y,x);
function strategy(seed){
 let targetId,lastDodge=-Infinity,pressedUntil=-1,targetSince=0;
 return (run,ch)=>{
  const g=run.game,p=g.player, sig=seed%2?1:-1;
  const bound=pt=>pt.y>roomPoint(ch,{x:0,y:32}).y&&pt.y<roomPoint(ch,{x:0,y:roomHeight(ch)-32}).y;
  const clear=pt=>bound(pt)&&!collides(pt,12,g.walls,g.arena);
  const actors=g.enemies.filter(e=>e.homeChunk===ch.index&&e.hp>0&&!e.entry&&e.phase!=='reveal'&&
    Math.abs(e.y-p.y)<340&&distance(p,e)<435&&lineOfSight(p,e,g.walls,g.zones));
  const pool=actors.filter(e=>e.phase!=='submerged');
  const facing=(e,at)=>Math.cos(e.angle)*(at.x-e.x)+Math.sin(e.angle)*(at.y-e.y);
  const guard=(e,at)=>e.kind==='warden'&&e.phase!=='recover'&&facing(e,at)>0;
  const priority=e=>distance(p,e)+(guard(e,p)?90:0)-(e.phase==='recover'?16:0);
  let target=pool.find(e=>e.id===targetId);
  if(!target||g.tick-targetSince>150){
   const best=pool.slice().sort((a,b)=>priority(a)-priority(b)||a.id-b.id)[0];
   if(!target||best&&priority(best)+110<priority(target)){target=best;targetId=target?.id;targetSince=g.tick;}
  }
  let goal;
  const threat=actors.find(e=>e.phase==='telegraph'&&e.timer<=.24&&distance(e,p)<220&&Math.hypot(e.aimX-p.x,e.aimY-p.y)<62);
  let dodge=false;
  if(threat){
   const a=degrees(p.x-threat.x,p.y-threat.y);
   goal=[sig,-sig].map(side=>({x:p.x+Math.cos(a+side*1.3)*76,y:p.y+Math.sin(a+side*1.3)*76})).find(clear);
   if(goal&&p.dodgeCooldown<=0&&g.tick-lastDodge>=540){dodge=true; lastDodge=g.tick;}
  }
  let fire=false;
  if(target){
   const a=degrees(p.x-target.x,p.y-target.y), offsets=[sig*.7,-sig*.7,sig*1.4,-sig*1.4,0,Math.PI];
   let candidates=offsets.flatMap(turn=>[44,59,76].map(rad=>({x:target.x+Math.cos(a+turn)*rad,y:target.y+Math.sin(a+turn)*rad})))
       .filter(pt=>clear(pt)&&lineOfSight(pt,target,g.walls,g.zones)&&!guard(target,pt)&&
       actors.every(other=>other===target||distance(pt,other)>40));
   goal??=candidates[0]??{x:target.x,y:target.y};
   const canShoot=distance(p,target)<=(longer?115:103)&&!guard(target,p)&&!dodge;
   // Short held bursts, then reposition; cooldown is never shortened.
   if(canShoot&&p.shotCooldown<=1e-6&&g.tick>pressedUntil+(longer?2:12))pressedUntil=g.tick+(longer?29:10);
   fire=canShoot&&g.tick<=pressedUntil;
  }else{
   const hidden=g.enemies.filter(e=>e.hp>0&&e.homeChunk===ch.index&&!e.entry).sort((a,b)=>distance(p,a)-distance(p,b))[0];
   // Patrol room positions rather than aim at the unseen actor.
   const h=roomHeight(ch), waypoints=[[400,.28],[170,.48],[625,.48],[400,.70],[250,.20],[550,.20]];
   const marker=waypoints[Math.floor(g.tick/150)%waypoints.length];
   goal??=roomPoint(ch,{x:marker[0],y:h*marker[1]});
   if(!hidden)goal=roomPoint(ch,{x:400,y:h*.49});
  }
  const step=clear(goal)&&lineOfSight(p,goal,g.walls)?goal:waypoint(p,goal,12,g.walls,g.arena);
  const move=unit(step.x-p.x,step.y-p.y);
  return {moveX:move.x,moveY:move.y,fire,dodge,aimX:target?.x??p.x,aimY:target?.y??p.y};
 };
}
const arm=(seed,index,plan,enabled)=>{
 const initial=Array.from({length:index+1},(_,i)=>({index:i,key:'frozen',plan:i===index?plan:{...plan,walls:[],waves:[]}}));
 const run=createStrip(seed,initial,{...LEGACY_OPTIONS,weapon:'fan',gated:true,living:true,tide:false,combatPacing:true,
  ...(enabled?{teammateCover:true}:{})});
 const g=run.game,ch=run.chunks[index];
 if(index>0){Object.assign(g.player,roomPoint(ch,{x:400,y:roomHeight(ch)-62}));stepStrip(run,{});}
 const bot=strategy(seed);
 let first, warns=new Set(), fit=0, warnings=0, actorsBefore=[], roundTicks=0;
 while(!ch.gateOpen&&g.status!=='dead'&&roundTicks<60*45){
  actorsBefore=g.enemies.filter(e=>e.hp>0&&e.homeChunk===index);
  const phases=new Map(actorsBefore.map(e=>[e.id,e.phase]));
  stepStrip(run,bot(run,ch));roundTicks++;
  for(const e of g.enemies)if(e.homeChunk===index&&e.phase==='telegraph'&&phases.get(e.id)!=='telegraph')warns.add(e.id);
  if(first===undefined){
   const dead=actorsBefore.find(e=>e.hp<=0);
   if(dead&&actorsBefore.some(e=>e!==dead&&e.hp>0))first=Array.from(warns).some(id=>id!==dead.id);
   else if(dead)first=null;
  }
 }
 const L=g.live,c=g.teammateCover;
 return {seed,index,enabled,budget:plan.budget,clear:ch.gateOpen===true,dead:g.status==='dead',stall:!ch.gateOpen&&g.status!=='dead',
  t:roundTicks,loss:L.damageTaken,first,firstNative:c?.firstEnemyDeathBeforeTeammateWarning,
  warnings:Object.values(L.enemyAttacks??{}).reduce((n,k)=>n+k,0),coverWarnings:c?.coverWarnings??0,handoffs:c?.handoffs??0,
  close:L.range.close,samples:L.rangeSamples,strafe:L.orbitSamples,dodges:L.dodges,firing:L.firing,triggers:g.player.shots};
};
const rows=[];
for(const seed of seeds)for(const index of indices){
 const req={seed,runId:1,revision:index,depth:1,build:{...upgradedBuild('fan'),renewed:true},
  profile:structuredClone(EMPTY_PROFILE),frozen:[null,null,null],adaptiveBudget:false,budgetBias:0,difficulty:2,liveStrip:true};
 const plan=planInWorker({req,strip:{index,side:null},pairedResearch:'adaptive'}).commit.plan;
 if(plan.budget!==squadBudget(plan.waves.flatMap(w=>w.spawns)))throw Error('Room cost mismatch');
 rows.push([arm(seed,index,plan,false),arm(seed,index,plan,true)]);
}
const sum=(list,k)=>list.reduce((n,r)=>n+(r[k]??0),0);
const stats=which=>{
 const a=rows.map(row=>row[which]), t=sum(a,'t'), s=sum(a,'samples');
 return {n:a.length,clears:sum(a,'clear'),deaths:sum(a,'dead'),stalls:sum(a,'stall'),totalDamage:sum(a,'loss'),avgDamage:sum(a,'loss')/a.length,
   averageSec:t/a.length/60,before: a.filter(r=>r.first===true).length,eligible:a.filter(r=>typeof r.first==='boolean').length,
   coverWarnings:sum(a,'coverWarnings'),handoffs:sum(a,'handoffs'),warnings:sum(a,'warnings'),close:sum(a,'close')/Math.max(1,s),
   strafe:sum(a,'strafe')/Math.max(1,s),firing:sum(a,'firing')/t,triggersPerSec:sum(a,'triggers')/t*60,dodgesPerMin:sum(a,'dodges')/t*3600};
};
const paired=key=>pairedBootstrap(rows.map(([a,b])=>({seed:a.seed,diff:b[key]-a[key]})));
console.log(JSON.stringify({baseline:stats(0),cover:stats(1),pairedDamage:paired('loss'),pairedDuration:paired('t'),
 changed:rows.filter(([a,b])=>a.loss!==b.loss||a.t!==b.t).length,rows}));
