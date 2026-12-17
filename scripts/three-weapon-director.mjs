import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {auditTrial} from './descent-trial.mjs';
import {measure,rules,verifyWave,watch} from './counter-benchmark-core.mjs';
import {bot,visibleScene} from './three-weapon-qualification.mjs';
import {projectileFrameObservers} from '../src/crawler/combat.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {exportTrial,finishTrial,trialContent,trialOptions} from '../src/crawler/descentTrial.ts';
import {distance} from '../src/crawler/geometry.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {pairedRewardOptions,startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';

const out='production/qa/evidence/three-weapon-director-dev-v1';
const activeCap=43200, stepCap=45000, version=10, cap=8;
const weapons=['echo','fan','reed'], styles=['close-stay','sustain-stay'];
const seeds=Array.from({length:24},(_,i)=>1001+i);
const jobs=seeds.flatMap((seed,i)=>weapons.flatMap((weapon,w)=>styles.map((style,s)=>({
  id:[seed,weapon,style].join('-'),seed,weapon,style,ordinal:2*i+(i+w+s)%2
}))));
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const digest=value=>createHash('sha256').update(value).digest('hex');
const save=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const sourceFiles=['scripts/three-weapon-director.mjs','scripts/three-weapon-qualification.mjs',
  'scripts/three-weapon-proxy.mjs','scripts/personal-reed-proxy.mjs','scripts/paired-bot-v2.mjs',
  'scripts/paired-bot-controller.mjs','scripts/counter-benchmark-core.mjs','scripts/descent-trial.mjs',
  'tests/counter-benchmark.test.mjs','design/research/personal-bot-proxy/three-weapon-director-dev-v1.md',
  ...readdirSync('src/crawler',{recursive:true}).filter(file=>/\.(ts|tsx)$/.test(file)).map(file=>join('src/crawler',file))].sort();
const protocol=()=>({jobs,content:trialContent(version),version,cap,activeCap,stepCap,rules,node:process.version,
  files:Object.fromEntries(sourceFiles.map(file=>[file,digest(readFileSync(file))]))});

function runArm(pair,index,style,observe=true){
  const arm=pair.stages[index].director,rewards=pairedRewardOptions(pair),drive=bot(pair.weapon,style);
  const controller=createStripController(pair.seed,undefined,undefined,{...trialOptions(arm,rewards,pair.seed,version),weapon:pair.weapon});
  const {run}=controller,{game:g}=run,p=g.player, motion=watch(),samples=new Map();
  const inputHash=createHash('sha256'),initial=stripHash(run),startBuild=structuredClone(p.build);
  let steps=0,anchor=null;
  if(observe)projectileFrameObservers.set(g,motion.frame);
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<activeCap&&steps<stepCap){
      const scene=visibleScene(run),{input}=drive(run,scene),{tick}=g,shots=p.shots;
      const range=scene.target?distance(p,scene.target):null;
      inputHash.update(JSON.stringify(input)+'\n');
      controller.step(input);
      steps++;
      if(observe&&range!==null&&g.tick===tick+1){
        anchor??=tick+rules.switchAt;
        const row={tick,range,shot:p.shots>shots,aim:{x:Math.cos(p.angle),y:Math.sin(p.angle)}};
        if(!samples.has(scene.room))samples.set(scene.room,[]);
        samples.get(scene.room).push(row);
      }
    }
    const clears=run.pairedRewards.ordinaryClears;
    const reason=g.status==='dead'?'defeat':clears===cap?'limit':g.tick===activeCap?'timeLimit':'technical';
    const trace=readDecisionTrace(g),records=run.researchReinforcement.records;
    const rewardLedger=pairedRewardLedger(run.pairedRewards,rewards);
    assert.ok(rewardLedger.entries.every(e=>!e.picks.length),'Skips-only reward mismatch');
    const family=style==='close-stay'?'bait':'crossfire';
    const rooms=trace.rooms.map(room=>{
      const row={room:room.room,entered:room.enteredTick,cleared:room.completeTick,
        planned:room.plannedBudget,staged:room.stagedBudget,cap:room.bodyCap,
        opener:room.waves.find(w=>w.wave===0)?.actualCost??0,
        realized:room.waves.reduce((sum,w)=>sum+w.actualCost,0)};
      const wave=room.waves.find(w=>w.wave===1);
      if(!wave)return {...row,status:room.completeTick===undefined?'unfinished':'no-reserve'};
      const d=wave.decision, record=records.find(r=>r.chunk===room.room&&r.wave===wave.wave);
      if(!d)return {...row,status:room.completeTick===undefined?'unfinished':'no-decision',reserve:wave.reserve,vetoes:wave.vetoes};
      const evidence=(samples.get(room.room)??[]).filter(s=>s.tick<d.tick&&s.tick>=Math.max(anchor??Infinity,d.tick-rules.lookback));
      const fit=measure(evidence);
      const event=verifyWave(record,wave,motion.frames);
      const nativeBirths=wave.births.filter(b=>b.parentId===undefined);
      const fitExecution=!!(fit[family]&&event.status==='verified'&&event.family===family&&
        event.ids.every(id=>nativeBirths.some(b=>b.enemyId===id)));
      return {...row,status:'decision',reserve:wave.reserve,tick:d.tick,fit,family,fitExecution,event,
        evidence,consequence:d.consequence,selected:d.family,warning:d.announceTick,admitted:d.admittedTick,
        selectedCost:d.selectedCost,admittedCost:d.admittedCost,births:nativeBirths,reserveSpend:wave.actualCost,
        vetoes:wave.vetoes,pressure:!!d.detection.pressure?.high,
        directorQualification:wave.atDecision?.families??null,
        reportedLegal:arm==='adaptive'?d.alternatives.map(a=>a.family):null};
    });
    const summary={arm,reason,clears,tick:g.tick,steps,hp:p.hp,startBuild,initial,end:stripHash(run),
      inputs:inputHash.digest('hex'),shots:p.shots,anchor,rooms,rewardLedger,
      outcome:rooms.some(r=>r.fitExecution)?1:reason==='technical'||rooms.some(r=>r.fit?.[family]&&
        ['missing','missing-motion','missing-attack-trace'].includes(r.event?.status))?null:0};
    if(reason==='technical')return {summary,trace,records:structuredClone(records),frames:motion.frames,pair};
    const completed=finishTrial(pair,index,{reason,status:reason==='defeat'?'dead':'finished',
      metrics:{ordinaryClears:clears},rewardLedger,decisionTrace:trace,reinforcements:records},run.pacing,version);
    assert.notEqual(completed,pair);
    return {summary,trace,records:structuredClone(records),frames:motion.frames,pair:completed};
  }finally{
    projectileFrameObservers.delete(g);
    controller.dispose();
  }
}

function simulate(job,preflight){
  let pair=startPairedStudy('DEV-01',job.weapon,job.ordinal);
  assert.equal(pair.seed,job.seed);
  const arms=[];
  for(let i=0;i<2;i++){
    const result=runArm(pair,i,job.style);
    if(preflight){
      const repeat=runArm(pair,i,job.style,false);
      for(const key of ['initial','end','inputs','reason','clears','startBuild'])
        assert.deepEqual(repeat.summary[key],result.summary[key],key);
      assert.deepEqual(repeat.trace,result.trace);
      assert.deepEqual(repeat.records,result.records);
    }
    const {pair:completed,...arm}=result;
    arms.push(arm);
    pair=completed;
    if(arm.summary.reason==='technical')break;
  }
  let native=null, raw=null;
  if(pair.stages.every(stage=>stage.result)){
    const text=exportTrial(pair,version);
    raw=JSON.parse(text);
    native=auditTrial(text);
    assert.deepEqual(arms[0].summary.startBuild,arms[1].summary.startBuild);
  }
  return {job,arms,raw,native,preflight};
}

function main([cmd,loArg,hiArg]){
  mkdirSync(out,{recursive:true});
  const lock=join(out,'lock.json');
  const config=protocol(), fingerprint=digest(JSON.stringify(config));
  if(cmd==='lock'){save(lock,{fingerprint,config}); console.log(fingerprint);return;}
  assert.equal(read(lock).fingerprint,fingerprint,'Source or protocol drift');
  const lo=Number(loArg),hi=Number(hiArg??loArg);
  assert.ok(seeds.includes(lo)&&seeds.includes(hi)&&lo<=hi&&['preflight','run'].includes(cmd));
  const assigned=jobs.filter(j=>j.seed>=lo&&j.seed<=hi);
  for(const job of cmd==='preflight'?assigned.slice(0,1):assigned){
    const target=join(out,job.id+'.json');
    if(existsSync(target)){
      assert.deepEqual(read(target).job,job);
      assert.equal(read(target).fingerprint,fingerprint);
      continue;
    }
    const result=simulate(job,cmd==='preflight');
    const pending=target+'.'+process.pid+'.tmp';
    save(pending,{...result,fingerprint});
    renameSync(pending,target);
    console.log(job.id,result.arms.map(({summary:s})=>[s.arm,s.reason,s.clears,s.outcome]),!!result.raw);
    if(cmd==='preflight')assert.ok(result.raw,'No complete preflight export');
  }
}
main(process.argv.slice(2));

