import {readFileSync} from 'node:fs';
import {climbReserve,squadBudget} from '../src/crawler/singleReinforcement.ts';

const dir=process.argv[2];
if(!dir||process.argv.length!==3)throw Error('Supply a saved v2 evidence directory');
const read=name=>JSON.parse(readFileSync(dir+'/'+name+'.json','utf8'));
const {mode,version}=read('manifest');
if(mode!=='shield-pilot-dev'||version!==2)throw Error('Unsupported pilot manifest');
const pool=['barbel','caster','diver','harrier','lamprey','mudskipper','snapjaw','warden'];

function firstFailure(row){
  if(row.detection.pressure?.high)return 'pressure';
  if(squadBudget(row.start)<5)return 'reserveBelowFive';
  let roles=false;
  climbReserve(row.start,pool,()=>true,candidate=>{
    if(candidate.length<=row.maxBodies&&candidate.some(s=>!s.affix&&!s.intent&&s.kind==='warden')&&
      candidate.some(s=>!s.affix&&!s.intent&&['caster','harrier'].includes(s.kind))&&
      candidate.filter(s=>s.kind==='warden').length<=Math.max(1,row.start.filter(s=>s.kind==='warden').length)&&
      candidate.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length<=row.start.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length)roles=true;
    return 0;
  },undefined,1);
  if(!roles)return 'noRoleRosterInNeighborhood';
  return row.live.feasible.screen===0?'noLegalPlacementOrApproach':'qualified';
}

console.log(JSON.stringify(read('summary').map(r=>{
  const name=[r.seed,r.persona,r.arm].join('-'),{decisions}=read(name),failures={};
  for(const row of decisions){
    const reason=firstFailure(row);
    failures[reason]=(failures[reason]??0)+1;
  }
  return {name,arm:r.arm,persona:r.persona,failures,thresholdHits:r.counts.detected,clears:r.ordinaryClears,
    readyTicks:r.cadence.ready,readyPause:r.cadence.readyPause,completedPauses:r.cadence.completedPauses,
    liveNonScreen:decisions.filter(x=>x.live.selected?.family==='bait').map(x=>({room:x.room,tick:x.tick,
      from:x.live.defaultRoster,to:x.live.selected.spawns.map(s=>s.kind)})),
    matchedRewards:r.rewardLedger.entries.filter(e=>e.status==='matched').length,
    unresolvedRewards:r.rewardLedger.notReached.length};
}),null,2));
