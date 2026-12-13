import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {freemem} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {enableOfflineLayouts,evaluationSeeds,qualificationSeeds,tuningSeeds} from './three-weapon-upgraded-seeds.mjs';

enableOfflineLayouts();
const [
  {measure,rules,verifyWave,watch},{observer},{compareRewards,profiles,upgradedBot,verifyAppliedReward,visibleScene},
  {projectileFrameObservers},{readDecisionTrace},{trialContent,trialOptions},
  {distance},{pairedRewardLedger},{assertTrialSeed},{DT},{stripHash},{createStripController},
]=await Promise.all([
  import('./counter-benchmark-core.mjs'),import('./three-weapon-qualification.mjs'),import('./three-weapon-upgraded-policy.mjs'),
  import('../src/crawler/combat.ts'),import('../src/crawler/decisionTrace.ts'),import('../src/crawler/descentTrial.ts'),
  import('../src/crawler/geometry.ts'),import('../src/crawler/pairedRewards.ts'),import('../src/crawler/trialVersion.ts'),
  import('../src/crawler/simulation.ts'),import('../src/crawler/strip.ts'),import('../src/crawler/stripPlanning.ts'),
]);

const out='production/qa/evidence/three-weapon-director-upgraded-dev-v1';
const activeCap=43200, stepCap=45000, version=10, cap=8, shards=6;
const weapons=['echo','fan','reed'], styles=['close-stay','sustain-stay'];
const jobs=evaluationSeeds.flatMap((seed,i)=>weapons.flatMap((weapon,w)=>styles.map((style,s)=>({
  id:[seed,weapon,style].join('-'),seed,weapon,style,shard:(i+2*w+s)%shards,
  order:(Math.floor(i/6)+i+w+s)%2?['depth','adaptive']:['adaptive','depth'],
}))));
const digest=value=>createHash('sha256').update(value).digest('hex');
const save=(file,value)=>writeFileSync(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const readPair=file=>JSON.parse(gunzipSync(readFileSync(file)));
const sourceFiles=['three-weapon-upgraded','three-weapon-upgraded-policy','three-weapon-upgraded-seeds',
  'three-weapon-qualification','three-weapon-proxy','personal-reed-proxy','paired-bot-v2','paired-bot-controller',
  'counter-benchmark-core'].map(file=>'scripts/'+file+'.mjs').concat(
  readdirSync('src/crawler',{recursive:true}).filter(file=>/\.(ts|tsx)$/.test(file)).map(file=>join('src/crawler',file))
).sort();
const source=()=>Object.fromEntries(sourceFiles.map(file=>[file,digest(readFileSync(file))]));
const qualificationRule={perCell:12,reachThird:10,postAnchorFit:10};

function runArm(job,arm,{observe=true,qualification=false,baseline=false}={}){
  const {seed,weapon,style}=job,rewards={ordinaryLimit:cap},drive=upgradedBot(weapon,style,baseline);
  const controller=createStripController(seed,undefined,undefined,{...trialOptions(arm,rewards,seed,version),weapon});
  const {run}=controller,{game:g}=run,p=g.player,motion=watch(),samples=new Map(),observed=observer(style);
  const inputHash=createHash('sha256'),initial=stripHash(run),startBuild=structuredClone(p.build);
  const layout=layoutFingerprint(run);
  let steps=0,anchor=null,bank=0,tracking=0,ready=0,readyFire=0;
  if(observe&&!qualification)projectileFrameObservers.set(g,motion.frame);
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<activeCap&&steps<stepCap&&
      (!qualification||run.pairedRewards.ordinaryClears<3)){
      const scene=visibleScene(run),{input,bank:bankAim,track}=drive(run,scene),{tick}=g,shots=p.shots;
      const range=scene.target?distance(p,scene.target):null;
      if(qualification){
        bank+=Number(!!bankAim);tracking+=Number(!!track);
        if(range!==null&&p.shotCooldown<=DT+1e-8&&p.dodgeTime<=0&&p.attackReleaseTick===undefined){
          ready++;readyFire+=Number(!!input.fire);
        }
      }
      inputHash.update(JSON.stringify(input)+'\n');
      controller.step(input);
      verifyAppliedReward(run,input);
      steps++;
      if(observe&&range!==null&&g.tick===tick+1){
        anchor??=tick+rules.switchAt;
        if(qualification)observed.sample({tick,home:scene.room,range,shots:p.shots-shots,angle:p.angle});
        else{
          const row={tick,range,shot:p.shots>shots,aim:{x:Math.cos(p.angle),y:Math.sin(p.angle)}};
          if(!samples.has(scene.room))samples.set(scene.room,[]);
          samples.get(scene.room).push(row);
        }
      }
    }
    const clears=run.pairedRewards.ordinaryClears;
    const reason=g.status==='dead'?'defeat':clears===cap?'limit':qualification&&clears===3?'three-clears':g.tick===activeCap?'timeLimit':'technical';
    const trace=readDecisionTrace(g),records=run.researchReinforcement.records;
    const rewardLedger=pairedRewardLedger(run.pairedRewards,rewards);
    const family=style==='close-stay'?'bait':'crossfire';
    const rooms=observe&&!qualification?trace.rooms.map(room=>{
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
    }):[];
    const summary={arm,reason,clears,tick:g.tick,steps,hp:p.hp,startBuild,initial,end:stripHash(run),
      inputs:inputHash.digest('hex'),shots:p.shots,anchor,rooms,rewardLedger,layout,
      exposure:observed.metrics,ready,readyFire,bank,tracking,
      outcome:rooms.some(r=>r.fitExecution)?1:reason==='technical'||rooms.some(r=>r.fit?.[family]&&
        ['missing','missing-motion','missing-attack-trace'].includes(r.event?.status))?null:0};
    return {summary,trace,records:structuredClone(records),frames:motion.frames};
  }finally{
    projectileFrameObservers.delete(g);
    controller.dispose();
  }
}

function layoutFingerprint(run){
  return digest(JSON.stringify(run.chunks.map(({index,top,plan})=>[index,top,plan.shell,
    plan.walls.map(w=>[w.x,w.y,w.w,w.h]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3])])));
}

function opening(seed,weapon,arm){
  const c=createStripController(seed,undefined,undefined,{...trialOptions(arm,{ordinaryLimit:cap},seed,version),weapon});
  try{return layoutFingerprint(c.run);}finally{c.dispose();}
}

function simulate(job,preflight=false){
  const arms=job.order.map(arm=>{
    const result=runArm(job,arm);
    if(preflight){
      const repeat=runArm(job,arm,{observe:false});
      for(const key of ['initial','end','inputs','reason','clears','startBuild','layout','rewardLedger'])
        assert.deepEqual(repeat.summary[key],result.summary[key],key);
      assert.deepEqual(repeat.trace,result.trace);
      assert.deepEqual(repeat.records,result.records);
      assert.ok(result.summary.rewardLedger.entries.some(entry=>entry.picks.length),job.id+' did not apply an upgrade');
    }
    return result;
  });
  assert.deepEqual(arms[0].summary.startBuild,arms[1].summary.startBuild);
  assert.equal(arms[0].summary.layout,arms[1].summary.layout);
  const rewards=compareRewards(arms);
  if(preflight){
    assert.equal(rewards.status,'compatible');
    assert.ok(rewards.shared.length,job.id+' has no shared reward milestone');
  }
  return {job,arms,rewards,preflight};
}

function layouts(){
  const existing=Object.fromEntries(weapons.map(weapon=>[weapon,new Set(
    Array.from({length:24},(_,index)=>opening(1001+index,weapon,'depth')))]));
  const signatures={};
  for(const seed of evaluationSeeds){
    signatures[seed]={};
    for(const weapon of weapons){
      const layout=opening(seed,weapon,'depth');
      assert.ok(!existing[weapon].has(layout),'Repeated opening layout '+seed+' '+weapon);
      existing[weapon].add(layout);
      signatures[seed][weapon]=layout;
      assert.equal(opening(seed,weapon,'adaptive'),layout,[seed,weapon].join(' '));
    }
  }
  return signatures;
}

function qualify(baseline=false){
  const seeds=baseline?tuningSeeds:qualificationSeeds;
  const rows=[],cells=[];
  for(const weapon of baseline?['fan']:weapons)for(const style of styles){
    const batch=seeds.flatMap(seed=>(baseline?[true,false]:[false]).map(original=>{
      const {summary}=runArm({seed,weapon,style},'depth',{qualification:true,baseline:original});
      const row={seed,weapon,style,original,...summary};
      rows.push(row);
      return row;
    }));
    for(const original of new Set(batch.map(row=>row.original))){
      const group=batch.filter(row=>row.original===original);
      const reached=group.filter(row=>row.rewardLedger.fights.length>=3).length;
      const fit=group.filter(row=>row.exposure.after.fit).length;
      const tookUpgrade=group.filter(row=>row.rewardLedger.entries.some(entry=>entry.picks.length)).length;
      const shots=group.reduce((sum,row)=>sum+row.shots,0);
      cells.push({weapon,style,original,n:group.length,reached,fit,tookUpgrade,shots,
        pass:reached>=qualificationRule.reachThird&&fit>=qualificationRule.postAnchorFit});
      console.log(cells.at(-1));
    }
  }
  return {sources:source(),rule:qualificationRule,seeds,cells,rows};
}

function protocol(){
  const qualification=read(join(out,'qualification.json'));
  assert.deepEqual(qualification.sources,source(),'Qualification source drift');
  assert.ok(qualification.cells.length===6&&qualification.cells.every(cell=>cell.pass),'Qualification failed');
  const preflight=read(join(out,'preflight.json'));
  assert.deepEqual(preflight.sources,source(),'Preflight source drift');
  assert.equal(preflight.pairs.length,6);
  const balance=[];
  for(const weapon of weapons)for(const style of styles){
    const cell=jobs.filter(job=>job.weapon===weapon&&job.style===style);
    const adaptiveFirst=cell.filter(job=>job.order[0]==='adaptive').length;
    assert.equal(adaptiveFirst,48);
    balance.push({weapon,style,adaptiveFirst,depthFirst:cell.length-adaptiveFirst});
  }
  return {jobs,content:trialContent(version),version,cap,activeCap,stepCap,rules,profiles,node:process.version,
    layouts:layouts(),balance,qualificationRule,tuningSeeds,qualificationSeeds,shards,
    precision:{seedBlocks:96,planningSD:.5,normal95HalfWidth:1.96*.5/Math.sqrt(96),unit:'assigned match'},
    endpoints:{primary:'primary assigned-arm at least one independently verified fitting reserve execution',
      missing:'technical or fitting evidence with missing event stays undefined unless a verified event exists',
      uncertainty:'resample complete layout seed blocks; show unknown arms separately',
      secondary:'budget, ordinary clears, deaths, rewards, births, observed releases and verified execution, by family and arm'},
    files:source(),reportSource:digest(readFileSync('scripts/three-weapon-upgraded-report.mjs')),
    qualification:digest(readFileSync(join(out,'qualification.json'))),
    preflight:digest(readFileSync(join(out,'preflight.json')))};
}

async function main([cmd,arg]){
  mkdirSync(out,{recursive:true});
  if(cmd==='layout-check'){
    assert.throws(()=>assertTrialSeed(61000));assert.throws(()=>assertTrialSeed(61097));
    const signatures=layouts();console.log('Distinct openings',Object.keys(signatures).length);
    return;
  }
  if(cmd==='tune'||cmd==='qualify'){
    save(join(out,cmd==='tune'?'tuning.json':'qualification.json'),qualify(cmd==='tune'));
    return;
  }
  if(cmd==='preflight'){
    const pairs=weapons.flatMap((weapon,w)=>styles.map((style,s)=>{
      const seed=qualificationSeeds[w*2+s],order=s?['depth','adaptive']:['adaptive','depth'];
      const result=simulate({id:[seed,weapon,style].join('-'),seed,weapon,style,order},true);
      console.log(result.job.id,result.arms.map(({summary})=>[summary.reason,summary.clears,summary.rewardLedger.entries.map(e=>e.picks)]));
      return {job:result.job,rewards:result.rewards,arms:result.arms.map(arm=>arm.summary)};
    }));
    save(join(out,'preflight.json'),{sources:source(),pairs});
    return;
  }
  if(cmd==='lock'){
    const config=protocol(),fingerprint=digest(JSON.stringify(config));
    save(join(out,'lock.json'),{config,fingerprint});console.log(fingerprint);
    return;
  }
  assert.equal(cmd,'run');
  const shard=Number(arg);
  assert.ok(Number.isInteger(shard)&&shard>=0&&shard<shards);
  const {config,fingerprint}=read(join(out,'lock.json'));
  assert.equal(digest(JSON.stringify(config)),fingerprint);
  assert.deepEqual(config.files,source(),'Source or protocol drift');
  assert.deepEqual(config.jobs,jobs);
  const lease=join(out,'worker-'+shard+'.lock');
  writeFileSync(lease,String(process.pid),{flag:'wx'});
  try{
    for(const job of jobs.filter(job=>job.shard===shard)){
      const target=join(out,job.id+'.json.gz');
      if(existsSync(target)){
        const previous=readPair(target);
        assert.deepEqual(previous.job,job);
        assert.equal(previous.fingerprint,fingerprint);
        continue;
      }
      while(freemem()<2.25*1024**3)await new Promise(resolve=>setTimeout(resolve,5000));
      const started=performance.now(),result=simulate(job);
      const pending=target+'.'+process.pid+'.tmp';
      writeFileSync(pending,gzipSync(JSON.stringify({...result,fingerprint})),{flag:'wx'});
      renameSync(pending,target);
      console.log(job.id,Math.round(performance.now()-started),
        result.arms.map(({summary:s})=>[s.arm,s.reason,s.clears,s.outcome]),result.rewards.status);
    }
  }finally{rmSync(lease);}
}
await main(process.argv.slice(2));
