import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {driverV2} from './paired-bot-v2.mjs';
import {measure,rules} from './counter-benchmark-core.mjs';
import {weaponInput} from './three-weapon-proxy.mjs';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {distance,lineOfSight,waypoint} from '../src/crawler/geometry.ts';
import {DT,PLAYER_RADIUS} from '../src/crawler/simulation.ts';
import {chunkAt,chunkIndexAt,stripHash} from '../src/crawler/strip.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';

const profiles={
  echo:{range:420,bank:true,hold:45,wait:1},
  fan:{range:180,hold:45,wait:0},
  reed:{range:420,track:true,hold:45,wait:1}
};
const schedules={
  'sustain-stay':['sustain','sustain'],
  'close-stay':['close','close'],
  'sustain-close':['sustain','close'],
  'close-sustain':['close','sustain']
};
const seeds=Array.from({length:12},(_,i)=>1013+i);
const folder='production/qa/evidence/three-weapon-proxy-v2';
const activeCap=43200,technicalCap=45000,required=10;
const digest=value=>createHash('sha256').update(value).digest('hex');
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const pathFor=(seed,weapon,name)=>join(folder,`${seed}-${weapon}-${name}.json`);

export function styleAt(name,tick,anchor){
  return schedules[name][anchor!==undefined&&tick>=anchor?1:0];
}

export function profileInput(weapon,base,state,view){
  const settings=profiles[weapon];
  const aim=view.target;
  const firing=aim?distance(view.p,aim)<=settings.range&&lineOfSight(view.p,aim,view.solids,view.zones):base.fire;
  return weaponInput({...base,fire:firing},settings,state,view);
}

export function visibleScene(run){
  const {game:g}=run,p=g.player;
  const chunk=chunkAt(run,chunkIndexAt(p.y,true,run.chunks));
  const ordinary=chunk&&!chunk.landmark&&!chunk.gateOpen&&!run.descentOpen&&!g.boss?.hp&&!run.pairedRewards.current;
  if(!ordinary)return {};
  const walls=g.walls.filter(w=>Math.abs(w.y+w.h/2-p.y)<750);
  const enemies=g.enemies.filter(e=>e.homeChunk===chunk.index&&e.hp>0&&!e.entry&&
    !['submerged','reveal'].includes(e.phase));
  const target=enemies.filter(e=>lineOfSight(p,e,walls,g.zones))
    .sort((a,b)=>distance(p,a)-distance(p,b)||a.id-b.id)[0];
  return {room:chunk.index,walls,target,enemies};
}

function driveTactic(base,p,target,style,walls,arena){
  const range=distance(p,target),wanted=style==='close'?76:150;
  const offset=(range-wanted)/Math.max(1,range);
  const goal=Math.abs(range-wanted)>13?{
    x:p.x+(target.x-p.x)*offset,y:p.y+(target.y-p.y)*offset
  }:p;
  const next=waypoint(p,goal,PLAYER_RADIUS,walls,arena);
  return {...base,aimX:target.x,aimY:target.y,moveX:next.x-p.x,moveY:next.y-p.y};
}

function defending(p,g,enemies,base){
  return base.dodge||p.dodgeTime>0||
    g.projectiles.some(s=>s.owner==='enemy'&&[.06,.14,.22].some(t=>
      Math.hypot(s.x+t*s.vx-p.x,s.y+t*s.vy-p.y)<25))||
    enemies.some(e=>e.phase==='telegraph'&&e.timer<.24&&Math.hypot(e.aimX-p.x,e.aimY-p.y)<60);
}

export function bot(weapon,name){
  const driver=driverV2(weapon,'survival'),profile={cadence:{}};
  let anchor,skillRoom;
  return (run,scene)=>{
    const base=driver(run),g=run.game,p=g.player;
    const {room,walls,target,enemies}=scene;
    if(target&&anchor===undefined)anchor=g.tick+rules.switchAt;
    if(room===undefined||!enemies.length||defending(p,g,enemies,base))return {input:base};
    if(skillRoom!==room){skillRoom=room;Object.assign(profile,{target:undefined,seen:undefined});}
    const tactic=target?driveTactic(base,p,target,styleAt(name,g.tick,anchor),walls,
      g.arena?{...g.arena,solids:walls}:undefined):{...base,fire:false};
    return profileInput(weapon,tactic,profile,{p,target,solids:walls,zones:g.zones,tick:g.tick,ordinary:true});
  };
}

export function observer(name){
  let anchor,room,phase,samples=[];
  const stats=()=>({visible:0,near:0,shots:0,adequateWindows:0,fit:null});
  const metrics={before:stats(),after:stats()};
  return {metrics,get anchor(){return anchor;},sample({tick,home,range,shots,angle}){
    if(anchor===undefined)anchor=tick+rules.switchAt;
    const next=tick<anchor?'before':'after';
    if(next!==phase||home!==room){samples=[];room=home;phase=next;}
    const result=metrics[phase];
    result.visible++;result.near+=Number(range<=rules.closeRange);result.shots+=shots;
    const low=Math.max(0,tick-rules.lookback+1);
    samples=samples.filter(sample=>sample.tick>=low);
    samples.push({tick,range,shot:shots>0,aim:{x:Math.cos(angle),y:Math.sin(angle)}});
    if(!result.fit&&samples.length>=rules.minimumSamples){
      const state=measure(samples);
      result.adequateWindows++;
      if(state[styleAt(name,tick,anchor)==='close'?'bait':'crossfire'])result.fit={tick,home,...state};
    }
  }};
}

function simulate(seed,weapon,name,observe=true){
  const driver=bot(weapon,name),observed=observer(name);
  const controller=createStripController(seed,undefined,undefined,{
    ...trialOptions('depth',{ordinaryLimit:8},seed,10),weapon
  });
  const {run}=controller,g=run.game,p=g.player;
  const initial=stripHash(run),inputs=createHash('sha256');
  const layout=digest(JSON.stringify(run.chunks.map(({index,top,plan})=>[index,top,plan.shell,plan.walls])));
  let steps=0,bank=0,tracking=0,dodges=0,fireTicks=0,readyTicks=0,readyFireTicks=0;
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<activeCap&&steps<technicalCap&&run.pairedRewards.ordinaryClears<3){
      const scene=visibleScene(run);
      const {input,bank:bankAim,track}=driver(run,scene);
      const {tick}=g,shots=p.shots,range=scene.target?distance(p,scene.target):null;
      bank+=Number(!!bankAim);tracking+=Number(!!track);dodges+=Number(!!input.dodge);
      fireTicks+=Number(!!input.fire);
      if(range!==null&&p.shotCooldown<=DT+1e-8&&p.dodgeTime<=0&&p.attackReleaseTick===undefined){
        readyTicks++;readyFireTicks+=Number(!!input.fire);
      }
      inputs.update(JSON.stringify(input)+'\n');
      controller.step(input);steps++;
      if(observe&&range!==null&&g.tick===tick+1)
        observed.sample({tick,home:scene.room,range,shots:p.shots-shots,angle:p.angle});
    }
    const clears=run.pairedRewards.ordinaryClears,fights=run.pairedRewards.fights;
    const reason=g.status==='dead'?'defeat':clears===3?'three-clears':g.tick>=activeCap?'time-limit':'technical';
    return {seed,weapon,name,initial,end:stripHash(run),inputs:inputs.digest('hex'),layout,
      steps,ticks:g.tick,reason,clears,reachedThird:fights.length>=3,hp:p.hp,shots:p.shots,
      bank,tracking,dodges,fireTicks,readyTicks,readyFireTicks,anchor:observed.anchor??null,
      exposure:observed.metrics};
  }finally{controller.dispose();}
}

function lock(){
  const sources=['scripts/three-weapon-qualification.mjs','scripts/three-weapon-qualification.test.mjs',
    'scripts/three-weapon-proxy.mjs','scripts/personal-reed-proxy.mjs','scripts/paired-bot-v2.mjs',
    'scripts/paired-bot-controller.mjs','scripts/counter-benchmark-core.mjs',
    'design/research/personal-bot-proxy/three-weapon-qualification-v2.md',
    ...readdirSync('src/crawler',{recursive:true}).filter(f=>/\.(ts|tsx)$/.test(f)).map(f=>join('src/crawler',f))].sort()
    .map(file=>[file,digest(readFileSync(file))]);
  return {node:process.version,sources,sourceHash:digest(JSON.stringify(sources)),seeds,priorProfileDevelopment:[1001,1006],
    depth:10,profiles,schedules,rules,required,activeCap,technicalCap,skipRewards:true,
    scope:'Neutral development qualification only. Eight-clear game rule with a separate three-clear observation stop.'};
}

function report(){
  const cells=[];
  for(const weapon of Object.keys(profiles))for(const name of Object.keys(schedules)){
    const rows=seeds.map(seed=>read(pathFor(seed,weapon,name)));
    const count=predicate=>rows.filter(predicate).length;
    const [before,after]=schedules[name];
    const reached=count(r=>r.reachedThird),post=count(r=>r.exposure.after.fit),pre=count(r=>r.exposure.before.fit);
    const both=count(r=>r.exposure.before.fit&&r.exposure.after.fit);
    cells.push({weapon,name,assigned:rows.length,layouts:new Set(rows.map(r=>r.layout)).size,
      reached,pre,post,both,qualified:reached>=required&&post>=required&&(before===after||both>=required),
      defeats:count(r=>r.reason==='defeat'),technical:count(r=>r.reason==='technical'),timeouts:count(r=>r.reason==='time-limit'),
      noAnchor:count(r=>r.anchor===null),insufficientPost:count(r=>!r.exposure.after.fit&&!r.exposure.after.adequateWindows),
      shots:rows.reduce((n,r)=>n+r.shots,0),readyTicks:rows.reduce((n,r)=>n+r.readyTicks,0),
      readyFireTicks:rows.reduce((n,r)=>n+r.readyFireTicks,0),
      bank:rows.reduce((n,r)=>n+r.bank,0),tracking:rows.reduce((n,r)=>n+r.tracking,0),
      exactReplays:count(r=>r.repeatVerified),observerParity:count(r=>r.observerParity)});
  }
  assert.ok(cells.every(row=>row.layouts===seeds.length&&!row.technical&&row.exactReplays===1&&row.observerParity===1));
  const result={fingerprint:lock().sourceHash,cells,passed:cells.filter(r=>r.qualified).length,assigned:144};
  save(join(folder,'summary.json'),result);
  console.log(JSON.stringify(result,null,2));
}

function main([command,lo,hi]){
  const path=join(folder,'lock.json');
  if(command==='lock'){mkdirSync(folder,{recursive:true});save(path,lock());return;}
  assert.deepEqual(read(path),lock());
  if(command==='report'){report();return;}
  if(command==='shakedown'){
    for(const weapon of Object.keys(profiles))for(const name of Object.keys(schedules)){
      const row=simulate(1002,weapon,name);
      console.log(weapon,name,row.reason,row.clears,row.shots);
    }
    return;
  }
  assert.equal(command,'run');
  for(const seed of seeds.filter(s=>s>=Number(lo)&&s<=Number(hi))){
    for(const weapon of Object.keys(profiles))for(const name of Object.keys(schedules)){
      const file=pathFor(seed,weapon,name);
      if(existsSync(file))continue;
      const row=simulate(seed,weapon,name);
      if(seed===seeds[0]){
        assert.deepEqual(simulate(seed,weapon,name),row);
        const passive=simulate(seed,weapon,name,false);
        for(const key of ['inputs','end','initial'])assert.equal(passive[key],row[key]);
        row.repeatVerified=true;row.observerParity=true;
      }
      save(file,row);
    }
    console.log(seed+' complete');
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2));

