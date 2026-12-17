import test from 'node:test';
import assert from 'node:assert/strict';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { createStrip, LEGACY_OPTIONS, stepStrip, tideEnabled } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';

const room:RoomPlan={shell:'court',cover:0,walls:[],waves:[],budget:1,target:0,opportunity:'',counters:[],
  predictedLoss:0,score:0,fallback:false,quirk:'lowTide'};
const commit={index:0,key:'dry-test',plan:room};

test('dry free play has no rising water, contact damage, or room-clear tide notice',()=>{
  const run=createStrip(1001,[commit],{...LEGACY_OPTIONS,gated:true,tide:true,dryRun:true});
  assert.equal(tideEnabled(run.options),false);
  assert.equal(run.tideStart,undefined);
  assert.equal(run.tideContact,undefined);
  assert.equal(run.chunks[0].plan.quirk,undefined);
  assert.equal(commit.plan.quirk,'lowTide');
  run.tideY=run.game.player.y-150; // A historical waterline would be over the player.
  const originalWaterline=run.tideY, hp=run.game.player.hp;
  run.chunks[0].entered=true;
  for (let i=0;i<340;i++) stepStrip(run,{});
  assert.ok(run.chunks[0].gateOpen);
  assert.equal(run.tideY,originalWaterline);
  assert.equal(run.game.player.hp,hp);
  assert.equal(run.game.grossDamage,0);
  assert.equal(run.notice,undefined);
  assert.doesNotMatch(run.game.message,/tide/i);
  run.game.player.hp=0;
  stepStrip(run,{});
  assert.equal(run.game.status,'dead');
  assert.doesNotMatch(run.game.message,/tide/i);
});

test('historical and study-style runs retain explicit tide selection and old authored state',()=>{
  const old=createStrip(1001,[commit],{...LEGACY_OPTIONS,gated:true,tide:false});
  assert.equal(old.chunks[0].plan.quirk,'lowTide');
  assert.notEqual(old.tideStart,undefined);
  const tidal=createStrip(1001,[commit],{...LEGACY_OPTIONS,gated:true,tide:true});
  tidal.chunks[0].entered=true;
  stepStrip(tidal,{});
  assert.equal(tideEnabled(tidal.options),true);
  assert.equal(tidal.notice?.text,'Room clear. The tide recedes.');
});

test('dry free-play recordings preserve the mode and replay fixed simulation',()=>{
  const control=createStripController(1001,undefined,undefined,{...LEGACY_OPTIONS,gated:true,tide:false,dryRun:true});
  for (let i=0;i<60;i++) control.step({moveX:i<30?1:-1});
  const record=recordStrip(control);
  assert.equal(record.options.dryRun,true);
  assert.equal(record.options.tide,false);
  assert.equal(replayStrip(record).tideContact,undefined);
  assert.throws(()=>replayStrip({...record,contentVersion:record.contentVersion.replace(/^strip-[0-9]+\+/,'strip-31+')}),/Incompatible dry descent replay/);
  control.dispose();
});
