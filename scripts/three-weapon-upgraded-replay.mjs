import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {upgradedBot,verifyAppliedReward,visibleScene} from './three-weapon-upgraded-policy.mjs';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {trialOptions} from '../src/crawler/descentTrial.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip} from '../src/crawler/stripReplay.ts';

const results=[];
for(const weapon of ['echo','fan','reed'])for(const style of ['close-stay','sustain-stay']){
  const seed=1013+results.length, arm=style==='close-stay'?'adaptive':'depth';
  const rules={ordinaryLimit:8}, drive=upgradedBot(weapon,style);
  const controller=createStripController(seed,undefined,undefined,{...trialOptions(arm,rules,seed,10),weapon});
  const {run}=controller;
  try{
    for(let step=0;step<12000&&run.pairedRewards.ordinaryClears<3&&run.game.status!=='dead';step++){
      const {input}=drive(run,visibleScene(run));
      controller.step(input);
      verifyAppliedReward(run,input);
    }
    const ledger=pairedRewardLedger(run.pairedRewards,rules);
    assert.ok(ledger.entries.some(entry=>entry.picks.length),`${weapon}/${style} needs an actual upgrade`);
    const recording=recordStrip(controller), replay=replayStrip(recording);
    assert.deepEqual(pairedRewardLedger(replay.pairedRewards,rules),ledger);
    assert.deepEqual(readDecisionTrace(replay.game),readDecisionTrace(run.game));
    results.push({weapon,style,seed,arm,inputs:recording.inputs.length,
      picks:ledger.entries.flatMap(entry=>entry.picks),finalHash:recording.hash,
      recordingHash:createHash('sha256').update(JSON.stringify(recording)).digest('hex')});
  }finally{controller.dispose();}
}
console.log(JSON.stringify(results,null,2));
