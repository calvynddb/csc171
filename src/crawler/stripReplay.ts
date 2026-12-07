import type { Input } from './simulation.ts';
import { commitChunk, createStrip, stepStrip, stripHash, nextChunkIndex, stripLookahead } from './strip.ts';
import type { StripCommit, StripOptions, StripRun } from './strip.ts';
import type { RecordedCommit, StripController } from './stripPlanning.ts';
import { SETTINGS } from './difficulty.ts';
import { markLegacyStripBosses, markLegacyStripGeometry } from './bosses.ts';

export const STRIP_CONTENT = 'strip-19+'+SETTINGS.contentVersion;
export interface StripReplay { version:1; mode:'strip'; contentVersion:string; seed:number; initial:StripCommit[]; options:StripOptions;
  inputs:Input[]; commits:RecordedCommit[]; hash:string; deferred?:true }

export function recordStrip({run,seed,initial,inputs,commits,options,deferred,replayAvailable}:StripController): StripReplay {
  if (!replayAvailable) throw new Error('Replay unavailable after the recording limit');
  return {version:1,mode:'strip',contentVersion:STRIP_CONTENT,seed,initial,options:structuredClone(options),inputs:[...inputs],commits:[...commits],hash:stripHash(run),
    ...(deferred ? {deferred:true as const} : {})};
}

/** Playback from recorded plans: no worker and no planner. `onCommit` observes each applied commit. */
export function replayStrip(record:StripReplay, onCommit?:(run:StripRun, commit:RecordedCommit, input:number)=>void): StripRun {
  const legacyLive = ['strip-14+','strip-15+','strip-16+'].some(version => record.contentVersion === version+SETTINGS.contentVersion);
  const legacyActions = record.contentVersion === 'strip-14+'+SETTINGS.contentVersion;
  const legacyGeometry = record.contentVersion === 'strip-15+'+SETTINGS.contentVersion;
  const contentCompatible = record.contentVersion === STRIP_CONTENT || legacyLive || (record.options.gated && record.options.experiment && ['strip-12+','strip-13+','strip-17+','strip-18+'].some(version => record.contentVersion === version+SETTINGS.contentVersion)) || (!record.options.gated &&
    ['strip-2+','strip-3+','strip-4+','strip-5+','strip-6+','strip-7+','strip-8+'].some(version => record.contentVersion === version+SETTINGS.contentVersion));
  if (record.version !== 1 || record.mode !== 'strip' || !contentCompatible) throw new Error('Incompatible strip replay');
  if (record.initial.length !== 3) throw new Error('A strip replay needs three initial commits');
  const run = createStrip(record.seed,record.initial,record.options);
  if (record.options.gated && !record.options.experiment) {
    if (legacyActions) markLegacyStripBosses(run.game);
    if (legacyGeometry) markLegacyStripGeometry(run.game);
  }
  let next = 0;
  record.inputs.forEach((input,index) => {
    stepStrip(run,input);
    // Worker misses are recorded explicitly. Synchronous recordings retain exact demand timing.
    const needed = () => nextChunkIndex(run) <= stripLookahead(run);
    while (record.deferred ? record.commits[next]?.afterInput === index : needed()) {
      const commit = record.commits[next++];
      if (commit?.afterInput !== index) throw new Error('Missing commit after input '+index);
      if (!needed()) throw new Error('Unneeded commit after input '+index);
      commitChunk(run,commit);
      onCommit?.(run,commit,index);
    }
  });
  if (next !== record.commits.length) throw new Error('Unneeded or out-of-order commit '+record.commits[next].index);
  if (stripHash(run) !== record.hash) throw new Error('Replay final hash does not match the recording');
  return run;
}
