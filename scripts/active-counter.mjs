import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {squadBudget} from '../src/crawler/singleReinforcement.ts';
import {makeSearch} from './counter-benchmark-core.mjs';

// One independent coin per layout, weapon and reserve. No policy, cue, tick,
// arm, enumeration multiplicity or simulation RNG in the draw.
export function chooseCounter(request,arm,{seed,weapon},stable){
  assert.ok(arm==='aware'||arm==='random');
  const {room,wave,start,maxBodies,detection}=request;
  const audit={room,wave,tick:request.tick,cost:squadBudget(start),maxBodies};
  if(detection.pressure?.high)return {audit:{...audit,gate:'pressure',legal:[],evaluations:0}};
  const search=makeSearch(request,stable,true,true);
  const bait=search({close:1}),crossfire=search({sustain:1});
  const signals=arm==='aware'?detection.signals??{}:{};
  const ranked=search(signals);
  const options=[bait.selected,crossfire.selected].filter(Boolean);
  for(const item of [bait,crossfire,ranked]){
    assert.equal(item.evaluations,ranked.evaluations);
    assert.deepEqual(item.feasible,ranked.feasible);
  }
  const legal=options.map(o=>o.family);
  for(const family of ['bait','crossfire'])assert.equal(legal.includes(family),ranked.feasible[family]>0);
  const coin=createHash('sha256').update(JSON.stringify(['legal-family-1',seed,weapon,room,wave])).digest()[0]&1;
  const blind=options.length===2?options[coin]:options[0];
  const selected=ranked.selected??(blind&&{...blind,score:0});
  if(selected){
    assert.ok(legal.includes(selected.family));
    const sameFamily=options.find(o=>o.family===selected.family);
    assert.deepEqual(selected,{...sameFamily,score:selected.score});
    assert.equal(squadBudget(selected.spawns),audit.cost);
    assert.ok(selected.spawns.length<=maxBodies);
  }
  return {selected,audit:{...audit,legal,feasible:ranked.feasible,evaluations:ranked.evaluations,
    gate:!selected?'no-option':legal.length===1?'one-option':'two-options',
    signals,blind:blind?.family,choice:selected?.family,usedSignal:!!ranked.selected}};
}
