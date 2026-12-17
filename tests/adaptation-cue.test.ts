import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptationCueFor, createAdaptationCueTracker } from '../src/crawler/adaptationCue.ts';
import { countered, APPROACH_COUNTERS, RANGED_KINDS } from '../src/crawler/planner.ts';
import type { RoomPlan, Spawn } from '../src/crawler/planner.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { chunkAt, createStrip, roomHeight, roomPoint, stripHash } from '../src/crawler/strip.ts';
import type { StripChunk } from '../src/crawler/strip.ts';

const options={tide:false,living:true,memory:null,gated:true,mods:true,relics:true,simpleKit:true,counterLearning:true} as const;
const critter=(kind:Spawn['kind'],extra:Partial<Spawn>={}):Spawn=>({kind,affix:null,x:330,y:120,...extra});
function plan(spawns:Spawn[],counters:RoomPlan['counters']=['far']):RoomPlan {
  return {shell:'court',cover:1,walls:[],budget:6,target:.15,opportunity:'',predictedLoss:.18,score:0,fallback:false,
    counters,waves:[{trigger:'entry',at:0,spawns,altPads:[]}]};
}
function start(){
  const run=createStrip(1001,[0,1,2].map(index=>({index,key:String(index),plan:plan([critter('caster')])})),options);
  run.game.profile.rooms=4; run.game.profile.range.far=.83;
  run.chunks.forEach(ch=>{ch.entered=true;ch.gateOpen=false;});
  return run;
}

test('cue names an actual new counter on entry and stays silent for cosmetic reshuffles or reinforcement-only changes',()=>{
  const run=start(), before=run.chunks[0], here=run.chunks[1];
  here.plan=plan([critter('lamprey',{approach:'ambush'})]);
  const original=stripHash(run), cue=adaptationCueFor(run,here,before,1000)!;
  assert.equal(cue.kind,'lamprey'); assert.equal(cue.tactic,'far');
  assert.match(cue.title,/distance/); assert.match(cue.detail,/Lamprey.*ambush/);
  assert.equal(stripHash(run),original);
  here.plan=plan([critter('caster',{x:100})]);
  assert.equal(adaptationCueFor(run,here,before,1000),undefined);
  here.plan.waves.push({trigger:'cleared',at:0,spawns:[critter('lamprey',{approach:'ambush'})],altPads:[]});
  assert.equal(adaptationCueFor(run,here,before,1000),undefined);
});
test('weapon priors do not become accusations, and study, neutral and non-changing counters stay quiet',()=>{
  const run=start(),before=run.chunks[0],here=run.chunks[1];
  here.plan=plan([critter('barbel',{approach:'ambush'})]);
  run.game.profile.range.far=0;
  assert.equal(adaptationCueFor(run,here,before,0)?.title,'The passage has changed.');
  here.plan.counters=['static'];
  assert.equal(adaptationCueFor(run,here,before,0),undefined);
  here.plan.counters=['far']; run.options.director='neutral';
  assert.equal(adaptationCueFor(run,here,before,0),undefined);
  delete run.options.director; delete run.game.simpleKit;
  assert.equal(adaptationCueFor(run,here,before,0),undefined);
});
test('the tracker never repeats rooms or chats again immediately',()=>{
  const run=start(), [before,first,next]=run.chunks;
  before.plan=plan([critter('caster')]);
  first.plan=plan([critter('lamprey',{approach:'ambush'})]);
  next.plan=plan([critter('barbel',{approach:'ambush'})]);
  const t=createAdaptationCueTracker();
  assert.equal(t.observe(run,before,0),undefined);
  assert.equal(t.observe(run,first,100)?.kind,'lamprey');
  assert.equal(t.observe(run,first,9000),undefined);
  assert.equal(t.observe(run,next,150),undefined);
  assert.equal(t.observe(run,next,9000),undefined);
});

test('an actual development-seed planner commitment reports a matching enemy without altering the run hash',()=>{
  let generated:ReturnType<ReturnType<typeof createAdaptationCueTracker>['observe']>;
  for(const seed of [1001,1002,1003]) {
    const controller=createStripController(seed,undefined,undefined,options), {run}=controller;
    const tracker=createAdaptationCueTracker();
    for(let index=0;index<=7&&!generated;index++){
      const room=chunkAt(run,index);
      if(!room) break;
      Object.assign(run.game.player,roomPoint(room,{x:400,y:roomHeight(room)-64}));
      controller.step({});
      const checksum=stripHash(run);
      const cue=tracker.observe(run,room,index*6000);
      if(cue) {
        assert.equal(checksum,stripHash(run));
        assert.ok(controller.commits.some(commit=>commit.index===room.index),'used a real lookahead commit');
        assert.ok(room.plan.counters.includes(cue.tactic));
        assert.ok(room.plan.waves.some(wave=>wave.trigger==='entry'&&wave.spawns.some(spawn=>spawn.kind===cue.kind&&
          (countered(spawn,[cue.tactic])||APPROACH_COUNTERS[cue.tactic]?.some(entry=>entry.approach===spawn.approach&&(!entry.ranged||RANGED_KINDS.includes(spawn.kind)))))));
        generated=cue;
      }
      if(room.landmark) {
        if(room.landmark==='shrine'){
          Object.assign(run.game.player,roomPoint(room,{x:400,y:224})); controller.step({interact:true}); controller.step({});
        }
      } else {
        // Short deterministic stand-in for far-range play; closing rooms still uses the real profile fold and planner.
        Object.assign(run.game.live,{ticks:120,firing:30,rangeSamples:30,range:{close:0,mid:0,far:30},rangeTotal:9600,damageTaken:10});
        room.plan.waves.forEach((wave,i)=>{room.cursors[i]=wave.spawns.length;room.activated[i]=true;});
        run.game.enemies.forEach(enemy=>{enemy.hp=0;}); controller.step({});
      }
    }
    controller.dispose();
    if(generated) break;
  }
  assert.ok(generated,'a changed counter from a real development-seed commitment should be reported');
});

