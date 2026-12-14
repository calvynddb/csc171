import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCounter} from '../scripts/active-counter.mjs';
import {compareActive,installSelector,jobFor,optionsFor,runOutcome,scoreReserve,totals} from '../scripts/active-counter-benchmark.mjs';
import {assess} from '../scripts/counter-review.mjs';
import {inspectExecution,physicalTrace} from '../scripts/counter-observer-check.mjs';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {createStrip,stepStrip} from '../src/crawler/strip.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {shieldPilotHooks} from '../src/crawler/shieldPilotHooks.ts';

const job=jobFor(1001,'echo','close-stay');
test('physical review tracks unassigned actors and first projectile positions without changing state',()=>{
  const g={tick:1,player:{x:100,y:50},walls:[],zones:[],enemies:[{kind:'caster',x:5,y:10,hp:5,id:2,phase:'active'}],
    projectiles:[{owner:'enemy',id:9,x:5,y:10,vx:7,vy:0}]};
  const before=structuredClone(g),log=physicalTrace();
  log.frame(g);
  assert.deepEqual(g,before);
  g.tick++;g.projectiles[0].x+=7;log.frame(g);
  assert.deepEqual(log.data.shots[9],[1,5,10,7,0]);
  assert.equal(log.data.actors[2].points.length,2);
  assert.deepEqual(log.data.actors[2].points[0],[1,5,10,5,'active',100,50,true]);
});
function request(){
  return {room:1,wave:1,tick:5,player:{x:0,y:0},detection:{signals:{close:1}},maxBodies:3,
    start:['harrier','caster'].map(kind=>({kind,affix:null})),
    place(ss,r,fits){
      const pads=ss.map((_,i)=>({x:i===r.lead?-200:200,y:0}));
      if(fits(pads))return pads;
    }};
}
test('random family draw ignores cues, bot policy, multiplicity and the simulation clock',()=>{
  const req=request(),a=chooseCounter(req,'aware',job);
  assert.equal(a.selected.family,'bait');
  assert.deepEqual(a.audit.feasible,{bait:2,crossfire:1});
  req.detection.signals={sustain:1};
  assert.equal(chooseCounter(req,'aware',job).selected.family,'crossfire');
  req.detection={get signals(){throw Error('blind selector read cues');}};
  const b=chooseCounter(req,'random',job);
  assert.equal(b.selected.family,'crossfire');
  assert.equal(b.selected.score,0);
  assert.equal(b.audit.evaluations,a.audit.evaluations);
  assert.equal(squadBudget(b.selected.spawns),a.audit.cost);
  assert.deepEqual(b.audit.legal,a.audit.legal);
  const changed=chooseCounter({...req,tick:450},'random',{...job,style:'sustain-stay'});
  assert.deepEqual(b.selected,changed.selected);
  const draws=new Set(Array.from({length:24},(_,i)=>chooseCounter(req,'random',{...job,seed:1001+i}).selected.family));
  assert.equal(draws.size,2);
});
test('both arms attempt a legal family even with weak signals, never bypass vetoes or limits',()=>{
  const req=request();
  req.detection.signals={close:.23};
  assert.deepEqual(chooseCounter(req,'aware',job).selected,chooseCounter(req,'random',job).selected);
  for(const arm of ['random','aware']){
    assert.equal(chooseCounter({...req,maxBodies:2},arm,job).selected.family,'crossfire');
    assert.equal(chooseCounter({...req,maxBodies:1},arm,job).audit.gate,'no-option');
    assert.equal(chooseCounter({...req,place:()=>undefined},arm,job).selected,undefined);
    const veto=chooseCounter({...req,detection:{pressure:{high:true}},place:()=>assert.fail()},arm,job);
    assert.equal(veto.audit.gate,'pressure');
    assert.equal(veto.selected,undefined);
  }
});
test('only development jobs, balanced order, same active settings and no second squad planner',()=>{
  const orders=Array.from({length:24},(_,i)=>jobFor(1001+i,'fan','sustain-stay').order.join());
  assert.deepEqual(Object.values(Object.groupBy(orders,x=>x)).map(r=>r.length),[4,4,4,4,4,4]);
  assert.throws(()=>jobFor(1025,'echo','close-stay'));
  assert.throws(()=>jobFor(1001,'echo','switch'));
  assert.deepEqual(optionsFor(job,'aware'),optionsFor(job,'random'));
  assert.equal(optionsFor(job,'random').tacticalSquads,undefined);
});
test('reject changes to active costs and paired builds while retaining one-sided checkpoints',()=>{
  const a={summary:{initial:1,startBuild:{},rooms:[{room:1,planned:12,choice:{cost:4}}],
    rewardLedger:{entries:[{milestone:1,picks:[1]}],fights:[]}}},b=structuredClone(a);
  b.summary.rewardLedger.entries=[];
  assert.deepEqual(compareActive(a,b).rewards.firstOnly,[1]);
  b.summary.rooms[0].choice.cost++;
  assert.throws(()=>compareActive(a,b));
  b.summary.rooms[0].choice.cost--;
  b.summary.rewardLedger.entries=[{milestone:1,picks:[2]}];
  assert.throws(()=>compareActive(a,b));
});

function scripted(bait){
  const player={x:0,y:0},kinds=[bait?'barbel':'harrier','caster'],last=bait?96:155;
  const births=kinds.map((kind,i)=>({kind,enemyId:i+1,tick:1,player,x:i?41:-41,y:0}));
  const attacks=[5,last].map((releaseTick,i)=>({attackId:11+i,enemyId:i+1,warningTick:i?6:4,
    releaseTick,projectileIds:[21+i],recoveryTick:releaseTick+1,closedTick:releaseTick+5}));
  const actions=attacks.map((s,i)=>({actorId:i+1,execution:{windupTick:s.warningTick,releaseTick:s.releaseTick,
    ...(i?(bait?{waitForId:1}:{}):{squad:bait?'feint':'reangle',startedTick:2,reachedTick:3})}}));
  const record={binding:{tick:1,status:'bound',source:'selected'},admitAfterTick:1,squad:{actions},
    spawned:births.map(b=>({...b,actorId:b.enemyId}))};
  const frame=x=>({at:{x,y:0},player,los:true,shots:[{id:x<0?21:22,vx:x<0?1:-1,vy:0}]});
  const frames={1:{2:frame(-41),3:frame(-53),5:frame(-53)},2:{[last]:frame(41)}};
  return {record,wave:{births,attacks},frames};
}
const check=({record,wave,frames})=>inspectExecution(record,wave,frames);
test('count actual releases at inclusive distance and time limits, including incidental pairs',()=>{
  for(const bait of [true,false]){
    const f=scripted(bait),target=bait?'bait':'crossfire';
    assert.equal(check(f),target);
    f.record.binding.source='incidental';
    f.record.incidental=f.record.squad;
    delete f.record.squad;
    const evidence=Array.from({length:45},()=>({range:bait?50:150,shot:true,aim:{x:1,y:0}}));
    assert.equal(scoreReserve(f.record,f.wave,f.frames,evidence,target).fitExecution,true);
    assert.equal(scoreReserve(f.record,f.wave,f.frames,[],target).fitExecution,false);
    const last=f.wave.attacks[1].releaseTick;
    f.frames[2][last+1]=f.frames[2][last];
    f.wave.attacks[1].releaseTick++;
    f.record.incidental.actions[1].execution.releaseTick++;
    assert.equal(check(f),'none');
  }
});
test('two releases alone cannot earn credit',()=>{
  for(const change of [f=>f.frames[1][3].at.x++,f=>f.frames[2][155].los=false,
    f=>f.frames[1][5].shots[0].vx=-1,f=>f.frames[2][155].shots[0].id=99,
    f=>f.wave.births[0].x++,f=>delete f.record.squad.actions[1].execution.releaseTick]){
    const f=scripted(false);change(f);assert.equal(check(f),'none');
  }
  const f=scripted(true);f.wave.attacks[0].closedTick=6;
  assert.equal(check(f),'none');
});
test('missing traces and secondary births never count as verified, unresolved outcomes stay distinct',()=>{
  for(const change of [f=>delete f.frames[1][5],f=>f.wave.births[0].parentId=98,
    f=>f.wave.attacks.pop(),f=>f.wave.omittedAttacks=1]){
    const f=scripted(true);change(f);
    const row=scoreReserve(f.record,f.wave,f.frames,Array(45).fill({range:50}),'bait');
    assert.equal(row.fitExecution,null);
    assert.equal(runOutcome([row],'defeat'),null);
    assert.equal(runOutcome([row,{fitExecution:true}],'defeat'),1);
  }
  assert.equal(runOutcome([],'defeat'),0);
  assert.equal(runOutcome([],'technical'),null);
});
test('synthetic court uses the selected squad and real warning, admission and birth records',()=>{
  for(const arm of ['aware','random']){
    const j=jobFor(1004,'reed','close-stay'),decisions=[];
    const a={x:555,y:224},b={x:165,y:224},opening={kind:'mudskipper',affix:null,x:670,y:100};
    const roster=[{...a,kind:'harrier',affix:null},{...b,kind:'caster',affix:null}];
    const plan={shell:'court',cover:0,walls:[],budget:squadBudget([opening,...roster]),
      target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
      waves:[{trigger:'entry',at:0,spawns:[opening],altPads:[]},{trigger:'time',at:7.5,spawns:roster,altPads:[a,b]}]};
    const run=createStrip(j.seed,[{index:0,key:'controlled',plan}],optionsFor(j,arm));
    const g=run.game;
    Object.assign(g.player,{x:365,y:224});
    installSelector(run,arm,j,decisions);
    try{
      g.enemies[0].hp=0;
      for(let i=0;i<395;i++)stepStrip(run,{moveX:0,moveY:0});
      const w=readDecisionTrace(g).rooms[0].waves[1];
      assert.equal(decisions.length,1);
      assert.ok(decisions[0].choice);
      assert.equal(decisions[0].choice,w.decision.family);
      assert.equal(decisions[0].tick,w.decision.tick);
      assert.equal(decisions[0].cost,w.decision.selectedCost);
      assert.ok(w.decision.admittedTick>w.decision.announceTick);
      assert.ok(w.births.length>=2);
    }finally{shieldPilotHooks.delete(g);}
  }
});
test('two-option targeting excludes forced choices and counts releases separately from verified events',()=>{
  const row={status:'decision',target:'bait',fit:{bait:true},choice:{gate:'two-options',blind:'crossfire',usedSignal:true},
    selected:'bait',binding:'bound',admission:9,bothReleased:true,spent:6,event:{family:'bait',status:'verified'},fitExecution:true};
  const x=totals([row,{...row,choice:{gate:'one-option'},event:{family:'bait',status:'no-retreat'},fitExecution:false},
    {...row,choice:{gate:'pressure'},selected:undefined,admission:undefined,binding:'pressure',
      event:{status:'pressure'},bothReleased:false,fitExecution:false},{status:'no-decision',spent:3}]);
  assert.deepEqual(x.twoOptionFit,{states:1,selectedMatches:1,blindMatches:0,usedSignal:1});
  assert.deepEqual([x.rooms,x.decisions,x.attempts,x.bothReleased,x.matchingExecutions,x.spent],[4,3,2,2,1,21]);
});
test('independent review scores by ID, rejects blanks and duplicates, and leaves undefined rates null',()=>{
  const key={cases:['bait','none','crossfire','none'].map((detector,id)=>({id,detector}))};
  const a=['bait','bait','uncertain','none'].map((label,id)=>({id,label}));
  const b=structuredClone(a);b[1].label='none';
  const result=assess(key,a,b.reverse(),a);
  assert.equal(result.agreement,.75);
  assert.deepEqual(result.disagreements,[1]);
  assert.equal(result.uncertain,1);
  assert.deepEqual(result.bait,{tp:1,fp:0,fn:1,tn:1,precision:1,recall:.5});
  assert.equal(result.crossfire.precision,null);
  assert.equal(result.crossfire.recall,null);
  assert.throws(()=>assess(key,a,[...b.slice(1),b[1]]));
  assert.throws(()=>assess(key,a,[...a.slice(0,3),{id:3,label:''}]));
});
