import { useEffect, useLayoutEffect, useRef } from 'react';
import { isSoundMuted } from './soundFx.ts';
import { CUES } from './scoreData.ts';
import type { ScoreCue, ScoreNote } from './scoreData.ts';
import { licensedCue, LicensedPlayer } from './licensedScore.ts';
import type { CueClock } from './licensedScore.ts';

const KEY='btb-music-volume', DEFAULT_VOLUME=.57;
let volume=DEFAULT_VOLUME;
try {
  const saved=globalThis.localStorage?.getItem(KEY);
  if(saved!==null && saved!==undefined && saved.trim()!=='' && Number.isFinite(Number(saved))) volume=clamp(Number(saved));
} catch { /* Optional storage. */ }
function clamp(value:number) { return Math.min(1,Math.max(0,value)); }
export function getMusicVolume() { return volume; }
export function setMusicVolume(value:number) {
  if(!Number.isFinite(value)) return;
  volume=clamp(value);
  try { globalThis.localStorage?.setItem(KEY,String(volume)); } catch { /* Optional storage. */ }
  if(!mix&&volume>0) unlockGameMusic();
  else pump();
}

interface Mix {
  context:AudioContext;
  master:GainNode;
  pulses:Map<number,PeriodicWave>;
  noise:AudioBuffer;
  licensed:LicensedPlayer;
  clock:CueClock;
  level:number;
  active?:{cue:ScoreCue;bus:GainNode;step:number;nextAt:number};
}
interface Request { owner:object; cue:ScoreCue; paused:boolean; intensity:number }
let mix:Mix|undefined, wanted:Request|undefined;
const toHz=(midi:number)=>440*2**((midi-69)/12), FALLOFF=.075;

function fade(param:AudioParam,value:number,now:number) {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(value,now,FALLOFF);
}
export function unlockGameMusic() {
  if(typeof window==='undefined' || !wanted || isSoundMuted() || volume<=0) return;
  try {
    const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Ctor) return;
    if(!mix) {
      const context=new Ctor(), master=context.createGain(), lowpass=context.createBiquadFilter();
      lowpass.type='lowpass'; lowpass.frequency.value=3900;
      master.gain.value=0; master.connect(lowpass); lowpass.connect(context.destination);
      const noise=context.createBuffer(1,Math.ceil(context.sampleRate*.13),context.sampleRate);
      const data=noise.getChannelData(0);
      let seed=0x5f1;
      let value=0;
      for(let i=0;i<data.length;i++) {
        // A low-rate reproducible noise channel, independent of gameplay RNG.
        if(i%5===0) { seed=(Math.imul(seed,1664525)+1013904223)>>>0; value=(seed/0xffffffff)*2-1; }
        data[i]=value;
      }
      mix={context,master,pulses:new Map(),noise,level:0,licensed:new LicensedPlayer(context,master,pump),clock:{changedAt:0}};
    }
    if(mix.context.state==='suspended') void mix.context.resume().then(pump,()=>{});
    pump();
  } catch { /* Optional output hardware or browser autoplay. */ }
}

function pulse(m:Mix,duty:number) {
  let wave=m.pulses.get(duty);
  if(!wave) {
    const real=new Float32Array(17), imag=new Float32Array(17);
    for(let n=1;n<real.length;n++) real[n]=2*Math.sin(Math.PI*n*duty)/(Math.PI*n);
    wave=m.context.createPeriodicWave(real,imag); m.pulses.set(duty,wave);
  }
  return wave;
}

function playNote(m:Mix,bus:GainNode,cue:ScoreCue,n:ScoreNote,t:number,stepSec:number,intensity:number) {
  if(n.voice==='noise'&&n.note==='H'&&intensity<.5) return;
  const ctx=m.context, gain=ctx.createGain();
  gain.connect(bus);
  if(n.voice==='noise') {
    const filter=ctx.createBiquadFilter(), source=ctx.createBufferSource();
    const end=t+(n.note==='K'?.100:n.note==='S'?.075:.038);
    source.buffer=m.noise;
    filter.type=n.note==='K'?'lowpass':'bandpass';
    filter.frequency.value=n.note==='K'?190:n.note==='S'?1250:3050;
    filter.Q.value=.6;
    source.connect(filter); filter.connect(gain);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime((n.note==='K'?.030:n.note==='S'?.023:.016)*Math.max(.15,intensity**2),t+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    source.start(t); source.stop(end);
    return;
  }
  const lead=n.voice==='lead', osc=ctx.createOscillator();
  osc.type='triangle';
  if(lead) osc.setPeriodicWave(pulse(m,CUES[cue].duty));
  osc.frequency.setValueAtTime(toHz(!lead&&n.note<36?n.note+12:n.note),t);
  const length=Math.max(.055,n.steps*stepSec*(lead?.87:.81));
  const accent=n.at%4===0 ? 1 : n.at%4===2 ? .88 : .76;
  const peak=(lead ? .048 : .052)*accent*(.62+.38*intensity);
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.linearRampToValueAtTime(peak,t+.012);
  if(lead&&(cue==='title'||cue==='shrine')&&length>.27)
    gain.gain.exponentialRampToValueAtTime(peak*.38,t+.19);
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(gain); osc.onended=()=>{osc.disconnect();gain.disconnect();};
  osc.start(t); osc.stop(t+length+.015);
}

function pump() {
  const m=mix;
  if(!m||m.context.state!=='running') return;
  const now=m.context.currentTime;
  const silent=!wanted||wanted.paused||isSoundMuted()||(typeof document!=='undefined'&&document.hidden);
  // Scene fades run on their own buses. Keep the master for the volume slider only.
  const level=volume;
  if(level!==m.level) { m.level=level; fade(m.master.gain,level,now); }
  const asset=wanted ? licensedCue(wanted.cue,wanted.intensity,now,m.clock) : undefined;
  if(!wanted) { delete m.clock.fighting; delete m.clock.playingCombat; }
  const packaged=m.licensed.update(asset,silent||volume<=0,.47+.21*(wanted?.intensity ?? 0));
  if(m.active&&(silent||volume<=0||m.active.cue!==wanted?.cue || (!!asset && packaged))) {
    const old=m.active.bus;
    fade(old.gain,0,now); setTimeout(()=>old.disconnect(),380);
    m.active=undefined;
  }
  if(!wanted||silent||volume<=0||asset&&packaged) return;
  if(!m.active) {
    const bus=m.context.createGain(), start=now+.035;
    bus.gain.value=0; bus.connect(m.master);
    bus.gain.setValueAtTime(0,start);
    bus.gain.linearRampToValueAtTime(1,start+.20);
    m.active={cue:wanted.cue,bus,step:0,nextAt:start};
  }
  const {active}=m, pattern=CUES[active.cue], seconds=15/pattern.bpm;
  if(active.nextAt<now) active.nextAt=now+.018;
  while(active.nextAt<now+.13) {
    if(pattern.oneShot&&active.step>=pattern.steps.length) break;
    for(const note of pattern.steps[active.step%pattern.steps.length]) playNote(m,active.bus,active.cue,note,active.nextAt,seconds,wanted.intensity);
    active.step++; active.nextAt+=seconds;
  }
}

/** The React presenter owns music. No run state, clock, history or combat fields are modified. */
export function useGameScore(cue:ScoreCue|undefined,paused=false,intensity=1) {
  const owner=useRef<object>({});
  const active=cue!==undefined;
  useEffect(()=>{
    if(!active) return;
    window.addEventListener('pointerdown',unlockGameMusic,{capture:true,passive:true});
    window.addEventListener('keydown',unlockGameMusic,true);
    window.addEventListener('click',unlockGameMusic);
    document.addEventListener('visibilitychange',pump);
    const timer=window.setInterval(pump,45);
    return ()=>{
      window.removeEventListener('pointerdown',unlockGameMusic,true);
      window.removeEventListener('keydown',unlockGameMusic,true);
      window.removeEventListener('click',unlockGameMusic);
      document.removeEventListener('visibilitychange',pump);
      window.clearInterval(timer);
      if(wanted?.owner===owner.current) { wanted=undefined; queueMicrotask(pump); }
    };
  },[active]);
  useLayoutEffect(()=>{
    if(cue) wanted={owner:owner.current,cue,paused,intensity:clamp(intensity)};
    else if(wanted?.owner===owner.current) wanted=undefined;
    pump();
  },[cue,paused,intensity]);
}
