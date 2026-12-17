import test from 'node:test';
import assert from 'node:assert/strict';
import { directorOrder, sessionDirector } from '../src/crawler/studyOrder.ts';

test('study order is deterministic and gives every director once per player',()=>{
  for(const id of ['player-1','player-2','local-user','研究','']) {
    const order=directorOrder(id);
    assert.deepEqual(directorOrder(id),order);
    assert.deepEqual([...order].sort(),['adaptive','neutral','performance']);
    assert.deepEqual(([0,1,2] as const).map(index=>sessionDirector(id,index)),order);
    const expected=[...order];
    order.reverse();
    assert.deepEqual(directorOrder(id),expected);
  }
});

test('different player ids can receive different blind orders',()=>{
  const orders=new Set(Array.from({length:100},(_,index)=>directorOrder(`player-${index}`).join(',')));
  assert.equal(orders.size,6);
});

test('invalid session indices are rejected',()=>{
  for(const index of [-1,3,0.5,NaN]) assert.throws(()=>sessionDirector('player',index as 0),RangeError);
});
