// Original synthesized Web Audio cues (safe no-op when audio is blocked or muted).

let audioCtx: AudioContext | null = null;
let muted = false;
let output: GainNode | undefined;
const SFX_KEY='btb-sfx-volume';
function clampVolume(value:number):number { return Number.isFinite(value)?Math.max(0,Math.min(1,value)):1; }
let volume=1;
try { const stored=localStorage.getItem(SFX_KEY); if(stored!==null) volume=clampVolume(Number(stored)); } catch { /* Storage is optional. */ }
export const getSfxVolume=():number=>volume;
export function setSfxVolume(next:number):void {
  volume=clampVolume(next);
  try { localStorage.setItem(SFX_KEY,String(volume)); } catch { /* Storage is optional. */ }
  syncOutput();
}
function syncOutput():void {
  if(!audioCtx||!output) return;
  const now=audioCtx.currentTime, gain=output.gain;
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(muted?0:volume,now,.012);
}

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
  syncOutput();
}

function getCtx(): AudioContext | null {
  if (muted || volume===0 || typeof window === 'undefined' || (typeof document!=='undefined' && document.hidden)) return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) {
      audioCtx = new Ctor();
      output = audioCtx.createGain();
      output.gain.value = volume;
      output.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(()=>{});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
  attackSec = .012
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(attackSec, durationSec*.38));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(output ?? ctx.destination);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore autoplay / hardware audio errors
  }
}

export function playPlaceDefenceFx(kind: 'barrier' | 'drain' | 'pond'): void {
  if (kind === 'barrier') {
    playTone(170, 95, 0.09, 'triangle', 0.09);
  } else if (kind === 'drain') {
    playTone(540, 260, 0.08, 'square', 0.04);
  } else {
    playTone(320, 180, 0.11, 'sine', 0.08);
  }
}

export function playEraseFx(): void {
  playTone(230, 140, 0.06, 'sine', 0.05);
}

export function playSwarmPingFx(severity01: number): void {
  const f = 360 + Math.min(1, Math.max(0, severity01)) * 420;
  playTone(f, f * 1.12, 0.055, 'sine', 0.032);
}

export function playSwarmLockFx(): void {
  playTone(580, 440, 0.14, 'sawtooth', 0.05, 0);
  playTone(440, 290, 0.22, 'sawtooth', 0.05, 0.11);
}

export function playWaveClearFx(): void {
  playTone(392, 392, 0.16, 'triangle', 0.07, 0);
  playTone(493.88, 493.88, 0.16, 'triangle', 0.07, 0.09);
  playTone(587.33, 587.33, 0.24, 'triangle', 0.08, 0.18);
}

export function playDraftPickFx(): void {
  playTone(440, 660, 0.13, 'triangle', 0.065);
}

/** Quiet delayed tone used by the strip's render-only echo quirk. */
export function playEchoFx(): void {
  playTone(620, 360, 0.085, 'sine', 0.012, 0.08);
}

export function playDefeatFx(): void {
  playTone(260, 175, 0.22, 'sawtooth', 0.055, 0);
  playTone(195, 110, 0.34, 'sawtooth', 0.055, 0.18);
}

type ChipTone=readonly [from:number,to:number,seconds:number,wave:OscillatorType,gain:number,delay?:number];
export const CHIP_CUES={
  discThrow:[[216,530,.095,'square',.026],[330,440,.075,'triangle',.043],[440,330,.041,'square',.021,.056]],
  discBank:[[735,460,.043,'square',.037],[166,115,.095,'triangle',.040]],
  discCatch:[[252,139,.062,'triangle',.055],[610,514,.038,'square',.031,.033]],
  chargeReady:[[475,720,.068,'triangle',.035],[1047,1047,.105,'square',.014,.052]],
  gateUnlock:[[175,145,.059,'square',.025],[130,100,.116,'triangle',.034,.110],[405,185,.045,'square',.015,.105]],
  descentBell:[[140,115,.15,'triangle',.035],[166,164,.78,'sine',.096,.145],[372,356,.55,'triangle',.053,.148],[596,551,.41,'sine',.039,.15],[248,231,.39,'sine',.032,.41]],
  shopBuy:[[370,370,.055,'square',.024],[494,494,.060,'square',.026,.057],[831,831,.118,'triangle',.038,.117]],
  shrineOffer:[[310,155,.184,'triangle',.042],[462,690,.170,'triangle',.032,.06],[924,924,.137,'square',.013,.17]],
  modPick:[[277,277,.140,'triangle',.032],[392,392,.156,'square',.020,.066],[587,622,.138,'triangle',.030,.13]],
  adaptationShift:[[119,92,.075,'triangle',.016,0],[262,235,.184,'sine',.014,.045]],
  guard:[[392,190,.049,'square',.025]],
  enemyShot:[[299,173,.050,'square',.010]],
  echoBell:[[233,215,.138,'square',.036],[347,314,.115,'triangle',.063],[235,210,.075,'triangle',.018,.097]],
  bambooDart:[[620,480,.058,'triangle',.042]],
  fanShell:[[880,700,.025,'square',.024],[208,143,.063,'triangle',.053]],
  pikeThrust:[[180,90,.067,'square',.037,.023],[335,520,.039,'triangle',.031]],
  clayPot:[[190,70,.112,'triangle',.078],[483,223,.052,'square',.028,.025]],
  enemyImpact:[[410,210,.061,'square',.042],[192,136,.045,'triangle',.030]],
  heavyImpact:[[541,197,.087,'square',.055],[184,92,.094,'triangle',.050]],
  playerImpact:[[220,147,.110,'square',.046],[156,82,.150,'triangle',.081,.037]],
  enemyDrop:[[155,67,.132,'triangle',.062]],
  bossBrace:[[196,170,.056,'square',.064],[165,145,.071,'square',.082,.14],[139,116,.075,'square',.095,.28],[165,52,.222,'square',.077,.40],[110,48,.256,'triangle',.095,.40]],
  bossRepulse:[[150,43,.244,'triangle',.135],[98,49,.154,'square',.072],[123,61,.11,'triangle',.029,.12]],
} as const satisfies Record<string,readonly ChipTone[]>;
export type ChipCue=keyof typeof CHIP_CUES;
const lastCue=new Map<ChipCue,number>();
const minGap:Record<ChipCue,number>={discThrow:80,discBank:95,discCatch:110,chargeReady:260,gateUnlock:200,descentBell:1400,adaptationShift:1200,shopBuy:90,shrineOffer:250,modPick:200,guard:100,enemyShot:190,
  echoBell:125,bambooDart:110,fanShell:145,pikeThrust:115,clayPot:150,enemyImpact:90,heavyImpact:90,playerImpact:145,enemyDrop:105,bossBrace:420,bossRepulse:350};
const FOLLOWUP_WEAPON_CUES={echo:'echoBell',reed:'bambooDart',fan:'fanShell',lance:'pikeThrust',mortar:'clayPot',chakram:'discThrow'} as const satisfies Record<string,ChipCue>;
/** Quiet director-response latch. Kept on the standard effects bus. */
export function playAdaptationCue():void { playChipCue('adaptationShift'); }
export function playWeaponCue(weapon:keyof typeof FOLLOWUP_WEAPON_CUES):void { playChipCue(FOLLOWUP_WEAPON_CUES[weapon]); }
type NoiseVoice=readonly [filter:BiquadFilterType,from:number,to:number,seconds:number,gain:number,delay?:number];
const GRAIN:Partial<Record<ChipCue,readonly NoiseVoice[]>>={
  echoBell:[['bandpass',1820,1070,.039,.084]], bambooDart:[['bandpass',1440,1050,.041,.037]],
  fanShell:[['bandpass',2430,1600,.026,.11],['bandpass',2150,1660,.02,.068,.042]],
  pikeThrust:[['bandpass',530,2280,.063,.071]], clayPot:[['lowpass',1450,620,.059,.094],['bandpass',3120,2180,.019,.034,.055]],
  discThrow:[['bandpass',1075,2230,.086,.062]], discBank:[['bandpass',2240,1700,.029,.088]], discCatch:[['lowpass',1750,800,.035,.068]],
  enemyImpact:[['lowpass',1620,1060,.035,.078]], heavyImpact:[['lowpass',1920,900,.059,.095]],
  playerImpact:[['lowpass',1260,480,.102,.12]], enemyDrop:[['lowpass',960,510,.081,.063]], guard:[['bandpass',1730,1290,.036,.066]],
  adaptationShift:[['bandpass',550,305,.037,.016]],
  gateUnlock:[['bandpass',880,580,.029,.050],['bandpass',1020,730,.032,.041,.102]],
  bossBrace:[['bandpass',930,805,.042,.080],['bandpass',880,700,.049,.090,.14],['bandpass',790,605,.050,.10,.28],['lowpass',680,410,.085,.10,.59]],
  bossRepulse:[['lowpass',3430,255,.268,.164]],
};
let noiseBed:AudioBuffer|undefined;
let activeGrains=0;
function playGrain(ctx:AudioContext,voice:NoiseVoice,timing:number,priority:boolean):void {
  if(activeGrains>=8 && !priority) return;
  try {
    if(!noiseBed) {
      noiseBed=ctx.createBuffer(1,Math.round(ctx.sampleRate*.65),ctx.sampleRate);
      const samples=noiseBed.getChannelData(0);
      let bits=0x4e61, signal=0;
      for(let i=0;i<samples.length;i++) {
        if(i%5===0) { bits=(bits>>>1)^((bits&1)?0xb400:0); signal=(bits&1)? .82:-.82; }
        samples[i]=signal;
      }
    }
    const [kind,from,to,seconds,peak,delay=0]=voice, t=ctx.currentTime+delay*timing, end=t+seconds;
    const source=ctx.createBufferSource(), band=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=noiseBed;
    band.type=kind; band.Q.value=kind==='bandpass'?2.1:.65;
    band.frequency.setValueAtTime(from,t); band.frequency.exponentialRampToValueAtTime(to,end);
    gain.gain.setValueAtTime(.0001,t); gain.gain.linearRampToValueAtTime(peak,t+.002);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    source.connect(band); band.connect(gain); gain.connect(output??ctx.destination);
    source.onended=()=>{ activeGrains--; source.disconnect(); band.disconnect(); gain.disconnect(); };
    activeGrains++; source.start(t); source.stop(end+.005);
  } catch { /* Autoplay and audio hardware are optional. */ }
}
export function playChipCue(cue:ChipCue,braceSeconds?:number):void {
  const ctx=getCtx();
  if(!ctx) return;
  const now=performance.now();
  if(now-(lastCue.get(cue)??-Infinity)<minGap[cue]) return;
  lastCue.set(cue,now);
  const timing=cue==='bossBrace'&&Number.isFinite(braceSeconds) ? Math.max(.22,Math.min(1.65,braceSeconds!))/.76 : 1;
  const priority=cue==='bossBrace'||cue==='bossRepulse'||cue==='playerImpact';
  for(const [from,to,seconds,wave,gain,delay=0] of CHIP_CUES[cue]) playTone(from,to,seconds*timing,wave,gain,delay*timing,cue==='adaptationShift'?.010:.002);
  for(const voice of GRAIN[cue]??[]) playGrain(ctx,voice,timing,priority);
}

export type HitFx = 'hit' | 'crit' | 'kill' | 'playerHit' | 'dodge' | 'shot';

/** Quiet, short combat cues. Context creation stays lazy and Node never starts audio. */
export function playHitFx(kind: HitFx): void {
  if (isSoundMuted() || typeof AudioContext === 'undefined') return;
  const ctx = getCtx();
  if (!ctx) return;
  const voices: Record<HitFx, {from:number;to:number;seconds:number;gain:number;noise:number;type:OscillatorType}> = {
    hit: {from:210,to:85,seconds:0.065,gain:0.025,noise:0.35,type:'triangle'},
    crit: {from:480,to:120,seconds:0.095,gain:0.032,noise:0.45,type:'square'},
    kill: {from:160,to:45,seconds:0.12,gain:0.03,noise:0.6,type:'triangle'},
    playerHit: {from:120,to:42,seconds:0.11,gain:0.035,noise:0.7,type:'sawtooth'},
    dodge: {from:340,to:660,seconds:0.08,gain:0.012,noise:0.8,type:'sine'},
    shot: {from:620,to:260,seconds:0.035,gain:0.012,noise:0.25,type:'triangle'},
  };
  try {
    const voice = voices[kind], now = ctx.currentTime, end = now + voice.seconds;
    const osc = ctx.createOscillator(), noise = ctx.createBufferSource();
    const envelope = ctx.createGain(), noiseGain = ctx.createGain(), filter = ctx.createBiquadFilter();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * voice.seconds), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    // Independent cosmetic noise; never use the simulation's RNG.
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noiseGain.gain.value = voice.noise;
    filter.type = 'lowpass'; filter.frequency.value = kind === 'dodge' ? 2600 : 1500;
    osc.type = voice.type;
    osc.frequency.setValueAtTime(voice.from, now);
    osc.frequency.exponentialRampToValueAtTime(voice.to, end);
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(voice.gain, now + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end - 0.002);
    envelope.gain.linearRampToValueAtTime(0, end);
    osc.connect(envelope); noise.connect(noiseGain); noiseGain.connect(filter); filter.connect(envelope);
    envelope.connect(output ?? ctx.destination);
    osc.onended = () => { osc.disconnect(); noise.disconnect(); noiseGain.disconnect(); filter.disconnect(); envelope.disconnect(); };
    osc.start(now); noise.start(now); osc.stop(end); noise.stop(end);
  } catch {
    // Autoplay and unavailable audio hardware are optional.
  }
}
