import test from 'node:test';
import assert from 'node:assert/strict';
import { describeRead } from '../src/crawler/readout.ts';
import type { RoomPlan, Spawn } from '../src/crawler/planner.ts';
import type { Build } from '../src/crawler/content.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';

const build:Build={weapon:'reed',perks:{},item:null,maxHp:100};
const profile={...structuredClone(EMPTY_PROFILE),rooms:6,range:{close:1,mid:0,far:0},dodgesPerMin:20};
const room=(spawns:Spawn[],counters:RoomPlan['counters']=['close']):RoomPlan=>({shell:'court',cover:0,walls:[],
  waves:[{trigger:'entry',at:0,spawns,altPads:[]}],budget:8,target:0.2,opportunity:'Flank during recovery.',
  counters,predictedLoss:0.2,score:0,fallback:false});

test('readout names only counter kinds actually committed for the selected habit',()=>{
  const read=describeRead(profile,build,room([{x:100,y:100,kind:'caster',affix:null}]));
  assert.equal(read.read,'you fight up close');
  assert.equal(read.answer,'casters pressure your approach');
  assert.ok(!read.answer.includes('netweaver'));
  assert.equal(read.opening,'Flank during recovery.');
  assert.equal(read.weights.length,3);
  assert.ok(read.weights.every((entry,i)=>i===0||read.weights[i-1].weight>=entry.weight));
});

test('readout requires both a committed counter and its actual kind or approach',()=>{
  const hold={x:100,y:100,kind:'netWeaver' as const,affix:null,approach:'hold' as const};
  assert.equal(describeRead(profile,build,room([hold],['dodge'])).answer,'netweavers hold the range');
  assert.equal(describeRead(profile,build,room([hold],[])).answer,'No matching counter in this room.');
  const melee={...hold,kind:'warden' as const};
  assert.equal(describeRead(profile,build,room([melee],['dodge'])).answer,'No matching counter in this room.');
  assert.equal(describeRead(profile,build,room([melee],['close'])).answer,'wardens hold the range');
});

test('first two observed rooms keep the learning state',()=>{
  const plan=room([{x:100,y:100,kind:'caster',affix:null}]);
  for(const rooms of [0,1,2]) assert.equal(describeRead({...profile,rooms},build,plan).read,'LEARNING YOU...');
  assert.equal(describeRead({...profile,rooms:3},build,plan).read,'you fight up close');
});

test('readout is deterministic and leaves profile, build and plan untouched',()=>{
  const plan=room([{x:100,y:100,kind:'caster',affix:null}]),before=structuredClone({profile,build,plan});
  assert.deepEqual(describeRead(profile,build,plan),describeRead(profile,build,plan));
  assert.deepEqual({profile,build,plan},before);
});
