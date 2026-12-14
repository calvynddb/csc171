import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {spawn} from 'node:child_process';
import {freemem} from 'node:os';
const dir='production/qa/evidence/reed-opening-squads-v1/';
const arms=['hill-fixed','hill-flex','walk-fixed','depth-fixed'];
const sha=x=>createHash('sha256').update(x).digest('hex');
const hash=x=>sha(JSON.stringify(x));
const save=(name,x)=>writeFileSync(dir+name,JSON.stringify(x,null,2),{flag:'wx'});
const moves=new WeakMap();
const families=t=>t.flatMap(x=>x==='close'?['bait']:['sustain','strafe'].includes(x)?['crossfire']:[]);
const pair=(family)=>family==='bait'?['barbel','caster']:['harrier','caster'];
let records;
globalThis.squads={
  propose(x,rng,slot,tactics,entry,cost,clone,stamp,legal){
    const options=[...new Set(families(tactics))];
    if(!options.length||rng()>=.18)return;
    const family=options[Math.floor(rng()*options.length)],kinds=pair(family);
    const room=clone(x.rooms[slot]),pads=room.waves[0].altPads;
    const total=kinds.reduce((a,kind)=>a+cost({kind,affix:null}),0);
    if(total>room.budget*.55)return;
    const remaining=room.waves.flatMap(w=>w.spawns);
    // Exact-cost substitution. Keep untouched actors in their original relative order.
    const subsets=new Map([[0,[]]]);
    for(const s of remaining)for(const [n,set] of [...subsets]){
      const next=n+cost(s);
      if(next<=total&&!subsets.has(next))subsets.set(next,[...set,s]);
    }
    const removed=subsets.get(total);
    if(!removed)return;
    const rest=remaining.filter(s=>!removed.includes(s));
    if(!rest.length)return;
    const [first,second,third]=room.waves;
    const split=Math.ceil(rest.length/2);
    room.waves=[first,{...second,spawns:rest.slice(0,split)},...(rest.length>1?[{...(third??second),spawns:rest.slice(split)}]:[])];
    const offset=Math.floor(rng()*pads.length**2);
    for(let i=0;i<pads.length**2;i++){
      const p=(offset+i)%(pads.length**2);
      first.spawns=[pads[Math.floor(p/pads.length)],pads[p%pads.length]].map(({x,y},j)=>({x,y,kind:kinds[j],affix:null}));
      if(!this.geometry({family,lead:0,partner:1},first.spawns,entry))continue;
      if(!legal(room))return;
      const trial={...x,rooms:[...x.rooms]};
      trial.rooms[slot]=stamp(room);
      moves.set(trial,family);
      return trial;
    }
  },
  start(p,tactics){
    const row={index:p.req.revision,tactics,proposed:0,legal:0,byFamily:{}};
    records.push(row);
    const evaluate=p.evaluate;
    p.evaluate=x=>{
      const value=evaluate(x),f=moves.get(x);
      if(f){
        moves.delete(x); row.proposed++;
        if(Number.isFinite(value)){row.legal++;row.byFamily[f]=(row.byFamily[f]??0)+1}
      }
      return value;
    };
  },
  finish(p,x){
    const r=records.at(-1),opening=x.rooms[r.index%3].waves[0].spawns;
    r.opening=opening;
    r.selected=this.match(opening,r.tactics);
  },
  match(ss,tactics){
    for(const family of families(tactics)){
      const [lead,partner]=pair(family);
      for(const a of ss)for(const b of ss)if(a.kind===lead&&b.kind===partner&&!a.affix&&!b.affix&&
        this.geometry({family,lead:0,partner:1},[a,b],this.entry))return {family,actors:[a,b]};
    }
  }
};
registerHooks({load(url,ctx,next){
 const out=next(url,ctx);
 if(!url.endsWith('/adaptive-difficulty-allowance-pilot.mjs')&&!url.endsWith('/adaptive-difficulty-study.mjs')&&!url.endsWith('/crawler/planner.ts')&&!url.endsWith('/crawler/stripPlanning.ts'))return out;
 let s=Buffer.from(out.source).toString().replaceAll('\r','');
 function edit(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 if(url.endsWith('/crawler/planner.ts')){
   s=s.replaceAll('markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan))','markExperimentPlan(plan) : plan');
   edit('const propose=(current:Stretch,rng:()=>number):Stretch => {',`const propose=(current:Stretch,rng:()=>number):Stretch => {
     const idx=req.revision%3;
     if(req.revision>0&&mutable.includes(idx)&&fightDepth(req,idx)>2){
       const move=globalThis.squads.propose(current,rng,idx,counters,ENTRY,spawnCost,cloneRoom,r=>stampRoom(r,req),r=>legalRoom(r,req.build)&&hasOpening(r,req.build.weapon));
       if(move)return move;
     }`);
   edit('for (const anchor of room.waves) {',`for (const anchor of room.waves) {
     if(anchor!==room.waves[0]&&globalThis.squads.match(room.waves[0].spawns,room.counters))continue;`);
 }else if(url.endsWith('/crawler/stripPlanning.ts')){
   edit('draftMender(stageStripWaves(stageLayout,req.build,stripFightDepth(index)),req,stripFightDepth(index))','stageStripWaves(stageLayout,req.build,stripFightDepth(index))');
 }else if(url.endsWith('/adaptive-difficulty-study.mjs')){
   edit('const {result,audit}=measuredSearch(problem,algorithm);',`globalThis.squads.start(problem,planner.relevantTactics(problem.req));
    const {result,audit}=measuredSearch(problem,algorithm);
    globalThis.squads.finish(problem,result.best);`);
 }else{
   s=s.slice(0,s.indexOf('const entered=arm'))+'export {block,jobs};';
   edit("'walk-flex'","'depth-fixed'");
   edit('const summary={arm,','globalThis.squads.reset();const summary={arm,');
   edit('completed.push(summary);','summary.squads=globalThis.squads.rows();completed.push(summary);');
   edit("['layout','initial','build']","['layout','build']");
 }
 return {...out,source:s};
}});
globalThis.squads.reset=()=>{records=[]};
globalThis.squads.rows=()=>records;
const {jobs,block}=await import('../../adaptive-difficulty-allowance-pilot.mjs');
globalThis.squads.geometry=(await import('../../../src/crawler/squadPlanner.ts')).squadPadGeometry;
globalThis.squads.entry=(await import('../../../src/crawler/planner.ts')).ENTRY;
const files=[process.argv[1],...['scripts','src/crawler'].flatMap(d=>readdirSync(d,{recursive:d==='src/crawler'}).filter(f=>/\.(mjs|ts)$/.test(f)).map(f=>d+'/'+f))];
const design={jobs,node:process.version,source:hash(files.map(f=>sha(readFileSync(f)))),rule:'80% scheduled, 18% active slot squad attempt after flex draw. Native close Bait, sustain or strafe Crossfire. Exact cost and native geometry from entry. No post-search hunters/live kinds/Mender. Native split anchored to matching opening. Count winning matched compositions regardless of origin. Depth neutral, no dominance. Eight assigned errors including defeat/unreached.'};
const id=hash(design),mode=process.argv[2];
mkdirSync(dir,{recursive:true});
function audit(b){
 const terrain={},entered={};
 assert.deepEqual(b.arms.map(a=>a.arm),b.job.order);
 for(const a of b.arms){
   for(const [i,v] of Object.entries(a.scheduled.commits)){terrain[i]??=v;assert.equal(v,terrain[i],a.arm+' terrain '+i)}
   for(const {index,terrain:v,top} of a.scheduled.entered){const key=v+'/'+top;entered[index]??=key;assert.equal(key,entered[index])}
   for(const c of a.commits)if(c.search)assert.equal(c.search.calls,901);
   if(a.algorithm==='depth')assert.equal(a.squads.length,0);
 }
}
if(mode==='lock')save('lock.json',{id,design});
else if(mode==='smoke'){
 const b=block(jobs[0]);audit(b);console.log(b.arms.map(a=>[a.arm,a.clears,a.squads.map(r=>[r.index,r.legal,r.selected?.family])].flat()).map(JSON.stringify));
 save('smoke.json',{id,b});
}else{
 assert.equal(JSON.parse(readFileSync(dir+'lock.json')).id,id);
 if(mode==='worker'){
  const j=jobs[Number(process.argv[3])],file=dir+j.id+'.json.gz';
  assert.ok(!existsSync(file));
  const b=block(j);audit(b);writeFileSync(file,gzipSync(JSON.stringify({id,b})),{flag:'wx'});console.log(j.id);
 }else if(mode==='run'){
  const queue=jobs.map((j,i)=>i).filter(i=>!existsSync(dir+jobs[i].id+'.json.gz'));
  const count=Math.max(1,Math.min(4,Math.floor((freemem()/2**20-2048)/450)));
  console.log('workers',count);
  await Promise.all(Array.from({length:count},async()=>{while(queue.length){
   const i=queue.shift();await new Promise((ok,fail)=>spawn(process.execPath,[process.argv[1],'worker',String(i)],{stdio:'inherit'}).on('exit',n=>n?fail(Error(String(n))):ok()));
  }}));
 }
}

