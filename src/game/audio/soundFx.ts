// Subtle synthesized Web Audio sound effects for Swarm Siege (safe no-op if audio is blocked or muted)

let audioCtx: AudioContext | null = null;
let muted = false;

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
}

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) {
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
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
  delaySec = 0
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
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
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
    envelope.connect(ctx.destination);
    osc.onended = () => { osc.disconnect(); noise.disconnect(); noiseGain.disconnect(); filter.disconnect(); envelope.disconnect(); };
    osc.start(now); noise.start(now); osc.stop(end); noise.stop(end);
  } catch {
    // Autoplay and unavailable audio hardware are optional.
  }
}
