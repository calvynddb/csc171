import type { ScoreCue } from './scoreData.ts';

export const LICENSED_SCORE = {
  title: 'lantern-title',
  lobby: 'lantern-landing',
  tension: 'underwater-passage',
  combat: 'sewer-skirmish',
  shrine: 'shrine-of-mysteries',
  boss: 'the-evil-one',
  death: 'run-ended',
} as const;
export type LicensedCue = keyof typeof LICENSED_SCORE;

const BASE = import.meta.env?.BASE_URL ?? '/';
export const trackUrl = (key:LicensedCue) => `${BASE}audio/score/${LICENSED_SCORE[key]}.ogg`;
export const loops = (key:LicensedCue) => key !== 'death';

export interface CueClock { fighting?:boolean; playingCombat?:boolean; changedAt:number }
const SETTLE_IN = .35, SETTLE_OUT = .95;
export function licensedCue(cue:ScoreCue, intensity:number, now:number, clock:CueClock):LicensedCue|undefined {
  if (cue === 'victory') { delete clock.fighting; delete clock.playingCombat; return; }
  if (cue === 'title' || cue === 'lobby' || cue === 'shrine' || cue === 'boss' || cue === 'death') {
    delete clock.fighting; delete clock.playingCombat;
    return cue;
  }
  const fighting = cue === 'combat' || intensity >= .8;
  if (clock.fighting === undefined) {
    clock.fighting = fighting;
    clock.changedAt=now;
    // Entering from a landmark into an active fight should not preview the tension bed.
    clock.playingCombat=fighting;
  } else if (clock.fighting !== fighting) {
    clock.fighting = fighting; clock.changedAt = now;
  }
  if (now-clock.changedAt >= (fighting ? SETTLE_IN : SETTLE_OUT)) clock.playingCombat=fighting;
  return clock.playingCombat ? 'combat' : 'tension';
}

/** Remove a hard sample discontinuity at the authored loop point without changing its length. */
function taperEdges(buffer:AudioBuffer):AudioBuffer {
  const edge=Math.min(Math.round(buffer.sampleRate*.004),Math.floor(buffer.length/2));
  for (let ch=0;ch<buffer.numberOfChannels;ch++) {
    const data=buffer.getChannelData(ch);
    for (let i=0;i<edge;i++) {
      const scale=.5-.5*Math.cos(Math.PI*i/edge);
      data[i]*=scale; data[data.length-1-i]*=scale;
    }
  }
  return buffer;
}

interface GainRamp { from:number; to:number; start:number; end:number }
interface Playing { key:LicensedCue; started:number; offset:number; gain:GainNode; source:AudioBufferSourceNode; ramp:GainRamp }
function rampAt(ramp:GainRamp,now:number) {
  if(now<=ramp.start) return ramp.from;
  if(now>=ramp.end) return ramp.to;
  return ramp.from+(ramp.to-ramp.from)*(now-ramp.start)/(ramp.end-ramp.start);
}
/** Use the actual envelope value, not AudioParam.value, when interrupting a fade. */
function ramp(playback:Playing,level:number,now:number,seconds:number) {
  const param=playback.gain.gain, start=rampAt(playback.ramp,now);
  param.cancelScheduledValues(now);
  param.setValueAtTime(start,now);
  param.linearRampToValueAtTime(level,now+seconds);
  playback.ramp={from:start,to:level,start:now,end:now+seconds};
}
const FADE=.52, PAUSE_FADE=.19, WAIT_FADE=.34;
const NEXT:Partial<Record<LicensedCue,readonly LicensedCue[]>>={
  title:['lobby','tension'], lobby:['tension','combat','death'], tension:['combat','shrine','death'],
  combat:['tension','shrine','death'], shrine:['tension','boss','death'],
};
type Cached = AudioBuffer | 'pending' | 'failed';
export class LicensedPlayer {
  private readonly cache = new Map<LicensedCue,Cached>();
  private readonly position = new Map<LicensedCue,number>();
  private active?:Playing;
  private desired?:LicensedCue;
  private readonly warmed=new Set<LicensedCue>();
  private readonly context:AudioContext;
  private readonly dest:AudioNode;
  private readonly settled:()=>void;
  constructor(context:AudioContext,dest:AudioNode,settled:()=>void) {
    this.context=context; this.dest=dest; this.settled=settled;
  }

  private request(key:LicensedCue) {
    this.cache.set(key,'pending');
    void fetch(trackUrl(key))
      .then(response => {
        if (!response.ok) throw new Error('Score file unavailable');
        return response.arrayBuffer();
      })
      .then(bytes=>this.context.decodeAudioData(bytes))
      .then(buffer=>this.retain(key,loops(key) ? taperEdges(buffer) : buffer),()=>this.retain(key,'failed'))
      .then(this.settled);
  }
  private retain(key:LicensedCue,value:Cached) {
    this.cache.delete(key);
    this.cache.set(key,value);
    // The living soundtrack uses one decoded cue at a time plus the most recent others.
    const decoded = () => [...this.cache.entries()].filter(entry => typeof entry[1] !== 'string');
    while (decoded().length > 4) {
      const older=decoded().find(([cue])=>cue!==this.active?.key&&cue!==this.desired);
      if(!older) break;
      this.cache.delete(older[0]);
    }
  }
  private stop(now:number,remember:boolean,fade:number) {
    const current=this.active;
    if (!current) return;
    this.active=undefined;
    const {source,key}=current;
    if (remember) this.position.set(key,current.offset+Math.max(0,now-current.started));
    ramp(current,0,now,fade);
    source.stop(now+fade+.008);
  }

  /** Returns false only for unavailable audio, allowing the locally composed fallback. */
  update(key:LicensedCue|undefined,paused:boolean,level:number):boolean {
    const now=this.context.currentTime;
    if(this.desired!==key) {
      if(this.desired==='death') this.position.delete('death');
      if(key==='lobby'||key==='title') this.position.clear();
      this.desired=key;
    }
    if (!key || paused) {
      this.stop(now,!!key&&key===this.active?.key,paused?PAUSE_FADE:WAIT_FADE);
      return true;
    }
    if (key === this.active?.key) {
      // Changing intensity during a crossfade must not truncate its attack.
      if (this.active.ramp.to !== level) {
        ramp(this.active,level,now,Math.max(.17,this.active.ramp.end-now));
      }
      return true;
    }
    const buffer=this.cache.get(key);
    if (buffer === 'failed') {
      this.stop(now,!!this.active&&loops(this.active.key),WAIT_FADE);
      return false;
    }
    // Missing assets must never leave the previous scene's score running.
    // The decode callback only pumps the current scene, not the request that finished.
    if (buffer === undefined) this.request(key);
    if (!buffer || buffer === 'pending') {
      this.stop(now,!!this.active&&loops(this.active.key),WAIT_FADE);
      return true;
    }
    this.retain(key,buffer);
    const crossfade=!!this.active;
    const transition=this.active?.key==='lobby'&&(key==='combat'||key==='tension')?.28:FADE;
    this.stop(now,!!this.active&&loops(this.active.key)&&key!=='title'&&key!=='lobby',transition);
    const position = this.position.get(key) ?? 0;
    if (!loops(key) && position >= buffer.duration) return true;
    const offset = position%buffer.duration, started = now+.012;
    const source = this.context.createBufferSource(), gain=this.context.createGain();
    source.buffer=buffer; source.loop=loops(key);
    gain.gain.value=0;
    source.connect(gain); gain.connect(this.dest);
    const playback:Playing={key,source,gain,offset,started,ramp:{from:0,to:0,start:started,end:started}};
    ramp(playback,level,started,crossfade?transition:.30);
    source.onended=()=>{
      if (this.active === playback) {
        this.active=undefined;
        if (!source.loop) this.position.set(key,buffer.duration);
      }
      source.disconnect(); gain.disconnect();
    };
    source.start(started,offset);
    this.active=playback;
    if(!this.warmed.has(key)) {
      this.warmed.add(key);
      for(const next of NEXT[key]??[]) if(!this.cache.has(next)) this.request(next);
    }
    return true;
  }
}
