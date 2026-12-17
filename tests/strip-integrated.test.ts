import test from 'node:test';
import assert from 'node:assert/strict';
import { createStripController, prepareStripOpening } from '../src/crawler/stripPlanning.ts';
import { planStretch, planRules, planningSeed } from '../src/crawler/planner.ts';
import { stripHash } from '../src/crawler/strip.ts';
import { INTEGRATED_CONTENT, PRIORITY_CONTENT, recordStrip, replayStrip } from '../src/crawler/stripReplay.ts';

const options = {
  tide:false, memory:null, living:true, gated:true, mods:true, reserveCoordination:true, reservePriority:true,
  keeperPace:true, keeperEscape:true, keeperAreas:true, keeperToll:true, pressurePacing:true, executionPlan:true,
  rosterSafety:true, nativeRoles:true, plantedScreen:true, counterLearning:true, roomier:true, hookDisk:true,
  combatPacing:true, keeperNavigation:true, warningCleanup:true, relics:true, simpleKit:true, dryRun:true, evolvedForge:true,
  liveReinforcement:true, closeControlEvidence:true, tacticControlEvidence:true, reinforcementMoves:true,
  reinforcementFormations:true, reinforcementFallbacks:true, dominanceBudget:true, singleReinforcement:true,
  tacticalSquads:true, specialistSquads:true, teammateCover:true,
} as const;

test('Integrated opening requests are distinct from legacy free play', () => {
  const legacy = prepareStripOpening(1001, options);
  let integrated = false;
  const current = prepareStripOpening(1001, {...options,hunterFirst:true}, req => {
    integrated = !!req.hunterFirst;
    return planStretch(req);
  });
  assert.equal(integrated,true);
  assert.notEqual(current.signature,legacy.signature);
});

test('both free-play versions reproduce their recorded state and reject a mismatched version', () => {
  for (const live of [true,false]) {
    const controller = createStripController(1001, undefined, undefined, live ? {...options,hunterFirst:true} : options);
    for (let i=0;i<180;i++) controller.step({moveX:0,moveY:-1,fire:true,dodge:false,aimX:400,aimY:0});
    const replay = recordStrip(controller);
    assert.equal(replay.contentVersion,live ? INTEGRATED_CONTENT : PRIORITY_CONTENT);
    assert.equal(stripHash(replayStrip(JSON.parse(JSON.stringify(replay)))),replay.hash);
    assert.throws(()=>replayStrip({...replay,contentVersion:live ? PRIORITY_CONTENT : INTEGRATED_CONTENT}),/Integrated/);
  }
});

test('rules-only free play starts from the Integrated rules plan and skips local search', () => {
  let checked=false;
  prepareStripOpening(1001,{...options,hunterFirst:true,rulesOnly:true},req=>{
    assert.ok(req.hunterFirst && req.rulesOnly);
    const actual=planStretch(req);
    assert.deepEqual(actual,planRules(req));
    const shared={...req,rulesOnly:undefined};
    const initial=planRules(shared);
    assert.notEqual(actual.key,initial.key);
    assert.deepEqual(actual.rooms,initial.rooms);
    assert.equal(planningSeed(req,actual.key),planningSeed(shared,initial.key));
    checked=true;
    return actual;
  });
  assert.ok(checked);
});

test('planner choices survive free-play replay serialization', () => {
  for(const choice of [{hunterFirst:true,rulesOnly:true},{director:'neutral'}] as const){
    const controller=createStripController(1001,undefined,undefined,{...options,...choice});
    for(let i=0;i<120;i++)controller.step({moveX:0,moveY:-1,fire:true,dodge:false,aimX:400,aimY:0});
    const tape=JSON.parse(JSON.stringify(recordStrip(controller)));
    assert.equal(stripHash(replayStrip(tape)),tape.hash);
  }
});
