import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {driverV2} from './paired-bot-v2.mjs';
import {chunkIndexAt,stripHash} from '../src/crawler/strip.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {finishPairedStage,startPairedStudy,pairedRewardOptions} from '../src/crawler/pairedStudy.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';
import {firingLane,prepareSelection,shotObserver} from './shield-pilot-core.mjs';

const matrix=[
  {seed:1001,ordinal:1,persona:'sustain'},
  {seed:1002,ordinal:2,persona:'burst'},
  {seed:1003,ordinal:5,persona:'survival'}
];
const out=process.argv[2];
if(!out||process.argv.length!==3)throw Error('Supply a new output directory');
const digest=value=>createHash('sha256').update(value).digest('hex');
const timing={activeTickCap:43200,stepCap:45000,ordinaryCap:8};
const code=['scripts/shield-pilot.mjs','scripts/shield-pilot-core.mjs','scripts/paired-bot-v2.mjs','scripts/paired-bot-controller.mjs',
  'src/crawler/strip.ts','src/crawler/shieldPilotHooks.ts','src/crawler/combat.ts','src/crawler/singleReinforcement.ts','src/crawler/stripPlanning.ts'];
const manifest={mode:'shield-pilot-dev',version:1,matrix,weapon:'lance',timing,
  source:Object.fromEntries(code.map(path=>[path,digest(readFileSync(path))]))};
mkdirSync(out);
const save=(name,value)=>writeFileSync(out+'/'+name+'.json',JSON.stringify(value,null,2)+'\n',{flag:'wx'});
save('manifest',manifest);
const summary=[];
for(const {seed,ordinal,persona} of matrix){
  if(seed<1001||seed>1024)throw Error('Out-of-scope seed');
  let pair=startPairedStudy('DEV-01','lance',ordinal);
  if(pair.seed!==seed)throw Error('Assignment mismatch');
  for(const {index,director} of pair.stages){
    const aware=director==='adaptive',rewards=pairedRewardOptions(pair);
    const options={...trialOptions('adaptive',rewards,seed,8),weapon:'lance'};
    for(const flag of ['dominanceBudget','counterLearning','tacticalSquads','specialistSquads','pressurePacing',
      'reinforcementMoves','reinforcementFormations','executionPlan'])delete options[flag];
    const c=createStripController(seed,undefined,undefined,options);
    const r=c.run,g=r.game,decisions=[],drive=driverV2('lance',persona),inputs=createHash('sha256');
    const observer=shotObserver(()=>chunkIndexAt(g.player.y,true,r.chunks));
    shieldPilotHooks.set(g,{...observer,select(req){
      const {place,...context}=req;
      const select=prepareSelection(req,firingLane(g));
      const live=select(aware&&!req.detection.pressure?.high?req.detection.signals:{});
      // Four calls read the same state. The cache contains only evidence-blind geometry.
      const clones={sustain:select({sustain:1}),close:select({close:1}),
        maskedSustain:select({}),maskedClose:select({})};
      if(new Set(Object.values(clones).map(x=>x.evaluations)).size!==1||
        JSON.stringify(clones.maskedSustain)!==JSON.stringify(clones.maskedClose))throw Error('Clone mismatch');
      decisions.push({stateHash:stripHash(r),seed,...context,wallGeometry:g.arena?.solids??g.walls,
        actors:g.enemies.filter(e=>e.hp>0).map(({id,kind,x,y,hp,entry})=>({id,kind,x,y,hp,entry:!!entry})),live,clones});
      return live.selected;
    }});
    const initial={hash:stripHash(r),hp:g.player.hp,build:structuredClone(g.player.build)};
    let steps=0;
    while(steps<timing.stepCap&&g.tick<timing.activeTickCap&&!r.finished&&g.status!=='dead'){
      const input=drive(r);
      inputs.update(JSON.stringify(input)+'\n');
      c.step(input);
      steps++;
    }
    observer.finish();
    const clears=r.pairedRewards.ordinaryClears;
    const reason=g.status==='dead'?'defeat':r.finished?'limit':g.tick>=timing.activeTickCap?'timeLimit':'technical';
    const rewardLedger=pairedRewardLedger(r.pairedRewards,rewards);
    pair=finishPairedStage(pair,index,{reason:reason==='technical'?'explicitEnd':reason,
      status:g.status==='dead'?'dead':'finished',rewardLedger,metrics:{ordinaryClears:clears}});
    const opportunities=decisions.filter(d=>!d.detection.pressure?.high&&d.live.feasible.screen>0);
    const eligibleSustain=opportunities.filter(d=>d.detection.signals?.sustain>=.24);
    const records=r.researchReinforcement.records;
    const executions=observer.contacts.filter(x=>x.status==='protected-hit');
    const eligibleExecutions=executions.filter(x=>eligibleSustain.some(d=>d.room===x.room));
    const row={seed,persona,index,arm:aware?'aware':'blind',initial,reason,steps,tick:g.tick,clears,hp:g.player.hp,
      hash:stripHash(r),inputs:inputs.digest('hex'),rewardLedger,
      counts:{decisions:decisions.length,eligible:opportunities.length,eligibleSustain:eligibleSustain.length,
        selected:decisions.filter(d=>d.live.selected?.family==='screen').length,
        compatibleBirths:records.filter(rec=>rec.spawned.some(b=>b.kind==='warden')&&
          rec.spawned.some(b=>b.kind==='caster'||b.kind==='harrier')).length,
        selectedBirths:records.filter(rec=>rec.squad?.family==='screen'&&!rec.squad.fallback&&
          rec.spawned.some(b=>b.kind==='warden')&&rec.spawned.some(b=>b.kind==='caster'||b.kind==='harrier')).length,
        bound:records.filter(rec=>rec.screen).length,
        engaged:records.filter(rec=>rec.screen?.execution.engagedTick!==undefined).length,
        contacts:observer.contacts.length,executions:executions.length,eligibleExecutions:eligibleExecutions.length,
        eligibleExecutedOpportunities:new Set(eligibleExecutions.map(x=>x.room)).size,
        unverified:observer.contacts.filter(x=>x.status==='unverifiable').length}};
    save(seed+'-'+row.arm,{...row,decisions,records,trace:readDecisionTrace(g),contacts:observer.contacts});
    summary.push(row);
    console.log(JSON.stringify({seed,persona,index,arm:row.arm,reason,clears,counts:row.counts}));
  }
}
save('summary',summary);
