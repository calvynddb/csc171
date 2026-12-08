// Render-only juice logic (design/art/direction.md "Juice rules"). Pure: time is passed in, no sim state touched.
export const JUICE = {
  shakeMax: 8, shakeCooldownMs: 80, shakeHit: {px: 4, ms: 150}, playerImpact: {px: 7, ms: 180}, shakeBig: {px: 6, ms: 250},
  hitStopMs: 50, hitStopGapMs: 400,
  vignette: {below: 0.35, max: 0.45, pulseHz: 1.2, pulseAmp: 0.08, color: '#3a0f14'},
  liveCap: 40, ambientCap: 60,
  recoilPx: 3, recoilMs: 120, damageMs: 600, damageCap: 24, hitSoundGapMs: 40, shotSoundGapMs: 60,
};

/** Render-only effect sizing/offsets (world units / effect size multipliers). */
export const FX_SCALE={hitSpark:1.5,gateOpen:1.5,toll:2,sparkle:10,shield:30,impactElite:1.2,bodyY:-20,bossBodyY:-40};

/** One brief, non-pulsing edge cue per actual hit, even with camera shake off. */
export function playerDamageCue(ageMs:number,calm:boolean):number {
  if(ageMs<0||ageMs>=240) return 0;
  return (calm?.38:.68)*(1-ageMs/240)**1.6;
}

/** Shear the shoulders away while compressing the body about its ground anchor. */
export function hurtPose(recoil:{x:number;y:number}) {
  const strength=Math.min(1,Math.hypot(recoil.x,recoil.y)/8);
  return {shear:-Math.max(-.2,Math.min(.2,recoil.x*.024)),squash:1-.14*strength};
}

export interface Recoil { dx:number; dy:number; born:number }
export interface DamageNumber { x:number; y:number; text:string; born:number; crit:boolean }

/** A quick kick that eases back to the sprite's simulation position in 120 ms. */
export function recoilOffset(recoil:Recoil|undefined, now:number):{x:number;y:number} {
  const age=recoil ? now-recoil.born : -1;
  if(!recoil||age<0||age>=JUICE.recoilMs) return {x:0,y:0};
  const k=(1-age/JUICE.recoilMs)**2;
  return {x:recoil.dx*k,y:recoil.dy*k};
}

/** Retire old numbers and keep the newest 24, without changing the input list. */
export function damageNumbersAt(numbers:readonly DamageNumber[], now:number, hit?:{x:number;y:number;amount:number}):DamageNumber[] {
  const live=numbers.filter(n=>now>=n.born&&now-n.born<JUICE.damageMs);
  if(hit&&Number.isFinite(hit.amount)&&hit.amount>=1) live.push({x:hit.x,y:hit.y,text:String(Math.round(hit.amount)),born:now,crit:hit.amount>=30});
  return live.slice(-JUICE.damageCap);
}

/** Wall-clock rate limit; rejected events must not move the last-played timestamp. */
export function soundReady(last:number, now:number, gapMs:number):boolean {
  return now-last>=gapMs;
}

/** Reduced motion: stored flag or the OS setting. Disables shake, hit-stop and spawned effects. */
export function reduceMotion(): boolean {
  try { if(localStorage.getItem('btb-reduce-motion')==='1'||localStorage.getItem('btb-reduce-motion')==='true') return true; } catch { /* optional */ }
  return typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Trauma shake: linear decay, capped, re-triggers inside the cooldown are ignored. */
export function createShake(cfg=JUICE) {
  let px=0, ms=0, start=-Infinity, lastTrigger=-Infinity;
  return {
    trigger(size:{px:number;ms:number}, now:number):boolean {
      if(now-lastTrigger<cfg.shakeCooldownMs) return false;
      lastTrigger=now; px=Math.min(cfg.shakeMax,size.px); ms=size.ms; start=now; return true;
    },
    /** Current amplitude in px. */
    amplitude(now:number):number { const age=now-start; return age<0||age>=ms ? 0 : px*(1-age/ms); },
  };
}

/** Hit-stop: 50 ms window, at most one per gap. Only freezes the sprite flash, never the sim. */
export function createHitStop(cfg=JUICE) {
  let start=-Infinity;
  return {
    trigger(now:number):boolean { if(now-start<cfg.hitStopGapMs) return false; start=now; return true; },
    active(now:number):boolean { return now-start>=0 && now-start<cfg.hitStopMs; },
  };
}

/** Low-hp vignette alpha: 0 at/above 35% hp, ramps to 0.45 at 0 hp, pulses 1.2 Hz +-0.08, clamped to [0,1]. */
export function vignetteAlpha(hpFraction:number, timeSec:number, cfg=JUICE.vignette):number {
  if(!(hpFraction<cfg.below)) return 0;
  const ramp=cfg.max*(1-Math.max(0,hpFraction)/cfg.below);
  return Math.min(1,Math.max(0,ramp+cfg.pulseAmp*Math.sin(2*Math.PI*cfg.pulseHz*timeSec)*(ramp/cfg.max)));
}
