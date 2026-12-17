import test from 'node:test';
import assert from 'node:assert/strict';
import {episodes,extract} from '../scripts/paired-episodes.mjs';
import {hillClimb} from '../src/crawler/planner.ts';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

test('synthetic flat objective keeps ties without inventing improvement',()=>{
  const result=hillClimb(0,n=>n%2?null:1,(_,rng,i)=>i,1001,900);
  assert.equal(result.energy,1);
  assert.equal(result.legalProposals,450);
  assert.equal(result.best,898);
});

const samples=[[{tick:15,tactics:["close"],high:true,families:['bait']},{tick:30,tactics:[],families:[]},
  {tick:45,tactics:["burst"],families:['bait','split']}]];
const wave={wave:1,samples,decision:{tick:45,geometry:{player:{x:0,y:0}},consequence:'geometry-fallback'},
  vetoes:[{reason:'pressure'}],lateEvidence:{tick:51},births:[{kind:'barbel',player:{x:0,y:0},enemyId:7,tick:81,x:200,y:10}]};
const classify=(arm,extra={})=>episodes({episodeVersion:2,arm,endTick:90,
  rooms:[{room:3,status:'unfinished',waves:[{...wave,...extra}]}]})[0];

test('requalification, overlap and coincidental fallback births ignore selector labels',()=>{
  const d=classify('depth'),a=classify('adaptive');
  assert.deepEqual(d.rows,a.rows);
  assert.equal(d.rows[0].expired,30);
  assert.equal(d.rows[0].activeAtLock,false);
  assert.deepEqual(d.rows[1].matches,[7]);
  assert.deepEqual(d.rows[2].matches,[]);
  assert.equal(d.late,51);
  assert.equal(d.vetoes[0].reason,'pressure');
});
test('export CLI reads both arms from stdin',()=>{
  const stages=['depth','adaptive'].map(arm=>({director:arm,seed:1001,result:{contentVersion:"strip-50+btb-pair-director-18",reason:"explicitEnd",decisionTrace:{version:1,episodeVersion:2,arm,endTick:90,
    rooms:[{room:3,status:'unfinished',waves:[wave]}]}}}));
  const result=spawnSync(process.execPath,['scripts/paired-episodes.mjs','-'],{input:JSON.stringify({pairId:"dev",weapon:"fan",seed:1001,stages}),encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).runs.map(arm=>arm.waves[0].rows[1].matches),[[7],[7]]);
});

test('interruption, absent births and legacy coverage are distinct',()=>{
  assert.equal(classify('depth',{decision:undefined,births:[]}).rows.some(r=>r.activeAtLock),false);
  assert.deepEqual(classify('adaptive',{births:[]}).rows[1].matches,[]);
  assert.throws(()=>episodes({version:1}),/Missing/);
});

test('transition within continuous bait, gaps and lost opportunities',()=>{
  const row=classify('depth',{samples:[[{tick:30,tactics:['close'],families:['bait']},
    {tick:45,tactics:['burst','far'],families:['bait','screen','crossfire']}]]});
  assert.equal(row.tactics[0].expired,45);
  assert.equal(row.tactics[1].onset,45);
  assert.equal(row.rows[0].onset,30);
  assert.equal(row.rows[0].soloCandidate,true);
  assert.equal(classify('depth',{samples:[[samples[0][0],samples[0][2]]]}).disposition,'coverage-gap');
  assert.equal(classify('depth',{samples:[]}).disposition,'missing-coverage');
  assert.equal(classify('depth',{decision:undefined}).evaluation,'no-decision');
  assert.equal(classify('depth',{births:[]}).disposition,'censored');
  assert.equal(episodes({episodeVersion:2,rooms:[{completeTick:90,waves:[{...wave,births:[]}]}]})[0].disposition,'complete-no-birth');
});
test('terminal reasons survive extraction and incompatible arms fail closed',()=>{
  assert.throws(()=>extract({}));
  for(const reason of ['defeat','explicitEnd','timeLimit','limit']){
    const pair={pairId:'dev',weapon:'fan',seed:1001,stages:['depth','adaptive'].map(director=>({director,seed:1001,
      result:{reason,contentVersion:'strip-50+btb-pair-director-18',decisionTrace:{version:1,episodeVersion:2,arm:director,endTick:90,rooms:[]}}}))};
    assert.equal(extract(pair).runs[0].reason,reason);
    pair.stages[1].result.decisionTrace.episodeVersion=1;
    assert.throws(()=>extract(pair));
    delete pair.stages[1].result;
    assert.equal(extract(pair).runs[1].missing,true);
  }
});

test('production Chrome Fan 1001 download retains both births across arm reload',()=>{
  const path='production/qa/evidence/paired-decision-qualification/chrome-dev-episode-1797051051425.json';
  const cli=spawnSync(process.execPath,['scripts/paired-episodes.mjs',path],{encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  const pair=JSON.parse(cli.stdout);
  assert.equal(pair.classifier,3);
  assert.deepEqual([pair.pairId,pair.seed,pair.weapon],['DEV-01-0',1001,'fan']);
  assert.deepEqual(pair.runs.map(r=>{
    const w=r.waves[0],b=w.nativeBirths[0];
    assert.equal(w.disposition,'observed-birth');
    assert.ok(Number.isFinite(b.player.y));
    return [r.arm,r.reason,r.endTick,w.decision,w.admitted,b.tick,b.enemyId,b.kind];
  }),[['depth','explicitEnd',830,165,201,201,16,'warden'],['adaptive','explicitEnd',851,168,204,204,13,'warden']]);
});

test('same-tick candidates retain landing geometry, veto and observation boundaries',()=>{
  const b={...wave.births[0],tick:45};
  const row=classify('depth',{births:[b]});
  assert.deepEqual(row.rows[1].landings,[{tick:45,matches:[7],soloCandidate:true}]);
  assert.equal(row.vetoes[0].reason,'pressure');
  assert.throws(()=>classify('depth',{births:[{...b,player:undefined}]}));
  assert.throws(()=>classify('depth',{samples:[[samples[0][2],samples[0][0]]]}));
  assert.deepEqual(classify('depth',{decision:undefined,births:[]}).gaps,[[45,90]]);
});

test('Reed 1001 room 7 Bait pair at lock becomes a solo candidate at birth',()=>{
  const path='production/qa/evidence/paired-decision-qualification/optimizer-provenance-v2-dev-1001-1005.json';
  const run=JSON.parse(readFileSync(path,'utf8')).rows.find(r=>r.seed===1001&&r.weapon==='reed');
  const reserve=run.cases.adaptive.find(w=>w.room===7&&w.wave===1);
  const [wave]=episodes({episodeVersion:2,arm:'adaptive',endTick:run.adaptive.tick,
    rooms:[{room:7,waves:[reserve]}]});
  const bait=wave.rows.find(r=>r.family==='bait'&&r.activeAtLock);
  assert.equal(wave.decision,3260);
  assert.deepEqual(bait.matches,[109,110]);
  assert.equal(bait.lockSoloCandidate,false);
  assert.equal(bait.soloCandidate,false);
  assert.deepEqual(bait.landings,[{tick:3296,matches:[109],soloCandidate:true}]);
});
