
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const K=Symbol.for('btb.local.formation-main'),G='globalThis[Symbol.for("btb.local.formation-main")]';
registerHooks({load(url,ctx,next){
 const r=next(url,ctx);
 if(!url.includes('/src/crawler/')||!['planner.ts','stripPlanning.ts'].includes(url.split('/').at(-1)))return r;
 let s=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8');
 if(url.endsWith('/stripPlanning.ts')){const a='const raw = request(index,run), req=paired ? pairedRequest(raw) : raw;';assert.ok(s.includes(a));return {...r,source:s.replace(a,'const original=request(index,run), raw='+G+'?.request(original,run) ?? original, req=paired ? pairedRequest(raw) : raw;')};}
 if(!url.endsWith('/planner.ts'))return r;
 let patched=s;
 const budget='export function budgetFor(req:PlanRequest,slot:0|1|2):number {';
 patched=patched.replace(budget,budget+' const limit='+G+'?.budget(req,slot);if(limit!==undefined)return limit;');
 const seedPos='  parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?';
 patched=patched.replace(seedPos,'  '+G+'?.mixSeed(req) ?? parseInt(req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ?');
 const a='const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);';
 assert.equal(s.split(a).length,2);
 return {...r,source:patched.replace(a,'const result='+G+'?.search(req,initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals,hillClimb,counterWeights(req),counters) ?? hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);')};
}});
const [trialM,planningM,plannerM,policyM,traceM,rewardsM,contentM,difficultyM]=await Promise.all([
'../src/crawler/descentTrial.ts','../src/crawler/stripPlanning.ts','../src/crawler/planner.ts','./three-weapon-upgraded-policy.mjs','../src/crawler/decisionTrace.ts','../src/crawler/pairedRewards.ts','../src/crawler/content.ts','../src/crawler/difficulty.ts'].map(x=>import(x)));
const {trialOptions}=trialM,{createStripController}=planningM,{planRules}=plannerM,
{upgradedBot,visibleScene,verifyAppliedReward}=policyM,{readDecisionTrace}=traceM,{pairedRewardLedger}=rewardsM;
const cost=s=>contentM.ENEMIES[s.kind].cost+(s.affix?contentM.AFFIXES[s.affix].cost:0);
const {stageStripWaves,formationRead,stampRoom}=plannerM,{stripFightDepth}=difficultyM;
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
    for(const k of allowed)if(old.kind!==k&&cost(old)===contentM.ENEMIES[k].cost)choices.push([a,-1,-1,k]);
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

function mix(n){n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return (n^(n>>>16))>>>0;}
function reliefVariant(id,arm){
 const base=arm==='updated'?variant():null, seedMap=new Map(), caps=new Map(), used=new Set(), relief=[];
 return {
  relief,decisions:base?.decisions,
  mixSeed(req){return seedMap.get(req.revision);},
  budget(req,slot){return req.revision%3===slot?caps.get(req.revision):undefined;},
  request(req,run){
   if(req.revision>=3&&!seedMap.has(req.revision)){
    const native=plannerM.planningSeed(req,plannerM.requestKey(req));
    seedMap.set(req.revision,(native^mix(id+27011))>>>0);
   }
   if(!base||!req.executionPlan||stripFightDepth(req.revision)<4)return;
   const window=run.windows.findLast(w=>!w.landmark&&!w.died);
   if(!window||!Number.isFinite(window.observed)||!(window.target>0)||window.observed<1.35*window.target||used.has(window.index))return;
   const earlier=run.chunks.find(r=>r.index===window.index);
   if(!earlier||earlier.dominanceBoost)return;
   used.add(window.index);
   const slot=req.revision%3, original=plannerM.planStretch(req).rooms[slot].budget;
   if(original<=6)return;
   const native=plannerM.budgetFor(req,slot), cap=Math.max(6,Math.min(original-1,Math.floor(native*.72)));
   caps.set(req.revision,cap);relief.push({index:req.revision,source:window.index,original,cap,ratio:window.observed/window.target});
   return {...req,noCounters:true,counterEvidence:undefined,reservePriority:undefined};
  },
  search(req,init,ev,prop,s,limit,climb,W,T){
   const cap=caps.get(req.revision), slot=req.revision%3;
   if(cap!==undefined&&init.rooms[slot].budget<=cap)return climb(init,x=>x.rooms[slot].budget<=cap?ev(x):null,prop,s,limit);
   return base?.search(req,init,ev,prop,s,limit,climb,W,T);
  }
 };
}
export function runDescent(id,arm){
 const seed=1001+id%24, weapon=['reed','fan','echo'][Math.floor(id/24)%3], style=Math.floor(id/72)%2?'close-stay':'sustain-stay';
 assert.ok(id>=0&&id<5000&&['updated','rule','depth'].includes(arm));
 let c;
 try{
  const exp=reliefVariant(id,arm);globalThis[K]=exp;
  const rewards={ordinaryLimit:8};
  c=createStripController(seed,undefined,arm==='rule'?planRules:undefined,{...trialOptions(arm==='depth'?'depth':'adaptive',rewards,seed,10),weapon});
  const {run}=c,g=run.game,drive=upgradedBot(weapon,style),start=JSON.stringify([g.player.hp,g.player.build,g.player.x,g.player.y]);
  let steps=0;
  while(!run.finished&&g.status!=='dead'&&g.tick<43200&&steps<45000){
   const {input}=drive(run,visibleScene(run));c.step(input);verifyAppliedReward(run,input);steps++;
  }
  const clears=run.pairedRewards.ordinaryClears,end=g.status==='dead'?'defeat':clears===8?'cap':g.tick>=43200?'time':'technical';
  const hist=new Map(run.windows.filter(x=>!x.landmark).map(x=>[x.index,x]));
  const rooms=readDecisionTrace(g).rooms.filter(r=>r.enteredTick!=null).map(r=>{const w=hist.get(r.room);const op=r.waves[0];return {idx:r.room,spent:r.waves.reduce((s,z)=>s+z.actualCost,0),opening:op?.actualCost,roster:(op?.births??[]).filter(z=>z.parentId===undefined).map(z=>z.kind).sort(),loss:w?.observed,target:w?.target,defeat:w?.died,cleared:r.completeTick!=null};});
  const picks=pairedRewardLedger(run.pairedRewards,rewards).entries.filter(x=>x.appliedTick!==undefined).reduce((s,x)=>s+x.picks.length,0);
  return {id,seed,weapon,style,arm,clears,end,steps,shots:g.player.shots,picks,start,rooms,relief:exp.relief,formation:exp.decisions};
 }catch(e){return {id,seed,weapon,style,arm,end:'technical',error:String(e.stack??e)};}
 finally{c?.dispose();delete globalThis[K];}
}

