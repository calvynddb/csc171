// The Toll: synthesised bell (design/art/direction.md). Web Audio only, no files.
import { getSfxVolume, isSoundMuted } from '../game/audio/soundFx.ts';

export type TollHabit = 'close'|'far'|'dodge'|'sustain';
export interface TollVoice { partials:{freq:number;gain:number}[]; seconds:number; drone:boolean }
export const TOLL_MASTER = 0.2;

/** Habit -> bell voice. close low, far high, dodge = two detuned partials (shimmer), sustain = long drone. */
export function tollVoice(habit:TollHabit):TollVoice {
  switch(habit) {
    case 'close': return {partials:[{freq:110,gain:1},{freq:220,gain:0.4}],seconds:2.2,drone:false};
    case 'far': return {partials:[{freq:330,gain:1},{freq:660,gain:0.35}],seconds:2.2,drone:false};
    case 'dodge': return {partials:[{freq:220,gain:0.8},{freq:224.5,gain:0.8}],seconds:2.6,drone:false};
    case 'sustain': return {partials:[{freq:146.8,gain:1},{freq:293.6,gain:0.3}],seconds:4.5,drone:true};
  }
}

let ctx:AudioContext|null=null, armed=false;
/** Create the AudioContext only after the first user gesture. Safe to call repeatedly. */
export function armToll() {
  if(armed||typeof window==='undefined') return;
  armed=true;
  const make=()=>{
    window.removeEventListener('pointerdown',make); window.removeEventListener('keydown',make);
    try { const Ctor=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext; if(Ctor) ctx=new Ctor(); } catch { ctx=null; }
  };
  window.addEventListener('pointerdown',make); window.addEventListener('keydown',make);
}

/** Ring the bell. No-op before a gesture, when muted, or when audio is unavailable. */
export function playToll(habit:TollHabit) {
  const volume=getSfxVolume();
  if(!ctx||isSoundMuted()||volume<=0) return;
  try {
    if(ctx.state==='suspended') void ctx.resume();
    const {partials,seconds}=tollVoice(habit), t=ctx.currentTime, master=ctx.createGain();
    master.gain.setValueAtTime(0,t); master.gain.linearRampToValueAtTime(Math.max(.0001,TOLL_MASTER*volume),t+0.02);
    master.gain.exponentialRampToValueAtTime(0.0001,t+seconds); master.connect(ctx.destination);
    for(const {freq,gain} of partials) {
      const osc=ctx.createOscillator(), g=ctx.createGain();
      osc.type='sine'; osc.frequency.value=freq; g.gain.value=gain/partials.length;
      osc.connect(g); g.connect(master); osc.start(t); osc.stop(t+seconds+0.05);
    }
  } catch { /* audio is optional */ }
}
