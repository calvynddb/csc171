import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {gunzipSync, gzipSync} from 'node:zlib';

const archive='production/qa/evidence/next-room-checkpoint-dev-v1';
const root='production/qa/evidence/native-triplet-gate-v2';
const seeds=[73301,73302,73303,73304];
const schedules=['close-close','close-sustain','sustain-close','sustain-sustain'];
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=file=>JSON.parse(readFileSync(file));
const save=(file,x)=>writeFileSync(file,JSON.stringify(x,null,2)+'\n',{flag:'wx'});
const edit=(source,needle,replacement)=>{
  assert.equal(source.split(needle).length,2,needle);
  return source.replace(needle,replacement);
};

// Adapt the locked checkpoint harness in this process. Its source, inputs, and evidence stay intact.
registerHooks({load(url,context,next){
  const result=next(url,context);
  const path=new URL(url).pathname;
  if(!/\/(next-room-checkpoint\.mjs|planner\.ts|researchDepth\.ts)$/.test(path))return result;
  let source=Buffer.from(result.source).toString().replaceAll('\r\n','\n');
  if(path.endsWith('/planner.ts'))return {...result,source:source+'\nexport {legalOffers,seedOffers};\n'};
  if(path.endsWith('/researchDepth.ts'))return {...result,source:source+'\nexport {redraw};\n'};
  source=edit(source,"const root='production/qa/evidence/next-room-checkpoint-dev-v1';",`const root='${root}';`);
  source=edit(source,'const seeds=[73201,73202,73203,73204];',`const seeds=${JSON.stringify(seeds)};`);
  source=edit(source,'||[73201,73202,73203,73204].includes(seed)',`||${JSON.stringify(seeds)}.includes(seed)`);
  source=edit(source,"weapons:['reed','fan','echo']","weapons:['fan']");
  source=edit(source,"arms:['fresh','delayed','sham','productionAge','neutral','nextRoom']","arms:['fresh','delayed','sham']");
  source=edit(source,"const driver=weapon=>({close:upgradedBot(weapon,'close-stay'),sustain:upgradedBot(weapon,'sustain-stay')});",
    "const {pilotDriver:driver}=await import('./native-triplet-policy.mjs');");
  source=edit(source,'  const start={rooms:result.rooms,offers:result.offers}, key=result.key;',
    `  const original={rooms:result.rooms,offers:result.offers}, key=result.key;
  const offersRepaired=!p.legalOffers(original.offers,original.rooms[2],common);
  const start={...original,offers:offersRepaired?p.seedOffers(original.rooms[2],common):original.offers};`);
  source=edit(source,'  const baseline=makeStage(start);','  const baseline=makeStage(original);');
  source=edit(source,'  if(!feasible(start))return {blocked:', '  if(!feasible(start))return {offersRepaired,blocked:');
  source=edit(source,'return {key,base:', 'return {key,offersRepaired,base:');
  source=source.slice(0,source.indexOf('const [command,selection]='));
  assert.ok(source.endsWith('}\n'));
  return {...result,source:source+'\nexport {choose,job};\n'};
}});

const {choose,job}=await import('./next-room-checkpoint.mjs');
const [p,d,{stripFightDepth},{shapeStripCommit},{ENEMIES,AFFIXES}]=await Promise.all([
  import('../src/crawler/planner.ts'),import('../src/crawler/researchDepth.ts'),
  import('../src/crawler/difficulty.ts'),import('../src/crawler/stripPlanning.ts'),import('../src/crawler/content.ts'),
]);
const prior=read(archive+'/lock.json');
const fingerprint={...prior.source,...Object.fromEntries(['scripts/native-triplet-gate.mjs','scripts/native-triplet-policy.mjs']
  .map(file=>[file,sha(readFileSync(file))]))};
const lock={seeds,schedules,weapon:'fan',gate:prior.gate,source:fingerprint,protocol:sha(readFileSync(root+'/protocol.md'))};
const fileFor=(seed,schedule)=>`${root}/${seed}-fan-${schedule}.json.gz`;
const parsed=file=>JSON.parse(gunzipSync(readFileSync(file)));
const spend=wave=>wave.spawns.reduce((n,s)=>n+ENEMIES[s.kind].cost+(s.affix?AFFIXES[s.affix].cost:0),0);
const shell=room=>[room.h,room.shell,room.cover,room.theme,room.quirk,room.walls,room.traps,room.budget,
  room.waves.map(w=>[w.trigger,w.side,w.at,w.altPads,w.spawns.map(s=>[s.x,s.y]),spend(w)])];
const roster=room=>room.waves.flatMap(w=>w.spawns.map(s=>[s.kind,s.affix]));
const digest=x=>sha(JSON.stringify(x));

function depthAudit(capture){
  const {native,build,fresh}=capture;
  const index=prior.target, slot=index%3;
  const buildRequest=profile=>d.researchDepthRequest({...native.req,build,profile});
  const emit=profile=>{
    const req=buildRequest(profile);
    const base=p.planRules(req);
    const shape=result=>shapeStripCommit(index,result,req,native.gated,null,true,native.roomier).plan;
    const neutral=shape(base);
    const rooms=[...base.rooms];
    rooms[slot]=d.redraw(rooms[slot],req,stripFightDepth(index),index);
    const drawn=shape({...base,rooms});
    const fallback=digest(shell(neutral))!==digest(shell(drawn));
    const final=fallback?neutral:drawn;
    assert.equal(digest(shell(final)),digest(shell(neutral)));
    return {final,neutral,fallback,nativeShellMatch:digest(shell(final))===digest(shell(capture.original))};
  };
  const actual=emit(fresh);
  assert.deepEqual(actual,emit(capture.old),'Depth planner read tactic history');
  return {sharedNeutralShell:true,nativeShellMatch:actual.nativeShellMatch,fallback:actual.fallback,
    changedRoster:digest(roster(actual.final))!==digest(roster(actual.neutral))};
}

const [command,id]=process.argv.slice(2);
if(command==='lock'){
  for(const [file,expected] of Object.entries(prior.source))assert.equal(sha(readFileSync(file)),expected,file);
  mkdirSync(root,{recursive:true});
  save(root+'/lock.json',lock);
}else{
  assert.deepEqual(read(root+'/lock.json'),lock);
  if(command==='audit'){
    const rows=readdirSync(archive).filter(f=>f.endsWith('.json.gz')).map(f=>parsed(archive+'/'+f));
    const blocked=rows.filter(row=>row.reason==='native incumbent failed neutral planner legality');
    const legality=blocked.map(row=>{
      const repaired=choose(row.capture);
      return {seed:row.seed,weapon:row.weapon,schedule:row.schedule,offerRepair:repaired.offersRepaired,
        eligible:!repaired.blocked,originalUnchanged:repaired.base!==undefined};
    });
    const depth=rows.filter(row=>row.capture).map(row=>depthAudit(row.capture));
    save(root+'/archive-audit.json',{legality,depth});
    console.log(JSON.stringify({legality,depth:depth.reduce((counts,row)=>{
      for(const [key,value] of Object.entries(row))counts[key]=(counts[key]??0)+Number(value);
      return counts;
    },{total:depth.length})}));
  }else if(command==='one'){
    const [seedText,...parts]=id.split('-'),seed=Number(seedText),schedule=parts.join('-');
    assert.ok(seeds.includes(seed)&&schedules.includes(schedule));
    const row=job(seed,'fan',schedule);
    if(row.capture)row.depthShell=depthAudit(row.capture);
    writeFileSync(fileFor(seed,schedule),gzipSync(JSON.stringify(row)),{flag:'wx'});
    console.log(JSON.stringify({seed,schedule,reason:row.reason,separation:row.separation}));
  }else if(command==='summary'){
    const rows=seeds.flatMap(seed=>schedules.map(schedule=>{
      const file=fileFor(seed,schedule),row=parsed(file);
      assert.deepEqual([row.seed,row.weapon,row.schedule],[seed,'fan',schedule]);
      const a=row.deployments?.fresh,b=row.deployments?.delayed;
      const births=value=>digest(value.births.map(x=>JSON.stringify(x)).sort());
      const comparable=!!(a?.births.length&&b?.births.length&&a.staged===b.staged&&a.planned===b.planned&&a.bodyCap===b.bodyCap);
      return {seed,schedule,sha256:sha(readFileSync(file)),reason:row.reason,separation:row.separation,
        comparable,birthChange:comparable&&births(a)!==births(b),depth:row.depthShell,
        earlyRange:row.capture?.fights[prior.switchAfterChunk]?.meanRange,lateRange:row.capture?.fights[prior.checkpointAfterChunk]?.meanRange,
        earlyShots:row.capture?.fights[prior.switchAfterChunk]?.triggers,lateShots:row.capture?.fights[prior.checkpointAfterChunk]?.triggers};
    }));
    const directions=Object.fromEntries(['close-sustain','sustain-close'].map(schedule=>{
      const cells=rows.filter(row=>row.schedule===schedule);
      return [schedule,{assigned:cells.length,separated:cells.filter(row=>row.separation).length,
        verifiedBirthChange:cells.filter(row=>row.separation&&row.birthChange).length}];
    }));
    const qualified=Object.values(directions).every(row=>row.separated>=3&&row.verifiedBirthChange>=1);
    save(root+'/summary.json',{rows,directions,qualified});
    console.log(JSON.stringify({directions,qualified}));
  }else throw new Error('Use lock, audit, one <seed-schedule>, or summary');
}

