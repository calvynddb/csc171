import assert from 'node:assert/strict';
import test from 'node:test';
import type { Enemy } from '../src/crawler/simulation.ts';
import { createCloseControl, observeCloseControl, readCloseControl, readTacticControl } from '../src/crawler/closeControl.ts';
import { createLiveStats } from '../src/crawler/profile.ts';
import { detectReinforcement, sampleReinforcement } from '../src/crawler/researchReinforcement.ts';
import type { ResearchReinforcementState } from '../src/crawler/researchReinforcement.ts';

const body=(id:number)=>({id,kind:'mudskipper',homeChunk:0,x:45,y:0,phase:'idle',hp:20} as Enemy);
const point={x:0,y:0};

test('a real released attack stops a quick kill from counting as denial',()=>{
  const s=createCloseControl(0), a=body(1),b=body(2),c=body(3);
  observeCloseControl(s,[a,b,c],1,point);
  b.phase='active';observeCloseControl(s,[a,b,c],45,point);
  a.hp=0;b.hp=0;observeCloseControl(s,[a,b,c],52,point);
  c.hp=0;observeCloseControl(s,[c],150,point);
  assert.equal(s.closeFinishes,3);assert.equal(s.quickDenials,1);
  assert.equal(s.closeTicksToFinish,251);
  assert.equal(readCloseControl(s,2,100,false).suppressing,false);
});

test('repeat shutdown is distinct from a costly close-range fight',()=>{
  const s=createCloseControl(0), a=body(1), b=body(2);
  observeCloseControl(s,[a,b],5,point);
  a.hp=b.hp=0;observeCloseControl(s,[a,b],40,point);
  assert.equal(readCloseControl(s,5,100,false).suppressing,true);
  assert.equal(readCloseControl(s,20,100,false).suppressing,false);
  assert.equal(readCloseControl(s,5,100,true).suppressing,false);
});

test('the wave detector boosts established close evidence, never invents a habit',()=>{
  const live=createLiveStats(),control=createCloseControl(0);
  const state:ResearchReinforcementState={flex:true,samples:[],records:[],closeControl:control};
  sampleReinforcement(state,0,0,live);
  live.ticks=100;live.rangeSamples=70;live.range.close=65;
  const vitals={currentHp:100,maxHp:100,entryHp:100};
  const plain=detectReinforcement(state,100,live,vitals);
  control.quickDenials=2;control.closeFinishes=2;control.closeTicksToFinish=60;
  const boosted=detectReinforcement(state,100,live,vitals);
  assert.equal(boosted.closeControl?.suppressing,true);
  assert.ok(boosted.signals!.close!>plain.signals!.close!);
  live.range.close=0;live.rangeSamples=0;
  assert.equal(detectReinforcement(state,100,live,vitals).habit,null);
});



test('before-release finishes are detected regardless of player distance',()=>{
  const s=createCloseControl(0,true), a=body(1), b=body(2);
  a.x=365;b.x=410;
  observeCloseControl(s,[a,b],10,point);
  a.hp=10;b.hp=10;observeCloseControl(s,[a,b],35,point);
  a.hp=b.hp=0;observeCloseControl(s,[a,b],70,point);
  assert.equal(s.closeFinishes,0);
  assert.deepEqual(s.tactic,{finishes:2,quickTurnDenials:2,releasedTurns:0});
  assert.equal(readTacticControl(s.tactic!,40,4,100,false).dominant,true);
});

test('a safe loop requires both real attacks and outgoing progress, and never bypasses relief',()=>{
  const turns={finishes:1,quickTurnDenials:0,releasedTurns:3};
  assert.equal(readTacticControl(turns,45,4,100,false).dominant,true);
  assert.equal(readTacticControl(turns,2,4,100,false).dominant,false);
  assert.equal(readTacticControl(turns,45,18,100,false).dominant,false);
  assert.equal(readTacticControl(turns,45,4,100,true).dominant,false);
});

test('generalized evidence can weight long range or cover but remains unattributed on mixed signals',()=>{
  const live=createLiveStats(), control=createCloseControl(0,true);
  const state:ResearchReinforcementState={flex:true,samples:[],records:[],closeControl:control};
  sampleReinforcement(state,0,0,live);
  live.ticks=130;live.rangeSamples=78;live.range.far=72;live.damage=48;
  const vitals={currentHp:95,maxHp:100,entryHp:100};
  Object.assign(control.tactic!,{finishes:2,quickTurnDenials:2});
  const ranged=detectReinforcement(state,130,live,vitals);
  assert.equal(ranged.tacticControl?.attributedHabit,'far');
  assert.ok(ranged.signals!.far!>1);
  live.range.far=0;live.coverShots=8;live.coverOpportunities=8;
  assert.equal(detectReinforcement(state,130,live,vitals).tacticControl?.attributedHabit,'cover');
  live.range.far=78;
  const mixed=detectReinforcement(state,130,live,vitals);
  assert.equal(mixed.tacticControl?.dominant,true);
  assert.equal(mixed.tacticControl?.attributedHabit,null);
});
