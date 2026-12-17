import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';

const dir='production/qa/evidence/reed-decision-v1/';
const index=4, seeds=[1001,1008,1015,1022], styles=['close','sustain'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const save=(name,x)=>writeFileSync(dir+name,JSON.stringify(x,null,2),{flag:'wx'});
// Reuse the scheduled pilot in this process only. Abort on any changed injection point.
registerHooks({load(url,ctx,next){
  const out=next(url,ctx);
  if(!url.endsWith('/adaptive-difficulty-study.mjs'))return out;
  let s=Buffer.from(out.source).toString().replaceAll('\r','');
  function edit(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
  edit('if(manipulated){','return globalThis.probe.request(raw,planner); if(manipulated){');
  edit('const {result,audit}=measuredSearch(problem,algorithm);',`const focus=problem.req.revision===probeIndex;
    const {result,audit}=measuredSearch(problem,focus?algorithm:'hill');
    if(focus)globalThis.probe.search(problem,result,audit);`);
  edit('observer?.commit(commit);\n      commits.push','observer?.commit(commit); if(commit.index===probeIndex)globalThis.probe.commit(commit);\n      commits.push');
  edit('const layout=opening(controller), initial=strip.stripHash(budget?',"const shifted=policy.upgradedBot(job.weapon,globalThis.probe.style);const layout=opening(controller), initial=strip.stripHash(budget?");
  edit('const {input}=drive(run,policy.visibleScene(run));','const {input}=(entry?shifted:drive)(run,policy.visibleScene(run));');
  edit('||samples.has(probeIndex)','');
  edit('let steps=0;\n    while(!run.finished',`const stream=createHash('sha256'),draw=game.combatRng;
    game.combatRng=()=>{const v=draw();stream.update(String(v)+';');return v};
    let steps=0;
    while(!run.finished`);
  edit('entry={tick:game.tick','entry={rng:stream.copy().digest("hex"),seed:game.seed,player:hash(game.player),tick:game.tick');
  return {...out,source:s};
}});
const {runArm}=await import('../adaptive-difficulty-study.mjs');
const budget=(_r,_s,n,d,live)=>live?Math.min(n,Math.max(d===3?6:5,Math.round(n*.8))):n;
const stop=new Error('prefix complete');
function play(seed,style,algorithm,probe){
  globalThis.probe=probe;
  try{return runArm({seed,weapon:'reed',style:style+'-stay'},algorithm,undefined,
    {mechanism:'sham',probeIndex:index,scheduled:true,adjustable:true,budget})}
  catch(e){if(e!==stop)throw e}
}
function calibration(){
  const vectors={};
  for(const style of styles)play(1002,style,'hill',{style:style+'-stay',request({profile:{range,fireShare,rooms}}){
    vectors[style]={range,fireShare};console.log(style,rooms,vectors[style]);throw stop;
  }});
  return vectors;
}
if(process.argv[2]==='profiles')calibration();


const design={seeds,index,source:'Reed sustain prefix through two fights. Revision 4, slot 1, ordinary fight 4. Switch controller on entry only.',
  calibration:'1002 actual close/sustain prefix close shares .512/.472 and firing .867/.784. Weak separation and reversed fire. Synthetic contrast uses observed firing bounds rounded and deliberately wider range shares, not live detection.',
  vectors:{close:{range:{close:.8,mid:.14,far:.06},fireShare:.78},sustain:{range:{close:.2,mid:.74,far:.06},fireShare:.87}},
  fit:'Strict increase in native Barbel (close) or Bellows (sustain) count vs stale, by wave. Report total increase. No inference of mechanical effect.',
  change:'Wave-specific kind multisets. Compare pre-finish winning slot, commit, then admitted bodies. Same-profile duplicate decision across opposite probes is sham.',
  outcome:'Updated minus stale absolute target error at 1200 ticks or earlier clear/defeat, native assignment penalty for missing. Full fight diagnostics separate. Mismatched entries excluded from causal interpretation.',
  conditions:'80% adjustable scheduled, no live swaps. Native hill and best-of walk. Same prefix hill. All 32 branches retained.',
  node:process.version};
const file=seed=>dir+seed+'.json.gz';
const {readdirSync}=await import('node:fs');
const files=[process.argv[1],...readdirSync('scripts').filter(x=>/^(adaptive-difficulty|three-weapon-|personal-reed-proxy|paired-bot|counter-benchmark-core).*mjs$/.test(x)).map(x=>'scripts/'+x),
  ...readdirSync('src/crawler',{recursive:true}).filter(x=>x.endsWith('.ts')).map(x=>'src/crawler/'+x)];
design.sourceHash=hash(files.map(x=>hash(readFileSync(x,'utf8'))));
const mode=process.argv[2];
if(mode==='lock'){mkdirSync(dir,{recursive:true});save('lock.json',design)}
if(['run','audit'].includes(mode))assert.deepEqual(JSON.parse(readFileSync(dir+'lock.json')),design);
function branch(seed,algorithm,style,signal){
  const row={seed,algorithm,style,signal};
  const arm=play(seed,'sustain',algorithm,{style:style+'-stay',
    request(raw,planner){
      row.snapshot=hash(raw);
      const req={...raw,profile:{...raw.profile,...design.vectors[signal]}};
      row.tactics=planner.relevantTactics(req);
      return req;
    },
    search(p,r,a){row.initial=hash(p.initial);row.audit=a;row.selected=r.best.rooms[index%3]},
    commit(c){row.plan=c.plan}
  });
  const at=xs=>xs.find(x=>x.index===index);
  return {...row,entry:arm.mechanism.entry,commit:at(arm.commits),room:at(arm.scheduled.rooms),
    admissions:arm.scheduled.admissions.filter(x=>x.room===index),score:at(arm.assigned),end:arm.end,
    ledger:arm.rewardLedger,final:arm.final,inputs:arm.inputs};
}
if(mode==='run')for(const seed of seeds){
  if(existsSync(file(seed)))continue;
  const rows=[];
  for(const algorithm of ['hill','walk'])for(const style of styles)for(const signal of styles)
    rows.push(branch(seed,algorithm,style,signal));
  writeFileSync(file(seed),gzipSync(JSON.stringify({lock:hash(design),rows})),{flag:'wx'});
  console.log('saved',seed);
}
