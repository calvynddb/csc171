
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
const key=Symbol.for('btb.local.shield'), G='globalThis[Symbol.for("btb.local.shield")]';let focus=4;
const edits={
 'stripPlanning.ts':[
 ['const layout = search || liveTheme ? generateStripLayout(layoutInput,planningSeed(req,result.key)^index,req.build,search) : fixed;', 'const nativeLayout = search || liveTheme ? generateStripLayout(layoutInput,planningSeed(req,result.key)^index,req.build,search) : fixed; const layout='+G+'?.terrain(nativeLayout,index) ?? nativeLayout;'],
 ['const raw = request(index,run), req=paired ? pairedRequest(raw) : raw;', 'const original=request(index,run), raw='+G+'?.request(original,run) ?? original, req=paired ? pairedRequest(raw) : raw;'],
 ['shapeStripCommit(index,saved.reply?.plan ?? plan(saved.req),saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner)', 'shapeStripCommit(index,saved.reply?.plan ?? ('+G+'?.mode(index)==="rule" ? planRules(saved.req) : '+G+'?.mode(index)==="depth" ? planResearchDepth(researchDepthRequest(saved.req)) : plan(saved.req)),saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner)'],
 ['        commitChunk(run,commit);','        '+G+'?.stage(commit);\n        commitChunk(run,commit);']],
 'planner.ts':[
 ['const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);','const result='+G+'?.variant(req,initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals,hillClimb,counterWeights(req),counters) ?? hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);'],
 ['  parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?', '  '+G+'?.seed(req) ?? parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?'],
 ['return req.experiment ? markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan));', G+'?.pick(req,plan); return req.experiment ? markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan));',true]],
 'enemies.ts':[["  const intercept=shieldIntercept(game,enemy);\n  if (intercept && distance(enemy,intercept)>32)","  const intercept=shieldIntercept(game,enemy);\n  if(intercept)"+G+"?.intercept(game,enemy,intercept,distance(enemy,intercept));\n  if (intercept && distance(enemy,intercept)>32)"]],
 'strip.ts':[['    const enemy = spawnEnemy(game,spawn,position,home);','    const enemy = spawnEnemy(game,spawn,position,home);\n    '+G+'?.birth(game,enemy,index);']],
 'combat.ts':[
 ["if(result==='block'&&'kind' in target&&target.kind==='warden')plantOnBlock(game,target,shot);","if(result==='block'&&'kind' in target&&target.kind==='warden'){"+G+"?.block(game,target,shot);plantOnBlock(game,target,shot);}"]]
};
registerHooks({load(url,ctx,next){const r=next(url,ctx), name=url.split('/').at(-1);if(!url.includes('/src/crawler/')||!edits[name])return r;let s=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8');s=s.replaceAll('\r','');for(const [a,b,many] of edits[name]){assert.ok(s.includes(a),name+' hook');s=many?s.replaceAll(a,b):s.replace(a,b);}return {...r,source:s};}});
const [trial,planning,planner,policy,trace,strip,content,difficulty]=await Promise.all([
'../src/crawler/descentTrial.ts','../src/crawler/stripPlanning.ts','../src/crawler/planner.ts','./three-weapon-upgraded-policy.mjs','../src/crawler/decisionTrace.ts','../src/crawler/strip.ts','../src/crawler/content.ts','../src/crawler/difficulty.ts'].map(x=>import(x)));
const cost=s=>content.ENEMIES[s.kind].cost+(s.affix?content.AFFIXES[s.affix].cost:0);
const {stageStripWaves,formationRead,stampRoom}=planner,{stripFightDepth}=difficulty;
const team={bait:['barbel','harrier','caster','diver','snapjaw'],crossfire:['harrier','caster','lamprey'],screen:['warden','caster','harrier']};
function variant(){
 const decisions=[];
 return {decisions,search(req,initial,ev,propose,seed,limit,climb,W,T){
  const idx=req.revision, slot=idx%3, depth=stripFightDepth(idx);
  if(!req.liveStrip||req.experiment||req.noCounters||!req.executionPlan||depth<4)return;
  const openKinds=r=>r.waves[0]?.spawns??[];
  const wantShield=W.sustain>=.45&&T.includes('sustain');
  const wanted=[...(wantShield?['screen']:[]),...(W.close>=.45&&T.includes('close')?['bait']:[]),
     ...((W.strafe>=.4&&T.includes('strafe')||wantShield&&req.reservePriority)?['crossfire']:[])];
  if(!wanted.length)return;
  const allowed=wantShield?['warden','caster']:[...new Set(wanted.flatMap(x=>team[x]))];
  const cache=new WeakMap();
  function staged(r){
   if(cache.has(r))return cache.get(r);
   const kinds=new Set(r.waves.flatMap(w=>w.spawns.map(x=>x.kind)));
   const maybe=wanted.filter(k=>k==='screen'?kinds.has('warden'):k==='crossfire'?kinds.has('harrier')&&(kinds.has('caster')||kinds.has('lamprey')):kinds.has('barbel')&&team.bait.slice(1).some(x=>kinds.has(x)));
   let screen=false, ready=[];
   if(maybe.length){
     const s=stageStripWaves(r,req.build,depth), head=openKinds(s);
     screen=wantShield&&head.some(z=>z.kind==='warden'&&z.intent!=='close');
     ready=formationRead({...s,waves:s.waves.slice(0,1)},T,!!req.reservePriority).ready.filter(k=>wanted.includes(k));
   }
   const result={screen,ready};cache.set(r,result);return result;
  }
  let calls=0,guided=0;
  const evaluate=s=>{
    const e=ev(s);if(e==null)return null;
    const r=staged(s.rooms[slot]);
    return e+(wantShield&&!r.ready.includes('screen') ? (r.screen?.42:.55) : 0)+wanted.filter(x=>x!=='screen'&&!r.ready.includes(x)).length*.16;
  };
  function mutate(cur,rng){
   if(++calls%8!==0)return propose(cur,rng);
   const r=cur.rooms[slot], front=openKinds(r), choices=[];
   for(let a=0;a<front.length;a++){
    const old=front[a];
    for(let w=1;w<r.waves.length;w++)for(let b=0;b<r.waves[w].spawns.length;b++){
     const other=r.waves[w].spawns[b];
     if(allowed.includes(other.kind)&&old.kind!==other.kind&&cost(old)===cost(other))choices.push([a,w,b,other.kind]);
    }
    for(const k of allowed)if(old.kind!==k&&cost(old)===content.ENEMIES[k].cost)choices.push([a,-1,-1,k]);
   }
   if(!choices.length)return propose(cur,rng);
   const [a,w,b,k]=choices[Math.floor(rng()*choices.length)], old=front[a];
   const cp={...r,waves:r.waves.map(v=>({...v,spawns:v.spawns.map(s=>({...s}))}))};
   const other=w<0?{...old,kind:k,affix:null,intent:k==='warden'?'sustain':undefined}:r.waves[w].spawns[b];
   cp.waves[0].spawns[a]={...other,x:old.x,y:old.y,approach:undefined};
   if(w>=0)cp.waves[w].spawns[b]={...old,x:other.x,y:other.y,approach:undefined};
   const rooms=[...cur.rooms];rooms[slot]=stampRoom(cp,req);guided++;return {...cur,rooms};
  }
  const result=climb(initial,evaluate,mutate,seed,limit);
  decisions.push({idx,wanted,...staged(result.best.rooms[slot]),guided});
  return result;
 }};
}
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,14);

const pickSeed=id=>1001+id%24,pickWeapon=id=>['reed','fan','echo'][Math.floor(id/24)%3],
pickStyle=id=>Math.floor(id/72)%2?'close-stay':'sustain-stay',pickFocus=id=>Math.floor(id/144)%2?7:4;
function mix(n){n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0;}
const rand=(id,salt)=>mix(id+salt)/4294967296;

const opening=x=>x.waves[0]?.spawns??[], wardens=x=>opening(x).filter(z=>z.kind==='warden').length;
let lastId,commonTerrain;
export function runCase(id,mode){const seed=pickSeed(id);focus=pickFocus(id);if(lastId!==id){commonTerrain=undefined;lastId=id;}
 const rows=[];
 for(const signal of ['present','ordinary']){
  let audit,coreAll;const openingNative=new Set(),lane=new Map(),heldLane=new Map();let anyReserve=false;const window=[];let fired=0,eligible=0,openingGeometry;let c,run,before,sharedSeed,cap,core,coreKinds,coreBudget,staged,stagedBudget,entry,tactics,shot0,denom=0,fire=0,ended,blocks=[];
  try{
   const updated=variant();
   globalThis[key]={
    variant(req,init,ev,propose,seed,limit,climb,W,T){
      if(req.revision!==focus)return; const slot=focus%3,budget=init.rooms[slot].budget,score=s=>s.rooms[slot].budget===budget?ev(s):null;
      return mode==='variant'?(updated.search(req,init,score,propose,seed,limit,climb,W,T)??climb(init,score,propose,seed,limit)):undefined;
    },
    birth(g,e,index){if(e.homeChunk!==focus)return;if(index===0)openingNative.add(e.id);else anyReserve=true;},
    intercept(g,e,point,remaining){if(!run||run.windowsClosed!==focus||anyReserve||e.kind!=='warden'||!openingNative.has(e.id))return;lane.set(e.id,(lane.get(e.id)??0)+1);if(remaining<=32)heldLane.set(e.id,(heldLane.get(e.id)??0)+1);},
    terrain(value,index){if(index!==focus)return value; if(!commonTerrain)commonTerrain={shell:value.shell,cover:value.cover,walls:value.walls,traps:value.traps}; return {...value,...structuredClone(commonTerrain)};},
    request(raw,r){if(raw.revision!==focus)return;
     before=hash([raw,r.game.player,r.game.tick,r.windows,r.chunks.map(x=>[x.index,x.plan.walls])]);
     sharedSeed=undefined;
     const fixed={...raw,adaptiveBudget:false,budgetBias:0};
     sharedSeed=(planner.planningSeed(fixed,planner.requestKey(fixed))^mix(id+19000))>>>0;
     const q={...fixed,profile:{...fixed.profile,fireShare:signal==='present'?.90+.09*rand(id,4000):.50+.015*rand(id,5000)}};
     cap=planner.budgetFor(q,focus%3);tactics=planner.relevantTactics(q);
     return q;
    },
    seed:req=>req.revision===focus?sharedSeed:undefined,
    mode:index=>index===focus?mode:undefined,
    pick(req,plan){if(req.revision===focus){core=wardens(plan.rooms[focus%3]);coreKinds=opening(plan.rooms[focus%3]).map(z=>z.kind);coreAll=plan.rooms[focus%3].waves.map(w=>w.spawns.map(z=>z.kind));coreBudget=plan.rooms[focus%3].budget;}},
    stage(x){if(x.index===focus&&!x.landmark){staged=wardens(x.plan);stagedBudget=x.plan.budget;openingGeometry=hash([x.plan.walls,x.plan.traps??[],x.plan.h]);}},
    block(g,enemy,shot){if(run?.windowsClosed===focus&&enemy.homeChunk===focus&&shot.owner==='player')blocks.push([enemy.id,shot.id,g.tick,window.length>=30&&window.filter(x=>x.fire).length/window.length>=2/3&&g.player.shots-window[0].shots>=2]);}
   };
   const rewards={ordinaryLimit:8};
   c=planning.createStripController(seed,undefined,undefined,{...trial.trialOptions('adaptive',rewards,seed,10),weapon:'reed'});
   run=c.run;const g=run.game,drive=policy.upgradedBot('reed','sustain-stay');
   for(let i=0;i<45000&&!run.finished&&g.status!=='dead'&&g.tick<43200;i++){
    const {input}=drive(run,policy.visibleScene(run));const current=run.windowsClosed===focus&&strip.chunkAt(run,focus)?.entered;
    if(current){denom++;fire+=Number(!!input.fire);window.push({fire:!!input.fire,shots:g.player.shots});if(window.length>60)window.shift();eligible+=Number(window.length>=30&&window.filter(x=>x.fire).length/window.length>=2/3&&g.player.shots-window[0].shots>=2);}
    c.step(input);policy.verifyAppliedReward(run,input);
    if(!entry&&strip.chunkAt(run,focus)?.entered){entry=hash([g.entryHp,g.player.build,g.player.x,g.player.y,g.tick]);shot0=g.player.shots;}
    const w=run.windows.find(x=>x.index===focus);
    if(w||(entry&&g.live.ticks>=1200)){ended=w?(w.died?'defeat':'clear'):'20s';break;}
   }
   const w=trace.readDecisionTrace(g).rooms.find(r=>r.room===focus)?.waves[0];
   const births=(w?.births??[]).filter(x=>x.kind==='warden'&&x.parentId===undefined),ids=new Set(births.map(x=>x.enemyId));
   rows.push({signal,before,sharedSeed,cap,core,coreKinds,coreAll,coreBudget,staged,stagedBudget,entry,openingGeometry,tactics,formation:updated.decisions,eligible,assigned:[...lane.entries()].filter(([id,n])=>ids.has(id)&&n>=6).length,reachedLane:[...heldLane.entries()].filter(([id,n])=>ids.has(id)&&n>=6).length,qualified:new Set(blocks.filter(b=>ids.has(b[0])&&b[3]).map(x=>x[1])).size,ended:ended??(entry?g.status:'unreached'),openingSpend:w?.actualCost,loss:(run.windows.find(x=>x.index===focus)?.observed??g.live.damageTaken/Math.max(1,g.entryHp)),openingRoster:(w?.births??[]).filter(b=>b.parentId===undefined).map(b=>b.kind).sort(),wardensBorn:births.length,shields:new Set(blocks.filter(b=>ids.has(b[0])).map(x=>x[1])).size,shots:g.player.shots-(shot0??g.player.shots),fire,denom});
  }catch(e){rows.push({signal,error:String(e.stack??e)});}finally{c?.dispose();delete globalThis[key];}
 }
 return {suite:'tactics',id,seed,focus,arm:mode,rows:rows.map(({signal,before,entry,openingGeometry,coreBudget,openingSpend,openingRoster,wardensBorn,tactics,shields,assigned,coreAll,error,ended})=>({signal,before,entry,openingGeometry,coreBudget,openingSpend,openingRoster,wardensBorn,tactics,shields,assigned,coreAll,error,ended}))};
}

