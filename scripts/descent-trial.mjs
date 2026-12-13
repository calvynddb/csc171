import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {readTrial,trialContent} from '../src/crawler/descentTrial.ts';

// Descriptive execution audit only. A partial room can establish a positive event,
// but its unobserved remainder cannot establish absence.
function inspect(room,run,end,fresh){
 end=Math.min(end,room.completeTick??end);
 const wave=room.waves.find(w=>w.wave===1);
 const row={room:room.room,budget:room.plannedBudget,staged:room.stagedBudget,
   spent:room.waves.reduce((n,w)=>n+w.actualCost,0),delay:run.pacing?.[room.room]?.reserve};
 const unfinished=room.completeTick===undefined;
 if(!wave)return {...row,status:unfinished?'censored':'no-opportunity'};
 const d=wave.decision,r=run.reinforcements?.find(x=>x.chunk===room.room&&x.wave===wave.wave);
 const births=wave.births.filter(b=>b.parentId===undefined);
 Object.assign(row,{wave:wave.wave,qualification:wave.atDecision,decision:d,vetoes:wave.vetoes,births});
 if(!d)return {...row,status:unfinished?'censored':'no-opportunity'};
 if(!r||!births.length||!d.admitted)return {...row,status:unfinished&&!births.length?'censored':'missing'};
 if(births.length!==d.admitted.length||new Set(births.map(b=>b.enemyId)).size!==births.length||
   births.some(b=>b.tick<d.tick||b.tick>end))return {...row,status:unfinished?'censored':'missing'};
 const squad=r.incidental??(r.squad?.fallback?undefined:r.squad),screen=r.screen?.execution;
 const native=(id,kind,tick)=>births.some(b=>b.enemyId===id&&(!kind||b.kind===kind)&&b.tick<=tick&&tick<=end);
 const actions=(squad?.actions??[]).filter(a=>a.execution.nativeRole&&native(a.actorId,null,a.execution.since));
 const releases=actions.filter(({execution:e})=>e.windupTick<e.releaseTick&&e.releaseTick<=end);
 if(fresh){
   const b=r.binding;
   Object.assign(row,{selected:r.squad?.family,incidental:r.incidental?.family,fallback:r.squad?.fallback,binding:b});
   const missing=issue=>({...row,status:'missing',issue});
   if(!b||!['bound','no-match','expired','pressure'].includes(b.status)||births.some(x=>x.tick!==b.tick))
     return missing('invalid-birth-check');
   if(b.status!=='bound'){
     if(actions.length||r.incidental||screen?.nativeRole)return missing('unbound-actions');
     return {...row,status:unfinished?'censored':'no-observed-effect'};
   }
   const family=squad?.family,slots=[squad?.lead,squad?.partner],roles=slots.map(i=>r.spawned?.[i]);
   const types={screen:['warden',['caster','harrier']],bait:['barbel',['caster','harrier','diver','snapjaw']],crossfire:['harrier',['caster','lamprey']]};
   if(!Object.hasOwn(types,family)||b.source!==(r.incidental?'incidental':'selected')||
     roles[0]?.kind!==types[family][0]||!types[family][1].includes(roles[1]?.kind)||
     roles.some((a,i)=>a.tick!==b.tick||d.admitted[slots[i]]?.kind!==a.kind||
      !births.some(x=>x.slot===slots[i]&&x.enemyId===a.actorId&&x.kind===a.kind)))return missing('invalid-bound-pair');
   const required=family==='screen'?[slots[1]]:slots;
   if(actions.length!==required.length||squad.actions.length!==required.length||
      !required.every(i=>actions.some(a=>a.slot===i&&a.actorId===r.spawned[i].actorId))||
      actions.some(({execution:e})=>e.since!==b.tick||
       e.windupTick!==undefined&&(!Number.isInteger(e.windupTick)||e.windupTick<b.tick||e.windupTick>end)||
       e.releaseTick!==undefined&&(!Number.isInteger(e.releaseTick)||!(e.windupTick<e.releaseTick&&e.releaseTick<=end)))||
      (family==='screen'&&(!screen?.nativeRole||screen.since!==b.tick||r.screen.guardId!==roles[0].actorId||screen.allyId!==roles[1].actorId))||
      (family!=='screen'&&screen))return missing('invalid-bound-actions');
   row.released=releases.map(a=>a.actorId);
   row.stopped=actions.filter(a=>a.execution.stage==='aborted').map(a=>({actorId:a.actorId,tick:a.execution.abortTick,reason:a.execution.reason}));
 }
 if(squad?.family==='crossfire'){
   const slots=[squad.lead,squad.partner];
   const actors=slots.map(i=>r.spawned?.[i]);
   if(actors[0]?.kind!=='harrier'||!['caster','lamprey'].includes(actors[1]?.kind)||
     actors.some((actor,i)=>d.admitted[slots[i]]?.kind!==actor.kind||
       !births.some(b=>b.slot===slots[i]&&b.enemyId===actor.actorId&&b.kind===actor.kind&&b.tick===actor.tick))||
     new Set(actions.map(a=>a.slot)).size!==actions.length||actions.length!==(squad.actions??[]).length||
     actions.some(({slot,actorId,execution:e})=>!slots.includes(slot)||r.spawned[slot].actorId!==actorId||
       !Number.isInteger(e.since)||e.windupTick!==undefined&&(!Number.isInteger(e.windupTick)||e.windupTick<e.since||e.windupTick>end)||
       e.releaseTick!==undefined&&(!Number.isInteger(e.releaseTick)||!(e.windupTick<e.releaseTick&&e.releaseTick<=end))))
     return {...row,status:'missing',issue:'invalid-crossfire'};
 }
 if(r.incidental&&!actions.length)return {...row,incidental:r.incidental.family,selected:r.squad?.family,fallback:r.squad?.fallback,status:'missing',issue:'no-linked-actions'};
 const block=screen?.blockTick,hit=screen?.partnerHit;
 let effect,answer;
 if(screen?.nativeRole&&screen.plantEnabled&&Number.isInteger(screen.blockShotId)&&native(r.screen.guardId,'warden',block)&&
   ['caster','harrier'].some(k=>native(screen.allyId,k,block))){
   effect={type:'physical-block',tick:block,...r.screen};
   // combat.ts records only a newly fired direct shot whose line clears the Warden.
   if(hit&&hit.tick>block&&hit.tick<=Math.min(end,block+60)&&hit.shotId>=screen.afterBlockId&&
      (screen.endBlockId===undefined||hit.shotId<screen.endBlockId))answer={type:'off-line-partner-hit',...hit};
 }else if(squad?.family==='crossfire'&&new Set(releases.map(a=>a.actorId)).size>=2){
   effect={type:'both-released',tick:Math.max(...releases.map(a=>a.execution.releaseTick))};
 }else if(squad?.family==='bait'){
   const a=releases.find(a=>a.execution.squad==='feint'&&a.execution.reachedTick<=a.execution.windupTick&&native(a.actorId,'barbel',a.execution.releaseTick));
   if(a&&fresh){
     row.feint={tick:a.execution.releaseTick,actorId:a.actorId};
     const partner=releases.find(x=>x.slot===squad.partner&&x.execution.waitForId===a.actorId&&
       x.execution.windupTick>=a.execution.releaseTick&&x.execution.releaseTick>a.execution.releaseTick);
     if(partner)effect={type:'paired-bait-release',tick:partner.execution.releaseTick,actorId:a.actorId,partnerId:partner.actorId};
   }else if(a)effect={type:'feint-release',tick:a.execution.releaseTick,actorId:a.actorId};
 }
 if(effect&&!answer&&effect.type!=='physical-block')for(const {actorId,execution:e} of releases){
   const h=e.recoveryHit;
   if(h&&h.tick>=effect.tick&&h.tick>=e.recoveryStart&&h.tick<=end&&h.shotId>=e.recoveryFirstId&&
      (effect.actorId===undefined||effect.actorId===actorId)){answer={type:'direct-recovery-hit',actorId,...h};break;}
 }
 return {...row,incidental:r.incidental?.family,selected:r.squad?.family,fallback:r.squad?.fallback,
   screen:r.screen,actions,effect,answer,status:answer?'answered':unfinished?'censored':effect?'effect-only':'no-observed-effect'};
}
export function auditTrial(raw){
 const version=JSON.parse(raw).version,toll=version===10?10:version===9?9:version===8?8:version===7?7:version===6?6:version===5?5:version===4?4:version===3?3:version===2,pair=readTrial(raw,toll);
 return {mode:'development-execution-audit',version:Math.max(2,version),contentVersion:trialContent(toll),id:pair.pairId,seed:pair.seed,weapon:pair.weapon,
   assigned:pair.stages.map(({director,result:r,index})=>{
    if(!r)return {director,index,status:'missing',answeredPerResolvedEffect:null};
    const trace=r.decisionTrace,rooms=trace.rooms.map(room=>inspect(room,r,trace.endTick,typeof toll==='number'));
    const resolved=rooms.filter(x=>['answered','effect-only'].includes(x.status)).length;
    const answered=rooms.filter(x=>x.answer).length;
    return {director,index,status:r.reason,endTick:trace.endTick,ordinaryClears:r.metrics?.ordinaryClears,
      decisions:rooms.filter(x=>x.decision).length,effects:rooms.filter(x=>x.effect).length,
      answered,resolved,answeredPerResolvedEffect:resolved?answered/resolved:null,rooms};
   })};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(auditTrial(readFileSync(process.argv[2],'utf8')),null,2));
