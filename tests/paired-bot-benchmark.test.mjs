import test from 'node:test';
import assert from 'node:assert/strict';
import {cadence} from '../scripts/paired-bot-controller.mjs';
import {classify,metrics} from '../scripts/paired-bot-report.mjs';

test('two accepted shots then only ready opportunities spend the pause',()=>{
  const fire=cadence();
  assert.ok(fire(true,.6,false));
  for(let i=0;i<40;i++)assert.ok(fire(false,0,true));
  assert.equal(fire(true,.6,false),false);
  for(let i=0;i<50;i++)assert.equal(fire(false,0,false),false);
  for(let i=0;i<12;i++)assert.equal(fire(false,0,true),false);
  assert.ok(fire(false,0,true));
});

test('same tick native formations count symmetrically, solo and truncation stay separate',()=>{
  const wave={decision:3,tactics:[{tactic:'sustain',last:3},{tactic:'burst',last:2}],
    rows:[{activeAtLock:true,family:'screen',landings:[]}],nativeBirths:[],followUp:'truncated'};
  const status=()=>classify(wave).map(e=>e.status);
  assert.deepEqual(status(),['censored']);
  wave.followUp='complete';
  assert.deepEqual(status(),['miss']);
  wave.rows[0].landings.push({matches:[1],soloCandidate:true});
  assert.deepEqual(status(),['solo']);
  wave.rows[0].landings.push({matches:[1,2],soloCandidate:false});
  for(const arm of ['adaptive','depth'])assert.equal(classify({...wave,arm})[0].status,'full');
  wave.decision=null;
  assert.deepEqual(status(),[]);
});

test('zero observed eligible tactics preserves undefined rate',()=>{
  const r=metrics({trace:{episodeVersion:2,rooms:[]},damage:[]});
  assert.equal(r.rate,null);
  assert.equal(r.resolved,0);
});