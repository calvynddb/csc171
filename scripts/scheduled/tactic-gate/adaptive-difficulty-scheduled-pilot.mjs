import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {bot,observer,visibleScene} from '../../three-weapon-qualification.mjs';
const compare=process.argv.includes('--compare'); const folder='production/qa/evidence/three-weapon-room-gate-v2'+(compare?'-comparison':'');
const seed=1001, room=4;
const config={seed,room,weapons:['reed','fan','echo'],styles:['close','sustain'],minimumTicks:45,
  rule:'Existing neutral qualification observer on real target samples and actual fire triggers. Both styles must qualify in the same indexed ordinary fight after the 90-tick anchor. No profile injections.',
  source:Object.fromEntries(['scripts/adaptive-difficulty-study.mjs','scripts/three-weapon-qualification.mjs','scripts/scheduled/tactic-gate/adaptive-difficulty-scheduled-pilot.mjs'].map(file=>[file,createHash('sha256').update(readFileSync(file)).digest('hex')]))};
mkdirSync(folder,{recursive:true});
writeFileSync(folder+'/lock.json',JSON.stringify(config,null,2),{flag:'wx'});
registerHooks({load(url,context,next){
  const result=next(url,context);
  if(!url.endsWith('/adaptive-difficulty-study.mjs'))return result;
  let source=Buffer.from(result.source).toString().replaceAll('\r','');
  function edit(from,to){assert.equal(source.split(from).length,2,from);source=source.replace(from,to);}
  edit('const {input}=drive(run,policy.visibleScene(run));','const {input}=globalThis.roomGate.input(run,drive);');
  edit('controller.step(input);','controller.step(input);globalThis.roomGate.sample();');
  return {...result,source};
}});
const {runArm}=await import('../../adaptive-difficulty-study.mjs');
const rows=[];
for(const weapon of config.weapons)for(const style of config.styles)for(const algorithm of (compare?['hill','walk','depth']:['hill'])){
  const name=style+'-stay', driver=bot(weapon,name), log=observer(name);
  let prior,entry;
  globalThis.roomGate={
    input(run,drive){
      const scene=visibleScene(run),g=run.game,p=g.player;
      prior=null;
      if(scene.room!==room)return drive(run,scene);
      entry??={hp:p.hp,x:p.x,y:p.y,build:p.build};
      if(scene.target)prior={g,p,tick:g.tick,shots:p.shots,range:Math.hypot(p.x-scene.target.x,p.y-scene.target.y)};
      return driver(run,scene);
    },
    sample(){
      if(!prior)return;
      const {g,p,tick,shots,range}=prior;
      if(g.tick===tick+1)log.sample({tick,home:room,range,shots:p.shots-shots,angle:p.angle});
    }
  };
  const start=performance.now();
  const result=runArm({seed,weapon,style:'sustain-stay'},algorithm,undefined,{
    mechanism:'sham',probeIndex:room,scheduled:true,
    budget:(_request,_slot,limit,depth,live)=>live?Math.min(limit,Math.max(depth===3?6:5,Math.round(limit*.8))):limit
  });
  const row={weapon,style,algorithm,entry,exposure:log.metrics,seconds:(performance.now()-start)/1000,final:result.final,
    outcome:result.assigned.find(value=>value.index===room),terrain:result.scheduled.commits[room]};
  const hill=rows.find(r=>r.weapon===weapon&&r.style===style&&r.algorithm==="hill"); rows.push(row);
  writeFileSync(folder+'/'+weapon+'-'+style+'-'+algorithm+'.json',JSON.stringify(row,null,2),{flag:'wx'});
  console.log(weapon,style,row.exposure.after.visible,Boolean(row.exposure.after.fit)); if(hill){assert.equal(row.terrain,hill.terrain,algorithm+" terrain");assert.deepEqual(row.entry,hill.entry,algorithm+" entry");}
}
for(const weapon of config.weapons){
  const [close,sustain]=rows.filter(row=>row.weapon===weapon&&row.algorithm==="hill");
  assert.deepEqual(close.entry,sustain.entry,weapon+' entry mismatch');
  assert.equal(close.terrain,sustain.terrain,weapon+' terrain mismatch');
}
const failed=rows.filter(row=>!row.exposure.after.fit).map(({weapon,style})=>[weapon,style]);
console.log(JSON.stringify({failed}));
if(failed.length)process.exitCode=1;


