import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {gzipSync} from 'node:zlib';

const root='production/qa/evidence/next-room-checkpoint-dev-v1';
const seeds=[73201,73202,73203,73204];
const config={seeds,weapons:['reed','fan','echo'],schedules:['close-close','close-sustain','sustain-close','sustain-sustain'],
  switchAfterChunk:1,checkpointAfterChunk:3,target:4,trial:10,probeTicks:480,stepCap:16000,
  profileFields:['range','meanRange','fireShare','stillFiring','strafeCW'],
  arms:['fresh','delayed','sham','productionAge','neutral','nextRoom'],
  gate:{weaponCellsPerDirection:4,minTacticSeparation:3,minChangedNativeBirths:2,minAnyDirection:1},
  nextGate:{minCases:4,minChangedNativeBirths:2,maxObservedHarmIncrease:0.05}};
const sha=x=>createHash('sha256').update(x).digest('hex');
const hash=x=>sha(JSON.stringify(x));
const save=(file,x)=>writeFileSync(file,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const hook=Symbol.for('btb.nextRoomCheckpoint');
const fightHook=Symbol.for('btb.nextRoomFight');
const stageHook=Symbol.for('btb.nextRoomStage');
const sourcePath=file=>new URL('../src/crawler/'+file,import.meta.url).href;
const replace=(s,a,b)=>{assert.equal(s.split(a).length,2,a);return s.replace(a,b);};
registerHooks({load(url,context,next){
  const result=next(url,context);
  if(!['trialVersion.ts','stripPlanning.ts','strip.ts','planner.ts'].some(f=>url===sourcePath(f)))return result;
  let s=Buffer.from(result.source).toString().replaceAll('\r\n','\n');
  if(url===sourcePath('trialVersion.ts'))s=replace(s,'!Number.isInteger(seed)||seed<1001||seed>1024',
    '!Number.isInteger(seed)||!((seed>=1001&&seed<=1024)||[73201,73202,73203,73204].includes(seed))');
  if(url===sourcePath('stripPlanning.ts')){ s=replace(s,'const raw = request(index,run), req=paired ? pairedRequest(raw) : raw;',
    'const raw = request(index,run), req=paired ? pairedRequest(raw) : raw; globalThis[Symbol.for("btb.nextRoomCheckpoint")]?.(index,req);');
    s=replace(s,'const base = result.rooms[index%3];','globalThis[Symbol.for("btb.nextRoomStage")]?.(index,result,req,gated,side,search,roomier); const base = result.rooms[index%3];'); }
  if(url===sourcePath('strip.ts'))s=replace(s,'    if (!landmark) foldOutcome(game,plan,', '    if (!landmark) globalThis[Symbol.for("btb.nextRoomFight")]?.(chunk.index,game.live); if (!landmark) foldOutcome(game,plan,');
  if(url===sourcePath('planner.ts')){
    s=replace(s,'stretchEnergy(stretch:Stretch,req:PlanRequest,counters:Tactic[])','stretchEnergy(stretch:Stretch,req:PlanRequest,counters:Tactic[],prioritySlot?:number)');
    s=replace(s,'const mean=errors.reduce((sum,error) => sum+error,0)/3,worst=Math.max(...errors);',
      'const average=(items:number[])=>prioritySlot===undefined ? items.reduce((a,b)=>a+b,0)/3 : items.reduce((a,b,i)=>a+(i===prioritySlot ? .6 : .2)*b,0); const mean=average(errors),worst=Math.max(...errors);');
    s=replace(s,'const habitCoverage=top ? stretch.rooms.reduce((sum,room) => sum+Math.min(1,allSpawns(room).reduce((cost,spawn) =>',
      'const habitCoverage=top ? average(stretch.rooms.map(room => Math.min(1,allSpawns(room).reduce((cost,spawn) =>');
    s=replace(s,'(0.5*room.budget*top)),0)/3 : 1;', '(0.5*room.budget*top)))) : 1;');
    s=replace(s,'const propose=(current:Stretch,rng:()=>number):Stretch => {\n    if (moves && moves()<MOVE_RATE) return proposeMove(current,moves);',
      'const propose=(current:Stretch,rng:()=>number,indexedMoves?:number|(()=>number)):Stretch => {\n    const draws=typeof indexedMoves==="function" ? indexedMoves : moves; if (draws && draws()<MOVE_RATE) return proposeMove(current,draws);');
  }
  return {...result,source:s};
}});

const [p,{SETTINGS},{ENEMIES,AFFIXES},{EMPTY_PROFILE},
  {trialOptions},{createStripController,shapeStripCommit},{chunkAt,stripHash},
  {readDecisionTrace},{upgradedBot,verifyAppliedReward,visibleScene}]=await Promise.all([
  import('../src/crawler/planner.ts'),import('../src/crawler/difficulty.ts'),import('../src/crawler/content.ts'),
  import('../src/crawler/profile.ts'),import('../src/crawler/descentTrial.ts'),import('../src/crawler/stripPlanning.ts'),
  import('../src/crawler/strip.ts'),import('../src/crawler/decisionTrace.ts'),import('./three-weapon-upgraded-policy.mjs')
]);

const files=[...readdirSync('src/crawler',{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>'src/crawler/'+f),
  ...readdirSync('scripts').filter(f=>/^(next-room-checkpoint|three-weapon-|personal-reed-proxy|paired-bot|counter-benchmark-core)/.test(f)&&f.endsWith('.mjs')).map(f=>'scripts/'+f)].sort();
const lock={date:'2026-12-14',...config,attempts:SETTINGS.proposals,
  protocol:sha(readFileSync(root+'/protocol.md')),source:Object.fromEntries(files.map(file=>[file,sha(readFileSync(file))]))};
const slot=config.target%3;
const total=(spawns)=>spawns.reduce((n,s)=>n+ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0),0);
const shell=r=>[r.shell,r.cover,r.h,r.theme,r.quirk,r.walls,r.traps,r.budget,r.waves.map(w=>[
  w.trigger,w.at,w.side,w.altPads,w.spawns.map(s=>[s.x,s.y]),total(w.spawns)])];
const actors=r=>r.waves.map(w=>w.spawns.map(({x,y,kind,affix,approach,intent})=>[x,y,kind,affix,approach,intent]));
const activeBirths=row=>row?.waves[0].births.filter(b=>b.parentId===undefined).map(({x,y,kind,cost})=>[x,y,kind,cost])??[];
const create=(seed,weapon)=>createStripController(seed,undefined,undefined,{...trialOptions('adaptive',{ordinaryLimit:8},seed,config.trial),weapon});
const driver=weapon=>({close:upgradedBot(weapon,'close-stay'),sustain:upgradedBot(weapon,'sustain-stay')});
const sample=profile=>Object.fromEntries(config.profileFields.map(k=>[k,profile[k]]));
const mix=(base,from)=>({...base,...sample(from)});
function snapshot(seed,weapon,oldStyle,newStyle){
  const requests=new Map(), fights={}; let native;
  globalThis[fightHook]=(index,live)=>{fights[index]={triggers:live.shots,ticks:live.ticks,
    rangeFrames:live.rangeSamples,meanRange:live.rangeTotal/Math.max(1,live.rangeSamples),
    fireShare:live.firing/Math.max(1,live.ticks)};};
  globalThis[stageHook]=(index,result,req,gated,side,search,roomier)=>{
    if(index===config.target)native=structuredClone({result,req,gated,side,search,roomier});
  };
  globalThis[hook]=(index,req)=>requests.set(index,structuredClone(req));
  const c=create(seed,weapon), drive=driver(weapon), {run}=c, g=run.game, inputs=[];
  let old, stage, reason='technical-limit';
  try {
    while(g.status!=='dead'&&!run.finished&&inputs.length<config.stepCap){
      const style=old?newStyle:oldStyle;
      const {input}=drive[style](run,visibleScene(run));
      c.step(input);
      inputs.push(input);
      verifyAppliedReward(run,input);
      if(g.status==='dead'){reason='defeat-before-checkpoint';break;}
      if(!old&&run.windows.some(w=>w.index===config.switchAfterChunk&&!w.died)) old=structuredClone(g.profile);
      if(run.windows.some(w=>w.index===config.checkpointAfterChunk&&!w.died)){
        stage=chunkAt(run,config.target);
        reason=!stage?'target-not-committed':stage.landmark?'target-landmark':stage.entered||stage.activated.some(Boolean)?'target-already-active':'checkpoint';
        break;
      }
    }
    if(reason!=='checkpoint')return {reason,frames:inputs.length,hp:g.player.hp};
    assert.ok(old&&requests.has(config.target)&&native);
    const seedAge=requests.get(config.target),fresh=structuredClone(g.profile);
    return {reason,seed,weapon,oldStyle,newStyle,inputs,checkpoint:stripHash(run),fresh,old,seedAge,native,
      fights,original:structuredClone(stage.plan),build:structuredClone(g.player.build),pacing:run.dominanceStreak,
      windows:structuredClone(run.windows),entryHp:g.player.hp};
  }finally{c.dispose();delete globalThis[hook];delete globalThis[stageHook];delete globalThis[fightHook];}
}
function choose(s){
  // Matched shell and generator. The stock proposer still attempts ordinary moves.
  // Shell-changing, roster-cost-changing and offer-changing attempts are rejected.
  const common={...s.seedAge,profile:mix(s.fresh,EMPTY_PROFILE),build:s.build};
  delete common.counterEvidence;
  const problem=p.stretchProblem(common);
  const {result,req:stageReq,gated,side,search,roomier}=s.native;
  const start={rooms:result.rooms,offers:result.offers}, key=result.key;
  const stamp=(r,req)=>p.stampRoom(r,req);
  const stable=JSON.stringify(start.rooms.map(shell));
  const makeStage=stretch=>shapeStripCommit(config.target,{...result,rooms:stretch.rooms,offers:stretch.offers},stageReq,gated,side,search,roomier).plan;
  const baseline=makeStage(start);
  assert.equal(hash(baseline),hash(s.original),'Native raw plan must recreate mounted shell');
  const stagedShell=JSON.stringify(shell(baseline));
  const shellCache=new Map();
  const stage=stretch=>{
    const id=hash(actors(stretch.rooms[slot]));
    if(!shellCache.has(id))shellCache.set(id,makeStage(stretch));
    return shellCache.get(id);
  };
  const feasible=stretch=>JSON.stringify(stretch.rooms.map(shell))===stable &&
    JSON.stringify(stretch.offers)===JSON.stringify(start.offers) && problem.evaluate(stretch)!==null &&
    JSON.stringify(shell(stage(stretch)))===stagedShell;
  if(!feasible(start))return {blocked:'native incumbent failed neutral planner legality',shell:hash(shell(baseline))};
  const previous=mix(s.fresh,s.old),actual=s.seedAge.profile;
  const tacticByArm={fresh:s.fresh,delayed:previous,sham:s.fresh,productionAge:mix(s.fresh,actual),neutral:common.profile,nextRoom:s.fresh};
  const arms={};
  for(const arm of config.arms){
    const req={...common,profile:tacticByArm[arm],...(arm==='neutral'?{noCounters:true}:{})};
    const tactics=p.relevantTactics(req);
    const evaluate=candidate=>feasible(candidate)?p.stretchEnergy({...candidate,rooms:candidate.rooms.map(r=>stamp(r,req))},
      req,tactics,arm==='nextRoom'?slot:undefined):null;
    const branchSeed=s.seed^0x6714;
    const t=performance.now();
    const result=p.hillClimb(start,evaluate,(parent,_rng,i)=>problem.propose(parent,
      p.makeRng(branchSeed,'proposal:'+i),p.makeRng(branchSeed,'moves:'+i)),branchSeed,SETTINGS.proposals);
    const ms=performance.now()-t;
    const emitted=stage(result.best);
    arms[arm]={profiles:sample(req.profile),tactics,weights:p.weightsFor(req.profile,req.build),energy:result.energy,
      ms,attempts:result.proposals,valid:result.legalProposals,raw:result.best.rooms.map(actors),emitted,activatedPlan:hash(actors(emitted)),
      fallback:problem.fallback||emitted.fallback};
  }
  assert.equal(arms.fresh.activatedPlan,arms.sham.activatedPlan);
  assert.equal(hash(arms.fresh.raw),hash(arms.sham.raw));
  assert.equal(arms.fresh.energy,arms.sham.energy);
  assert.equal(arms.fresh.valid,arms.sham.valid);
  return {key,base:hash(actors(baseline)),shell:hash(shell(baseline)),arms};
}
function probe(s,plan,style){
  const c=create(s.seed,s.weapon), {run}=c, g=run.game;
  const drive=driver(s.weapon);
  let start, hp, loss, end='technical-limit', shots=0;
  try{
    for(let i=0;i<s.inputs.length;i++){
      if(run.windows.some(w=>w.index===config.switchAfterChunk&&!w.died))drive[s.newStyle](run,visibleScene(run));
      else drive[s.oldStyle](run,visibleScene(run));
      c.step(s.inputs[i]);
    }
    assert.equal(stripHash(run),s.checkpoint);
    const target=chunkAt(run,config.target);
    assert.ok(target&&!target.entered&&!target.activated.some(Boolean));
    // Geometry is already mounted in the native arena. Require the same actual walls and height.
    assert.equal(hash([target.plan.h,target.plan.walls,target.plan.traps]),hash([plan.h,plan.walls,plan.traps]));
    target.plan = structuredClone(plan);
    for(let i=0;i<1800;i++){
      const before=g.live.damageTaken;
      const {input}=drive[style](run,visibleScene(run));
      c.step(input); verifyAppliedReward(run,input);
      if(start===undefined&&target.entered){start=g.tick;hp=g.entryHp;shots=g.player.shots;}
      if(target.activated[1]){loss=before;end='second-group';break;}
      if(g.status==='dead'){end=start===undefined?'defeat-before-entry':'defeat';break;}
      if(start===undefined)continue;
      loss=g.live.damageTaken;
      if(run.windows.some(w=>w.index===config.target)){end='room-closed';break;}
      if(g.tick-start>=config.probeTicks){end='window';break;}

    }
    const room=readDecisionTrace(g).rooms.find(r=>r.room===config.target);
    const births=activeBirths(room);
    const closed=run.windows.find(w=>w.index===config.target);
    const damage=start===undefined?null:end==='second-group'?loss:closed ? closed.observed*closed.entryHp : g.live.damageTaken;
    return {style,end,start,stop:g.tick,entryHp:hp,grossFirstGroupLoss:damage,
      fraction:damage===null||!hp?null:end==='defeat'?1:Math.min(1,damage/hp),shots:start===undefined?null:g.player.shots-shots,births,
      firstGroup:room?.waves[0],nextGroupStarted:target.activated[1]??false,
      planned:room?.plannedBudget,staged:room?.stagedBudget,bodyCap:room?.bodyCap,health:g.player.hp,preTerminalLoss:loss};
  }finally{c.dispose();}
}

function job(seed,weapon,schedule){
  const [oldStyle,newStyle]=schedule.split('-');
  const s=snapshot(seed,weapon,oldStyle,newStyle);
  if(s.reason!=='checkpoint')return {seed,weapon,schedule,...s};
  const {inputs,...capture}=s;
  const selected=choose(s);
  if(selected.blocked)return {seed,weapon,schedule,reason:selected.blocked,capture,inputs};
  const {arms,...comparison}=selected, deployments={};
  for(const arm of config.arms){
    if(arm==='sham'||arm==='fresh')deployments[arm]=probe(s,arms[arm].emitted,newStyle);
    else if(arms[arm].activatedPlan===arms.fresh.activatedPlan)deployments[arm]=deployments.fresh;
    else deployments[arm]=probe(s,arms[arm].emitted,newStyle);
  }
  assert.equal(hash(deployments.fresh),hash(deployments.sham),'Sham native replay differs');
  const old=p.weightsFor(mix(s.fresh,s.old),s.build),fresh=p.weightsFor(s.fresh,s.build);
  const last=s.fights[config.checkpointAfterChunk],prior=s.fights[config.switchAfterChunk];
  const towardClose=newStyle==='close'?1:-1;
  const realized=last?.triggers>=5&&prior?.triggers>=5&&towardClose*(prior.meanRange-last.meanRange)>=12;
  const cross={};
  const deployedDiff=hash(deployments.fresh.births)!==hash(deployments.delayed.births);
  if(oldStyle!==newStyle&&realized&&deployedDiff&&deployments.fresh.staged===deployments.delayed.staged){
    cross.freshOld=probe(s,arms.fresh.emitted,oldStyle);
    cross.delayedOld=probe(s,arms.delayed.emitted,oldStyle);
  }
  return {seed,weapon,schedule,reason:'checkpoint',capture,inputs,comparison,arms,deployments,cross,
    separation:oldStyle===newStyle ? null : realized&&
      (fresh[newStyle]-fresh[oldStyle])>(old[newStyle]-old[oldStyle])};
}
function validateLock(){
  assert.deepEqual(JSON.parse(readFileSync(root+'/lock.json','utf8')),lock);
}
const [command,selection]=process.argv.slice(2);
if(command==='inspect'){
  console.log(JSON.stringify({attempts:lock.attempts,sources:files.length,arms:config.arms}));
}else if(command==='lock'){
  mkdirSync(root,{recursive:true});
  save(root+'/lock.json',lock);
}else if(command==='one'){
  validateLock();
  const [seedText,weapon,...styles]=selection.split('-'),seed=Number(seedText),schedule=styles.join('-');
  assert.ok(seeds.includes(seed)&&config.weapons.includes(weapon)&&config.schedules.includes(schedule));
  const row=job(seed,weapon,schedule);
  writeFileSync(root+'/'+selection+'.json.gz',gzipSync(JSON.stringify(row)),{flag:'wx'});
  console.log(JSON.stringify({seed,weapon,schedule,reason:row.reason,separation:row.separation,
    rows:Object.fromEntries(Object.entries(row.deployments??{}).map(([name,value])=>[name,{
      end:value.end,births:value.births.length,staged:value.staged,loss:value.fraction
    }]))}));
}else{
  throw Error('Use lock or one <seed-weapon-oldstyle-newstyle>');
}
