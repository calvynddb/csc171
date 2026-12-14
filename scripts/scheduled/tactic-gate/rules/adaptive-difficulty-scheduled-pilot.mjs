import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';

const dir='production/qa/evidence/three-weapon-tactic-rules-v1/';
const focus=4, weapons=['reed','fan','echo'], styles=['close','sustain'];
const layouts=[1011,1012,1013,1014,1015,1016,1017,1018,1019,1020];
const vectors={
  close:{range:{close:.8,mid:.14,far:.06},fireShare:.78},
  sustain:{range:{close:.2,mid:.74,far:.06},fireShare:.87},
};
const sha=b=>createHash('sha256').update(b).digest('hex');
const hash=x=>sha(JSON.stringify(x));
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const save=(f,x)=>writeFileSync(f,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const stage=Symbol.for('btb.challenge.study');
const budget=(r,s,n,d,live)=>live&&r.revision===focus&&s===focus%3&&d===3?6:live?Math.min(n,Math.max(d===3?6:5,Math.round(n*.8))):n;
let active;
globalThis.commonGate={
  focus, get active(){return active;},
  rewrite(index){return index===focus&&active.algorithm==='depth';},
  rule(index){return index===focus&&active.algorithm==='rule';},
  signal(raw,run){
    const {game}=run;
    active.request={request:hash(raw),tick:game.tick,player:hash(game.player),profile:hash(game.profile),
      geometry:hash(run.chunks.map(c=>[c.index,c.top,c.plan.walls,c.plan.traps])),
      windows:hash(run.windows),rng:active.rng?.copy().digest('hex')};
    const fixed={...raw,adaptiveBudget:false,budgetBias:0};
    if(active.algorithm==='depth')return fixed;
    return {...fixed,profile:{...raw.profile,...vectors[active.signal]}};
  },
  capture(problem,result,audit){
    active.search={seed:audit.seed,calls:audit.calls,cap:problem.cap,initial:hash(problem.initial),selected:result.best.rooms[focus%3],rule:audit.rule};
  },
  captureCommit(commit){active.plan=structuredClone(commit.plan);},
  entry(run){
    const {game}=run, p=game.player;
    return {tick:game.tick,x:p.x,y:p.y,hp:p.hp,build:hash(p.build),pose:hash({x:p.x,y:p.y,vx:p.vx,vy:p.vy,angle:p.angle,dodge:p.dodgeTime}),
      player:hash(p),walls:hash(game.walls),rng:active.rng.copy().digest('hex')};
  },
};
registerHooks({load(url,ctx,next){
  const out=next(url,ctx);
  const name=url.split('/').pop();
  if(!['adaptive-difficulty-study.mjs','planner.ts','stripPlanning.ts'].includes(name))return out;
  let s=Buffer.from(out.source).toString().replaceAll('\r','');
  const edit=(a,b)=>{assert.equal(s.split(a).length,2,name+': '+a);s=s.replace(a,b);};
  const g='globalThis.commonGate';
  if(name==='planner.ts'){
    const pattern='markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan))';
    assert.equal(s.split(pattern).length,4);
    s=s.replaceAll(pattern,'markExperimentPlan(plan) : plan');
  }else if(name==='stripPlanning.ts'){
    edit('draftMender(stageStripWaves(stageLayout,req.build,stripFightDepth(index)),req,stripFightDepth(index))','stageStripWaves(stageLayout,req.build,stripFightDepth(index))');
    edit('shapeStripCommit(index,saved.reply?.plan ?? plan(saved.req),saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner)',
      `shapeStripCommit(index,saved.reply?.plan ?? (${g}.rewrite(index) ? planRules(researchDepthRequest(saved.req)) : ${g}.rule(index) ? planRules(saved.req) : plan(saved.req)),${g}.rewrite(index) ? researchDepthRequest(saved.req) : saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner)`);
  }else{
    edit('if(manipulated){',`return ${g}.signal(raw,run); if(manipulated){`);
    edit('const {result,audit}=measuredSearch(problem,algorithm);',`const focused=problem.req.revision===probeIndex;
      const slot=probeIndex%3, common=problem.initial.rooms[slot].budget;
      const fixed=focused?{...problem,evaluate:s=>s.rooms[slot].budget===common?problem.evaluate(s):null}:problem;
      const {result,audit}=measuredSearch(fixed,'hill');
      if(focused)${g}.capture(problem,result,audit);`);
    edit('observer?.commit(commit);\n      commits.push',`observer?.commit(commit); if(commit.index===probeIndex)${g}.captureCommit(commit);\n      commits.push`);
    edit('let steps=0;\n    while(!run.finished',`const draw=game.combatRng;
      ${g}.active.rng=createHash('sha256');
      game.combatRng=()=>{const v=draw();${g}.active.rng.update(String(v)+';');return v};
      let steps=0;
      while(!run.finished`);
    edit('const {input}=drive(run,policy.visibleScene(run));',`const {input}=${g}.active.input(run,drive,steps);`);
    edit('controller.step(input);','controller.step(input);globalThis.commonGate.active.sample();');
    edit('||samples.has(probeIndex)','');
  }
  return {...out,source:s};
}});

const { runArm }=await import('../../../adaptive-difficulty-study.mjs');
const { ENEMIES,AFFIXES }=await import('../../../../src/crawler/content.ts');
const { stampRoom }=await import('../../../../src/crawler/planner.ts');
const { bot,observer,visibleScene }=await import('../../../three-weapon-qualification.mjs');
const arms=[['hill','matching'],['rule','matching'],['depth','blind']];
const files=[process.argv[1],...readdirSync('scripts').filter(x=>/^(adaptive-difficulty|three-weapon-|personal-reed-proxy|paired-bot|counter-benchmark-core).*mjs$/.test(x)).map(x=>'scripts/'+x),
  ...readdirSync('src/crawler',{recursive:true}).filter(x=>x.endsWith('.ts')).map(x=>'src/crawler/'+x)];
const design={layouts,focus,weapons,styles,arms,vectors,node:process.version,sourceHash:hash(files.map(f=>sha(readFileSync(f)))),
  common:'Within weapon/layout all runs execute the same hill warm-up and policy; only the focus decision changes. Entry, prefix inputs, RNG stream, build, shell and state must match exactly before the focus bot acts.',
  signal:'Controlled profile vectors; same actual focal tactic for matching/stale; behavior-blind depth neutralizes both planning and shape. Other profile components held fixed.',
  metric:'Native births vs intended per slot; possession of qualifying tactic independent of planner; exact factual input replay. Damage, clear, attempts, executed dodges, and warning overlap as descriptive distinct outcomes, not confirmed avoids.',
  gate:'Separate matched pilot; no retuning after outcomes. Exact starts and full same-input replay; no threshold relaxation. Same per-focus spend ceiling and hill fixed to its seeded room cost. Tactic-aware uses native constructor and lookup tables (planRules); blind depth uses same constructor with neutral input. Neither rule searches over goal scores. Report native spawn composition and warning-followed-by-roll as a proxy, not evidence of prevented hits. Retain all unqualified cases.'};
const fingerprint=hash(design);
function experiment(seed,weapon,style,algorithm,condition,replayInputs){
  const driver=bot(weapon,style+'-stay'), log=observer(style+'-stay');
  const signal=condition==='stale'?(style==='close'?'sustain':'close'):style;
  const inputs=[];let prior;
  active={algorithm,signal,input(run,drive,step){
    const scene=visibleScene(run),game=run.game,p=game.player;
    const focusChunk=run.chunks.find(c=>c.index===focus);
    if(focusChunk?.entered&&!this.entry){
      this.staged=structuredClone(focusChunk.plan.waves);
      this.entry=globalThis.commonGate.entry(run);
      this.prefix=hash(inputs);
      this.entryStep=step;
    }
    prior=scene.room===focus&&scene.target?{g:game,p,tick:game.tick,shots:p.shots,range:Math.hypot(p.x-scene.target.x,p.y-scene.target.y)}:null;
    const result=replayInputs?{input:structuredClone(replayInputs[step])}:scene.room===focus?driver(run,scene):drive(run,scene);
    assert.ok(result.input,'Missing factual input at '+step);
    inputs.push(structuredClone(result.input));
    return result;
  },sample(){
    if(!prior)return;
    const {g,p,tick,shots,range}=prior;
    if(g.tick===tick+1)log.sample({tick,home:focus,range,shots:p.shots-shots,angle:p.angle});
  }};
  const result=runArm({seed,weapon,style:'sustain-stay'},'hill',undefined,{mechanism:'sham',probeIndex:focus,scheduled:true,adjustable:true,budget});
  const at=xs=>xs.find(x=>x.index===focus), admissions=result.scheduled.admissions.filter(x=>x.room===focus);
  assert.ok(active.request&&active.entry&&active.plan&&at(result.scheduled.rooms),'Unreached matched focus '+[seed,weapon,style,algorithm,condition]);
  const room=at(result.scheduled.rooms), row={seed,weapon,style,algorithm,condition,request:active.request,entry:active.entry,
    prefix:active.prefix,entryStep:active.entryStep,search:active.search,plan:{budget:active.plan.budget,waves:active.plan.waves},
    staged:active.staged,exposure:log.metrics,room,admissions,score:at(result.assigned),end:result.end,final:result.final,inputs:result.inputs,steps:result.steps};
  return {row,inputs};
}
function compare(a,b,keys){
  for(const key of keys){
    const x=a[key],y=b[key];
    if(x&&y&&typeof x==='object'&&typeof y==='object'){
      for(const field of new Set([...Object.keys(x),...Object.keys(y)]))assert.deepEqual(x[field],y[field],key+'.'+field+' '+[b.weapon,b.style,b.algorithm,b.condition]);
    }else assert.deepEqual(x,y,key+' '+[b.weapon,b.style,b.algorithm,b.condition]);
  }
}
function block(seed,persist=true){
  const rows=[];
  for(const weapon of weapons){
    let reference;
    for(const style of styles)for(const [algorithm,condition] of [...arms.slice((seed+weapons.indexOf(weapon)+styles.indexOf(style))%3),...arms.slice(0,(seed+weapons.indexOf(weapon)+styles.indexOf(style))%3)]){
      const {row,inputs}=experiment(seed,weapon,style,algorithm,condition);
      if(reference){
        compare(reference,row,['request','entry','prefix','entryStep']);
        assert.equal(row.room.terrain,reference.room.terrain,'Terrain '+weapon);
        assert.equal(row.plan.budget,reference.plan.budget,'Planned enemy budget ceiling '+weapon);
      }else reference=row;
      row.tacticQualified=row.exposure.after.fit?.home===focus;
      assert.ok(row.admissions.length,'No enemies reached combat');
      for(const a of row.admissions)assert.deepEqual(a.planned,row.staged[a.wave].spawns[a.slot],'Staged to born slot '+a.slot);
      if(algorithm==='depth')assert.equal(row.search,undefined);
      else if(algorithm==='hill'){
        assert.equal(row.search.calls,901);
        const counterpart=rows.find(x=>x.weapon===weapon&&x.style===style&&x.condition===condition&&x.algorithm==='hill');
        if(counterpart)compare(counterpart,row,['request','entry','prefix']);
        if(counterpart)compare(counterpart.search,row.search,['seed','cap','initial']);
      }else assert.equal(row.search,undefined);
      const replay=experiment(seed,weapon,style,algorithm,condition,inputs);
      assert.equal(replay.inputs.length,inputs.length);
      replay.row.tacticQualified=replay.row.exposure.after.fit?.home===focus;
      assert.deepEqual(replay.row,row,'Exact input replay '+[seed,weapon,style,algorithm,condition]);
      rows.push({...row,exactReplay:true});
      console.log(seed,weapon,style,algorithm,condition,row.entry.x,row.entry.y,row.admissions.length);
    }
  }
  assert.equal(rows.length,18);
  const file=dir+seed+'.json.gz';
  if(persist)writeFileSync(file,gzipSync(JSON.stringify({fingerprint,rows})),{flag:'wx'});
  console.log('PASSED',seed,rows.length);
}
const [mode,arg]=process.argv.slice(2);
if(mode==='smoke')block(1001,false);
else if(mode==='lock'){
  mkdirSync(dir,{recursive:true});save(dir+'lock.json',{fingerprint,design});
}else{
  assert.equal(read(dir+'lock.json').fingerprint,fingerprint,'Changed gate sources');
  if(mode==='block'){
    const seed=Number(arg);assert.ok(layouts.includes(seed));
    assert.ok(existsSync('production/qa/evidence/three-weapon-common-prefix-v1/1001.json.gz'),'First layout must pass');
    assert.ok(!existsSync(dir+seed+'.json.gz'),'Block already saved');
    block(seed);
  }else if(mode==='audit'){
    const valid=[];
    for(const seed of layouts){
      if(!existsSync(dir+seed+'.json.gz'))continue;
      const raw=readFileSync(dir+seed+'.json.gz'), b=JSON.parse(gunzipSync(raw));
      assert.equal(b.fingerprint,fingerprint);
      assert.equal(b.rows.length,18);
      assert.ok(b.rows.every(row=>row.seed===seed&&row.exactReplay));
      valid.push({seed,sha256:sha(raw),fights:b.rows.length});
    }
    console.log(JSON.stringify({valid,fights:valid.reduce((n,b)=>n+b.fights,0)}));
  }else throw Error('Use lock, block <dev seed> or audit');
}
