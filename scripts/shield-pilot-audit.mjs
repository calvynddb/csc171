import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {ENEMIES} from '../src/crawler/content.ts';
import {distance,lineOfSight} from '../src/crawler/geometry.ts';
import {climbReserve,squadBudget} from '../src/crawler/singleReinforcement.ts';
import {shieldCorridor} from './shield-pilot-core.mjs';

// Replay the frozen v1 neighborhood to locate the first failed requirement.
const pool=['barbel','caster','diver','harrier','lamprey','mudskipper','snapjaw','warden'];
const isPartner=spawn=>!spawn.affix&&!spawn.intent&&['harrier','caster'].includes(spawn.kind);
const isGuard=spawn=>!spawn.affix&&!spawn.intent&&spawn.kind==='warden';
function firstFailure(row){
  if(row.detection.pressure?.high)return 'pressure';
  if(squadBudget(row.start)<ENEMIES.warden.cost+ENEMIES.caster.cost)return 'reserveBelowFive';
  let roster=false;
  climbReserve(row.start,pool,()=>true,candidate=>{
    if(candidate.length<=row.maxBodies&&candidate.some(isGuard)&&candidate.some(isPartner)&&
      candidate.filter(s=>s.kind==='warden').length<=Math.max(1,row.start.filter(s=>s.kind==='warden').length)&&
      candidate.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length<=row.start.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length)
      roster=true;
    return 0;
  },undefined,1);
  if(!roster)return 'noRoleRosterInNeighborhood';
  if(!row.pads.some(guard=>row.pads.some(ally=>distance(guard,ally)<=145&&distance(row.player,ally)<=280&&
    Math.abs(ally.y-row.player.y)<=230&&shieldCorridor(row.player,guard,ally)&&
    lineOfSight(row.player,guard,row.wallGeometry)&&lineOfSight(guard,ally,row.wallGeometry))))
    return 'noCorridorEvenBeforeNativePlacement';
  return row.live.feasible.screen>0?'legalScreen':'corridorFailsLivePlacement';
}

const dir=process.argv[2];
if(!dir||process.argv.length!==3)throw Error('Supply the saved development output directory');
const read=name=>JSON.parse(readFileSync(resolve(dir,name+'.json'),'utf8'));
const {mode,version,matrix,source}=read('manifest');
if(mode!=='shield-pilot-dev'||version!==1)throw Error('Unsupported pilot manifest');
const changed=Object.entries(source).filter(([path,hash])=>createHash('sha256').update(readFileSync(path)).digest('hex')!==hash);
if(changed.length)throw Error('Frozen source fingerprints changed: '+changed.map(([path])=>path).join(', '));

const rewardDecisions=({entries,notReached})=>({
  entries:entries.map(({status,...entry})=>entry),notReached
});

const audit=matrix.map(({seed})=>{
  const a=read(seed+'-aware'),b=read(seed+'-blind');
  const state=({stateHash,...row})=>row;
  const clones=a.decisions.map((row,i)=>{
    if(!isDeepStrictEqual(state(row),state(b.decisions[i])))throw Error('Paired snapshots differ at '+seed+' '+row.tick);
    const {clones}=row;
    return {room:row.room,tick:row.tick,depth:row.depth,reserve:squadBudget(row.start),evaluations:clones.sustain.evaluations,
      sustain:row.detection.signals?.sustain??0,close:row.detection.signals?.close??0,
      sustainChoice:clones.sustain.selected?.family??null,closeChoice:clones.close.selected?.family??null,
      maskedInvariant:isDeepStrictEqual(clones.maskedSustain,clones.maskedClose),firstFailure:firstFailure(row)};
  });
  return {seed,sameInitialBuild:isDeepStrictEqual(a.initial.build,b.initial.build)&&a.initial.hp===b.initial.hp,
    initialStripHashes:{aware:a.initial.hash,blind:b.initial.hash},sameInputDigest:a.inputs===b.inputs,
    sameRewardDecisions:isDeepStrictEqual(rewardDecisions(a.rewardLedger),rewardDecisions(b.rewardLedger)),
    clones};
});
console.log(JSON.stringify(audit,null,2));
