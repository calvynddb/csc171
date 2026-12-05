import type { Input } from './simulation.ts';
import { commitChunk, createStrip, stepStrip, stripHash, STRIP_CHUNKS } from './strip.ts';
import type { StripCommit, StripRun } from './strip.ts';
import type { RecordedCommit, StripController } from './stripPlanning.ts';
import { SETTINGS } from './difficulty.ts';

export const STRIP_CONTENT = 'strip-1+'+SETTINGS.contentVersion;
export interface StripReplay { version:1; mode:'strip'; contentVersion:string; seed:number; initial:StripCommit[];
  inputs:Input[]; commits:RecordedCommit[]; hash:string }

export function recordStrip({run,seed,initial,inputs,commits}:StripController): StripReplay {
  return {version:1,mode:'strip',contentVersion:STRIP_CONTENT,seed,initial,inputs:[...inputs],commits:[...commits],hash:stripHash(run)};
}

/** Playback from recorded plans: no worker and no planner. `onCommit` observes each applied commit. */
export function replayStrip(record:StripReplay, onCommit?:(run:StripRun, commit:RecordedCommit, input:number)=>void): StripRun {
  if (record.version !== 1 || record.mode !== 'strip' || record.contentVersion !== STRIP_CONTENT) throw new Error('Incompatible strip replay');
  if (record.initial.length !== 3) throw new Error('A strip replay needs three initial commits');
  const run = createStrip(record.seed,record.initial);
  let next = 0;
  record.inputs.forEach((input,index) => {
    stepStrip(run,input);
    // The controller's rule: a commit happens exactly when the run first needs that chunk.
    while (run.chunks.length <= Math.min(STRIP_CHUNKS-1,run.furthestChunk+2)) {
      const commit = record.commits[next++];
      if (commit?.afterInput !== index) throw new Error('Missing commit after input '+index);
      commitChunk(run,commit);
      onCommit?.(run,commit,index);
    }
  });
  if (next !== record.commits.length) throw new Error('Unneeded or out-of-order commit '+record.commits[next].index);
  if (stripHash(run) !== record.hash) throw new Error('Replay final hash does not match the recording');
  return run;
}
