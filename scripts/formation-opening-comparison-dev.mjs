// Development-only comparison. From the repository root, pass one seed (1012–1019).
// Example: node scripts/formation-opening-comparison-dev.mjs 1012
// Hooks are process-local; this never edits runtime sources or the locked study.

import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const K=Symbol.for('btb.local.formation-main'),G='globalThis[Symbol.for("btb.local.formation-main")]';
registerHooks({load(url,ctx,next){
 const r=next(url,ctx);
 if(!url.includes('/src/crawler/')||!url.endsWith('/planner.ts'))return r;
 let s=typeof r.source==='string'?r.source:Buffer.from(r.source).toString('utf8');
 const a='const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);';
 assert.equal(s.split(a).length,2);
 return {...r,source:s.replace(a,'const result='+G+'?.search(req,initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals,hillClimb,counterWeights(req),counters) ?? hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);')};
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
    return e+(wantShield && !r.screen ? .32 : 0)+wanted.filter(x=>x!=='screen'&&!r.ready.includes(x)).length*.16;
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
const seed=Number(process.argv[2]);
if(!Number.isInteger(seed)||seed<1012||seed>1019) throw Error('development seeds only');
for(const weapon of ['reed','fan','echo']) for(const style of ['close-stay','sustain-stay']){
 const rows=[];
 for(const arm of ['hill','variant','rule','depth']){
  try{
   const experimental=arm==='variant'?variant():null; globalThis[K]=experimental;
   const rewards={ordinaryLimit:8}, options={...trialOptions(arm==='depth'?'depth':'adaptive',rewards,seed,10),weapon};
   const c=createStripController(seed,undefined,arm==='rule'?planRules:undefined,options);
   const {run}=c,g=run.game,drive=upgradedBot(weapon,style);
   const init=JSON.stringify([g.player.hp,g.player.build,g.player.x,g.player.y]);
   let steps=0;
   while(!run.finished&&g.status!=='dead'&&g.tick<43200&&steps<45000){
    const {input}=drive(run,visibleScene(run)); c.step(input); verifyAppliedReward(run,input); steps++;
   }
   const clears=run.pairedRewards.ordinaryClears, end=g.status==='dead'?'defeat':clears===8?'cap':g.tick>=43200?'time':'technical';
   const rooms=readDecisionTrace(g).rooms.filter(r=>r.enteredTick!=null).map(r=>[r.room,r.plannedBudget,r.waves.reduce((s,w)=>s+w.actualCost,0)]);
   const loss=run.windows.filter(w=>!w.landmark).map(w=>[w.index,w.observed,w.died?1:0]);
   const picks=pairedRewardLedger(run.pairedRewards,rewards).entries.filter(e=>e.appliedTick!==undefined).reduce((s,e)=>s+e.picks.length,0);
   c.dispose(); rows.push({arm,end,clears,shots:g.player.shots,picks,rooms,loss,init,formation:experimental?.decisions});
  }catch(e){rows.push({arm,error:String(e.stack??e)});}finally{delete globalThis[K];}
 }
 if(rows.every(x=>x.init)&&new Set(rows.map(x=>x.init)).size!==1) throw Error('unmatched initial player');
 for(const x of rows)delete x.init;
 console.log(JSON.stringify({seed,weapon,style,rows}));
}

