import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionLog, recordRoom, serializeLog, parseLog } from '../src/crawler/sessionLog.ts';
import type { RoomEntry, SessionMeta } from '../src/crawler/sessionLog.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import { STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { PREDICTOR2_FEATURES, requestKey } from '../src/crawler/planner.ts';
import type { Planner, RoomPlan } from '../src/crawler/planner.ts';
import { toWorld } from '../src/crawler/strip.ts';

const meta=():SessionMeta=>({sessionId:'session-1',playerId:'player-1',director:'adaptive',weapon:'echo',seed:171,
  contentVersion:STRIP_CONTENT,startedAt:1234});
const entry=():RoomEntry=>({room:1,profileBefore:structuredClone(EMPTY_PROFILE),planFeatures:[1,0.2],predictedLoss:0.2,
  observedLoss:0.15,clearTimeSec:12,counters:['close','bank'],counterShare:0.5,hpBefore:100,hpAfter:85,died:false,
  approaches:{chase:2,hold:1},entrySides:{left:1,right:2}});

test('session create, append, serialize and parse round trip',()=>{
  const empty=createSessionLog(meta());
  assert.equal(empty.version,1);
  assert.deepEqual(empty.rooms,[]);
  const log=recordRoom(empty,entry());
  assert.deepEqual(parseLog(serializeLog(log)),log);
  assert.deepEqual(parseLog(serializeLog(empty)),empty);
  assert.equal(log.meta.director,'adaptive');
});

test('recording retains immutable snapshots and leaves the prior log untouched',()=>{
  const metadata=meta(),log=createSessionLog(metadata),room=entry();
  const next=recordRoom(log,room);
  assert.notEqual(next,log);
  assert.notEqual(next.rooms,log.rooms);
  assert.deepEqual(log.rooms,[]);
  metadata.playerId='changed';
  room.profileBefore.range.close=1;
  room.planFeatures[0]=99;
  room.counters.push('far');
  assert.equal(log.meta.playerId,'player-1');
  assert.equal(next.rooms[0].profileBefore.range.close,0);
  assert.deepEqual(next.rooms[0].planFeatures,[1,0.2]);
  assert.deepEqual(next.rooms[0].counters,['close','bank']);
  assert.deepEqual(recordRoom(next,{...entry(),room:2}).rooms.slice(0,1),next.rooms);
});

test('parser rejects malformed metadata, rooms, nested values and wrong versions',()=>{
  for(const text of ['{','null','[]','{}']) assert.throws(()=>parseLog(text));
  const valid=recordRoom(createSessionLog(meta()),entry());
  const bad=[{...valid,version:2},{...valid,meta:{...valid.meta,director:'other'}},
    {...valid,meta:{...valid.meta,startedAt:'today'}},{...valid,meta:{...valid.meta,weapon:'unknown'}},
    {...valid,rooms:[{...entry(),room:0}]},{...valid,rooms:[{...entry(),died:'false'}]},
    {...valid,rooms:[{...entry(),planFeatures:[null]}]},{...valid,rooms:[{...entry(),observedLoss:-1}]},
    {...valid,rooms:[{...entry(),profileBefore:{...EMPTY_PROFILE,range:{close:'bad',mid:0,far:0}}}]},
    {...valid,rooms:[{...entry(),counters:['unknown']}]},{...valid,rooms:[{...entry(),counterShare:2}]}];
  for(const value of bad) assert.throws(()=>parseLog(JSON.stringify(value)));
});

test('serialization has stable key order at every object depth',()=>{
  const log=recordRoom(createSessionLog(meta()),entry());
  function reverse(value:unknown):unknown {
    if(Array.isArray(value)) return value.map(reverse);
    if(value!==null && typeof value==='object') return Object.fromEntries(Object.entries(value).reverse().map(([key,item])=>[key,reverse(item)]));
    return value;
  }
  assert.equal(serializeLog(log),serializeLog(reverse(log) as typeof log));
  assert.ok(serializeLog(log).startsWith('{"meta":{"contentVersion":'));
});

test('optional survey round trips with integer ratings from one through five',()=>{
  const log={...recordRoom(createSessionLog(meta()),entry()),survey:{adapted:5,fair:1}};
  assert.deepEqual(parseLog(serializeLog(log)),log);
  for(const bad of [null,{}, {adapted:1}, {adapted:0,fair:3}, {adapted:6,fair:3},
    {adapted:2.5,fair:3}, {adapted:3,fair:'5'}, {adapted:3,fair:0}, {adapted:3,fair:6}, {adapted:3,fair:4.5}]) {
    assert.throws(()=>parseLog(JSON.stringify({...log,survey:bad})));
  }
});

const room=():RoomPlan=>({shell:'court',cover:1,walls:[],budget:3,target:0.1,predictedLoss:0.2,score:0,
  opportunity:'',counters:['close'],fallback:false,features:[1,...Array(PREDICTOR2_FEATURES.length-1).fill(0)],
  waves:[{trigger:'entry',at:0,spawns:[{x:400,y:100,kind:'siltMortar',affix:null,approach:'hold'}],altPads:[]}]});
const planner:Planner=req=>({key:requestKey(req),depth:req.depth,revision:req.revision,rooms:[room(),room(),room()],
  offers:[{type:'heart'},{type:'item',item:'tideWard'},{type:'perk',perk:'undertow'}],energy:0,proposals:0,legalProposals:0,fallback:false});

test('controller records planned profiles, pre-heal health, fight indices and final death once',()=>{
  const entries:RoomEntry[]=[];
  const controller=createStripController(171,undefined,planner,{tide:false,living:false,memory:null,gated:true},entry=>entries.push(entry));
  const {run}=controller;
  run.game.live.damageTaken=20; run.game.live.ticks=60; run.game.player.hp=80;
  run.game.enemies.forEach(enemy=>{enemy.hp=0;});
  controller.step({});
  assert.equal(entries.length,1);
  assert.equal(entries[0].room,1);
  assert.deepEqual(entries[0].profileBefore,EMPTY_PROFILE);
  assert.equal(entries[0].observedLoss,0.2);
  assert.equal(entries[0].predictionError,entries[0].predictedLoss-entries[0].observedLoss);
  assert.equal(entries[0].hpAfter,80);
  assert.ok(run.game.player.hp>entries[0].hpAfter!,'log captures health before clear healing');
  assert.deepEqual(entries[0].approaches,{hold:1});
  assert.equal(run.game.profile.skill,run.game.profile.fit!.scale);
  Object.assign(run.game.player,toWorld(1,{x:400,y:380}));
  controller.step({});
  run.game.player.hp=0;
  controller.step({});
  controller.step({});
  assert.equal(entries.length,2);
  assert.equal(entries[1].room,2);
  assert.equal(entries[1].died,true);
  assert.deepEqual(entries[1].profileBefore,EMPTY_PROFILE,'opening rooms use the original planning profile');
  assert.deepEqual(parseLog(serializeLog(entries.reduce(recordRoom,createSessionLog(meta())))).rooms,entries);
  controller.dispose();
});
