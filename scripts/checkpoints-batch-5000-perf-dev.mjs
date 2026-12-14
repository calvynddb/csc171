
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
const G='globalThis[Symbol.for("btb.local.history")]', flag=Symbol.for('btb.local.history'); let F=4, S=1;
const edits={
 'strip.ts':[['    const before=game.roomState.budgetBias;', '    const before=game.roomState.budgetBias;\n    '+G+'?.fold(game,plan,chunk,run);']],
 'stripPlanning.ts':[['const raw = request(index,run), req=paired ? pairedRequest(raw) : raw;', 'const original=request(index,run), raw='+G+'?.request(original,run) ?? original, req=paired ? pairedRequest(raw) : raw;'],
 ['shapeStripCommit(index,saved.reply?.plan ?? plan(saved.req),saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner)', 'shapeStripCommit(index,saved.reply?.plan ?? ('+G+'?.mode(index)===\"rule\" ? planRules(saved.req) : '+G+'?.mode(index)===\"depth\" ? planResearchDepth(researchDepthRequest(saved.req)) : plan(saved.req)),'+G+'?.mode(index)===\"depth\"?researchDepthRequest(saved.req):saved.req,gated,side,search && !makeWorker,options.roomier,!!options.devTripletPlanner)'],
 ['        commitChunk(run,commit);','        '+G+'?.commit(commit);\n        commitChunk(run,commit);']],
 'planner.ts':[
 ['export function budgetFor(req:PlanRequest,slot:0|1|2):number {', 'export function budgetFor(req:PlanRequest,slot:0|1|2):number { const relief='+G+'?.budget(req,slot); if(relief!==undefined)return relief;'],
 ['const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);','const result='+G+'?.variant(req,initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals,hillClimb,counterWeights(req),counters) ?? hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);'],
 ['  parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?', '  '+G+'?.seed(req) ?? parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?']]
};
registerHooks({load(url,ctx,next){const r=next(url,ctx), key=url.split('/').at(-1);if(!url.includes('/src/crawler/')||!edits[key])return r;let src=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8');for(const [a,b] of edits[key]){assert.ok(src.includes(a),key+' hook');src=src.replace(a,b);}return {...r,source:src};}});
const [trial,planning,planner,sim,strip,pacing,difficulty,policy,trace,content]=await Promise.all([
'import placeholder'.replace('import placeholder','../src/crawler/descentTrial.ts'),'../src/crawler/stripPlanning.ts','../src/crawler/planner.ts','../src/crawler/simulation.ts','../src/crawler/strip.ts','../src/crawler/pressurePacing.ts','../src/crawler/difficulty.ts','./three-weapon-upgraded-policy.mjs','../src/crawler/decisionTrace.ts','../src/crawler/content.ts'].map(x=>import(x)));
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
  const allowed=[...new Set(wanted.flatMap(x=>team[x]))];
  const cache=new WeakMap();
  function staged(r){
   if(cache.has(r))return cache.get(r);
   const kinds=new Set(r.waves.flatMap(w=>w.spawns.map(x=>x.kind)));
   const maybe=wanted.filter(k=>k==='screen'?kinds.has('warden'):k==='crossfire'?kinds.has('harrier')&&(kinds.has('caster')||kinds.has('lamprey')):kinds.has('barbel')&&team.bait.slice(1).some(x=>kinds.has(x)));
   let screen=false, ready=[];
   if(maybe.length){
     const s=stageStripWaves(r,req.build,depth), head=openKinds(s);
     screen=wantShield&&head.some(z=>z.kind==='warden'&&z.intent!=='close');
     if(maybe.some(k=>k!=='screen'))ready=formationRead({...s,waves:s.waves.slice(0,1)},T,!!req.reservePriority).ready.filter(k=>wanted.includes(k));
   }
   const result={screen,ready};cache.set(r,result);return result;
  }
  let calls=0,guided=0;
  const evaluate=s=>{
    const e=ev(s);if(e==null)return null;
    const r=staged(s.rooms[slot]);
    return e+(wantShield&&!r.screen?.32:0)+wanted.filter(x=>x!=='screen'&&!r.ready.includes(x)).length*.16;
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

export function runCase(id,arm){const seed=pickSeed(id), weapon=pickWeapon(id); F=pickFocus(id); S=F-3;
let originalStruggleBudget;
{
 const rows=[];
 for(const [history,mult] of [['strong',.40+.20*rand(id,1000)],['normal',.95+.10*rand(id,2000)],['struggling',1.45+.25*rand(id,3000)]]){
  let seen,limit,limitFallback,referenceCap,sourceTarget;let c,bias,fit,skill,observed,rawHash,plan,entry,result,sharedSeed,prior,ticks,chosen,foldHeld;
  try{
   const updated=variant();
   globalThis[flag]={
    budget:(req,slot)=>req.revision===F&&slot===F%3?limit:undefined,
    variant:(...args)=>{
      if(args[0].revision!==F)return;
      const [req,init,ev,propose,seed,cap,climb]=args;
      seen={weights:args[7],tactics:args[8]};
      if(limit!==undefined){
        if(init.rooms[F%3].budget>limit){limitFallback=true;return;}
        return climb(init,s=>s.rooms[F%3].budget<=limit?ev(s):null,propose,seed,cap);
      }
      return updated.search(...args);
    },
    mode:index=>index===F?arm:undefined,
    fold(g,p,chunk,run){if(chunk.index!==S||chunk.landmark)return;
      sourceTarget=p.target; observed=sourceTarget*mult; foldHeld=!!chunk.dominanceBoost;
      const copy={...g,player:structuredClone(g.player),roomState:structuredClone(g.roomState),profile:structuredClone(g.profile),live:structuredClone(g.live)};
      const base=p.features.reduce((s,x,i)=>s+x*difficulty.STRIP_SETTINGS.predictor[i],0);
      sim.foldOutcome(copy,p,observed,base,true,difficulty.stripFightDepth(S),foldHeld);
      bias=pacing.pacedBias(g.roomState.budgetBias,copy.roomState.budgetBias,!!run.pacing?.[S]?.clear?.high);
      ({fit,skill}=copy.profile);
    },
    request(req,run){if(req.revision!==F)return;
      rawHash=hash([req,run.game.player,run.windows.map(x=>[x.index,x.observed,x.died]),run.game.tick]); prior=run.windows.at(-1)?.index;
      sharedSeed=undefined; sharedSeed=(planner.planningSeed(req,planner.requestKey(req))^mix(id+15000))>>>0;
      if(arm==='depth'||observed===undefined)return;
      const input={...req,budgetBias:bias,profile:{...req.profile,fit,skill}};
      if(arm!=='relief'||foldHeld||!(sourceTarget>0)||observed<1.35*sourceTarget)return input;
      originalStruggleBudget=planner.planStretch(input).rooms[F%3].budget;
      if(!(originalStruggleBudget>6))return input;
      referenceCap=planner.budgetFor(input,F%3);
      limit=Math.max(6,Math.min(originalStruggleBudget-1,Math.floor(referenceCap*.72)));
      return {...input,noCounters:true,counterEvidence:undefined,reservePriority:undefined};
    },
    seed(req){return req.revision===F?sharedSeed:undefined;},
    commit(x){if(x.index===F&&!x.landmark){chosen=x.plan.budget;plan=hash(x.plan.waves);}}
   };
   const rewards={ordinaryLimit:8};
   c=planning.createStripController(seed,undefined,undefined,{...trial.trialOptions('adaptive',rewards,seed,10),weapon});
   const {run}=c,g=run.game,drive=policy.upgradedBot(weapon,pickStyle(id));
   for(let i=0;i<45000&&!run.finished&&g.status!=='dead'&&g.tick<43200;i++){
     const {input}=drive(run,policy.visibleScene(run)); c.step(input); policy.verifyAppliedReward(run,input);
     const w=run.windows.find(x=>x.index===F);
     const chunk=strip.chunkAt(run,F);
     if(chunk?.entered&&!entry) entry={key:hash([g.entryHp,g.player.build]),y:g.player.y,x:g.player.x,tick:g.tick};
     if(w){result={loss:w.observed,dead:w.died,ticks:w.ticks,end:w.died?'defeat':'clear'};break;}
     if(entry&&run.windowsClosed===F&&(g.live.ticks>=1200||g.status==='dead')){
       result={loss:g.live.damageTaken/Math.max(1,g.entryHp),dead:g.status==='dead',ticks:g.live.ticks,end:g.status==='dead'?'defeat':'20s'};break;
     }
   }
   const room=trace.readDecisionTrace(g).rooms.find(x=>x.room===F);
   rows.push({history,prior,rawHash,observed,bias,fit,skill,foldHeld,plan,chosen,entry,result,formation:updated.decisions,seen,limit,limitFallback,referenceCap,sourceTarget,spent:room?.waves.reduce((s,w)=>s+w.actualCost,0),end:g.status});
  }catch(e){rows.push({history,error:String(e.stack??e)});}finally{c?.dispose();delete globalThis[flag];}
 }
 return {suite:'performance',id,seed,focus:F,style:pickStyle(id),weapon,arm,rows:rows.map(({history,rawHash,entry,result,spent,observed,chosen,foldHeld,limit,limitFallback,error,end})=>({history,rawHash,entry,result,spent,observed,chosen,foldHeld,limit,limitFallback,error,end}))};
}
}

