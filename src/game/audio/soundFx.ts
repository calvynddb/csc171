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

export function playDefeatFx(): void {
  playTone(260, 175, 0.22, 'sawtooth', 0.055, 0);
  playTone(195, 110, 0.34, 'sawtooth', 0.055, 0.18);
}
