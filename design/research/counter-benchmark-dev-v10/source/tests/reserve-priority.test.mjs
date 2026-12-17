import test from 'node:test';
import assert from 'node:assert/strict';
import {rangePriority,coordinatedReserve} from '../src/crawler/coordinatedReserve.ts';
import {formationRead} from '../src/crawler/planner.ts';
import {readyPair} from '../src/crawler/strip.ts';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,PRIORITY_CONTENT} from '../src/crawler/stripReplay.ts';
import {makeSearch} from '../scripts/counter-benchmark-core.mjs';

const start=['barbel','harrier','caster'].map(kind=>({kind,affix:null}));
test('V10 balances ready role ranges without trading legality, score or control invariance',()=>{
  for(const vector of [{close:1},{sustain:1}]){
    const request={start,player:{x:0,y:0},maxBodies:3,ready:()=>true,
      place(ss,r,accept){
        for(const x of [190,235]){
          const pads=ss.map((_,i)=>({x:i===r.lead?x:i===r.partner?-240:0,y:i===r.partner||i===r.lead?0:220}));
          if(accept(pads))return pads;
        }
      }};
    const old=makeSearch(request,()=>true,true)(vector);
    const search=makeSearch(request,()=>true,true,true);
    const next=search(vector),lead=next.selected.lead;
    assert.equal(old.selected.pads[lead].x,190);
    assert.equal(next.selected.pads[lead].x,235);
    assert.deepEqual({...next.selected,pads:old.selected.pads},old.selected);
    assert.equal(next.evaluations,old.evaluations);
    assert.deepEqual(search({}),search({close:0,sustain:0}));
    assert.equal(search({}).selected,undefined);
    const blocked=(_ss,r,p)=>p[r.lead].x!==235;
    assert.deepEqual(makeSearch(request,blocked,true,true)(vector),old);
    assert.deepEqual(makeSearch({...request,ready:blocked},()=>true,true,true)(vector),old);
  }
});
test('recent close pressure distinguishes continuous near fire without relaxing threshold',()=>{
  assert.deepEqual(rangePriority({sustain:1},.23),{sustain:1});
  const signals=rangePriority({sustain:1,close:.3},.8);
  assert.deepEqual(signals,{sustain:.24,close:.8});
  assert.deepEqual(rangePriority({},0),{});
  const request={start,player:{x:0,y:0},maxBodies:3,ready:(_s,r,p)=>p[r.lead].x===215,
    place(ss,r,accept){
      for(const x of [200,215]){
        const pads=ss.map((_,i)=>({x:i===r.lead?x:-200,y:0}));
        if(accept(pads))return pads;
      }
    }};
  const search=makeSearch(request,()=>true,true);
  for(const vector of [signals,{sustain:1},{close:.3,sustain:.34},{},{}]){
    const ref=search(vector).selected;
    const outcome=coordinatedReserve({...request,detection:{signals:vector}},()=>true);
    if(ref){delete ref.bonus;delete ref.forecastStable;}
    assert.deepEqual(outcome,ref);
    if(outcome)assert.equal(outcome.pads[outcome.lead].x,215);
    if(vector===signals)assert.equal(outcome.family,'bait');
  }
});
test('real lateral step needs space, support range and sight',()=>{
  const game={player:{x:400,y:200},walls:[],zones:[]};
  const roles={family:'crossfire',lead:1,partner:2};
  const pads=[{}, {x:600,y:200},{x:190,y:200}];
  assert(readyPair(game,start,roles,pads));
  assert(!readyPair({...game,walls:[{x:573,y:224,w:26,h:24}]},start,roles,pads));
  assert(!readyPair(game,start,roles,[{},pads[1],{x:-500,y:0}]));
});
test('room scoring recognizes a usable firing pair only with relevant history',()=>{
  const room={walls:[],waves:[{spawns:[{kind:'harrier',x:280,y:150},{kind:'caster',x:520,y:150}]}]};
  assert.deepEqual(formationRead(room,['sustain']).ready,[]);
  assert.deepEqual(formationRead(room,['sustain'],true).ready,['crossfire']);
  assert.deepEqual(formationRead(room,[],true).ready,[]);
  room.walls.push({x:25,y:25,w:750,h:320});
  assert.deepEqual(formationRead(room,['sustain'],true).ready,[]);
});
test('Trial 10 isolates priority and leaves depth rules intact',()=>{
  for(const arm of ['adaptive','depth']){
    const options=n=>({...trialOptions(arm,{ordinaryLimit:8},1001,n),weapon:'reed'});
    const fresh=options(10);
    assert.deepEqual(fresh,{...options(9),priorityTrial:true,...(arm==='adaptive'?{reservePriority:true}:{})});
    const c=createStripController(1001,undefined,undefined,fresh);
    try{
      c.step({});
      const replay=recordStrip(c);
      assert.equal(replay.contentVersion,'strip-64+btb-trial-10');
      replayStrip(JSON.parse(JSON.stringify(replay)));
      assert.throws(()=>replayStrip({...replay,contentVersion:'strip-63+btb-trial-9'}),/priority/);
      assert.throws(()=>replayStrip({...replay,contentVersion:PRIORITY_CONTENT}),/priority/);
    }finally{c.dispose();}
  }
});
