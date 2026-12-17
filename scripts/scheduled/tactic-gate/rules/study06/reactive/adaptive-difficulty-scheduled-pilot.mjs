import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';

const runner = 'scripts/scheduled/tactic-gate/rules/adaptive-difficulty-scheduled-pilot.mjs';
const layouts = Array.from({length:24}, (_,i)=>76001+i);
const arms = [['hill','matching'],['hill','stale'],['rule','matching'],['rule','stale'],['depth','blind']];
const weapons = ['reed','fan','echo'], tactics = ['close','sustain'], ticks = 360;
const directory = 'production/qa/evidence/study06-reactive-v2';
const digest = data => createHash('sha256').update(data).digest('hex');
const json = x => JSON.stringify(x);
const fresh = 'globalThis.study06Reactive.allowed.includes(seed)';
let trace, geometry, playerRadius, stateHash;
globalThis.study06Reactive = {
  allowed:layouts,
  beforeEntry(run,chunk){
    if(chunk.index!==4||trace.beforeEntry)return;
    const {game}=run;
    trace.beforeEntry={
      tick:game.tick, state:stateHash(game),
      rng:globalThis.commonGate.active.rng.copy().digest('hex'),
      shell:digest(json([chunk.top,chunk.plan.h,chunk.plan.walls,chunk.plan.traps])),
      player:digest(json(game.player)),
    };
  },
  input(game,entry,input,range){
    if(!entry)return;
    trace.game=game;
    trace.start=entry.tick;
    const offset=game.tick-entry.tick;
    if(offset<0||offset>=ticks||trace.frames.at(-1)?.offset===offset)return;
    const frame={offset,x:game.player.x,y:game.player.y,shots:game.player.shots,range,fire:!!input.fire};
    const prior=trace.frames.slice(-59);
    frame.fit=trace.tactic==='close' ? Number.isFinite(range)&&range<=140 :
      frame.fire&&prior.length>=30&&prior.filter(x=>x.fire).length/prior.length>=2/3&&frame.shots>prior[0].shots;
    trace.frames.push(frame);
  },
  attack(game,enemy,shot,walls){
    const frame=trace.frames.at(-1);
    if(trace.game!==game||!frame||enemy.homeChunk!==4||game.tick-trace.start>ticks)return;
    const event={offset:frame.offset,enemy:enemy.id,shot:shot?.id,fit:frame.fit,kind:shot?'projectile':'melee'};
    if(shot){
      if(shot.motion!=='shot'||shot.homing||shot.curve||shot.forgePhase||shot.damage<=0){
        trace.unsupported.push(event);
        return;
      }
      const life=Math.min(0.5,Math.max(0,shot.life-1/60));
      const dx=shot.vx*life,dy=shot.vy*life;
      const position={x:game.player.x,y:game.player.y};
      const hit=geometry.circleHit(shot,dx,dy,position,playerRadius+3);
      if(hit===null||!life||walls.some(w=>{const wall=geometry.wallHit(shot,dx,dy,w,3);return wall&&wall.t<hit;}))return;
      event.projection={from:[shot.x,shot.y],to:[position.x,position.y],seconds:hit*life};
    }
    trace.events.push(event);
  }
};

registerHooks({load(url,context,next){
  const out=next(url,context), file=url.split('/').pop();
  if(!url.endsWith('/'+runner)&&!['decisionTrace.ts','enemies.ts','trialVersion.ts','adaptive-difficulty-study.mjs','strip.ts'].includes(file))return out;
  let source=Buffer.from(out.source).toString().replaceAll('\r','');
  const edit=(a,b)=>{assert.equal(source.split(a).length,2,file+' '+a);source=source.replace(a,b);};
  const g='globalThis.study06Reactive';
  if(url.endsWith('/'+runner)){
    edit('const files=[process.argv[1],','const files=['+JSON.stringify(runner)+',');
    edit('    inputs.push(structuredClone(result.input));',`    ${g}.input(game,this.entry,result.input,prior?.range); inputs.push(structuredClone(result.input));`);
    source=source.slice(0,source.indexOf('const [mode,arg]'))+'\nexport {experiment,fingerprint};';
  }else if(file==='strip.ts'){
    edit('    chunk.entered = true;',`    ${g}.beforeEntry(run,chunk); chunk.entered = true;`);
  }else if(file==='decisionTrace.ts'){
    source="import { BOUNDARY as studyBoundary } from './geometry.ts'; import { siltBerms as studyBerms } from './siltMason.ts';\n"+source;
    edit('export function traceHostileProjectile(game:Game,enemy:Enemy,projectile:{id:number}):void {',
      `export function traceHostileProjectile(game:Game,enemy:Enemy,projectile:{id:number}):void {
      ${g}.attack(game,enemy,projectile,[...(game.arena?.solids??[...studyBoundary,...game.walls]),...studyBerms(game).map(b=>b.rect)]);`);
  }else if(file==='enemies.ts'){
    edit('    traceAttackContact(game,enemy);',`    ${g}.attack(game,enemy); traceAttackContact(game,enemy);`);
  }else if(file==='trialVersion.ts'){
    edit('seed<1001||seed>1024',`((seed<1001||seed>1024)&&!${fresh})`);
  }else{
    edit('job.seed>=1001&&job.seed<=1024',`((job.seed>=1001&&job.seed<=1024)||${g}.allowed.includes(job.seed))`);
  }
  return {...out,source};
}});

geometry=await import('../../../../../../src/crawler/geometry.ts');
({PLAYER_RADIUS:playerRadius,stateHash}=await import('../../../../../../src/crawler/simulation.ts'));
const {experiment,fingerprint}=await import('../../adaptive-difficulty-scheduled-pilot.mjs');
const lock={layouts,weapons,tactics,arms,ticks,fingerprint,script:digest(readFileSync(process.argv[1])),
  outcome:'Assigned fight with at least one pressure event within 360 native ticks of entry while operating in the assigned tactic. Native melee volume or straight projectile with an unobstructed intersection at the current pose within 0.5s, before damage or immunity. Close: within 140 of current bot target. Sustain: current fire and at least two thirds of preceding 30–59 ticks with fire, with an actual recent shot.',
  unsupported:'Lobs, curves, homing, indirect areas and wall ricochets receive no credit. Early clear and defeat retained and reported separately.',
  analysis:'Layout-block bootstrap for Hill matching minus stale, rule matching minus stale and their difference. Native selection and admission separate. No complete-case primary if cells fail.'};
function play(seed,weapon,tactic,arm,inputs){
  trace={tactic,frames:[],events:[],unsupported:[]};
  const result=experiment(seed,weapon,tactic,...arm,inputs);
  return {...result,beforeEntry:trace.beforeEntry,frames:trace.frames,events:trace.events,unsupported:trace.unsupported};
}
function block(seed){
  const cells=[];
  for(const weapon of weapons)for(const tactic of tactics){
    const entries=[];
    let reference;
    for(const arm of arms){
      try{
        const factual=play(seed,weapon,tactic,arm);
        const replay=play(seed,weapon,tactic,arm,factual.inputs);
        const {row,frames,events,unsupported,beforeEntry}=factual;
        const opening=row.room.waves.find(w=>w.trigger==='entry');
        const state={request:row.request,beforeEntry,prefix:row.prefix,entryStep:row.entryStep,
          terrain:row.room.terrain,spent:opening?.spent};
        const failures=[];
        const replayExact=json(factual)===json(replay);
        if(!replayExact)failures.push('Exact same-arm replay');
        if(!beforeEntry)failures.push('Missing pre-entry fingerprint');
        if(!opening?.births?.length)failures.push('Missing native opening births');
        if(row.admissions.some(a=>json(a.planned)!==json(row.staged[a.wave].spawns[a.slot])))failures.push('Native slot mismatch');
        if(reference){
          for(const key of Object.keys(state)){
            if(key==='beforeEntry'&&state[key]&&reference[key]){
              for(const field of Object.keys(state[key]))if(state[key][field]!==reference[key][field])failures.push('Unmatched beforeEntry.'+field);
            }else if(json(state[key])!==json(reference[key]))failures.push('Unmatched '+key);
          }
        }else reference=state;
        entries.push({arm,row,frames,events,unsupported,state,replayExact,failures,
          ...(failures.length?{error:failures.join(', ')}:{}),score:Number(events.some(x=>x.fit))});
      }catch(error){entries.push({arm,error:error.message});}
    }
    cells.push({weapon,tactic,entries});
    console.log(seed,weapon,tactic,entries.map(x=>x.error??x.score));
  }
  return {seed,cells};
}
const [mode,value]=process.argv.slice(2);
if(mode==='qa'){
  const result=block(1011);
  mkdirSync(directory,{recursive:true});
  writeFileSync(directory+'/qa-reactive.json',json(result)+'\n',{flag:'wx'});
  if(result.cells.some(c=>c.entries.some(e=>e.error)))process.exitCode=1;
}else if(mode==='lock'){
  const qa=JSON.parse(readFileSync(directory+'/qa-reactive.json'));
  assert.ok(qa.cells.every(c=>c.entries.every(e=>!e.error)),'QA gate failed');
  assert.fail('Fresh batch requires a restored common entry checkpoint, a shared preselection opening-cost constraint, and validated pressure observer fixtures');
  writeFileSync(directory+'/lock.json',json(lock)+'\n',{flag:'wx'});
}else if(mode==='run'){
  assert.deepEqual(JSON.parse(readFileSync(directory+'/lock.json')),lock,'Study lock mismatch');
  const seed=Number(value);
  assert.ok(layouts.includes(seed));
  const file=directory+'/'+seed+'.json';
  writeFileSync(file+'.claim','',{flag:'wx'});
  writeFileSync(file,json(block(seed))+'\n',{flag:'wx'});
}else if(mode==='report'){
  assert.deepEqual(JSON.parse(readFileSync(directory+'/lock.json')),lock,'Study lock mismatch');
  const blocks=layouts.map(seed=>JSON.parse(readFileSync(directory+'/'+seed+'.json')));
  const fails=blocks.flatMap(b=>b.cells.flatMap(c=>c.entries.filter(e=>e.error).map(e=>({seed:b.seed,weapon:c.weapon,tactic:c.tactic,...e}))));
  const report={layouts:blocks.length,assigned:blocks.length*weapons.length*tactics.length*arms.length,failures:fails};
  report.valid=report.assigned-fails.length;
  if(!fails.length){
    const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
    const effects=blocks.map(b=>{
      const cells=b.cells.map(c=>{
        const [hm,hs,rm,rs,depth]=c.entries.map(e=>e.score);
        return [hm-hs,rm-rs,hm-hs-rm+rs,hm,hs,rm,rs,depth];
      });
      return cells[0].map((_,i)=>mean(cells.map(c=>c[i])));
    });
    let state=61403;
    const next=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/2**32);
    const draws=Array.from({length:10000},()=>layouts.map(()=>effects[Math.floor(next()*effects.length)]));
    report.effects=['hill','rule','hillMinusRule','hillMatching','hillStale','ruleMatching','ruleStale','depth'].map((name,i)=>{
      const sorted=draws.map(draw=>mean(draw.map(b=>b[i]))).sort((a,b)=>a-b);
      return {name,estimate:mean(effects.map(b=>b[i])),interval:[sorted[250],sorted[9749]]};
    });
    report.yes=report.effects[0].estimate>0&&report.effects[2].interval[0]>0;
  }
  writeFileSync(directory+'/report.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report,null,2));
}else throw new Error('Expected qa, lock, run SEED, or report');
