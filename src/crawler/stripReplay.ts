import type { Input } from './simulation.ts';
import { commitChunk, createStrip, stepStrip, stripHash, nextChunkIndex, stripLookahead } from './strip.ts';
import type { StripCommit, StripOptions, StripRun } from './strip.ts';
import type { RecordedCommit, StripController } from './stripPlanning.ts';
import { SETTINGS } from './difficulty.ts';
import { markLegacyStripBosses, markLegacyStripGeometry } from './bosses.ts';

import { PRIORITY_TRIAL_CONTENT, COORDINATED_TRIAL_CONTENT, KEEPER_POLICY_TRIAL_CONTENT, REPOSITION_TRIAL_CONTENT, PACE_TRIAL_CONTENT, ESCAPE_TRIAL_CONTENT, AREA_TRIAL_CONTENT, BIRTH_TRIAL_CONTENT, TOLL_TRIAL_CONTENT, TRIAL_CONTENT, assertTrialSeed } from './trialVersion.ts';
export const INTEGRATED_CONTENT='strip-65+'+SETTINGS.contentVersion;
export const PRIORITY_CONTENT='strip-64+'+SETTINGS.contentVersion;
export const COORDINATED_CONTENT='strip-63+'+SETTINGS.contentVersion;
export const PACE_CONTENT='strip-60+'+SETTINGS.contentVersion;
export const ESCAPE_CONTENT='strip-59+'+SETTINGS.contentVersion;
export const AREA_CONTENT='strip-58+'+SETTINGS.contentVersion;
export const TOLL_CONTENT='strip-56+'+SETTINGS.contentVersion;
export const PACING_CONTENT = 'strip-55+'+SETTINGS.contentVersion;
export const EXECUTION_CONTENT = 'strip-54+'+SETTINGS.contentVersion;
export const ROSTER_CONTENT = 'strip-53+'+SETTINGS.contentVersion;
export const DESCENT_CONTENT = 'strip-52+'+SETTINGS.contentVersion;
export const STRIP_CONTENT = 'strip-51+'+SETTINGS.contentVersion;
const PREVIOUS_MATCHED_REWARDS = 'strip-49+'+SETTINGS.contentVersion;
const PREVIOUS_ATTACK_EVIDENCE = 'strip-48+'+SETTINGS.contentVersion;
const PREVIOUS_COVER = 'strip-47+'+SETTINGS.contentVersion;
const PREVIOUS_SPECIALISTS = 'strip-46+'+SETTINGS.contentVersion;
const PREVIOUS_SQUADS = 'strip-45+'+SETTINGS.contentVersion;
const PREVIOUS_SINGLE_REINFORCEMENT = 'strip-44+'+SETTINGS.contentVersion;
const PREVIOUS_DOMINANCE = 'strip-43+'+SETTINGS.contentVersion;
const PREVIOUS_REINFORCEMENT_FALLBACKS = 'strip-42+'+SETTINGS.contentVersion;
const PREVIOUS_FORMATIONS = 'strip-41+'+SETTINGS.contentVersion;
const PREVIOUS_REINFORCEMENT_MOVES = 'strip-40+'+SETTINGS.contentVersion;
const PREVIOUS_TACTIC_CONTROL = 'strip-39+'+SETTINGS.contentVersion;
const PREVIOUS_CLOSE_CONTROL = 'strip-38+'+SETTINGS.contentVersion;
const PREVIOUS_DIRECTOR = 'strip-37+'+SETTINGS.contentVersion;
const PREVIOUS_WARNING = 'strip-36+'+SETTINGS.contentVersion;
const PREVIOUS_KEEPER_NAVIGATION = 'strip-35+'+SETTINGS.contentVersion;
const PREVIOUS_THEMED_TRAPS = 'strip-34+'+SETTINGS.contentVersion;
const PREVIOUS_EVOLVED = 'strip-33+'+SETTINGS.contentVersion;
const PREVIOUS_DRY = 'strip-32+'+SETTINGS.contentVersion;
const PREVIOUS_SIMPLE_KIT = 'strip-31+'+SETTINGS.contentVersion;
const PREVIOUS_RELICS = 'strip-30+'+SETTINGS.contentVersion;
const PREVIOUS_PACING = 'strip-29+'+SETTINGS.contentVersion;
const PREVIOUS_HOOK_DISK = 'strip-28+'+SETTINGS.contentVersion;
const PREVIOUS_SPRINT = 'strip-27+'+SETTINGS.contentVersion;
const PREVIOUS_ENTRY = 'strip-26+'+SETTINGS.contentVersion;
const PREVIOUS_COORDINATION = 'strip-25+'+SETTINGS.contentVersion;
const PREVIOUS_LAYOUT = 'strip-24+'+SETTINGS.contentVersion;
const PREVIOUS_ADAPTIVE = 'strip-23+'+SETTINGS.contentVersion;
const PREVIOUS_CHOREOGRAPHED = 'strip-22+'+SETTINGS.contentVersion;
const PREVIOUS_RENEWED = 'strip-21+'+SETTINGS.contentVersion;
const PREVIOUS_TACTICAL = 'strip-20+'+SETTINGS.contentVersion;
export interface StripReplay { version:1; mode:'strip'; contentVersion:string; seed:number; initial:StripCommit[]; options:StripOptions;
  pacing?:StripRun['pacing'];
  rosterRooms?:StripRun['game']['rosterRooms'];
  nativeRecords?:NonNullable<StripRun['researchReinforcement']>['records'];
  inputs:Input[]; commits:RecordedCommit[]; hash:string; deferred?:true }

export function recordStrip({run,seed,initial,inputs,commits,options,deferred,replayAvailable}:StripController): StripReplay {
  if (!replayAvailable) throw new Error('Replay unavailable after the recording limit');
  return {version:1,mode:'strip',...(options.rosterSafety?{rosterRooms:structuredClone(run.game.rosterRooms)}:{}),...(options.pressurePacing?{pacing:structuredClone(run.pacing)}:{}),contentVersion:options.hunterFirst?INTEGRATED_CONTENT:options.priorityTrial?PRIORITY_TRIAL_CONTENT:options.reservePriority?PRIORITY_CONTENT:options.coordinatedTrial?COORDINATED_TRIAL_CONTENT:options.reserveCoordination?COORDINATED_CONTENT:run.game.keeperPolicy?KEEPER_POLICY_TRIAL_CONTENT:run.game.keeperReposition?REPOSITION_TRIAL_CONTENT:options.keeperPace?(options.descentTrial?PACE_TRIAL_CONTENT:PACE_CONTENT):options.keeperEscape?(options.descentTrial?ESCAPE_TRIAL_CONTENT:ESCAPE_CONTENT):options.keeperAreas?(options.descentTrial?AREA_TRIAL_CONTENT:AREA_CONTENT):options.birthBinding?BIRTH_TRIAL_CONTENT:options.keeperToll?(options.descentTrial?TOLL_TRIAL_CONTENT:TOLL_CONTENT):options.descentTrial?TRIAL_CONTENT:options.pressurePacing?PACING_CONTENT:options.executionPlan?EXECUTION_CONTENT:options.rosterSafety?ROSTER_CONTENT:options.nativeRoles?DESCENT_CONTENT:STRIP_CONTENT,seed,initial,
    ...(options.nativeRoles?{nativeRecords:structuredClone(run.researchReinforcement?.records??[])}:{}),options:structuredClone(options),inputs:[...inputs],commits:[...commits],hash:stripHash(run),
    ...(deferred ? {deferred:true as const} : {})};
}

/** Playback from recorded plans: no worker and no planner. `onCommit` observes each applied commit. */
export function replayStrip(record:StripReplay, onCommit?:(run:StripRun, commit:RecordedCommit, input:number)=>void): StripRun {
  const legacyLive = ['strip-14+','strip-15+','strip-16+'].some(version => record.contentVersion === version+SETTINGS.contentVersion);
  const legacyActions = record.contentVersion === 'strip-14+'+SETTINGS.contentVersion;
  const legacyGeometry = record.contentVersion === 'strip-15+'+SETTINGS.contentVersion;
  const priorityTrial=record.contentVersion===PRIORITY_TRIAL_CONTENT;
  const integrated=record.contentVersion===INTEGRATED_CONTENT;
  if(integrated!==!!record.options.hunterFirst || (integrated && (!record.options.mods || record.options.pairedResearch)))
    throw new Error('Incompatible Integrated director replay');
  const priority=integrated||record.contentVersion===PRIORITY_CONTENT||priorityTrial&&record.options.pairedResearch==='adaptive';
  if(priorityTrial!==!!record.options.priorityTrial||priority!==!!record.options.reservePriority)
    throw new Error('Incompatible priority reserve replay');
  const coordinatedTrial=priorityTrial||record.contentVersion===COORDINATED_TRIAL_CONTENT;
  const coordinated=priority||record.contentVersion===COORDINATED_CONTENT||coordinatedTrial&&record.options.pairedResearch==='adaptive';
  if(coordinatedTrial!==!!record.options.coordinatedTrial||coordinated!==!!record.options.reserveCoordination)
    throw new Error('Incompatible coordinated reserve replay');
  const keeperPolicy=coordinatedTrial||record.contentVersion===KEEPER_POLICY_TRIAL_CONTENT;
  if(keeperPolicy!==!!record.options.keeperPolicy)throw new Error('Incompatible Keeper policy replay');
  const reposition=keeperPolicy||record.contentVersion===REPOSITION_TRIAL_CONTENT;
  if(reposition!==!!record.options.keeperReposition)throw new Error('Incompatible Keeper reposition replay');
  const paceTrial=reposition||record.contentVersion===PACE_TRIAL_CONTENT;
  const pace=integrated||paceTrial||record.contentVersion===PACE_CONTENT||record.contentVersion===COORDINATED_CONTENT||record.contentVersion===PRIORITY_CONTENT;
  if(pace!==!!record.options.keeperPace)throw new Error('Incompatible Keeper pace replay');
  const escapeTrial=paceTrial||record.contentVersion===ESCAPE_TRIAL_CONTENT;
  const escape=pace||escapeTrial||record.contentVersion===ESCAPE_CONTENT;
  if(escape!==!!record.options.keeperEscape)throw new Error('Incompatible Keeper escape replay');
  const areaTrial=escapeTrial||record.contentVersion===AREA_TRIAL_CONTENT;
  const areas=escape||areaTrial||record.contentVersion===AREA_CONTENT;
  if(areas!==!!record.options.keeperAreas)throw new Error('Incompatible area replay');
  const fresh=areaTrial||record.contentVersion===BIRTH_TRIAL_CONTENT;
  if(fresh!==!!record.options.birthBinding)throw new Error('Incompatible birth binding replay');
  const toll=areas||fresh||record.contentVersion===TOLL_CONTENT||record.contentVersion===TOLL_TRIAL_CONTENT;
  const trial=fresh||record.contentVersion===TRIAL_CONTENT||record.contentVersion===TOLL_TRIAL_CONTENT;
  if(toll!==!!record.options.keeperToll||toll&&record.options.pairedResearch&&!trial)throw new Error('Incompatible Toll replay');
  if(trial!==!!record.options.descentTrial||trial&&!record.options.pairedResearch)throw new Error('Incompatible trial replay');
  if(trial)assertTrialSeed(record.seed);
  const pacing=trial||toll||record.contentVersion===PACING_CONTENT;
  if(pacing!==!!record.options.pressurePacing||pacing&&(!record.options.gated||record.options.experiment))throw new Error('Incompatible pressure replay');
  const execution=pacing||record.contentVersion===EXECUTION_CONTENT;
  if(execution!==!!record.options.executionPlan)throw new Error('Incompatible objective replay');
  const roster=execution||record.contentVersion===ROSTER_CONTENT;
  if(roster!==!!record.options.rosterSafety||roster&&record.options.pairedResearch&&!trial)throw new Error('Incompatible roster replay');
  const native=roster||record.contentVersion===DESCENT_CONTENT;
  if(native!==!!record.options.nativeRoles||native&&!record.options.plantedScreen)throw new Error('Incompatible native squad replay');
  const traceContent=native||record.contentVersion===STRIP_CONTENT||record.contentVersion==='strip-50+'+SETTINGS.contentVersion;
  if(!native&&record.options.plantedScreen&&record.contentVersion!==STRIP_CONTENT)throw new Error('Incompatible shield replay');
  const rewardContent=traceContent||record.contentVersion===PREVIOUS_MATCHED_REWARDS;
  const attackEvidenceContent=rewardContent||record.contentVersion===PREVIOUS_ATTACK_EVIDENCE;
  const coverContent=attackEvidenceContent||record.contentVersion===PREVIOUS_COVER;
  const specialistContent=coverContent||record.contentVersion===PREVIOUS_SPECIALISTS;
  const squadContent=specialistContent||record.contentVersion===PREVIOUS_SQUADS;
  const singleContent=squadContent||record.contentVersion===PREVIOUS_SINGLE_REINFORCEMENT;
  const dominanceContent=singleContent||record.contentVersion===PREVIOUS_DOMINANCE;
  const fallbackContent=dominanceContent||record.contentVersion===PREVIOUS_REINFORCEMENT_FALLBACKS;
  const formationContent=fallbackContent||record.contentVersion===PREVIOUS_FORMATIONS;
  const movesContent=formationContent||record.contentVersion===PREVIOUS_REINFORCEMENT_MOVES;
  const tacticControlContent=movesContent||record.contentVersion===PREVIOUS_TACTIC_CONTROL;
  const closeControlContent=tacticControlContent||record.contentVersion===PREVIOUS_CLOSE_CONTROL;
  const directorContent=closeControlContent||record.contentVersion===PREVIOUS_DIRECTOR;
  const warningContent=directorContent||record.contentVersion===PREVIOUS_WARNING;
  const keeperContent=warningContent||record.contentVersion===PREVIOUS_KEEPER_NAVIGATION;
  const evolvedContent=keeperContent||record.contentVersion===PREVIOUS_THEMED_TRAPS||record.contentVersion===PREVIOUS_EVOLVED;
  const dryContent=evolvedContent||record.contentVersion===PREVIOUS_DRY;
  const simpleContent=dryContent || record.contentVersion===PREVIOUS_SIMPLE_KIT;
  const relicContent=simpleContent || record.contentVersion===PREVIOUS_RELICS;
  const pacingContent=relicContent || record.contentVersion===PREVIOUS_PACING;
  const hookDiskContent=pacingContent || record.contentVersion===PREVIOUS_HOOK_DISK;
  const sprintInput=hookDiskContent || record.contentVersion === PREVIOUS_SPRINT;
  const coordinatedCombat = sprintInput || record.contentVersion === PREVIOUS_ENTRY || record.contentVersion === PREVIOUS_COORDINATION;
  const adaptiveBossCombat = coordinatedCombat || record.contentVersion === PREVIOUS_LAYOUT || record.contentVersion === PREVIOUS_ADAPTIVE;
  const choreographedCombat = adaptiveBossCombat || record.contentVersion === PREVIOUS_CHOREOGRAPHED;
  const renewedCombat = choreographedCombat || record.contentVersion === PREVIOUS_RENEWED;
  const contentCompatible = renewedCombat || record.contentVersion === PREVIOUS_TACTICAL || record.contentVersion === 'strip-19+'+SETTINGS.contentVersion || legacyLive || (record.options.gated && record.options.experiment && ['strip-12+','strip-13+','strip-17+','strip-18+'].some(version => record.contentVersion === version+SETTINGS.contentVersion)) || (!record.options.gated &&
    ['strip-2+','strip-3+','strip-4+','strip-5+','strip-6+','strip-7+','strip-8+'].some(version => record.contentVersion === version+SETTINGS.contentVersion));
  if (record.version !== 1 || record.mode !== 'strip' || !contentCompatible) throw new Error('Incompatible strip replay');
  if (!evolvedContent && record.options.evolvedForge) throw new Error('Incompatible evolved Forge replay');
  if (!dryContent && record.options.dryRun) throw new Error('Incompatible dry descent replay');
  if (!simpleContent && record.options.simpleKit) throw new Error('Incompatible simple shrine and Forge path replay');
  if (!relicContent && record.options.relics) throw new Error('Incompatible shrine and forge replay');
  if (!pacingContent && record.options.combatPacing) throw new Error('Incompatible combat pacing replay');
  if (!hookDiskContent && record.options.hookDisk) throw new Error('Incompatible Hook Disk replay');
  if(record.options.keeperNavigation&&!keeperContent)throw new Error('Incompatible Keeper navigation replay');
  if(record.options.attackEvidence&&!attackEvidenceContent)throw new Error('Incompatible attack evidence replay');
  if(record.options.matchedRewards&&!rewardContent)throw new Error('Incompatible matched reward replay');
  if(record.options.decisionTrace&&!traceContent)throw new Error('Incompatible decision trace replay');
  if(record.options.teammateCover&&!coverContent)throw new Error('Incompatible teammate cover replay');
  if(record.options.specialistSquads&&!specialistContent)throw new Error('Incompatible specialist squad replay');
  if(record.options.tacticalSquads&&!squadContent)throw new Error('Incompatible tactical squad replay');
  if(record.options.singleReinforcement&&!singleContent)throw new Error('Incompatible single reinforcement replay');
  if(record.options.dominanceBudget&&!dominanceContent)throw new Error('Incompatible dominance budget replay');
  if(record.options.reinforcementFallbacks&&!fallbackContent)throw new Error('Incompatible reinforcement fallback replay');
  if(record.options.reinforcementFormations&&!formationContent)throw new Error('Incompatible reinforcement formation replay');
  if(record.options.reinforcementMoves&&!movesContent)throw new Error('Incompatible reinforcement move replay');
  if(record.options.tacticControlEvidence&&!tacticControlContent)throw new Error('Incompatible tactic-control replay');
  if(record.options.closeControlEvidence&&!closeControlContent)throw new Error('Incompatible close-control evidence replay');
  if(record.options.liveReinforcement&&!directorContent)throw new Error('Incompatible live reinforcement replay');
  if(record.options.warningCleanup&&!warningContent)throw new Error('Incompatible enemy warning replay');
  if (record.initial.length !== 3) throw new Error('A strip replay needs three initial commits');
  const run = createStrip(record.seed,record.initial,record.options,!renewedCombat && record.contentVersion !== PREVIOUS_TACTICAL,renewedCombat,choreographedCombat,adaptiveBossCombat,coordinatedCombat);
  if (record.options.gated && !record.options.experiment) {
    if (legacyActions) markLegacyStripBosses(run.game);
    if (legacyGeometry) markLegacyStripGeometry(run.game);
  }
  let next = 0;
  record.inputs.forEach((input,index) => {
    stepStrip(run,sprintInput || !input.sprint ? input : {...input,sprint:false});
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
