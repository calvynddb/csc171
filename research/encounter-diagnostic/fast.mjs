import {registerHooks} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base='research/encounter-diagnostic/',[phase,wi='0',N='1']=process.argv.slice(2);
let family,rec,focus;
let snapshots=new Map(),sid;
function cleanCopy(o,seen=new Map()){
 if(o==null||typeof o!=='object')return o;
 if(seen.has(o))return seen.get(o);
 if(o instanceof Set||o instanceof Map||ArrayBuffer.isView(o))return structuredClone(o);
 const r=Array.isArray(o)?[]:{};seen.set(o,r);for(let k of Object.keys(o))if(typeof o[k]!=='function')r[k]=cleanCopy(o[k],seen);return r;
}
globalThis.snapshot=(run,index,input)=>{
 if(index===focus&&!snapshots.get(sid)?.run){const s=snapshots.get(sid);s.run=cleanCopy(run);s.input=structuredClone(input)}
};
globalThis.cached=()=>snapshots.get(sid)?.run?snapshots.get(sid):null;
globalThis.remember=(raw,before)=>{if(!snapshots.has(sid))snapshots.set(sid,{raw:structuredClone(raw),before})};

const cache=new Map();
globalThis.memo=(req,calc)=>{
 if(req.revision===focus)return calc();
 const k=createHash('sha256').update(JSON.stringify(req)).digest('hex');
 if(!cache.has(k)){if(cache.size>96)cache.clear();cache.set(k,structuredClone(calc()))}
 return structuredClone(cache.get(k));
};
globalThis.expose=(p,high,v)=>{
 const h=high?v:0;
 return family==='bait'?{...p,range:{close:h,mid:1-h,far:0}}:family==='crossfire'?{...p,strafeCW:h}:{...p,fireShare:v};
};
registerHooks({load(url,ctx,next){
 const r=next(url,ctx);if(!url.endsWith('checkpoints-batch-5000-tactic-dev.mjs'))return r;
 let s=Buffer.from(r.source).toString().replaceAll('\r','');
 function e(a,b){assert(s.includes(a),a);s=s.replace(a,b)}
 e("'planner.ts':[",`'planner.ts':[
 ["export function planStretch(req:PlanRequest):StretchPlan {","export function planStretch(req:PlanRequest):StretchPlan {return globalThis.memo(req,()=>uncached(req))} function uncached(req:PlanRequest):StretchPlan {"],`);
 e("'strip.ts':[[",`'strip.ts':[['function advanceEncounter(run:StripRun,input?:Input): void {','export function advanceEncounter(run:StripRun,input?:Input): void {'],['const first = !chunk.entered;','const first = !chunk.entered;if(first)globalThis.snapshot(run,chunk.index,input);'],[`);
 e("before=hash([raw,r.game.player,r.game.tick,r.windows,r.chunks.map(x=>[x.index,x.plan.walls])]);","before=r?hash([raw,r.game.player,r.game.tick,r.windows,r.chunks.map(x=>[x.index,x.plan.walls])]):globalThis.cached().before;globalThis.remember(raw,before);");
 e('const rewards={ordinaryLimit:8};',`const snap=globalThis.cached();
 if(snap){
 const hook=globalThis[key],q=hook.request(structuredClone(snap.raw)),result=globalThis.resolve(mode,q),commit=planning.shapeStripCommit(focus,result,q,true,null,true,true,false);
 hook.stage(commit);run=structuredClone(snap.run);const ch=strip.chunkAt(run,focus);ch.plan=commit.plan;const g=run.game;
 g.arena=strip.buildStripArena(run.chunks,true,run.descentOpen);g.walls=g.arena.solids;
 trace.startDecisionTrace(g,'adaptive');strip.advanceEncounter(run,snap.input);
 entry=hash([g.entryHp,g.player.build,g.player.x,g.player.y,g.tick]);shot0 = g.player.shots;
 extra.complete=ch.cursors[0]===ch.plan.waves[0].spawns.length;globalThis.measure(extra,run,ch);
 }else{
 const rewards={ordinaryLimit:8};`);
 e('const w=trace.readDecisionTrace(g)', '} const g=run.game;const w=trace.readDecisionTrace(g)');
 e('let audit,coreAll;', 'let audit,coreAll;const extra=globalThis.start(focus);');
 e("profile:{...fixed.profile,fireShare:signal==='present'?.90+.09*rand(id,4000):.50+.015*rand(id,5000)}","profile:globalThis.expose(fixed.profile,signal==='present',signal==='present'?.90+.09*rand(id,4000):.50+.015*rand(id,5000))");
 e('cap=planner.budgetFor','extra.weights=planner.weightsFor(q.profile,q.build);cap=planner.budgetFor');
 e('core=wardens(plan.rooms','extra.legal=planner.legalRoom(plan.rooms[focus%3],req.build);core=wardens(plan.rooms');
 e('staged=wardens(x.plan);','extra.plan=structuredClone(x.plan);staged=wardens(x.plan);');
 e('if(index===0)openingNative.add(e.id);','if(index===0){openingNative.add(e.id);extra.born.push({id:e.id,kind:e.kind,x:e.x,y:e.y,affix:e.affix,t:g.tick})}');
 e('shot0=g.player.shots;',`shot0=g.player.shots;const ch=strip.chunkAt(run,focus);extra.complete=ch.cursors[0]===ch.plan.waves[0].spawns.length;globalThis.measure(extra,run,ch);if(extra.complete)break;`);
 e('rows.push({signal,before','rows.push({extra,signal,before');
 e('rows:rows.map(({signal','raw:rows,rows:rows.map(({signal');
 return {...r,source:s};
}});
const {runCase}=await import('../../scripts/checkpoints-batch-5000-tactic-dev.mjs');
const {squadViable,roomPoint}=await import('../../src/crawler/strip.ts'),{squadPadGeometry}=await import('../../src/crawler/squadPlanner.ts'),{ENEMIES:E,AFFIXES:F}=await import('../../src/crawler/content.ts'),{distance,collides}=await import('../../src/crawler/geometry.ts');
globalThis.start=f=>{focus=f;return {born:[]}};
globalThis.measure=(z,run,ch)=>{
 const g=run.game,b=z.born,p=z.plan.waves[0].spawns.map(x=>({...x,...roomPoint(ch,x)}));
 const cost=v=>v.reduce((s,x)=>s+E[x.kind].cost+(x.affix?F[x.affix].cost:0),0);
 const fit=v=>v.length>0&&cost(v)<=ch.plan.budget&&v.every((x,i)=>Number.isFinite(x.x+x.y)&&!collides(x,E[x.kind].radius,g.walls,g.arena)&&v.slice(0,i).every(y=>distance(x,y)>=E[x.kind].radius+E[y.kind].radius));
 const roles=v=>v.flatMap((x,i)=>v.flatMap((y,j)=>x.kind===(family==='bait'?'barbel':'harrier')&&(family==='bait'?['harrier','caster','diver','snapjaw']:['caster','lamprey']).includes(y.kind)&&!x.affix&&!y.affix?[{family,lead:i,partner:j}]:[]));
 const feasible=v=>fit(v)?roles(v).filter(r=>squadPadGeometry(r,v,g.player)&&squadViable(run,ch,v,v,r)):[];
 const a=feasible(p),d=feasible(b);
 const same=(x,y)=>x.kind===y.kind&&x.x===y.x&&x.y===y.y;
 const kept=a.filter(r=>d.some(t=>same(p[r.lead],b[t.lead])&&same(p[r.partner],b[t.partner])));
 const acts=b.map(x=>g.enemies.find(e=>e.id===x.id)?.reinforcementMove?.squad??null);
 z.metrics={cost:cost(p),birthCost:cost(b),valid:fit(p),birthValid:fit(b),nominal:+!!roles(p).length,selected:+!!a.length,spawn:+!!d.length,kept:+!!kept.length,bound:acts.some(Boolean),b:b.map(x=>[x.kind,x.x,x.y,x.affix]),p:p.map(x=>[x.kind,x.x,x.y,x.affix]),at:[g.player.x,g.player.y,g.tick],budget:ch.plan.budget};
};
const depth=await import('../../src/crawler/researchDepth.ts'),planner=await import('../../src/crawler/planner.ts');
globalThis.resolve=(mode,q)=>mode==='depth'?depth.planResearchDepth(depth.researchDepthRequest(q)):mode==='rule'?planner.planRules(q):planner.planStretch(q);
function test(id){
 sid=(id%24)+':'+(Math.floor(id/144)%2);
 const arms=id===1666?['variant','rule']:['variant','rule','depth'];
 return arms.flatMap(mode=>runCase(id,mode).raw.map(r=>{
 if(r.error)throw Error(r.error);
 const {extra,signal,before,entry,sharedSeed,openingGeometry,coreBudget,openingSpend,openingRoster,tactics,coreKinds}=r;
 const weight=extra.weights?.[family==='bait'?'close':'strafe'];
 return {mode,signal,before,entry,sharedSeed,openingGeometry,coreBudget,openingSpend,openingRoster,tactics,coreKinds,weight,legal:extra.legal,complete:extra.complete,...extra.metrics}
 }));
}
if(phase==='pilot'){
 const {sets}=await import('../shield-audit/base.mjs');
 for(const id of [0,24,144,168])for(family of ['bait','crossfire']){
 const t=Date.now(),rows=test(id);if(family==='archive')for(const [i,r] of rows.entries())for(const key of ['before','entry','openingGeometry','coreBudget','openingSpend','openingRoster','tactics'])assert.deepEqual(r[key],sets[id][r.mode].rows[i%2][key],key);
 if(family!=='archive'&&fs.existsSync(base+family+'/'+id+'.json'))assert.deepEqual(JSON.parse(JSON.stringify(rows)),JSON.parse(fs.readFileSync(base+family+'/'+id+'.json')).rows);
 console.log(family,id,Date.now()-t,rows.every(x=>x.complete),Math.round(process.memoryUsage().rss/1e6));
 }
}else{
 const ids=Array.from({length:1667},(_,i)=>i).filter(i=>(i%24)%Number(N)===Number(wi)).sort((a,b)=>a%24-b%24||a-b);
 for(const id of ids)for(family of ['bait','crossfire']){
 const f=base+family+'/'+id+'.json';if(fs.existsSync(f)){if(family==='bait'&&!fs.existsSync(base+'crossfire/'+id+'.json'))test(id);continue;}
 const rows=test(id);fs.writeFileSync(f+'.part',JSON.stringify({id,family,seed:1001+id%24,focus,rows}));fs.renameSync(f+'.part',f);
 }
}
