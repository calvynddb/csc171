import {createHash} from 'node:crypto';
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {chunkIndexAt,stripHash} from '../src/crawler/strip.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {finishPairedStage,startPairedStudy,pairedRewardOptions} from '../src/crawler/pairedStudy.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {approachWitness,observeV2,pilotDriver,prepareV2,verifyEvents} from './shield-pilot-v2-core.mjs';

const matrix=[
  {seed:1004,ordinal:7,persona:'sustain',first:'aware'},
  {seed:1004,ordinal:6,persona:'burst',first:'blind'},
  {seed:1005,ordinal:8,persona:'sustain',first:'blind'},
  {seed:1005,ordinal:9,persona:'burst',first:'aware'},
];
const timing={activeTickCap:43200,stepCap:45000,ordinaryCap:8};
const threshold=.24;
const vectors={sustain:{sustain:1},close:{close:1},maskedSustain:{},maskedClose:{}};
const [action,out]=process.argv.slice(2);
if(!['--lock','--run','--verify'].includes(action)||!out||process.argv.length!==4)
  throw Error('Use --lock, --run or --verify with a separate v2 evidence directory');
const digest=value=>createHash('sha256').update(value).digest('hex');
const code=[
  ...readdirSync('src/crawler',{recursive:true}).filter(p=>p.endsWith('.ts')).map(p=>'src/crawler/'+p.replaceAll('\\','/')).sort(),
  'scripts/shield-pilot-v2.mjs','scripts/shield-pilot-v2-core.mjs','scripts/shield-pilot-core.mjs',
  'scripts/shield-pilot-verify.mjs','scripts/paired-bot-v2.mjs','scripts/paired-bot-controller.mjs',
  'tests/shield-pilot-v2.test.mjs','tests/shield-pilot.test.mjs',
];
const manifest={mode:'shield-pilot-dev',version:2,matrix,timing,threshold,vectors,weapon:'lance',
  modifier:'Same neutral Trial 8 shell, masked versus observed local tactic evidence in one reserve neighborhood',
  cadence:'Both aim at visible native targets and release a fully charged Lance when ready; burst withholds 12 ready ticks after every two actual shots.',
  tieOrder:'climbReserve original stable pool and strict gain; one complete pass across the same candidates in each clone.',
  outcomes:'Event-level stopped shot, uniquely bound native wave, and first no-shield impact on its protected caster or harrier. An opportunity requires usable sustain, no pressure and independently legal Screen geometry at decision.',
  source:Object.fromEntries(code.map(path=>[path,digest(readFileSync(path))]))};
const save=(name,value)=>writeFileSync(out+'/'+name+'.json',JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const read=name=>JSON.parse(readFileSync(out+'/'+name+'.json','utf8'));
const rowName=({seed,persona,arm})=>seed+'-'+persona+'-'+arm;

function gameRun(pair,director){
  const aware=director==='adaptive',rewards=pairedRewardOptions(pair);
  const options={...trialOptions('adaptive',rewards,pair.seed,8),weapon:'lance'};
  for(const flag of ['dominanceBudget','counterLearning','tacticalSquads','specialistSquads','pressurePacing',
    'reinforcementMoves','reinforcementFormations','executionPlan'])delete options[flag];
  const controller=createStripController(pair.seed,undefined,undefined,options);
  const run=controller.run,game=run.game,decisions=[],drive=pilotDriver(pair.persona),inputs=createHash('sha256');
  const observer=observeV2(()=>chunkIndexAt(game.player.y,true,run.chunks));
  shieldPilotHooks.set(game,{...observer,admit(draft,home){
    if(draft.family!=='screen')return true;
    return !!approachWitness(game,run.chunks.find(c=>c.index===home),draft.pads[draft.lead],
      {...draft.pads[draft.partner],kind:draft.spawns[draft.partner].kind});
  },select(request){
    const {place,...context}=request;
    const {strict,reachable}=prepareV2(request,game,run.chunks.find(c=>c.index===context.room));
    const live=reachable(aware&&!context.detection.pressure?.high?context.detection.signals:{});
    const clones=Object.fromEntries(Object.entries(vectors).map(([name,v])=>[name,reachable(v)]));
    if(new Set([...Object.values(clones),live].map(x=>x.evaluations)).size!==1||
      JSON.stringify(clones.maskedSustain)!==JSON.stringify(clones.maskedClose)||(!aware&&live.selected))
      throw Error('Clone validation failed');
    decisions.push(structuredClone({stateHash:stripHash(run),...context,
      wallGeometry:game.arena?.solids??game.walls,
      actors:game.enemies.filter(e=>e.hp>0).map(({id,kind,x,y,hp,entry})=>({id,kind,x,y,hp,entry:!!entry})),
      live,clones,strict:strict(vectors.sustain)}));
    return live.selected;
  }});
  const {matchedRewards,...openingOptions}=run.options;
  // Resume and mate ledgers differ by arm. They have no opening combat effects.
  const initial={hash:stripHash({...run,options:openingOptions}),hp:game.player.hp,
    ordinaryLimit:matchedRewards?.ordinaryLimit,build:structuredClone(game.player.build)};
  let steps=0;
  while(steps<timing.stepCap&&game.tick<timing.activeTickCap&&!run.finished&&game.status!=='dead'){
    const input=drive.input(run);
    inputs.update(JSON.stringify(input)+'\n');
    controller.step(input);
    steps++;
  }
  observer.finish();
  const records=run.researchReinforcement.records;
  const events=verifyEvents(observer.contacts,records);
  const opportunities=decisions.filter(d=>!d.detection.pressure?.high&&d.live.feasible.screen>0);
  const eligible=opportunities.filter(d=>d.detection.signals?.sustain>=threshold);
  const verified=events.filter(e=>e.verified);
  const ordinaryClears=run.pairedRewards.ordinaryClears;
  const reason=game.status==='dead'?'defeat':run.finished?'limit':game.tick>=timing.activeTickCap?'timeLimit':'technical';
  return {seed:pair.seed,ordinal:pair.ordinal,persona:pair.persona,arm:aware?'aware':'blind',initial,
    reason,steps,tick:game.tick,ordinaryClears,hp:game.player.hp,hash:stripHash(run),inputs:inputs.digest('hex'),
    rewardLedger:pairedRewardLedger(run.pairedRewards,rewards),cadence:drive.stats,
    counts:{decisions:decisions.length,pressure:decisions.filter(d=>d.detection.pressure?.high).length,
      reserveBelowFive:decisions.filter(d=>squadBudget(d.start)<5).length,
      detected:decisions.filter(d=>d.detection.signals?.sustain>=threshold).length,
      strictGeometry:decisions.filter(d=>d.strict.feasible.screen>0).length,
      reachableGeometry:decisions.filter(d=>d.live.feasible.screen>0).length,
      opportunities:opportunities.length,eligible:eligible.length,
      selected:decisions.filter(d=>d.live.selected?.family==='screen').length,
      fallback:records.filter(r=>r.squad?.family==='screen'&&r.squad.fallback).length,
      compatibleBirths:records.filter(r=>r.spawned.some(b=>b.kind==='warden')&&
        r.spawned.some(b=>['caster','harrier'].includes(b.kind))).length,
      bound:records.filter(r=>r.screen).length,engaged:records.filter(r=>r.screen?.execution.engagedTick!==undefined).length,
      contacts:events.length,verified:verified.length,
      unverified:events.filter(e=>e.status.startsWith('unverifiable')).length,
      executedEligible:new Set(verified.filter(e=>eligible.some(d=>d.room===e.room)).map(e=>e.room)).size},
    decisions,records,trace:readDecisionTrace(game),contacts:observer.contacts,events};
}

if(action==='--lock'){
  mkdirSync(out);
  save('manifest',manifest);
} else if(action==='--run'){
  if(JSON.stringify(read('manifest'))!==JSON.stringify(manifest))throw Error('Manifest or source fingerprint drift');
  if(readdirSync(out).length!==1)throw Error('Evidence exists. Refusing to repeat the locked pilot.');
  const summary=[];
  for(const {seed,ordinal,persona,first} of matrix){
    if(![1004,1005].includes(seed))throw Error('Out-of-scope seed');
    let pair=startPairedStudy('DEV-SHIELD2','lance',ordinal);
    if(pair.seed!==seed||pair.stages[0].director!==(first==='aware'?'adaptive':'depth'))throw Error('Assignment mismatch');
    for(const {index,director} of pair.stages){
      const row=gameRun({...pair,persona},director);
      if(index&&JSON.stringify(row.initial)!==JSON.stringify(summary.at(-1).initial))throw Error('Initial condition mismatch');
      pair=finishPairedStage(pair,index,{reason:row.reason==='technical'?'explicitEnd':row.reason,
        status:row.reason==='defeat'?'dead':'finished',rewardLedger:row.rewardLedger,metrics:{ordinaryClears:row.ordinaryClears}});
      save(rowName(row),row);
      const {decisions,records,trace,contacts,events,...brief}=row;
      summary.push({...brief,index});
      console.log(JSON.stringify({seed,persona,index,arm:row.arm,reason:row.reason,
        clears:row.ordinaryClears,counts:row.counts,cadence:row.cadence}));
    }
  }
  save('summary',summary);
} else {
  const locked=read('manifest');
  if(locked.mode!==manifest.mode||locked.version!==2)throw Error('Wrong evidence version');
  const verified=locked.matrix.flatMap(({seed,persona})=>['aware','blind'].map(arm=>{
    const name=rowName({seed,persona,arm}),{contacts,records,events,decisions}=read(name);
    const replay=verifyEvents(contacts,records);
    if(JSON.stringify(replay)!==JSON.stringify(events))throw Error('Event-level reconstruction mismatch: '+name);
    return {name,rawSha256:digest(readFileSync(out+'/'+name+'.json')),
      contacts:events.length,verified:events.filter(e=>e.verified).length,
      unresolved:events.filter(e=>e.status.startsWith('unverifiable')).length,
      clones:decisions.length,maskedInvariant:decisions.every(d=>
        JSON.stringify(d.clones.maskedSustain)===JSON.stringify(d.clones.maskedClose))};
  }));
  console.log(JSON.stringify(verified,null,2));
}
