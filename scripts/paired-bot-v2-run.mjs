import {Worker,isMainThread,workerData} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {driverV2 as driver} from './paired-bot-v2.mjs';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {PAIRED_TRACE_CONTENT,matchedDecisionOptions,readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {PAIRED_STARTERS,pairedRewardChoices} from '../src/crawler/pairedRewards.ts';
import {DT} from '../src/crawler/simulation.ts';

const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const calibration=process.argv[2]==='--calibrate';
assert.ok(calibration||process.argv[2]==='--evaluate');
const seeds=calibration?[1018]:[1020,1021,1022,1023];
const cases=[...PAIRED_STARTERS.map(w=>[w,'survival']),['reed','sustain'],['reed','burst']];
const source=hash(['controller','v2','v2-run'].map(n=>readFileSync('scripts/paired-bot-'+n+'.mjs','utf8')));
const config={scope:'development-only',source,seeds,cases,content:PAIRED_TRACE_CONTENT,protocol:3,
  attempts:1,ordinary:8,seconds:720,guard:45000,targets:'survival >= 36/48 reach six clears, >=24/48 reach eight, zero technical exits; intended tactic observed >=6/8 runs per Reed specialist'};
const dir='production/qa/evidence/bot-dev-v2/'+(calibration?'cal-'+source.slice(0,10):'evaluation');
mkdirSync(dir,{recursive:true});
const save=(path,data)=>writeFileSync(path,data,{flag:'wx'});
const lock=dir+'/lock.json';
if(!existsSync(lock))save(lock,JSON.stringify(config,null,2));
assert.deepEqual(JSON.parse(readFileSync(lock)),config);

function play(seed,weapon,persona,arm,mate,record){
  const c=createStripController(seed,undefined,undefined,{...matchedDecisionOptions(arm),tide:false,memory:null,
    plantedScreen:true,weapon,matchedRewards:{ordinaryLimit:8,...(mate?{mate}:{})}});
  const {run}=c,g=run.game,drive=driver(weapon,persona),inputs=[],damage=[],progress=[];
  try{
    const logs=new Set();
    const initialHp=g.player.hp;
    while(!run.finished&&g.status!=='dead'&&g.tick<720/DT&&inputs.length<45000){
      logs.add(g.live);
      const input=drive(run);
      if(record)assert.equal(JSON.stringify(input),JSON.stringify(record.inputs[inputs.length]));
      inputs.push(input);
      const hp=g.player.hp;
      c.step(record?record.inputs[inputs.length-1]:input);
      if(g.player.hp<hp)damage.push([g.tick,hp-g.player.hp,g.player.hp,g.boss?.action??null]);
      if(g.tick%900===0)progress.push([g.tick,g.player.hp,run.pairedRewards.ordinaryClears,g.player.shots,Math.round(g.player.x),Math.round(g.player.y)]);
    }
    const trace=readDecisionTrace(g);
    const efficiency=[...logs].map(l=>[l.shots,l.hitShots.size+(l.expiredHitShots??0)]);
    const result={efficiency,arm,initialHp,end:g.status==='dead'?'defeat':run.finished?'limit':g.tick>=720/DT?'time':'technical',
      tick:g.tick,clears:run.pairedRewards.ordinaryClears,hp:g.player.hp,shots:g.player.shots,damage,progress,
      state:stripHash(run),inputHash:hash(inputs),traceHash:hash(trace),reward:run.pairedRewards,trace,inputs};
    if(record)assert.equal(hash(result),hash(record));
    return result;
  }finally{c.dispose();}
}
if(isMainThread){
  const workers=Array.from({length:8},(_,index)=>new Worker(new URL(import.meta.url),{workerData:index,argv:process.argv.slice(2)}));
  await Promise.all(workers.map(w=>new Promise((resolve,reject)=>w.on('error',reject).on('exit',code=>code?reject(Error(String(code))):resolve()))));
}else for(const [i,seed] of seeds.entries())for(const [j,[weapon,persona]] of cases.entries()){
  if(j!==workerData)continue;
  const id=[seed,weapon,persona].join('-'),path=dir+'/'+id+'.json.gz';
  const arms=(i+j)%2?['adaptive','depth']:['depth','adaptive'];
  const prior=existsSync(path)?JSON.parse(gunzipSync(readFileSync(path))):null;
  if(prior){assert.equal(prior.source,source);assert.equal(prior.id,id);}
  if(prior&&!process.argv.includes('--verify'))continue;
  const rows=[],checks=[];
  for(const arm of arms){
    const mate=rows.length?pairedRewardChoices(rows[0].reward.entries):undefined;
    const row=play(seed,weapon,persona,arm,mate,prior?.rows[rows.length]);
    if(!prior){
      const replay=play(seed,weapon,persona,arm,mate,row);
      checks.push({arm,original:hash(row),rerun:hash(replay)});
    }
    rows.push(row);
  }
  assert.equal(rows[0].initialHp,rows[1].initialHp);
  if(!prior)save(path,gzipSync(JSON.stringify({source,id,seed,weapon,persona,rows,checks,verified:true})));
  console.log(id,rows.map(r=>[r.arm,r.end,r.clears,r.tick]));
}