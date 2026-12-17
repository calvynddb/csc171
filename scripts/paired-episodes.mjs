import {PLAYS,squadPadGeometry} from '../src/crawler/squadPlanner.ts';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// Candidate rule for review. Match only native births against the catalog, never selector labels.
function match(family,births,player){
  const slots=kinds=>kinds?births.flatMap((b,i)=>kinds.includes(b.kind)?[i]:[]):[undefined];
  for(const play of PLAYS.filter(p=>p.family===family)){
    for(const lead of slots(play.lead))for(const partner of slots(play.partner))for(const follow of slots(play.follow)){
      const ids=[lead,partner,follow].filter(i=>i!==undefined);
      if(new Set(ids).size===ids.length&&squadPadGeometry({family,lead,partner,follow},births,player))
        return ids.map(i=>births[i].enemyId);
    }
  }
  return [];
}

function intervals(samples,key){
  const active=new Map(),rows=[];
  let previous;
  for(const sample of samples){
    if(previous!==undefined&&sample.tick-previous>15){
      for(const row of active.values())row.gapAfter=previous;
      active.clear();
    }
    previous=sample.tick;
    for(const [name,row] of active)if(!sample[key].includes(name)){
      row.expired=sample.tick;
      active.delete(name);
    }
    for(const name of sample[key]){
      if(!active.has(name)){
        const row={[key==='families'?'family':'tactic']:name,onset:sample.tick};
        rows.push(row);
        active.set(name,row);
      }
      active.get(name).last=sample.tick;
    }
  }
  return rows;
}

export function episodes(trace){
  if(trace?.episodeVersion!==2)throw Error('Missing episode telemetry');
  return trace.rooms.flatMap(room=>room.waves.filter(w=>w.wave>0).map(w=>{
    const samples=(w.samples??[]).flat(),tick=w.decision?.tick;
    if(samples.some((s,i)=>!Number.isInteger(s.tick)||s.tick<0||s.tick>(tick??room.completeTick??trace.endTick)||
      (i>0&&samples[i-1].tick>=s.tick)))throw Error('Invalid observation order');
    if(w.decision&&(!Number.isInteger(tick)||tick>(room.completeTick??trace.endTick)))throw Error('Invalid lock tick');
    const rows=intervals(samples,'families');
    const gaps=samples.flatMap((s,i)=>i&&s.tick-samples[i-1].tick>15?[[samples[i-1].tick,s.tick]]:[]);
    const end=room.completeTick??trace.endTick;
    const births=w.births.filter(b=>b.parentId===undefined&&b.tick>=tick&&b.tick<=end);
    if(births.some(b=>!Number.isInteger(b.enemyId)||![b.x,b.y,b.player?.x,b.player?.y].every(Number.isFinite)))
      throw Error('Missing birth geometry or identity');
    const landings=Map.groupBy(births,b=>b.tick);
    if(samples.length&&room.enteredTick!==undefined&&samples[0].tick-room.enteredTick>15)
      gaps.unshift([room.enteredTick,samples[0].tick]);
    if(samples.length&&!w.decision&&end-samples.at(-1).tick>15)gaps.push([samples.at(-1).tick,end]);
    const covered=samples.length>0&&(!w.decision||samples.at(-1).tick===tick);
    const disposition=!covered?'missing-coverage':gaps.length?'coverage-gap':!w.decision?'no-decision':
      births.length?'observed-birth':room.completeTick===undefined?'censored':'complete-no-birth';
    for(const row of rows){
      row.activeAtLock=tick!==undefined&&row.last===tick;
      if(row.activeAtLock){
        row.matches=match(row.family,births,w.decision.geometry.player);
        row.lockSoloCandidate=row.matches.length===1;
        row.soloCandidate=row.lockSoloCandidate; // Preserve the classifier 2 lock-only field.
        row.landings=Array.from(landings,([tick,group])=>{
          const matches=match(row.family,group,group[0].player);
          return {tick,matches,soloCandidate:matches.length===1};
        });
      }
    }
    return {arm:trace.arm,room:room.room,wave:w.wave,status:room.status,decision:tick??null,
      firstTiming:w.firstTimingTick,admitted:w.decision?.admittedTick,announce:w.decision?.announceTick,
      entered:room.enteredTick,decisionPlayer:w.decision?.geometry.player,
      firstSample:samples[0]?.tick,lastSample:samples.at(-1)?.tick,
      end,disposition,followUp:room.completeTick!==undefined?'complete':'truncated',
      evaluation:w.decision?'evaluated':'no-decision',gaps,samples,tactics:intervals(samples,'tactics'),nativeBirths:births,
      vetoes:w.vetoes,late:w.lateEvidence?.tick,outcome:w.decision?.consequence,rows};
  }));
}

export function extract(pair){
  if(!pair?.pairId||!Number.isInteger(pair.seed)||!pair.weapon||pair.stages?.length!==2||new Set(pair.stages.map(s=>s.director)).size!==2)
    throw Error('Missing or invalid pair');
  const catalog=createHash('sha256').update(JSON.stringify(PLAYS)+squadPadGeometry.toString()).digest('hex');
  const content=pair.stages.find(s=>s.result)?.result.contentVersion;
  const runs=pair.stages.map((stage,index)=>{
    const result=stage.result,trace=result?.decisionTrace;
    if(!['depth','adaptive'].includes(stage.director)||stage.seed!==pair.seed||
      (stage.index!==undefined&&stage.index!==index))throw Error('Invalid stage identity');
    if(!result)return {index,arm:stage.director,missing:true,disposition:'missing-stage'};
    if(content!==(pair.decisionProtocol===3?'strip-51+btb-pair-director-20':pair.decisionProtocol===2?'strip-50+btb-pair-director-19':'strip-50+btb-pair-director-18')||result.contentVersion!==content||trace?.version!==1||trace.episodeVersion!==2||
      trace.arm!==stage.director||
      !Number.isInteger(trace.endTick)||!result.reason)throw Error('Incompatible stage '+index);
    return {index,arm:stage.director,reason:result.reason,endTick:trace.endTick,
      disposition:trace.rooms.length?'recorded':'no-rooms',rewards:result.rewardLedger,waves:episodes(trace)};
  });
  return {classifier:3,catalog,content,episodeVersion:2,pairId:pair.pairId,ordinal:pair.ordinal,
    seed:pair.seed,weapon:pair.weapon,runs};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const pair=JSON.parse(readFileSync(process.argv[2]==='-'?0:process.argv[2],'utf8'));
  console.log(JSON.stringify(extract(pair)));
}
