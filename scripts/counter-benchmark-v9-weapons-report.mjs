import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const root = 'design/research/counter-benchmark-dev-v9';
const out = root+'-weapons';
const read = path => JSON.parse(readFileSync(path));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const weapons = ['echo','reed','fan','lance','mortar','chakram'];
const families = ['bait','crossfire'];
const plans = read(join(root,'manifest.json')).matrix;
const original = read(join(root,'verification.json'));
const filename = ({seed,persona}) => seed+'-'+persona;
const success = w => w.window==='evaluation' && w.fit?.[w.family] &&
  w.event?.family===w.family && w.event.status==='verified';

for (const job of plans.filter(j=>j.seed===1001)) {
  const name = filename(job);
  const before = read(join(root,name+'.json'));
  const after = read(join(out,'reed','reed-'+name+'.json'));
  assert.deepEqual(after,{job:{...before.job,weapon:'reed'},rows:before.rows},name+' Reed parity');
}
if (process.argv[2]==='--parity') {
  console.log('Reed wrapper parity: 4/4 raw pairs equal apart from weapon identity');
  process.exit(0);
}

const pairs = [];
const sourceVerification = {};
for (const weapon of weapons) {
  const reed = weapon==='reed';
  const checked = read(join(out,weapon+'-verification.json'));
  assert.equal(checked.completed,96);
  assert.equal(checked.planned,96);
  assert.equal(Object.keys(checked.rawHashes).length,96);
  if (reed) assert.deepEqual(checked,original);
  assert.equal(checked.clones.snapshots,checked.clones.maskedInvariant);
  assert.equal(checked.clones.snapshots,checked.clones.equalEvaluations);
  sourceVerification[weapon]={
    clones:checked.clones,budgetOverruns:checked.budgetOverruns,
    bodyCapViolations:checked.bodyCapViolations,
  };
  for (const job of plans) {
    const name = (reed?'':weapon+'-')+filename(job);
    const bytes = readFileSync(join(reed?root:join(out,weapon),name+'.json'));
    assert.equal(hash(bytes),checked.rawHashes[name],name+' raw hash');
    const p = JSON.parse(bytes);
    assert.deepEqual(p.job,reed?job:{...job,weapon});
    assert.deepEqual(p.rows.map(r=>r.arm),job.ordinal%2===0?['blind','aware']:['aware','blind']);
    assert.equal(p.rows[0].initial,p.rows[1].initial);
    pairs.push({weapon,job,rows:p.rows.map(row=>{
      const {arm,ordinaryClears,reason,anchor,tick,behavior,classified,rewards}=row;
      return {arm,ordinaryClears,reason,anchor,tick,behavior,classified,rewards};
    })});
  }
}

function interval(blocks) {
  let state = 7364021;
  const values = Array.from({length:10000},()=>{
    let sum=0, n=0;
    for (let i=0;i<blocks.length;i++) {
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      const block=blocks[Math.floor(state/4294967296*blocks.length)];
      for (const d of block) {sum+=d;n++;}
    }
    return sum/n;
  }).sort((a,b)=>a-b);
  return [values[249],values[9749]];
}

function counts(rows) {
  const waves=rows.flatMap(r=>r.classified);
  const evaluation=waves.filter(w=>w.window==='evaluation');
  const tally=values=>Object.fromEntries([...new Set(values)].sort().map(v=>[v,values.filter(x=>x===v).length]));
  return {
    assigned:rows.length,success:rows.filter(r=>r.classified.some(success)).length,
    reachedSix:rows.filter(r=>r.ordinaryClears>=6).length,
    reachedEight:rows.filter(r=>r.ordinaryClears===8).length,
    earlyDeaths:rows.filter(r=>r.reason==='defeat'&&r.ordinaryClears<6).length,
    reasons:tally(rows.map(r=>r.reason)),
    anchorNotReached:rows.filter(r=>r.anchor===null||r.tick<r.anchor).length,
    noEligible:rows.filter(r=>!r.classified.some(w=>w.eligible)).length,
    windows:tally(waves.map(w=>w.window)),
    behavior:Object.fromEntries(['sustain','close'].map(style=>{
      const sums={ticks:0,near:0,range:0,shots:0};
      for(const r of rows) for(const k of Object.keys(sums)) sums[k]+=r.behavior[style][k];
      return [style,{ticks:sums.ticks,shots:sums.shots,meanRange:sums.ticks?sums.range/sums.ticks:null,
        meanShotsPerSecond:sums.ticks?sums.shots*60/sums.ticks:null,nearFraction:sums.ticks?sums.near/sums.ticks:null}];
    })),
    families:Object.fromEntries(families.map(f=>{
      const relevant=evaluation.filter(w=>w.family===f);
      const eligible=relevant.filter(w=>w.eligible);
      const chosen=relevant.filter(w=>w.selected===f);
      const fitting=eligible.filter(w=>w.selected===f);
      const done=relevant.filter(success);
      const completedEligible=eligible.filter(success).length;
      return [f,{eligible:eligible.length,chosen:chosen.length,fittingChosen:fitting.length,
        fittingWarned:fitting.filter(w=>w.warningTick!==undefined).length,
        fittingSpawned:fitting.filter(w=>w.spawnTick!==undefined).length,
        fittingBound:fitting.filter(w=>w.binding==='bound').length,
        verified:done.length,completedEligible,perEligible:eligible.length?completedEligible/eligible.length:null,
        actualAnyFit:evaluation.filter(w=>w.event?.family===f&&w.event.status==='verified').length,
        decisionToReleaseTicks:done.map(w=>Math.max(...w.event.releases)-w.decisionTick),
        gateCounts:tally(relevant.map(w=>w.gate??'missing')),
        eventCounts:tally(relevant.map(w=>w.event?.status??'missing')),
      }];
    })),
  };
}

function group(records) {
  const blocks=new Map();
  for(const {job,rows} of records) {
    const wins=arm=>Number(rows.find(r=>r.arm===arm).classified.some(success));
    if(!blocks.has(job.seed)) blocks.set(job.seed,[]);
    blocks.get(job.seed).push(wins('aware')-wins('blind'));
  }
  const aware=counts(records.flatMap(p=>p.rows.filter(r=>r.arm==='aware')));
  const blind=counts(records.flatMap(p=>p.rows.filter(r=>r.arm==='blind')));
  return {pairs:records.length,seedBlocks:blocks.size,aware,blind,
    difference:(aware.success-blind.success)/records.length,interval:interval([...blocks.values()])};
}

const summarize=rows=>({
  all:group(rows),
  stay:group(rows.filter(p=>p.job.persona.endsWith('-stay'))),
  switch:group(rows.filter(p=>!p.job.persona.endsWith('-stay'))),
  byScript:Object.fromEntries([...new Set(plans.map(p=>p.persona))].map(script=>
    [script,group(rows.filter(p=>p.job.persona===script))])),
});
const results=Object.fromEntries(weapons.map(w=>[w,summarize(pairs.filter(p=>p.weapon===w))]));
assert.equal(pairs.length,576);
assert.equal(results.reed.all.difference,original.all.difference);
assert.deepEqual(results.reed.all.interval,original.all.interval);
assert.equal(results.reed.switch.difference,original.switches.difference);
assert.deepEqual(results.reed.switch.interval,original.switches.interval);
console.log(JSON.stringify({analysisSha256:hash(readFileSync(new URL(import.meta.url))),pairCount:pairs.length,
  sourceVerification,results,pooled:summarize(pairs)},null,2));
