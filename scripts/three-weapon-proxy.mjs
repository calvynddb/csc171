import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {auditTrial} from './descent-trial.mjs';
import {driverV2} from './paired-bot-v2.mjs';
import {cadenceGate,measure} from './personal-reed-proxy.mjs';
import {exportTrial,finishTrial,trialContent,trialOptions} from '../src/crawler/descentTrial.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {pairedRewardOptions,startPairedStudy} from '../src/crawler/pairedStudy.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {BOUNDARY,distance,lineOfSight,wallHit} from '../src/crawler/geometry.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {DT} from '../src/crawler/simulation.ts';

const weapons=['echo','fan','reed'];
const content=trialContent(10), trainSeed=1001, smokeSeed=1006;
const activeCap=43200, clearCap=8;
const output='production/qa/evidence/three-weapon-proxy-v1';
const digest=value=>createHash('sha256').update(value).digest('hex');
const read=path=>JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));
const save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx'});

function totals(rows,activity=rows){
  const sum=select=>activity.reduce((n,row)=>n+select(row),0);
  const ranges=sum(row=>row.rangeSamples),close=sum(row=>row.range.close);
  const coverOpportunities=sum(row=>row.coverOpportunities);
  return {...measure(rows),ranges,close,closeShare:ranges?close/ranges:null,
    coverShots:sum(row=>row.coverShots),coverOpportunities,dodges:sum(row=>row.dodges),
    bouncedDamage:activity.length&&activity.every(row=>Number.isFinite(row.bouncedDamage))?sum(row=>row.bouncedDamage):null};
}

function metrics(room,activity){
  const ticks=Math.round(room.clearTimeSec*60),{combat}=room;
  assert.ok(Number.isFinite(combat.firingShare)&&Number.isInteger(combat.weaponTriggers));
  return {room:room.room,died:room.died,ticks,firing:Math.round(ticks*combat.firingShare),
    triggers:combat.weaponTriggers,ready:combat.attackEvidence?.readyTicks??null,
    range:{...activity?.range},rangeSamples:activity?.rangeSamples??0,dodges:activity?.dodges??0,
    coverShots:activity?.coverShots??0,coverOpportunities:activity?.coverOpportunities??0,
    bouncedDamage:activity?.bouncedDamage??null};
}

export function tally(rooms){
  const known=rooms.filter(room=>Array.isArray(room.qualification?.families));
  const evaluated=known.filter(room=>room.decision);
  const fitting=room=>new Set(room.qualification?.families.map(value=>value.family));
  const options=room=>[...(room.decision.alternatives??[]),...(room.decision.flexAlternatives??[])];
  const eligible=evaluated.filter(room=>options(room).some(x=>fitting(room).has(x.family)));
  const selected=rooms.filter(room=>room.selected&&room.selected!=='open-gate'&&!room.fallback);
  const admitted=selected.filter(room=>room.decision?.admitted?.length&&
    room.births?.length===room.decision.admitted.length);
  const positive=rooms.filter(room=>room.effect);
  const familyEffect={"both-released":"crossfire","paired-bait-release":"bait","physical-block":"screen"};
  return {ordinaryRooms:rooms.length,observedDecisions:rooms.filter(room=>room.decision).length,
    observedTacticQualification:known.filter(room=>room.qualification.families.length).length,
    loggedQualifiedLegalAlternatives:eligible.length,comparableLegalOpportunityDenominator:null,
    detectorCoverageMissing:rooms.length-known.length,
    anyReserveAdmitted:rooms.filter(room=>room.decision?.admitted?.length&&
      room.births?.length===room.decision.admitted.length).length,
    choiceFamilies:selected.map(room=>room.selected),selectedAdmissions:admitted.map(room=>room.selected),
    incidentalBindings:rooms.filter(room=>room.incidental).map(room=>room.incidental),
    verifiedNativeEvents:positive.map(room=>({room:room.room,tick:room.effect.tick,
      family:familyEffect[room.effect.type]??null,type:room.effect.type,
      observedTacticOverlap:room.qualification?.families?
        fitting(room).has(familyEffect[room.effect.type]):null})),
    hasVerifiedNativeEvent:positive.length?true:rooms.some(room=>['missing','censored'].includes(room.status))?null:false,
    compatibleHistoricalFitAndExecution:null,
    statuses:Object.fromEntries([...new Set(rooms.map(room=>room.status))].map(status=>[
      status,rooms.filter(room=>room.status===status).length]))};
}

function inspect(downloads){
  return Object.fromEntries(weapons.map(weapon=>{
    const filename='below-the-bell-DEV-bot-calibration-'+weapon+'-1001-DEV-01-0.json';
    const path=join(downloads,filename),raw=read(path);
    assert.equal(raw.mode,'bot-calibration-dev');
    assert.equal(raw.purpose,'bot-calibration');
    assert.equal(raw.contentVersion,content);
    assert.equal(raw.presentation,'art-13');
    assert.equal(raw.complete,true);
    assert.equal(raw.weapon,weapon);
    assert.equal(raw.seed,trainSeed);
    assert.equal(raw.pair.weapon,weapon);
    const audit=auditTrial(exportTrial(raw.pair,10));
    assert.deepEqual(audit.assigned.map(arm=>arm.director),['depth','adaptive']);
    const sourceHash=digest(readFileSync(path));
    const duplicate=join(downloads,filename.replace(/\.json$/,' (1).json'));
    const arms=raw.pair.stages.map(({director,result},index)=>{
      assert.equal(result.reason,'limit');
      assert.equal(result.metrics.ordinaryClears,clearCap);
      const last=new Map();
      for(const row of result.behavior){
        if(!last.has(row.chunk)||last.get(row.chunk).tick<row.tick)last.set(row.chunk,row);
      }
      const rows=result.rooms.map(room=>metrics(room));
      const activity=[...last.values()];
      const bouncedWindows=result.decisionTrace.rooms.flatMap(room=>room.waves)
        .filter(wave=>(wave.atDecision?.fresh?.counts?.bouncedDamage??0)>0).length;
      return {director,rows,activity,bouncedWindows,counters:tally(audit.assigned[index].rooms)};
    });
    const target=totals(arms.flatMap(arm=>arm.rows),arms.flatMap(arm=>arm.activity));
    assert.ok(target.triggers&&target.readyPerTrigger!==null);
    const profile={hold:Math.max(1,Math.min(45,Math.round(target.firing/target.triggers))),
      wait:Math.min(12,Math.round(target.readyPerTrigger/4)),closeRange:weapon==='fan'&&target.closeShare>=0.75?140:null,
      bank:weapon==='echo'&&arms.some(arm=>arm.bouncedWindows>0),track:weapon==='reed'};
    return [weapon,{filename,sourceHash,duplicateExcluded:existsSync(duplicate)&&digest(readFileSync(duplicate))===sourceHash,
      target,profile,arms:arms.map(({director,rows,activity,bouncedWindows,counters})=>({
        director,metrics:totals(rows,activity),bouncedWindows,counters}))}];
  }));
}

// Static one-bounce aim. Match the projectile's three-pixel stone sweep and
// discard edge/corner and competing-wall paths before issuing ordinary aim.
export function bankAim(origin,target,walls){
  const radius=3;
  let best=null;
  for(const wall of walls){
    const faces=[
      ['x',wall.x-radius,wall.y,wall.y+wall.h,-1],['x',wall.x+wall.w+radius,wall.y,wall.y+wall.h,1],
      ['y',wall.y-radius,wall.x,wall.x+wall.w,-1],['y',wall.y+wall.h+radius,wall.x,wall.x+wall.w,1]
    ];
    for(const [axis,face,low,high,side] of faces){
      if((origin[axis]-face)*side<12||(target[axis]-face)*side<12)continue;
      const reflected={...target,[axis]:2*face-target[axis]};
      const dx=reflected.x-origin.x,dy=reflected.y-origin.y,length=Math.hypot(dx,dy);
      if(length>=620||length>=(best?.length??Infinity))continue;
      const bounce=wallHit(origin,dx,dy,wall,radius);
      if(!bounce||bounce.nx&&bounce.ny)continue;
      const point={x:origin.x+dx*bounce.t,y:origin.y+dy*bounce.t};
      const other=point[axis==='x'?'y':'x'];
      if(Math.abs(point[axis]-face)>1e-6||other<low+6||other>high-6)continue;
      if(walls.some(solid=>{
        const h=wallHit(origin,dx,dy,solid,radius);
        return solid!==wall&&h&&h.t<=bounce.t+1e-7;
      }))continue;
      const start={x:point.x+bounce.nx*0.25,y:point.y+bounce.ny*0.25};
      if(walls.some(solid=>wallHit(start,target.x-start.x,target.y-start.y,solid,radius)))continue;
      best={aimX:point.x,aimY:point.y,length};
    }
  }
  return best;
}

export function weaponInput(base,settings,state,view){
  const {p,target,solids,tick,ordinary}=view;
  const visible=target&&lineOfSight(p,target,solids);
  const previousTarget=state.target;
  state.target=ordinary&&visible?{id:target.id,x:target.x,y:target.y,tick}:undefined;
  if(ordinary&&visible)state.seen=state.target;
  if(!ordinary)state.seen=undefined;
  let input=base,bank=false,track=false;
  if(ordinary&&!base.dodge){
    if(settings.closeRange&&base.fire&&Math.hypot(p.x-base.aimX,p.y-base.aimY)>=settings.closeRange)
      input={...base,fire:false};
    if(settings.track&&base.fire&&visible&&previousTarget?.id===target.id&&previousTarget.tick===tick-1){
      const step=distance(previousTarget,target);
      if(step>0.05&&step<=4){
        const lead=Math.min(9,distance(p,target)/(580*DT));
        const aim={x:target.x+(target.x-previousTarget.x)*lead,y:target.y+(target.y-previousTarget.y)*lead};
        if(lineOfSight(p,aim,solids)){input={...input,aimX:aim.x,aimY:aim.y};track=true;}
      }
    }
    if(settings.bank&&!visible&&state.seen&&tick-state.seen.tick<=36){
      const aim=bankAim(p,state.seen,solids);
      if(aim){input={...input,aimX:aim.aimX,aimY:aim.aimY,fire:true};bank=true;}
    }
  }
  input=cadenceGate(input,{shots:p.shots,ordinary,ready:p.shotCooldown<=DT+1e-8&&
    p.dodgeTime<=0&&p.attackReleaseTick===undefined},settings,state.cadence);
  return {input,bank:bank&&input.fire,track:track&&input.fire};
}

export function proxy(weapon,settings){
  const original=driverV2(weapon,'survival'),state={cadence:{}};
  return run=>{
    const base=original(run);
    if(!settings)return {input:base};
    const g=run.game,ordinary=g.room==='combat'&&!g.boss&&!run.descentOpen&&!run.pairedRewards.current&&Number.isFinite(base.aimX);
    const target=ordinary?g.enemies.find(enemy=>enemy.hp>0&&enemy.x===base.aimX&&enemy.y===base.aimY):undefined;
    return weaponInput(base,settings,state,{p:g.player,target,solids:g.arena?.solids??[...BOUNDARY,...g.walls],tick:g.tick,ordinary});
  };
}

function simulate(pair,index,profile){
  const {seed,weapon}=pair,arm=pair.stages[index].director;
  assert.equal(seed,smokeSeed);
  const rewards=pairedRewardOptions(pair),drive=proxy(weapon,profile),rooms=[];
  let live;
  const controller=createStripController(seed,undefined,undefined,{...trialOptions(arm,rewards,seed,10),weapon},
    room=>rooms.push(metrics(room,live)));
  const {run}=controller,{game:g}=run;
  let steps=0,bankFrames=0,trackingFrames=0;
  const inputDigest=createHash('sha256');
  try{
    while(!run.finished&&g.status!=='dead'&&g.tick<activeCap&&steps<45000){
      live=g.live;
      const {input,bank,track}=drive(run);
      if(bank)bankFrames++;
      if(track)trackingFrames++;
      inputDigest.update(JSON.stringify(input)+'\n');
      controller.step(input);steps++;
    }
    const ordinaryClears=run.pairedRewards.ordinaryClears;
    const reason=g.status==='dead'?'defeat':ordinaryClears===clearCap?'limit':g.tick===activeCap?'timeLimit':null;
    assert.ok(reason,'Technical cap reached without a gameplay endpoint');
    assert.equal(rooms.filter(row=>!row.died).length,ordinaryClears);
    const rewardLedger=pairedRewardLedger(run.pairedRewards,rewards);
    assert.ok(rewardLedger.entries.every(entry=>entry.picks.length===0));
    const completed=finishTrial(pair,index,{reason,status:reason==='defeat'?'dead':'finished',
      metrics:{ordinaryClears},rewardLedger,decisionTrace:readDecisionTrace(g),
      reinforcements:run.researchReinforcement.records},run.pacing,10);
    assert.notEqual(completed,pair);
    return {completed,summary:{weapon,arm,reason,ordinaryClears,tick:g.tick,hp:g.player.hp,steps,
      bankFrames,trackingFrames,inputHash:inputDigest.digest('hex'),endHash:stripHash(run),
      metrics:totals(rooms.filter(room=>!room.died)),rooms,rewards:rewardLedger.entries.map(entry=>({
        milestone:entry.milestone,picks:entry.picks,status:entry.status}))}};
  }finally{controller.dispose();}
}

function config(downloads){
  const files=['scripts/three-weapon-proxy.mjs','scripts/paired-bot-controller.mjs','scripts/paired-bot-v2.mjs',
    'scripts/personal-reed-proxy.mjs','scripts/descent-trial.mjs',
    'design/research/personal-bot-proxy/three-weapon-qualification.md',
    ...readdirSync('src/crawler',{recursive:true}).filter(file=>/\.(ts|tsx)$/.test(file)).map(file=>join('src/crawler',file))].sort();
  return {content,trainSeed,smokeSeed,activeCap,clearCap,node:process.version,
    source:digest(JSON.stringify(files.map(file=>[file,digest(readFileSync(file))]))),
    scope:'Qualification only. Generic first arm and profiled first arm on the same layout; one complete Reed integration pair.',
    training:inspect(downloads)};
}

function main([command,downloads]){
  assert.ok(['lock','smoke'].includes(command)&&downloads,'Use lock or smoke with the personal Downloads folder.');
  const lock=config(downloads),lockPath=join(output,'lock.json');
  mkdirSync(output,{recursive:true});
  if(command==='lock'){save(lockPath,lock);return;}
  assert.deepEqual(read(lockPath),lock);
  for(const weapon of weapons){
    const first=startPairedStudy('DEV-01',weapon,(smokeSeed-trainSeed)*2);
    assert.equal(first.seed,smokeSeed);
    assert.equal(first.stages[0].director,'depth');
    const generic=simulate(first,0),profiled=simulate(first,0,lock.training[weapon].profile);
    const repeat=simulate(first,0,lock.training[weapon].profile);
    assert.deepEqual(repeat.summary,profiled.summary);
    const evidence={generic:generic.summary,profiled:profiled.summary,repeatVerified:true};
    if(weapon==='reed'){
      const second=simulate(profiled.completed,1,lock.training[weapon].profile);
      const raw=exportTrial(second.completed,10);
      assert.equal(auditTrial(raw).assigned.length,2);
      evidence.integration=second.summary;
      save(join(output,'reed-smoke-pair.json'),JSON.parse(raw));
    }
    save(join(output,weapon+'.json'),evidence);
    console.log(weapon,JSON.stringify(evidence,[ 'generic','profiled','integration','reason','ordinaryClears','bankFrames','trackingFrames','repeatVerified']));
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2));

