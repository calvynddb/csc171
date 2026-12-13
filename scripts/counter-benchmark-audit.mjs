import {readFileSync,readdirSync} from 'node:fs';
import {ENEMIES} from '../src/crawler/content.ts';
import {families} from './counter-benchmark-core.mjs';

const [directory,reference]=process.argv.slice(2);
if(!directory)throw Error('Use node scripts/counter-benchmark-audit.mjs DIRECTORY [REFERENCE]');
const read=(root,name)=>JSON.parse(readFileSync(root+'/'+name,'utf8'));
const files=readdirSync(directory).filter(f=>/^10\d\d-(?:sustain-stay|close-stay|sustain-close|close-sustain)\.json$/.test(f));
const stats={pairs:files.length,arms:{},verified:[],roles:[],staleExamples:[],replacements:[],rewardMismatches:[],reseatViolations:[],admissionViolations:[],selectedAdmissions:0};
const minimumCost=Object.fromEntries(Object.entries(families).map(([name,[lead,mates]])=>
  [name,ENEMIES[lead].cost+Math.min(...mates.map(kind=>ENEMIES[kind].cost))]));
const increment=(table,key)=>table[key]=(table[key]??0)+1;
for(const file of files){
  const pair=read(directory,file),baseline=reference?read(reference,file):undefined;
  const [first,second]=pair.rows;
  for(const entry of second.rewards.entries){
    const priorEntry=first.rewards.entries.find(e=>e.milestone===entry.milestone);
    if(priorEntry&&['offered','picks','before','after'].some(key=>JSON.stringify(priorEntry[key])!==JSON.stringify(entry[key])))
      stats.rewardMismatches.push({pair:pair.job,milestone:entry.milestone});
  }
  for(const row of pair.rows){
    const arm=stats.arms[row.arm]??={selections:{},births:{},resolved:{},reasons:{},reseat:{},
      assignedWithEligible:{},assignedWithFitBirth:{},fittingStages:{},belowFamilyMinimum:{},roleOutcomes:{},inputChanges:0,stateChanges:0,forecast:0,stale:0,staleInside180AtFallbackBirth:0};
    const prior=baseline?.rows.find(r=>r.arm===row.arm);
    if(prior&&prior.inputs!==row.inputs)arm.inputChanges++;
    if(prior&&prior.hash!==row.hash)arm.stateChanges++;
    increment(arm.reasons,row.reason);
    for(const attempt of row.reseats??[]){
      increment(arm.reseat,attempt.outcome);
      if(attempt.outcome==='reseated'){
        const wave=row.trace.rooms.find(r=>r.room===attempt.room)?.waves.find(w=>w.wave===attempt.wave);
        const decision=row.records.find(r=>r.chunk===attempt.room&&r.wave===attempt.wave);
        const births=wave?.births.filter(b=>b.tick===attempt.tick)??[];
        stats.replacements.push({pair:pair.job,births:births.map(b=>b.enemyId),...attempt});
        if(decision?.admitAfterTick!==attempt.tick||births.length!==attempt.replacement.length||
          births.some(b=>Math.hypot(b.x-b.player.x,b.y-b.player.y)<180||b.kind!==decision.squad.spawns[b.slot]?.kind||
            b.x!==attempt.replacement[b.slot]?.x||b.y!==attempt.replacement[b.slot]?.y))
          stats.reseatViolations.push({pair:pair.job,attempt});
      }
    }
    if(row.classified.some(w=>w.eligible))increment(arm.assignedWithEligible,pair.job.persona);
    if(row.classified.some(w=>w.eligible&&w.event?.family===w.family&&w.event.status!=='birth-geometry-or-chronology'))
      increment(arm.assignedWithFitBirth,pair.job.persona);
    for(const wave of row.classified){
      const detail=row.records.find(x=>x.chunk===wave.room&&x.wave===wave.wave);
      const pick=row.decisions.find(x=>x.room===wave.room&&x.wave===wave.wave)?.live.selected;
      if(wave.window==='evaluation'&&wave.fit?.[wave.family]){
        const key=wave.eligible?(pick?.family===wave.family?'selected-fit':pick?'selected-other':'no-selection'):wave.gate;
        increment(arm.fittingStages,`${wave.family}:${key}`);
        if(wave.gate==='no-legal-fit'&&wave.cost.reserve<minimumCost[wave.family])increment(arm.belowFamilyMinimum,wave.family);
      }
      if(pick){
        increment(arm.selections,pick.family);
        if(pick.forecastStable)arm.forecast++;
      }
      if(detail?.binding?.status==='bound')increment(arm.births,`${detail.binding.source}:${wave.event.family??'outside-catalog'}`);
      if(detail?.binding?.status==='bound'&&detail.binding.source==='selected'){
        stats.selectedAdmissions++;
        const spawns=detail.spawned;
        if(!(detail.announcedTick<detail.admitAfterTick&&detail.admitAfterTick<=detail.binding.tick)||
          spawns.length!==pick?.spawns.length||spawns.length>wave.cost.bodyCap||wave.cost.nativeCost!==wave.cost.reserve||
          spawns.some((s,i)=>s.tick!==detail.binding.tick||s.kind!==pick.spawns[i].kind))
          stats.admissionViolations.push({pair:pair.job,arm:row.arm,room:wave.room,wave:wave.wave});
      }
      if(wave.event)increment(arm.resolved,`${wave.event.family??'none'}:${wave.event.status}`);
      if(wave.event?.ids){
        const actions=[...(detail?.squad?.actions??[]),...(detail?.incidental?.actions??[])];
        const actors=wave.event.ids.map(id=>{
          const move=actions.find(action=>action.actorId===id)?.execution;
          const frames=row.frames[id];
          const ranges=Object.fromEntries(['startedTick','reachedTick','pursuitTick','windupTick','abortTick'].flatMap(key=>{
            const frame=frames?.[move?.[key]];
            return frame?[[key,Math.hypot(frame.at.x-frame.player.x,frame.at.y-frame.player.y)]]:[];
          }));
          return {id,role:move?.squad,started:move?.startedTick,reached:move?.reachedTick,pursuit:move?.pursuitTick,windup:move?.windupTick,
            release:move?.releaseTick,abort:move?.abortTick,reason:move?.reason,stage:move?.stage,ranges};
        });
        actors.forEach(({role,stage,reason,release})=>increment(arm.roleOutcomes,`${wave.event.family}:${role}:${release===undefined?(reason??stage):'released'}`));
        stats.roles.push({pair:pair.job,arm:row.arm,room:wave.room,eligible:wave.eligible,status:wave.event.status,
          selected:pick?.family,actual:wave.event.family,birth:wave.event.birthTick,actors});
      }
      if(wave.event?.status==='verified')stats.verified.push({pair:pair.job,arm:row.arm,room:wave.room,window:wave.window,
        actual:wave.event.family,expected:wave.family,fits:!!wave.fit?.[wave.family],ids:wave.event.ids,releases:wave.event.releases});
      if(detail?.squad?.fallback!=='stale-placement')continue;
      arm.stale++;
      const birth=row.trace.rooms.find(r=>r.room===wave.room)?.waves.find(w=>w.wave===wave.wave)?.births[0];
      const gap=birth&&Math.min(...pick.pads.map(p=>Math.hypot(p.x-birth.player.x,p.y-birth.player.y)));
      if(gap!==undefined&&gap<180)arm.staleInside180AtFallbackBirth++;
      stats.staleExamples.push({pair:pair.job,room:wave.room,tick:wave.decisionTick,family:pick.family,
        birthTick:birth?.tick,closestOldPadAtFallbackBirth:gap});
    }
  }
}
console.log(JSON.stringify(stats,null,2));
