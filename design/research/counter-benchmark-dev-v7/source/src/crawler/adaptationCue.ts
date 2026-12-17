import type { Kind, Tactic } from './content.ts';
import { HUNTERS, isHunter } from './content.ts';
import { APPROACH_COUNTERS, RANGED_KINDS, WIDTH, countered } from './planner.ts';
import type { Point, Spawn } from './planner.ts';
import type { Profile } from './profile.ts';
import { roomHeight, roomTop } from './strip.ts';
import type { StripChunk, StripRun } from './strip.ts';

const CUE_MS=3900, QUIET_MS=3600;
export interface AdaptationCue {
  room:number; title:string; detail:string; started:number; until:number; world:Point;
  kind:Kind; tactic:Tactic;
}

const HABIT:Record<Tactic,string>={
  close:'You’ve been fighting up close.', far:'You’ve been keeping your distance.',
  cover:'You’ve been firing from behind cover.', bank:'You’ve been banking your shots.',
  dodge:'You’ve been dodging often.', strafe:'You’ve been circling enemies.',
  burst:'You’ve been firing in short bursts.', sustain:'You’ve been keeping up sustained fire.',
  static:'You’ve been standing still to fire.', item:'You’ve been leaning on your item.',
};
const KIND:Record<Kind,{name:string;move:string}>={
  mudskipper:{name:'Mudskipper',move:'lunges across open ground'},
  warden:{name:'Warden',move:'pushes forward behind its shield'},
  caster:{name:'Caster',move:'fans bolts across the lane'},
  lamprey:{name:'Lamprey',move:'tries to come around your back'},
  acolyte:{name:'Acolyte',move:'protects nearby enemies'},
  diver:{name:'Diver',move:'surfaces close and fires outward'},
  siltMortar:{name:'Silt Mortar',move:'lobs shots over cover'},
  mirrorCrab:{name:'Mirror Crab',move:'winds up a counter when hit from the front'},
  netWeaver:{name:'Net Weaver',move:'lays snares across escape lanes'},
  swarmling:{name:'Swarmling',move:'draws a pack into the lane'},
  barbel:{name:'Barbel',move:'closes in for a sweeping strike'},
  harrier:{name:'Harrier',move:'fires across your path'},
  snapjaw:{name:'Snapjaw',move:'can punish a dodge straight toward it'},
  bellows:{name:'Bellows',move:'builds pressure for a radial burst'},
  shellDrake:{name:'Shell Drake',move:'lobs several shots over cover'},
  mender:{name:'Mender',move:'heals nearby injured enemies'},
};

const entrySpawns=(room:StripChunk)=>room.plan.waves.filter(wave=>wave.trigger==='entry').flatMap(wave=>wave.spawns);
const spawnKey=(spawn:Spawn)=>[spawn.kind,spawn.affix??'',spawn.approach??'chase',spawn.intent??''].join('/');
function matches(spawn:Spawn,tactic:Tactic) {
  return countered(spawn,[tactic]) || !!APPROACH_COUNTERS[tactic]?.some(entry=>
    entry.approach===spawn.approach && (!entry.ranged||RANGED_KINDS.includes(spawn.kind)));
}
function observed(p:Profile,tactic:Tactic) {
  switch(tactic) {
    case 'close': case 'far': return p.range[tactic];
    case 'cover': return p.coverShare??0;
    case 'bank': return p.bankShare??0;
    case 'dodge': return Math.min(1,p.dodgesPerMin/20);
    case 'strafe': return Math.abs(p.strafeCW);
    case 'burst': return Math.max(0,1-2*p.fireShare);
    case 'sustain': return Math.max(0,2*p.fireShare-1);
    case 'static': return p.stillFiring;
    case 'item': return Math.min(1,Object.values(p.itemUses).reduce((a,b)=>a+b,0));
  }
}
function detail(spawn:Spawn,tactic:Tactic) {
  const info=KIND[spawn.kind];
  if(spawn.affix && isHunter(spawn.affix)) {
    const hunter=HUNTERS[spawn.affix];
    return `${hunter.name} is in this room. ${hunter.answer[0].toUpperCase()}${hunter.answer.slice(1)}.`;
  }
  const article=/^[aeiou]/i.test(info.name)?'An':'A';
  if(spawn.approach==='ambush') return `${article} ${info.name} is waiting in ambush.`;
  if(spawn.approach==='flank' && tactic==='cover') return `${article} ${info.name} will come around your cover.`;
  if(spawn.approach==='hold' && (tactic==='close'||tactic==='dodge'))
    return `${article} ${info.name} is holding its ground instead of rushing in.`;
  return `${article} ${info.name} ${info.move}.`;
}

/** Interpret committed first-wave encounters only. No profile, generator, or replay state is written. */
export function adaptationCueFor(run:StripRun,here:StripChunk,previous:StripChunk,now:number):AdaptationCue|undefined {
  if(!run.game.simpleKit || !run.options.counterLearning || run.options.experiment ||
    (run.options.director??'adaptive')!=='adaptive' || here.landmark || previous.landmark ||
    !here.entered || !previous.entered || here.gateOpen!==false || run.game.profile.rooms<3 || !here.plan.counters.length) return;
  const already=new Set(entrySpawns(previous).map(spawnKey));
  const changed=entrySpawns(here).filter(spawn=>!already.has(spawnKey(spawn)));
  const candidates=here.plan.counters.flatMap(tactic=>changed.filter(spawn=>matches(spawn,tactic)).map(spawn=>({spawn,tactic,
    evidence:observed(run.game.profile,tactic)})));
  // The plan may use a weapon prior. Do not tell the player they did something we did not actually observe.
  const chosen=candidates.sort((a,b)=>b.evidence-a.evidence)[0];
  if(!chosen) return;
  const {spawn,tactic,evidence}=chosen;
  return {room:here.index,title:evidence>=.39 ? HABIT[tactic] : 'The passage has changed.',
    detail:detail(spawn,tactic),started:now,until:now+CUE_MS,kind:spawn.kind,tactic,
    world:{x:WIDTH/2,y:roomTop(here)+roomHeight(here)-45}};
}

/** A small presentation-only memory, bounded even during an endless run. */
export function createAdaptationCueTracker() {
  let currentRun:StripRun|undefined, mostRecentEntry=-1, lastShown=-Infinity;
  const recentlyShown=new Map<string,number>();
  return {observe(run:StripRun,here:StripChunk|undefined,now:number):AdaptationCue|undefined {
    if(currentRun!==run) {
      currentRun=run; mostRecentEntry=-1; lastShown=-Infinity; recentlyShown.clear();
    }
    if(!here?.entered || here.index<=mostRecentEntry) return;
    mostRecentEntry=here.index;
    if(here.landmark) return;
    const previous=run.chunks.slice().reverse().find(chunk=>chunk.index<here.index&&!chunk.landmark&&chunk.entered);
    if(!previous) return;
    const cue=adaptationCueFor(run,here,previous,now);
    if(!cue) return;
    const nextSignature=`${cue.tactic}:${cue.kind}:${cue.detail}`;
    for(const [key,index] of recentlyShown) if(here.index-index>3) recentlyShown.delete(key);
    if(now-lastShown<QUIET_MS || recentlyShown.has(nextSignature)) return;
    lastShown=now; recentlyShown.set(nextSignature,here.index);
    return cue;
  }};
}

