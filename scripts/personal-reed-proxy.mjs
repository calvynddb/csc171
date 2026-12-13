import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {driverV2} from './paired-bot-v2.mjs';
import {trialContent,trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {DT} from '../src/crawler/simulation.ts';

const digest=value=>createHash('sha256').update(value).digest('hex');
const hash=value=>digest(JSON.stringify(value));
const cap=43200,clearCap=8;
const calibration=[1003,1004],validation=[1006,1009,1012,1019];
const reference='generic',cooldown='cooldown-only',pause='cooldown-and-pause';
const output='production/qa/evidence/personal-reed-proxy-v1';
const plan='design/research/personal-bot-proxy/plan.md';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx'});

function source(dir,name,expected){
  const bytes=readFileSync(join(dir,name));
  assert.equal(digest(bytes),expected,`Unexpected source bytes for ${name}`);
  return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
}

export function measure(rows){
  const sum=key=>rows.reduce((total,row)=>total+row[key],0);
  const ticks=sum('ticks'),firing=sum('firing'),triggers=sum('triggers');
  const readinessRows=rows.filter(row=>row.ready!==null);
  const ready=readinessRows.length?readinessRows.reduce((total,row)=>total+row.ready,0):null;
  return {rooms:rows.length,ticks,firing,triggers,ready,readinessRooms:readinessRows.length,
    fireShare:ticks?firing/ticks:null,triggersPerMinute:ticks?3600*triggers/ticks:null,
    readyPerTrigger:readinessRows.length===rows.length&&triggers?ready/triggers:null};
}

function roomMetrics(room){
  const {combat,clearTimeSec}=room;
  assert.ok(combat&&Number.isFinite(combat.firingShare)&&Number.isInteger(combat.weaponTriggers));
  const ticks=Math.round(clearTimeSec*60);
  return {ticks,firing:Math.round(combat.firingShare*ticks),triggers:combat.weaponTriggers,
    ready:combat.attackEvidence?.readyTicks??null};
}

export function cadenceGate(input,{shots,ready,ordinary},settings,state){
  if(!ordinary){Object.assign(state,{shots,hold:0,wait:0});return input;}
  if(state.shots===undefined)state.shots=shots;
  if(shots!==state.shots){Object.assign(state,{shots,hold:settings.hold-1,wait:settings.wait});}
  if(!input.fire||input.dodge)return input;
  if(ready&&state.wait>0){state.wait--;return {...input,fire:false};}
  if(ready)return input;
  if(state.hold>0){state.hold--;return input;}
  return {...input,fire:false};
}

function fit(dir){
  const pairHash='1a1813ed9eb6df1c429dcb355641f21cf960108dfb2d7dd04cdc38e520bd7a91';
  const sessionHash='d9cab2ef52612b8d14c03285f2fb7d51b978b87c8c884c8b163b013383889574';
  const pair=source(dir,'below-the-bell-pair-DEV-02-2.json',pairHash);
  const session=source(dir,'below-the-bell-session-b84e8bb2-da45-4990-9c69-ccd6eda0d1f7.json',sessionHash);
  assert.equal(pair.weapon,'reed');assert.equal(pair.seed,1002);
  assert.equal(pair.stages.length,2);
  assert.equal(session.meta.weapon,'reed');assert.equal(session.meta.seed,171);
  const arms=pair.stages.map(({director,result})=>{
    assert.equal(result.contentVersion,'strip-50+btb-pair-director-19');
    assert.equal(result.rooms.length,8);
    assert.ok(result.rooms.every(room=>!room.died));
    return {director,rows:result.rooms.map(roomMetrics)};
  });
  assert.equal(session.meta.contentVersion,'strip-51+btb-1');
  const human=measure(arms.flatMap(arm=>arm.rows));
  assert.ok(human.triggers>0&&human.readyPerTrigger!==null);
  const hold=Math.max(1,Math.min(30,Math.round(human.firing/human.triggers)));
  const wait=Math.max(1,Math.min(12,Math.round(human.readyPerTrigger/4)));
  return {training:{seed:1002,content:pair.stages[0].result.contentVersion,sha256:pairHash,
    aggregate:human,arms:arms.map(({director,rows})=>({director,...measure(rows)}))},
  transfer:{seed:171,content:session.meta.contentVersion,sha256:sessionHash,
    aggregate:measure(session.rooms.filter(room=>!room.died).map(roomMetrics))},
  profiles:{[cooldown]:{hold,wait:0},[pause]:{hold,wait}}};
}

function simulate(seed,policy,profile){
  assert.ok([...calibration,...validation].includes(seed));
  let live;
  const rooms=[], state={},inputDigest=createHash('sha256');
  const baseline=driverV2('reed','survival');
  const c=createStripController(seed,undefined,undefined,{...trialOptions('depth',{ordinaryLimit:clearCap},seed,10),
    weapon:'reed'},room=>{
    if(!room.died)rooms.push({...roomMetrics(room),range:{...live.range},rangeSamples:live.rangeSamples});
  });
  const {run}=c,{game:g}=run;
  let steps=0,changed=0;
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<cap&&steps<45000){
      live=g.live;
      const base=baseline(run),p=g.player;
      const input=policy===reference?base:cadenceGate(base,{shots:p.shots,
        ordinary:g.room==='combat'&&!run.descentOpen&&!run.pairedRewards.current&&Number.isFinite(base.aimX),
        ready:p.shotCooldown<=DT+1e-8&&p.dodgeTime<=0&&p.attackReleaseTick===undefined},profile,state);
      if(base!==input)changed++;
      if(policy!==reference)assert.ok(input.fire===base.fire||input.fire===false);
      inputDigest.update(JSON.stringify(input)+'\n');
      steps++;c.step(input);
    }
    const clears=run.pairedRewards.ordinaryClears;
    const end=g.status==='dead'?'defeat':clears===clearCap?'clears':g.tick===cap?'time':'technical';
    assert.equal(rooms.length,clears);
    assert.ok(run.pairedRewards.entries.every(entry=>entry.picks.length===0));
    return {seed,policy,end,clears,tick:g.tick,hp:g.player.hp,steps,changed,rooms,metrics:measure(rooms),
      state:stripHash(run),input:inputDigest.digest('hex'),
      rewards:run.pairedRewards.entries.map(({milestone,appliedTick,picks})=>({milestone,appliedTick,picks}))};
  }finally{c.dispose();}
}

const total=(rows,key)=>rows.reduce((n,row)=>n+row[key],0);
const error=(rows,target)=>rows.some(row=>row.metrics.fireShare===null)?null:
  rows.reduce((n,row)=>n+Math.abs(row.metrics.fireShare-target),0)/rows.length;
function lock(downloads){
  const dir='src/crawler';
  const files=[plan,'scripts/personal-reed-proxy.mjs','scripts/paired-bot-controller.mjs','scripts/paired-bot-v2.mjs',
    ...readdirSync(dir,{recursive:true}).map(file=>join(dir,file)).filter(file=>/\.(ts|tsx)$/.test(file))].sort();
  return {content:trialContent(10),arm:'depth',seedSets:{calibration,validation},cap,clearCap,
    runtime:process.version,source:hash(files.map(file=>[file,digest(readFileSync(file))])),...fit(downloads)};
}

function stage(seeds,policyOrder,config,folder){
  return seeds.flatMap((seed,index)=>{
    const order=index%2?[...policyOrder].reverse():policyOrder;
    return order.map(policy=>{
      const path=`${output}/${folder}-${seed}-${policy}.json`;
      if(existsSync(path))return read(path);
      const row=simulate(seed,policy,config.profiles[policy]);
      save(path,row);console.log(folder,seed,policy,row.end,row.clears);
      return row;
    });
  });
}

function main([command,downloads]){
  assert.ok(['lock','calibrate','validate'].includes(command)&&downloads,'Specify lock, calibrate, or validate and the Downloads folder.');
  const config=lock(downloads),lockPath=output+'/lock.json';
  mkdirSync(output,{recursive:true});
  if(command==='lock'){
    if(!existsSync(lockPath))save(lockPath,config);
    assert.deepEqual(read(lockPath),config);return;
  }
  assert.deepEqual(read(lockPath),config);
  const train=config.training.aggregate.fireShare,transfer=config.transfer.aggregate.fireShare;
  const selectionPath=output+'/selection.json';
  if(command==='calibrate'){
    const rows=stage(calibration,[reference,cooldown,pause],config,'calibration');
    const assess=policy=>{
      const runs=rows.filter(row=>row.policy===policy);
      return {policy,clears:total(runs,'clears'),error:error(runs,train),technical:runs.filter(row=>row.end==='technical').length};
    };
    const base=assess(reference),candidates=[assess(cooldown),assess(pause)];
    const choice=candidates.filter(row=>!row.technical&&row.clears>=base.clears-2&&row.error!==null&&row.error<base.error)
      .sort((a,b)=>a.error-b.error)[0];
    const record={selected:choice?.policy??cooldown,qualified:!!choice,base,candidates};
    if(!existsSync(selectionPath))save(selectionPath,record);
    assert.deepEqual(read(selectionPath),record);console.log(record);return;
  }
  const {selected}=read(selectionPath);
  const rows=stage(validation,[reference,selected],config,'validation');
  const reruns=stage([validation[0]],[reference,selected],config,'repeat');
  for(const repeat of reruns)assert.deepEqual(repeat,rows.find(row=>row.seed===repeat.seed&&row.policy===repeat.policy));
  const summary=[reference,selected].map(policy=>{
    const runs=rows.filter(row=>row.policy===policy);
    return {policy,runs:runs.length,tallies:measure(runs.flatMap(row=>row.rooms)),
      reach:Array.from({length:clearCap},(_,index)=>runs.filter(row=>row.clears>index).length),
      ends:Object.fromEntries(['defeat','clears','time','technical'].map(end=>[end,runs.filter(row=>row.end===end).length])),
      calibrationError:error(runs,train),transferError:error(runs,transfer)};
  });
  const result={reruns:reruns.length,selection:read(selectionPath),summary,runHashes:rows.map(row=>hash(row))};
  const path=output+'/validation.json';
  if(!existsSync(path))save(path,result);
  assert.deepEqual(read(path),result);console.log(JSON.stringify(result,null,2));
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main(process.argv.slice(2));
