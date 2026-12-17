import test from 'node:test';
import assert from 'node:assert/strict';
import { PAIRED_STUDY_KEY, exportPairedStudy, finishPairedStage, loadCompletedPairedStudy, loadPairedStudy, pendingPairedStage, savePairedStudy, startPairedStudy } from '../src/crawler/pairedStudy.ts';
import type { PairedStudyStorage } from '../src/crawler/pairedStudy.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { SessionLog } from '../src/crawler/sessionLog.ts';

function memory():PairedStudyStorage {
  const entries=new Map<string,string>();
  return {getItem:key=>entries.get(key)??null,setItem:(key,value)=>{entries.set(key,value);}};
}
test('two-arm allocation balances adjacent eligible ordinals and matches seed/weapon',()=>{
  for(let i=0;i<48;i+=2) {
    const even=startPairedStudy(' p-01 ','lance',i), odd=startPairedStudy('P-02','lance',i+1);
    assert.deepEqual(even.stages.map(s=>s.director),['depth','adaptive']);
    assert.deepEqual(odd.stages.map(s=>s.director),['adaptive','depth']);
    assert.equal(even.participantCode,'P-01');
    assert.equal(even.seed,1001+i/2);
    assert.equal(even.seed,odd.seed);
    assert.ok(even.stages.every(stage=>stage.seed===even.seed));
    assert.equal(even.weapon,'lance');
    assert.notEqual(even.pairId,odd.pairId);
  }
  assert.throws(()=>startPairedStudy('Person Example','lance',0));
  assert.throws(()=>startPairedStudy('player@example.test','lance',0));
  assert.throws(()=>startPairedStudy('P-02','lance',-1));
});
test('interrupted stages restart at the same assignment; completed first stage survives reload',()=>{
  const storage=memory(), initial=startPairedStudy('P-07','reed',3);
  assert.deepEqual(loadPairedStudy(storage),{ok:true,value:null});
  assert.equal(savePairedStudy(storage,initial).ok,true);
  assert.deepEqual(loadPairedStudy(storage),{ok:true,value:initial});
  assert.equal(pendingPairedStage(initial)?.index,0);
  assert.equal(exportPairedStudy(initial),null);
  assert.throws(()=>finishPairedStage(initial,1,{status:'finished'}),/current/);
  const first=finishPairedStage(initial,0,{status:'dead',survey:{adapted:2,fair:3}});
  assert.deepEqual(first.stages[0].result,{status:'dead',reason:'defeat',rooms:[],survey:{adapted:2,fair:3}});
  assert.equal(finishPairedStage(first,0,{status:'finished'}),first);
  assert.equal(exportPairedStudy(first),null);
  assert.equal(savePairedStudy(storage,first).ok,true);
  assert.equal(savePairedStudy(storage,initial).ok,false);
  const restored=loadPairedStudy(storage);
  assert.ok(restored.ok&&restored.value);
  assert.equal(pendingPairedStage(restored.value)?.index,1);
  assert.equal(pendingPairedStage(restored.value)?.seed,initial.seed);
  const done=finishPairedStage(restored.value,1,{status:'finished',reason:'explicitEnd'});
  assert.equal(pendingPairedStage(done),undefined);
  assert.deepEqual(JSON.parse(exportPairedStudy(done)!),done);
  assert.equal(finishPairedStage(done,1,{status:'dead'}),done);
});
test('checkpoint and export keep matching game summaries, never raw replay nor legacy identities',()=>{
  const pair=startPairedStudy('P-12','echo',0), storage=memory();
  const session:SessionLog={version:1,meta:{sessionId:'do-not-copy-session',playerId:'somebody@example.test',director:'neutral',
    weapon:'echo',seed:pair.seed,contentVersion:'strip-36+btb-1',startedAt:123},rooms:[
      {room:1,profileBefore:EMPTY_PROFILE,planFeatures:[1],predictedLoss:.12,observedLoss:.1,
        clearTimeSec:25,counters:['dodge'],counterShare:.3,hpBefore:100,hpAfter:90,died:false}
    ]};
  const windows=[{index:0,weapon:'echo' as const,landmark:false,target:.1,predicted:.12,observed:.1,entryHp:100,ticks:1500,endTick:1780,died:false,features:[1]}];
  const causal=[{room:1,decision:'accepted',reason:'no-legal-improvement',accepted:true,fallback:false,target:.1,budget:5,name:'Private Person',
    rawInput:[{aim:1}],replay:{seed:999},metadata:'Unknown text'}];
  assert.throws(()=>finishPairedStage(pair,0,{status:'finished',session:{...session,meta:{...session.meta,seed:1024}}}),/seed or weapon/);
  const first=finishPairedStage(pair,0,{status:'finished',session,windows,committed:causal,metrics:{grossDamage:10,phone:1}});
  const done=finishPairedStage(first,1,{status:'finished',reinforcements:causal});
  causal[0].budget=1;
  assert.equal(savePairedStudy(storage,done).ok,true);
  const text=exportPairedStudy(done)!;
  assert.doesNotMatch(text,/Private Person|example\.test|do-not-copy|rawInput|replay|metadata|"phone"|startedAt/);
  const data=JSON.parse(text);
  assert.deepEqual(data.stages[0].result.windows,windows);
  assert.equal(data.stages[0].result.rooms[0].hpBefore,100);
  assert.equal(data.stages[0].result.committed[0].budget,5);
  assert.equal(data.stages[0].result.contentVersion,'strip-36+btb-1');
  assert.equal(data.stages[1].result.reinforcements[0].decision,'accepted');
  assert.equal(data.stages[1].result.reinforcements[0].reason,'no-legal-improvement');
  assert.deepEqual(loadPairedStudy(storage),{ok:true,value:done});
});
test('invalid or unavailable storage fails visibly without overwriting the checkpoint',()=>{
  const pair=startPairedStudy('P-12','echo',0), storage=memory();
  storage.setItem(PAIRED_STUDY_KEY,JSON.stringify({...pair,seed:3001}));
  assert.match((loadPairedStudy(storage) as {error:string}).error,/unreadable/);
  assert.match(storage.getItem(PAIRED_STUDY_KEY)!,/3001/);
  const unavailable={getItem(){throw new Error('denied');},setItem(){throw new Error('denied');}};
  assert.match((loadPairedStudy(unavailable) as {error:string}).error,/unavailable/);
  assert.match((savePairedStudy(unavailable,pair) as {error:string}).error,/retry/);
});


test('completed archive survives advancing the active slot and retries safely',()=>{
  const storage=memory(), initial=startPairedStudy('P-16','reed',8);
  const complete=finishPairedStage(finishPairedStage(initial,0,{status:'dead'}),1,{status:'finished'});
  assert.equal(savePairedStudy(storage,complete).ok,true);
  assert.equal(savePairedStudy(storage,complete).ok,true);
  const next=startPairedStudy('P-17','reed',9);
  assert.equal(savePairedStudy(storage,next).ok,true);
  assert.deepEqual(loadPairedStudy(storage),{ok:true,value:next});
  assert.deepEqual(loadCompletedPairedStudy(storage,initial.pairId),{ok:true,value:complete});
  const conflict=finishPairedStage(finishPairedStage(initial,0,{status:'finished'}),1,{status:'finished'});
  assert.equal(savePairedStudy(storage,conflict).ok,false);
  assert.deepEqual(loadCompletedPairedStudy(storage,initial.pairId),{ok:true,value:complete});
});

test('export preserves the distinction between an attempted and a completed fallback',()=>{
 const pair=startPairedStudy('QA-08','fan',0);
 const control=finishPairedStage(pair,0,{status:'finished'});
 const fallback=[
  {coverage:'selected',response:{kind:'baitClose',execution:{kind:'baitClose',stage:'recovered',fallback:'standing-tell',fallbackTick:35,releaseTick:71,recoverTick:100}}},
  {coverage:'selected',response:{kind:'baitClose',execution:{kind:'baitClose',stage:'aborted',fallback:'alternate-lane',fallbackTick:142,reason:'blocked'}}},
  {coverage:'no-compatible-action'},
 ];
 const done=finishPairedStage(control,1,{status:'finished',reinforcements:fallback});
 assert.deepEqual(JSON.parse(exportPairedStudy(done)!).stages[1].result.reinforcements,fallback);
});
