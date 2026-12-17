import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';

const runner = 'scripts/scheduled/tactic-gate/rules/adaptive-difficulty-scheduled-pilot.mjs';
const layouts = Array.from({length:24}, (_,i)=>76001+i);
const arms = [['hill','matching'],['hill','stale'],['rule','matching'],['rule','stale'],['depth','blind']];
const weapons = ['reed','fan','echo'], tactics = ['close','sustain'], ticks = 180;
const directory = 'production/qa/evidence/study06-threat-v1';
const digest = data => createHash('sha256').update(data).digest('hex');
const json = x => JSON.stringify(x);
const fresh = 'globalThis.study06Threat.allowed.includes(seed)';
let trace;
globalThis.study06Threat = {
  allowed:layouts,
  active(game){return trace?.game===game && trace.offset>=0 && trace.offset<ticks;},
  pose(game,before){
    if(!this.active(game))return;
    assert.equal(game.player.dodgeTime,0,'A prior dodge spans the opening probe');
    trace.path.push([before.x,before.y,game.player.x,game.player.y,game.player.angle]);
  },
  hit(game,kind,id){
    if(this.active(game))trace.contacts.push({offset:trace.offset,tick:game.tick,kind,id,x:game.player.x,y:game.player.y});
  },
  inputs(game,entry,offset,tactic){
    trace.game=game;
    trace.offset=entry ? offset : -1;
    if(!this.active(game))return;
    const direction=offset<trace.turn?trace.direction:-trace.direction;
    return {moveX:direction,moveY:tactic==='close'?-1:0,aimX:entry.x,aimY:entry.y-trace.aimRange,fire:true};
  }
};

registerHooks({load(url,context,next){
  const out=next(url,context), file=url.split('/').pop();
  if(!url.endsWith('/'+runner)&&!['simulation.ts','combat.ts','enemies.ts','trialVersion.ts','adaptive-difficulty-study.mjs'].includes(file))return out;
  let source=Buffer.from(out.source).toString().replaceAll('\r','');
  const edit=(a,b)=>{assert.equal(source.split(a).length,2,file+' '+a);source=source.replace(a,b);};
  const g='globalThis.study06Threat';
  if(url.endsWith('/'+runner)){
    edit('const files=[process.argv[1],','const files=['+JSON.stringify(runner)+',');
    edit('    const result=replayInputs?',`    const prescribed=${g}.inputs(game,this.entry,step-this.entryStep,style);
    const result=replayInputs?`);
    edit('scene.room===focus?driver(run,scene):drive(run,scene)','prescribed?{input:prescribed}:scene.room===focus?driver(run,scene):drive(run,scene)');
    source=source.slice(0,source.indexOf('const [mode,arg]'))+'\nexport {experiment,fingerprint};';
  }else if(file==='simulation.ts'){
    edit('const slow = Math.max(0,...hostileZones.map(zone => zone.slow));',`const slow = ${g}.active(game)?0:Math.max(0,...hostileZones.map(zone => zone.slow));`);
    edit('  player.vx = (player.x-before.x)/DT;',`  ${g}.pose(game,before); player.vx = (player.x-before.x)/DT;`);
  }else if(file==='combat.ts'){
    const anchor='traceAttackContact(game,undefined,shot);';
    assert.equal(source.split(anchor).length,3);
    source=source.replaceAll(anchor,`if(shot.owner==='enemy'&&shot.damage>0)${g}.hit(game,'projectile',shot.id); `+anchor);
    edit("      applyPlayerDamage(game,zone.dps*DT,'zone',0))",`      (${g}.hit(game,'zone',zone.kind),applyPlayerDamage(game,zone.dps*DT,'zone',0)))`);
  }else if(file==='enemies.ts'){
    edit('    traceAttackContact(game,enemy);',`    ${g}.hit(game,'direct',enemy.id); traceAttackContact(game,enemy);`);
  }else if(file==='trialVersion.ts'){
    edit('seed<1001||seed>1024',`((seed<1001||seed>1024)&&!${fresh})`);
  }else{
    edit('job.seed>=1001&&job.seed<=1024',`((job.seed>=1001&&job.seed<=1024)||${g}.allowed.includes(job.seed))`);
  }
  return {...out,source};
}});

const {experiment,fingerprint}=await import('../../adaptive-difficulty-scheduled-pilot.mjs');
const lock={layouts,weapons,tactics,arms,ticks,fingerprint,script:digest(readFileSync(process.argv[1])),
  outcome:'Distinct native hostile damaging contact ticks / 180. Swept projectiles beyond occlusion, enemy damaging active zones, direct native attack collisions. Sample before HP/immunity gates. Excludes warning overlap, harmless control and unsupported uninstrumented effects.',
  path:'Layout/weapon/tactic-specific authored movement, aim and fire; ignore zone slowdown only in the measured window. Assert exact realized movement and aim on every tick.',
  analysis:'Average matching minus stale within optimizer, then difference of those effects. Resample whole layouts. Retain incomplete blocks and report no complete-case primary if cells fail.'};
function play(seed,weapon,tactic,arm,inputs){
  const key=digest(json([seed,weapon,tactic]));
  trace={path:[],contacts:[],turn:60+parseInt(key.slice(0,4),16)%61,
    direction:parseInt(key[4],16)%2?1:-1,aimRange:300+(seed%32)*6+weapons.indexOf(weapon)*2+tactics.indexOf(tactic)};
  const result=experiment(seed,weapon,tactic,...arm,inputs);
  return {...result,path:trace.path,contacts:trace.contacts};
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
        assert.equal(json(factual),json(replay),'Exact same-arm replay');
        const {row,path,contacts}=factual;
        assert.equal(path.length,ticks,'Incomplete opening window');
        assert.equal(new Set(path.map(p=>p[3])).size>1,tactic==='close','Unexpected longitudinal movement');
        const opening=row.room.waves.find(w=>w.trigger==='entry');
        assert.ok(opening?.births?.length,'Missing native opening births');
        for(const a of row.admissions)assert.deepEqual(a.planned,row.staged[a.wave].spawns[a.slot],'Native slot mismatch');
        const state={request:row.request,entry:row.entry,prefix:row.prefix,entryStep:row.entryStep,
          terrain:row.room.terrain,spent:opening.spent,path};
        if(reference)for(const key of Object.keys(state))assert.equal(json(state[key]),json(reference[key]),'Unmatched '+key);
        else reference=state;
        entries.push({arm,row,path,contacts,score:new Set(contacts.map(x=>x.offset)).size/ticks});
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
  writeFileSync(directory+'/qa-prescribed-v2.json',json(result)+'\n',{flag:'wx'});
  if(result.cells.some(c=>c.entries.some(e=>e.error)))process.exitCode=1;
}else if(mode==='lock'){
  const qa=JSON.parse(readFileSync(directory+'/qa-prescribed-v2.json'));
  assert.ok(qa.cells.every(c=>c.entries.every(e=>!e.error)),'QA gate failed');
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
