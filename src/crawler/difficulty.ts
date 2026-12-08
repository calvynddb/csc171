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
  live:{lock:0.35,telegraphFloor:0.55,
    // Enemies farther than `wake` wait (until hurt or `patience` s old); attacks need the target on screen and in range.
    wake:340,patience:9,view:230,engageDefault:320,engage:{caster:280,harrier:280,netWeaver:260,siltMortar:300,shellDrake:300,acolyte:280,bellows:200} as Record<string,number|undefined>,
    leadCap:0.45,meleeLead:0.3,meleeTurn:6,guardTurn:4,shotSpeed:360,
    mudskipper:{speed:130,dash:460,hopTelegraph:0.25,hopActive:0.3},
    guard:{dash:300,active:0.2,trigger:120},caster:{speed:420,spread:[-0.18,0,0.18]},
    lamprey:{speed:175,dash:380},swarmling:{speed:165,dash:300},
    acolyte:{interval:5,speed:200,turn:1.5,life:3,damage:8},diver:{lead:0.6,rays:4,deepRays:8,deepAt:3},
    lob:{radius:40,flight:0.45,leadCap:120,side:60},net:{lead:0.8,shotDelay:0.3,speed:420,damage:8},
    barbel:{cost:2,hp:40,speed:120,radius:14,telegraph:0.5,active:0.2,recover:0.8,damage:14,reach:70},
    harrier:{cost:3,hp:38,speed:100,radius:14,telegraph:0.6,active:0.3,recover:0.9,damage:10,shotSpeed:420,spread:[-0.12,0,0.12],lead:0.45},
    snapjaw:{cost:2,hp:55,speed:90,radius:16,telegraph:0.3,active:0.2,recover:0.9,damage:18,trigger:160,dot:0.5,reach:60,cone:Math.PI/4},
    bellows:{cost:3,hp:60,speed:70,radius:17,telegraph:0.7,active:0.2,recover:1,damage:9,charge:6,rays:8,shotSpeed:300},
      shellDrake:{cost:3,hp:50,speed:0,radius:16,telegraph:0.9,active:0.2,recover:1.2,damage:14,lobs:3,spacing:0.25},
      boss:{habitBonus:0.8,quake:{telegraph:0.6,active:0.65,recover:0.65,cooldown:3,damage:18,speed:0,range:270,segments:3,length:90,width:40,interval:0.15,eruption:0.2},
        ringIn:{telegraph:0.7,active:1.2,recover:0.65,cooldown:3.5,damage:16,speed:0,range:260},
        spit:{telegraph:0.6,active:0.5,recover:0.65,cooldown:2.8,damage:14,speed:0,range:0,lead:0.65,side:60,radius:40,flight:0.45},
        riptide:{telegraph:0.8,active:2,recover:0.7,cooldown:4.5,damage:8,speed:0,range:80,pull:90},
        canon:{telegraph:0.6,active:0.75,recover:0.65,cooldown:3,damage:12,speed:420,range:0,shots:3,interval:0.25,lead:0.45},
        chord:{telegraph:0.7,active:0.35,recover:0.7,cooldown:3.5,damage:20,speed:0,range:0,width:16}}},
  coldStart:{budgetScale:1,targetScale:1.0},
  tactical:{bodies:[4,5,6],attacks:[1,1,2],
    warden:{shoveRange:72,chargeRange:155,shoveReach:72,chargeReach:42,chargeSeconds:0.4,shoveRecover:1.05,chargeRecover:1.25},
    harrier:{aimedTelegraph:0.75,spreadTelegraph:0.9,recover:1.4,spread:[-0.22,0,0.22],spreadSpeed:300}},
  director:{modBudget:1,fit:{scaleClamp:[0.2,3] as const,logGain:0.5,ratioFloor:0.05},readoutMs:4000,
    secondWave:{fromFight:2,share:0.4,messageSeconds:2},
    rampPerDepth:0.09,target:{base:0.14,perDepth:0.035,cap:0.45},
    bias:{errorClamp:[-1.5,1] as const,gain:4,depthEvery:3,firstMultiplier:2,clamp:[-4,24] as const},
    legacy:{spendLow:0.5},
    /** Live strip only: multipliers on the counter-share and habit-coverage terms, so the director answers habits harder. */
    firm:{counterShare:3,habit:1.7,counters:4,layer:0.15},liveKinds:{fromRooms:2,fullRooms:4,earlySwaps:1}},
  rooms:{fightsPerShrine:2,bossEvery:10,modEveryShrine:1,bannerSeconds:2,heightWeights:[0.5,0.3,0.2]},
  quirks:{darkHole:150,echoRingSeconds:0.6,echoRingRadius:48},
  tide:{delay:4,speed:40,lead:192,reference:240,minSpeed:0.35,maxSpeed:1.25,pushBack:120,
    grace:1.5,dps:6,minHp:1,warning:200,messageSeconds:2,tintWidth:24,tintAlpha:0.2},
  traps:{count:{min:1,max:2},retries:8,clearance:80,edgeMargin:64,verticalMargin:80,hitInvulnerability:0.4,
    spikes:{size:48,period:3,warn:0.8,active:0.6,damage:8},
    steam:{radius:40,period:4,warn:1,active:1,dps:10},
    jet:{width:32,length:240,period:3.5,warn:0.8,active:0.5,damage:6},
    clapper:{arm:140,width:16,speed:1.2,damage:10,immunity:1,pads:[{x:205,y:218},{x:595,y:218}]},
    crumble:{size:64,crack:0.7,pit:3,dps:14},quirkChance:0.25},
  // R7 entrance frames at the fixed 60 Hz simulation rate, followed by normal AI.
  entry:{splashTicks:12,hopTicks:33,landingTicks:15,edgeX:81,idleDelay:0.15},
  stream:{keepBehind:2,windowLogs:64,replayInputs:36000,replayCommits:256},
  offers:{weight:0.15},
  // Fixed proposal counts keep layout results independent of machine speed.
  layout:{proposals:24,pitch:16,placementStep:16,maxWalls:6,maxCoverDistance:128,
    targetExposure:0.55,targetAttackLanes:0.6,weights:{exposure:0.5,attackLanes:0.3,coverDistance:0.2},
    routeXs:[200,400,600],routeYs:[100,180,260,340],laneXs:[80,240,400,560,720],laneNorth:48,laneSouth:400,
    // Live themed rooms: both sides of the centre line must stay walkable, and should not be equally exposed.
    routes:{band:112,xs:[200,600],contrast:0.35,weight:0.3}},
  /** Live strip: each missed attack speeds that attacker's next cast by `step` (max `max`); 1 in `instantOneIn` casts uses `quick`. */
  rush:{step:0.25,max:0.5,instantOneIn:15,floor:0.35,quick:0.4},
  version:'p2-2', biasCap:0.05, spend:{low:0.8,high:1.5}, engage:320,
  // 6, not 9: the --probe gate (over 4 s per run).
  run:{chunks:6, maxSeconds:180},
  seeds:{fit:span(1,18), dev:span(1001,1024), heldOut:span(3001,3024)},
  // order = PREDICTOR2_FEATURES; fitted by scripts/strip-calibrate.ts (round 2) against scripted bots
  predictor:[0.05,0.09959,0.06278,0.04922,0.2986,1.3474,0.75675,0,0.03652,0.06977,0,0],
});
export function roomBudget(depth:number, slot:0|1|2): number { const b=SETTINGS.budget; return Math.min(b.cap,b.base + Math.floor(b.perDepth*(depth - 1)) + slot); }
export function lossTarget(depth:number, slot:0|1|2): number { const t=SETTINGS.target; return Math.min(t.cap,t.base + t.perDepth*(depth - 1))*t.slot[slot]; }
/** Fight ordinal through this gated chunk; shrines and bosses do not advance it. */
export function stripFightDepth(index:number):number {
  const rooms=index+1,bosses=Math.floor(rooms/STRIP_SETTINGS.rooms.bossEvery),nonBoss=rooms-bosses;
  return Math.max(1,nonBoss-Math.floor(nonBoss/(STRIP_SETTINGS.rooms.fightsPerShrine+1)));
}
/** Live-strip loss target with the shared room-slot multipliers. */
export function stripLossTarget(depth:number,slot:0|1|2):number {
  const t=STRIP_SETTINGS.director.target;
  return Math.min(t.cap,t.base+t.perDepth*(depth-1))*SETTINGS.target.slot[slot];
}
export function bossFor(depth:number): BossId { return (['keeper','matron','choir'] as const)[(depth - 1)%3]; }
