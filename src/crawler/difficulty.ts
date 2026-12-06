import type { BossId } from './content.ts';

export interface Scale { hp:number; damage:number; speed:number; telegraph:number; recover:number; affixShare:number }
export const MIN_TELEGRAPH = 0.35, MIN_REVEAL = 0.9, MIN_RECOVER = 0.45;

export function scaleFor(depth:number): Scale {
  const d = depth - 1;
  return {
    hp:1 + 0.14*d, damage:Math.min(2,1 + 0.07*d), speed:Math.min(1.3,1 + 0.03*d),
    telegraph:Math.max(0.75,1 - 0.025*d), recover:Math.max(0.7,1 - 0.03*d), affixShare:Math.min(0.5,0.06*d),
  };
}
function deepFreeze<T>(value:T):T {
  if (value !== null && typeof value === 'object') { Object.values(value).forEach(deepFreeze); Object.freeze(value); }
  return value;
}
const span=(from:number,to:number) => Array.from({length:to-from+1},(_,i) => from+i);
/** Every number the research comparison depends on. EXPERIMENT.md embeds a copy. */
export const SETTINGS = deepFreeze({
  contentVersion:'btb-1', proposals:900,
  live:{tStart:0.08,tEnd:0.001,weights:{mean:1,worst:0.5,repetition:0.15,noOpening:0.15,counterShare:0.2,habit:0.6}},
  experiment:{tStart:0.03416,tEnd:0.000427,weights:{mean:1,worst:0.5,repetition:0.15,noOpening:0.15},counterCap:0.6,latencyMs:400,maxRoomSeconds:90,
    depths:[1,3,6],weapons:['echo','reed','fan'],tactics:['mobile','cover','close'],bootstrap:2000,threshold:0.05},
  budget:{base:6,perDepth:2.2,cap:40}, target:{base:0.14,perDepth:0.025,cap:0.45,slot:[0.8,1,1.3]},
  performance:{lossHigh:1.5,lossLow:0.5,slowClear:12.7,fastClear:8},
  seeds:{fit:span(1,12),dev:span(13,18),heldOut:span(1001,1024)},
  bots:{default:{reach:80,closeRange:135,coverCycle:9,coverOut:3},
    heldOut:[{reach:60,closeRange:110,coverCycle:7,coverOut:2},{reach:105,closeRange:165,coverCycle:11,coverOut:4}]},
  predictor:[0.23587,0.18163,0.12346,0,0.08568,0.62837,0.46038],
});
export const STRIP_SETTINGS = deepFreeze({
  rooms:{fightsPerShrine:2,bossEvery:10},
  // R7 entrance frames at the fixed 60 Hz simulation rate, followed by normal AI.
  entry:{splashTicks:12,hopTicks:33,landingTicks:15,edgeX:81,idleDelay:0.15},
  stream:{keepBehind:2,windowLogs:64,replayInputs:36000,replayCommits:256},
  offers:{weight:0.15},
  // Fixed proposal counts keep layout results independent of machine speed.
  layout:{proposals:24,pitch:16,placementStep:16,maxWalls:6,maxCoverDistance:128,
    targetExposure:0.55,targetAttackLanes:0.6,weights:{exposure:0.5,attackLanes:0.3,coverDistance:0.2},
    routeXs:[200,400,600],routeYs:[100,180,260,340],laneXs:[80,240,400,560,720],laneNorth:48,laneSouth:400},
  version:'p2-2', biasCap:0.05, spend:{low:0.5,high:1.5}, engage:320,
  // 6, not 9: the --probe gate (over 4 s per run).
  run:{chunks:6, maxSeconds:180},
  seeds:{fit:span(1,18), dev:span(1001,1024), heldOut:span(3001,3024)},
  // order = PREDICTOR2_FEATURES; fitted by scripts/strip-calibrate.ts (round 2) against scripted bots
  predictor:[0.05,0.09959,0.06278,0.04922,0.2986,1.3474,0.75675,0,0.03652,0.06977,0,0],
});
export function roomBudget(depth:number, slot:0|1|2): number { const b=SETTINGS.budget; return Math.min(b.cap,b.base + Math.floor(b.perDepth*(depth - 1)) + slot); }
export function lossTarget(depth:number, slot:0|1|2): number { const t=SETTINGS.target; return Math.min(t.cap,t.base + t.perDepth*(depth - 1))*t.slot[slot]; }
export function bossFor(depth:number): BossId { return (['keeper','matron','choir'] as const)[(depth - 1)%3]; }
