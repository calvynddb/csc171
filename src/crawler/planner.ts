import { ENEMIES, AFFIXES, PERKS, ITEMS, WEAPONS, NEW_PERKS, NEW_ITEMS, isHunter } from './content.ts';
import type { Weapon, Perk, Kind, Affix, Build, Reward, Tactic, Tool } from './content.ts';
import { modsFor, modPrior } from './mods.ts';
import type { WeaponMod } from './mods.ts';
import type { Profile } from './profile.ts';
import { applyFit } from './onlineFit.ts';
import { roomBudget, lossTarget, stripLossTarget, stripFightDepth, scaleFor, SETTINGS, STRIP_SETTINGS } from './difficulty.ts';
export type { Weapon, Perk, Kind } from './content.ts';

/** How an enemy closes on the player. Absent means 'chase', so old plans are unchanged. */
export type Approach = 'chase'|'flank'|'hold'|'ambush';
export type Trap = (Point&{kind:'spikes'|'steam'|'clapper'|'crumble';phase:number}) | (Point&{kind:'jet';side:'west'|'east';phase:number});
export interface Spawn extends Point { kind:Kind; affix:Affix|null; approach?:Approach;
  /** Live Warden/Harrier preference searched at the same body and attack pressure. */ intent?:'close'|'sustain'|'strafe'|'static' }
/** `side` is the water side of the hop entrance for the whole wave. Absent derives it from each spawn's x. */
export interface Wave { trigger:'entry'|'cleared'|'time'; at:number; spawns:Spawn[]; altPads:Point[]; side?:'left'|'right' }
export type CounterEvidence = Partial<Record<Kind,{attacks:number;loss:number}>>;
export interface RoomPlan { shell:Shell; cover:number; walls:Rect[]; waves:Wave[]; budget:number; target:number;
  opportunity:string; counters:Tactic[]; predictedLoss:number; score:number; fallback:boolean; features?:number[];
  /** Keep the validated field name because frozen rooms contribute to the request seed. */
  trialOpen?:true;
  counterEvidence?:CounterEvidence;
  theme?:'market'|'archive'|'cistern'|'foundry'|'crypt'|'boiler'; traps?:Trap[]; quirk?:'dark'|'lowTide'|'echo'; h?:number }
export interface PlanRequest { seed:number; runId:number; revision:number; depth:number; build:Build; profile:Profile;
  frozen:(RoomPlan|null)[]; adaptiveBudget:boolean; budgetBias:number;
  /** Set only when true: requestKey hashes the request, so a false value would reseed live plans. */
  experiment?:boolean; skillAware?:boolean; difficulty?:2; liveStrip?:true;
  /** Gated shrine requests include offer utility in the search objective. */
  searchOffers?:true;
  /** Set only when true (it is part of the request key): approach and entry side stay at their defaults. */
  freezeMoves?:true;
  /** Habit Hunters are enabled only by live gated strip requests. Absent preserves legacy keys. */
  elites?:true;
  /** Free play pays for Hunters before search. Omit for legacy seeds and studies. */
  hunterFirst?:true;
  rulesOnly?:true;
  /** True: ignore the profile and the weapon prior when choosing counters, so no counter kinds and no habit pressure. */
  noCounters?:boolean; counterEvidence?:CounterEvidence; attackBurst?:number; executionPlan?:true; reservePriority?:true; simpleKit?:true }
export interface StretchPlan { key:string; depth:number; revision:number; rooms:[RoomPlan,RoomPlan,RoomPlan];
  offers:[Reward,Reward,Reward]; energy:number; proposals:number; legalProposals:number; fallback:boolean; uphill?:number }
export type Planner = (req:PlanRequest) => StretchPlan;
const experimentPlans=new WeakSet<StretchPlan>();
/** Carries research mode through synchronous planner wrappers without changing plan data. */
export function markExperimentPlan(plan:StretchPlan):StretchPlan { experimentPlans.add(plan); return plan; }
/** Research metadata stays outside the serialized plan and its request key. */
export function isExperimentPlan(plan:StretchPlan):boolean { return experimentPlans.has(plan); }
export const WIDTH = 800, HEIGHT = 448;
export const ENTRY = { x:400, y:386 }, EXIT = { x:400, y:42 };
export type Point = { x:number; y:number };
export type Rect = Point & { w:number; h:number };
export type Shell = 'elbow'|'court'|'market'|'cistern'|'belfryStair';

// Proposal and acceptance streams never advance combat, decoration or loot.
export function makeRng(seed:number, stream:string) {
  let value = seed >>> 0;
  for (const letter of stream) value = Math.imul(value ^ letter.charCodeAt(0),16777619);
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15),value | 1);
    t ^= t + Math.imul(t ^ (t >>> 7),t | 61);
    return ((t ^ (t >>> 14)) >>> 0)/4294967296;
  };
}
const clamp = (value:number, low=0, high=1) => Math.max(low,Math.min(high,value));
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
const rect = (x:number,y:number,w:number,h:number):Rect => ({x,y,w,h});
// Legal approaches per kind. Melee movers: chase, flank, hold (wait for a trigger range), ambush (start submerged).
// Ranged movers: chase, flank, hold (wider standoff band). Swarmling already flanks by itself, so no flank.
// Stationary or self-submerging kinds (siltMortar, acolyte, diver) stay chase.
const MELEE:Approach[]=['chase','flank','hold','ambush'],RANGED:Approach[]=['chase','flank','hold'];
export const APPROACHES:Record<Kind,Approach[]> = {
  mudskipper:MELEE,warden:MELEE,mirrorCrab:MELEE,lamprey:MELEE,swarmling:['chase','hold','ambush'],
  caster:RANGED,netWeaver:RANGED,siltMortar:['chase'],acolyte:['chase'],diver:['chase'],
  barbel:MELEE,harrier:RANGED,snapjaw:MELEE,bellows:MELEE,shellDrake:['chase'],mender:['chase'],
};
export const RANGED_KINDS:Kind[]=['caster','netWeaver'];
export const approachAllowed = (kind:Kind,approach:Approach|undefined) => !approach || APPROACHES[kind].includes(approach);
/** Movement tuning. Distances in px, times in seconds. */
export const APPROACH = {flankOffset:150,flankReach:0.7,holdTrigger:220,holdPatience:12,holdBand:50,ambushReach:96,ambushWake:6};
/** Habit -> approaches that counter it (data, next to COUNTER_KINDS). `ranged` limits the credit to ranged kinds. */
export const APPROACH_COUNTERS:Partial<Record<Tactic,{approach:Approach;ranged?:true}[]>> = {
  close:[{approach:'hold'}],cover:[{approach:'flank'}],far:[{approach:'ambush'}],dodge:[{approach:'hold',ranged:true}],
};
/** Energy cost per share of moved spawns or waves, so a neutral move is not kept by tie acceptance. */
const MOVE_COST=0.002, MOVE_RATE=0.1;
const SHELLS:Shell[] = ['elbow','court','market','cistern','belfryStair'];
const integrated=(q:PlanRequest)=>q.hunterFirst && !q.noCounters && liveStrip(q);
const KINDS:Kind[] = ['mudskipper','warden','caster','lamprey','acolyte','diver','siltMortar','mirrorCrab','netWeaver','swarmling'];
const LIVE_KINDS:Kind[] = [...KINDS,'barbel','harrier','snapjaw','bellows','shellDrake'];
const AFFIX_IDS = (Object.keys(AFFIXES) as Affix[]).filter(affix => !isHunter(affix));
const TACTICS:Tactic[] = ['close','far','cover','bank','dodge','strafe','burst','sustain','static','item'];
// profile.ts imports geometry.ts, whose constants depend on this module. Keep
// this pure contract formula local to avoid a runtime initialization cycle.
const weightCache=new WeakMap<Profile,{build:Build;weights:Record<Tactic,number>}>();
/** Shared habit strengths for planning and presentation; callers must not mutate them. */
export function weightsFor(profile:Profile,build:Build):Readonly<Record<Tactic,number>> {
  const cached=weightCache.get(profile);
  if (cached?.build===build) return cached.weights;
  const observed:Record<Tactic,number|null> = {
    close:profile.range.close,far:profile.range.far,cover:profile.coverShare,bank:profile.bankShare,
    dodge:Math.min(1,profile.dodgesPerMin/20),strafe:Math.abs(profile.strafeCW),
    burst:Math.max(0,1-2*profile.fireShare),sustain:Math.max(0,2*profile.fireShare-1),
    static:profile.stillFiring,item:Math.min(1,Object.values(profile.itemUses).reduce((sum,value) => sum+value,0)),
  };
  const weights=Object.fromEntries(TACTICS.map(tactic => {
    const prior=modPrior(build,tactic),value=observed[tactic];
    return [tactic,value===null ? prior : clamp((2*prior+profile.rooms*value)/(2+profile.rooms))];
  })) as Record<Tactic,number>;
  weightCache.set(profile,{build,weights});
  return weights;
}
function counterWeights(req:PlanRequest):Readonly<Record<Tactic,number>> {
  const weights=weightsFor(req.profile,req.build);
  return req.attackBurst===undefined?weights:{...weights,burst:req.attackBurst};
}
// Sixteen sockets in each authored shell. Vertical pairs make pinches and
// piercing lines, while the outer columns leave flanking routes around cover.
const PADS:Point[] = [78,142,206,270].flatMap(y => [120,300,500,680].map(x => ({x,y})));
function architecture(shell:Shell, cover:number):Rect[] {
  const shift = (cover-1)*8;
  switch (shell) {
    case 'elbow': return [rect(198,104+shift,30,132),rect(198,104+shift,162,18),rect(548,220-shift,66,24)];
    case 'court': return [rect(350+shift,170,100,66)];
    case 'market': return [rect(200,106+shift,42,80),rect(558,106-shift,42,80),rect(200,234,42,68),rect(558,234,42,68)];
    case 'cistern': return [rect(350,156+shift,100,94),rect(202,84,32,56),rect(566,224,32,56)];
    case 'belfryStair': return [rect(216,80+shift,30,160),rect(554,176-shift,30,160),rect(370,112,60,24)];
  }
}
function clear(point:Point,radius:number,walls:Rect[]):boolean {
  return point.x-radius >= 24 && point.x+radius <= WIDTH-24 && point.y-radius >= 24 && point.y+radius <= HEIGHT-24 &&
    walls.every(wall => {
      const x = clamp(point.x,wall.x,wall.x+wall.w), y = clamp(point.y,wall.y,wall.y+wall.h);
      return Math.hypot(point.x-x,point.y-y) >= radius;
    });
}
interface Layout { walls:Rect[]; pads:Point[]; reaches:(point:Point)=>boolean }
const layouts = new Map<string,Layout>();
function layoutFor(walls:Rect[], authored=false):Layout {
  const key = JSON.stringify(walls), cached = layouts.get(key);
  if (cached) return cached;
  const pitch = 8, cols = WIDTH/pitch, rows = HEIGHT/pitch;
  const grid = new Uint8Array(cols*rows), queue = new Int32Array(grid.length);
  const index = (p:Point) => Math.floor(p.y/pitch)*cols+Math.floor(p.x/pitch);
  for (let i=0;i<grid.length;i++) {
    const point = {x:(i%cols+0.5)*pitch,y:(Math.floor(i/cols)+0.5)*pitch};
    grid[i] = clear(point,11+pitch/2,walls) ? 1 : 0;
  }
  let head=0,tail=0;
  const start = index(ENTRY);
  if (grid[start]) { grid[start]=2; queue[tail++]=start; }
  while (head<tail) {
    const i=queue[head++];
    for (const j of [i-1,i+1,i-cols,i+cols]) if (grid[j]===1) { grid[j]=2; queue[tail++]=j; }
  }
  const reaches = (point:Point) => clear(point,11,walls) && grid[index(point)]===2;
  const result = {walls,pads:PADS.filter(p => clear(p,17,walls) && reaches(p)),reaches};
  // Only the fifteen authored layouts are retained across requests.
  if (authored && layouts.size<15) layouts.set(key,result);
  return result;
}
export function layout(shell:Shell,cover:number):Layout { return layoutFor(architecture(shell,cover),true); }
function blocked(a:Point,b:Point,walls:Rect[]):boolean {
  return walls.some(wall => {
    let lo=0,hi=1;
    for (const [start,delta,min,max] of [[a.x,b.x-a.x,wall.x,wall.x+wall.w],[a.y,b.y-a.y,wall.y,wall.y+wall.h]]) {
      if (Math.abs(delta)<1e-9) { if (start<min || start>max) return false; }
      else {
        const t1=(min-start)/delta,t2=(max-start)/delta;
        lo=Math.max(lo,Math.min(t1,t2)); hi=Math.min(hi,Math.max(t1,t2));
      }
    }
    return lo<=hi && hi>0 && lo<1;
  });
}
const spawnCost = (spawn:Spawn) => ENEMIES[spawn.kind].cost+(spawn.affix ? AFFIXES[spawn.affix].cost : 0);
type EnemyTags=Pick<Spawn,'kind'|'intent'|'affix'>;
const tags = (spawn:EnemyTags):Tactic[] => {
  const counters=spawn.intent ? [spawn.intent] : ENEMIES[spawn.kind].counters;
  return spawn.affix ? [...counters,...AFFIXES[spawn.affix].counters] : counters;
};
// A plain loop: flatMap dominated the annealing profile.
function allSpawns(room:RoomPlan):Spawn[] {
  const out:Spawn[]=[];
  for (const wave of room.waves) for (const spawn of wave.spawns) out.push(spawn);
  return out;
}
export const countered = (spawn:EnemyTags,counters:Tactic[]) => tags(spawn).some(tactic => counters.includes(tactic));
function tools(build:Build):Tool[] {
  return [build.weapon,...(Object.keys(build.perks) as Perk[]).filter(perk => (build.perks[perk] ?? 0)>0),...(build.item ? [build.item] : [])];
}
function pairs(room:RoomPlan,test:(a:Spawn,b:Spawn)=>boolean):boolean {
  return room.waves.some(wave => wave.spawns.some((a,index) => wave.spawns.slice(index+1).some(b => test(a,b))));
}
/** Geometric openings are checked from walls and occupied sockets, never HUD text. */
export function hasOpening(room:RoomPlan,weapon:Weapon):boolean {
  const spawns=allSpawns(room);
  if (spawns.length<2) return false;
  switch (weapon) {
    case 'echo': return (room.shell==='elbow' || room.shell==='cistern') && room.walls.some(wall =>
      spawns.some(spawn => distance(spawn,{x:wall.x+wall.w/2,y:wall.y+wall.h/2})<185));
    case 'reed': return (room.shell==='court' || room.shell==='cistern') &&
      Math.max(...spawns.map(s => s.x))-Math.min(...spawns.map(s => s.x))>=160 && spawns.some(spawn => !blocked(ENTRY,spawn,room.walls));
    case 'fan': return (room.shell==='market' || room.shell==='belfryStair') && pairs(room,(a,b) => distance(a,b)<=100);
    case 'lance': return pairs(room,(a,b) => {
      const ax=a.x-ENTRY.x,ay=a.y-ENTRY.y,bx=b.x-ENTRY.x,by=b.y-ENTRY.y;
      return ax*bx+ay*by>0 && Math.abs(ax*by-ay*bx)/Math.max(1,Math.hypot(ax,ay),Math.hypot(bx,by))<=20;
    });
    case 'mortar': return pairs(room,(a,b) => distance(a,b)<=100 && (blocked(ENTRY,a,room.walls) || blocked(ENTRY,b,room.walls)));
    case 'chakram': return (room.shell==='market' || room.shell==='belfryStair') && pairs(room,(a,b) => Math.abs(a.x-b.x)<=20 && distance(a,b)>=60);
  }
}
const OPENINGS:Record<Weapon,string> = {
  echo:'Bank off the inside corner, then cross the open side to flank the guards.',
  reed:'Track both clear lanes and rotate around the island when a warning locks on.',
  fan:'Catch the close pair in the pinch, then leave before their committed attacks land.',
  lance:'Line up the paired pads for a piercing shot, then move during recovery.',
  mortar:'Lob onto the pair behind cover and step out of each ground marker.',
  chakram:'Send the blade down the corridor and flank while its return crosses their backs.',
};
export function legalRoom(room:RoomPlan,build:Build,liveWaves=false):boolean {
  if (!Number.isInteger(room.budget) || room.budget<1 || room.budget>40 || room.waves.length<(liveWaves ? 1 : 2) || room.waves.length>(liveWaves ? 2 : 3) ||
      room.waves[0].trigger!=='entry' || room.waves[0].at!==0) return false;
  const ground=layoutFor(room.walls), spawns=allSpawns(room), kit=tools(build);
  if (!ground.reaches(EXIT) || spawns.reduce((sum,spawn) => sum+spawnCost(spawn),0)!==room.budget ||
      (!liveWaves && room.waves[0].spawns.reduce((sum,spawn) => sum+spawnCost(spawn),0)>0.55*room.budget) ||
      !room.trialOpen && spawns.reduce((sum,spawn) => sum+(countered(spawn,room.counters) ? spawnCost(spawn) : 0),0)>0.6*room.budget+1e-9) return false;
  const opening=hasOpening(room,build.weapon);
  return room.waves.every((wave,waveIndex) =>
    (waveIndex===0 || (liveWaves ? wave.trigger==='cleared' : wave.trigger!=='entry' && wave.at>=6 && wave.at<=14)) && wave.spawns.length>0 && wave.spawns.length<=9 &&
    wave.spawns.every((spawn,index) => Number.isFinite(spawn.x) && Number.isFinite(spawn.y) &&
      ground.reaches(spawn) && clear(spawn,ENEMIES[spawn.kind].radius,room.walls) && distance(spawn,ENTRY)>=142 &&
      wave.spawns.slice(0,index).every(other => distance(spawn,other)>=48) &&
      approachAllowed(spawn.kind,spawn.approach) &&
      (!countered(spawn,room.counters) || ((ENEMIES[spawn.kind].weakTo.some(tool => kit.includes(tool)) || opening) &&
        (!spawn.affix || AFFIXES[spawn.affix].weakTo.some(tool => kit.includes(tool)) || opening)))) &&
    wave.altPads.length>=4 && (wave.altPads===ground.pads || wave.altPads.every(pad => ground.reaches(pad) && clear(pad,17,room.walls) && distance(pad,ENTRY)>=142)));
}

/** Stages a legal live-strip budget without changing its squad or counter share. */
export function stageStripWaves(room:RoomPlan,build:Build,fight:number):RoomPlan {
  const spawns=allSpawns(room),second=fight>=STRIP_SETTINGS.director.secondWave.fromFight;
  if (!spawns.length) return room;
  const pads=room.waves[0].altPads;
  const side=room.waves[0].side ?? (room.waves[0].spawns.reduce((sum,spawn) => sum+spawn.x,0)/room.waves[0].spawns.length<WIDTH/2 ? 'left' : 'right');
  const place=(chosen:Spawn[]):Spawn[] => {
    const placed:Spawn[]=[];
    for (const spawn of chosen) {
      const pad=[spawn,...pads].find(point => placed.every(other => distance(point,other)>=48));
      if (!pad) return [];
      placed.push({...spawn,x:pad.x,y:pad.y});
    }
    return placed;
  };
  const make=(first:Spawn[],last:Spawn[]=[]) => ({...room,waves:[{trigger:'entry' as const,at:0,spawns:place(first),altPads:pads,side},
    ...(last.length ? [{trigger:'cleared' as const,at:0,spawns:place(last),altPads:pads,side:side==='left' ? 'right' as const : 'left' as const}] : [])]});
  if (!second) {
    const first=make(spawns);
    return legalRoom(first,build,true) ? first : room;
  }
  // Keep an authored opening together. Exact-cost subset search chooses the closest
  // affordable 60/40 split; indivisible enemy costs may put it on either side.
  const target=room.budget*(1-STRIP_SETTINGS.director.secondWave.share);
  let best:RoomPlan|undefined,error=Infinity;
  for (const anchor of room.waves) {
    const fixed=anchor.spawns,remaining=spawns.filter(spawn => !fixed.includes(spawn));
    const choices=new Map<string,number[]>([['0/0',[]]]);
    for (let index=0;index<remaining.length;index++) for (const [key,selected] of [...choices]) {
      const [cost,count]=key.split('/').map(Number),next=cost+spawnCost(remaining[index]);
      if (fixed.length+count>=9) continue;
      const keyNext=next+'/'+(count+1)+(room.trialOpen?'/'+[...selected,index].join(','):'');
      if (!choices.has(keyNext)) choices.set(keyNext,[...selected,index]);
    }
    const fixedCost=fixed.reduce((sum,spawn) => sum+spawnCost(spawn),0);
    for (const [key,selected] of choices) {
      const [cost,count]=key.split('/').map(Number),difference=Math.abs(fixedCost+cost-target);
      if (difference>=error || spawns.length-fixed.length-count<1 || spawns.length-fixed.length-count>9) continue;
      const chosen=new Set(selected),candidate=make([...fixed,...remaining.filter((_,index) => chosen.has(index))],remaining.filter((_,index) => !chosen.has(index)));
      if (!legalRoom(candidate,build,true)) continue;
      const score=difference+(room.trialOpen&&!openingReady(candidate)?2:0)+(hasOpening(candidate,build.weapon) ? 0 : room.budget);
      if (score>=error) continue;
      best=candidate; error=score;
    }
  }
  // The original legal room is retained if a custom planner supplies an unstaggable squad.
  return best ?? room;
}

/** Fit one healer to an existing staged wave without buying extra pressure or breaking the player's escape routes.
 * Reserved support beats are spaced apart; among legal fits, prefer actual nearby anchors and complementary threats. */
export function draftMender(room:RoomPlan,req:PlanRequest,fight:number):RoomPlan {
  if (!req.simpleKit || !liveStrip(req) || fight<4 || (fight-4)%3!==0 || allSpawns(room).some(s=>s.kind==='mender')) return room;
  let best=room,rank=-Infinity;
  const weights=req.noCounters ? null : weightsFor(req.profile,req.build);
  for (const [waveIndex,wave] of room.waves.entries()) {
    for (const [aIndex,a] of wave.spawns.entries()) {
      if (a.affix) continue;
      const cost=ENEMIES[a.kind].cost;
      const removed:Spawn[][]=cost===ENEMIES.mender.cost ? [[a]] :
        wave.spawns.slice(aIndex+1).filter(b=>!b.affix && cost+ENEMIES[b.kind].cost===ENEMIES.mender.cost).map(b=>[a,b]);
      for (const cut of removed) {
        const allies=wave.spawns.filter(spawn=>!cut.includes(spawn));
        if (allies.length<2 || allies.reduce((sum,ally)=>sum+ENEMIES[ally.kind].hp,0)<55) continue;
        for (const pad of [...cut,...wave.altPads]) {
          if (!clear(pad,ENEMIES.mender.radius,room.walls) || allies.some(ally=>distance(ally,pad)<48)) continue;
          const nearby=allies.filter(ally=>Math.hypot(ally.x-pad.x,(ally.y-pad.y)*1.5)<=126 && !blocked(pad,ally,room.walls));
          if (!nearby.length) continue;
          const holds=nearby.some(ally=>ENEMIES[ally.kind].hp>=55),vanguard=allies.some(ally=>!ENEMIES[ally.kind].ranged),
            coveringFire=allies.some(ally=>ENEMIES[ally.kind].ranged);
          const tactics=weights ? nearby.reduce((sum,ally)=>sum+Math.max(0,...tags(ally).map(tag=>weights[tag])),0) : 0;
          const score=nearby.length*2+Number(holds)*1.8+Number(vanguard&&coveringFire)*1.5+tactics-Math.abs(waveIndex-1)*0.2-cut.length*0.75;
          if (score<=rank) continue;
          const candidate={...room,waves:room.waves.map((w,index):Wave=>index!==waveIndex?w:
            {...w,spawns:[...allies,{x:pad.x,y:pad.y,kind:'mender',affix:null}]})};
          if (!legalRoom(candidate,req.build,room.waves.length<=2 && room.waves.slice(1).every(w=>w.trigger==='cleared'&&w.at===0))) continue;
          best=candidate;
          rank=score;
        }
      }
    }
  }
  return best;
}

const WEAPON_IDS=Object.keys(WEAPONS) as Weapon[];
// Backward elimination on dev seeds removed every other room and build feature (see EXPERIMENT.md).
export const PREDICTOR_FEATURES=['threat',...WEAPON_IDS.map(weapon => 'base:'+weapon)];
// Fitted by scripts/calibrate-predictor.ts against scripted bots, not human players.
export const PREDICTOR_COEFFICIENTS:readonly number[] = SETTINGS.predictor;
export const PREDICTOR2_FEATURES=['bias',...WEAPON_IDS.map(weapon => 'threat:'+weapon),'exposure','early','open','chokes','noOpening'];
const ROUTE=[100,180,260,340].flatMap(y => [200,400,600].map(x => ({x,y})));
const LANE_XS=[80,240,400,560,720];
export function lanes(walls:Rect[]):number {
  const {reaches}=layoutFor(walls);
  return LANE_XS.filter(x => reaches({x,y:HEIGHT/2})).length;
}
/** Cost-weighted mean over spawns of the visible fraction of reachable route points. */
export function exposureShare(room:RoomPlan):number {
  const route=ROUTE.filter(layoutFor(room.walls).reaches);
  let sum=0,cost=0;
  for (const spawn of allSpawns(room)) {
    sum+=spawnCost(spawn)*route.filter(p => !blocked(spawn,p,room.walls)).length/Math.max(1,route.length);
    cost+=spawnCost(spawn);
  }
  return cost ? sum/cost : 0;
}
function pressureFor(req:PlanRequest):(spawn:Spawn)=>number {
  const weights=weightsFor(req.profile,req.build), scale=scaleFor(req.depth);
  return spawn => spawnCost(spawn)*scale.damage*(1+0.6*Math.max(0,...tags(spawn).map(t => weights[t])));
}
/** Every non-bias feature is a product with threat, so an empty room predicts the bias only. */
function predictorFeatures2(room:RoomPlan,req:PlanRequest):number[] {
  const pressure=pressureFor(req),spawns=allSpawns(room),route=ROUTE.filter(layoutFor(room.walls).reaches),n=Math.max(1,route.length);
  const threat=spawns.reduce((sum,spawn) => sum+pressure(spawn),0)/10;
  const exposure=spawns.reduce((sum,s) => sum+pressure(s)*route.filter(p => distance(s,p)<=320 && !blocked(s,p,room.walls)).length/n,0)/10;
  const early=room.waves.slice(1).filter(wave => wave.trigger==='time').reduce((sum,wave) =>
    sum+wave.spawns.reduce((total,s) => total+pressure(s),0)*clamp((14-wave.at)/8),0)/10;
  const covered=route.filter(p => room.walls.some(w => distance(p,{x:clamp(p.x,w.x,w.x+w.w),y:clamp(p.y,w.y,w.y+w.h)})<=64)).length;
  return [1,...WEAPON_IDS.map(weapon => weapon===req.build.weapon ? threat : 0),exposure,early,threat*(1-covered/n),
    threat*(5-lanes(room.walls))/5,threat*(hasOpening(room,req.build.weapon) ? 0 : 1)];
}
export function predictorFeatures(room:RoomPlan,req:PlanRequest):number[] {
  if (req.difficulty===2) return predictorFeatures2(room,req);
  const pressure=pressureFor(req);
  const threat=allSpawns(room).reduce((sum,spawn) => sum+pressure(spawn),0)/10;
  return [threat,...WEAPON_IDS.map(weapon => weapon===req.build.weapon ? 1 : 0)];
}
export function predictLoss(room:RoomPlan,req:PlanRequest,features=predictorFeatures(room,req)):number {
  const coefficients:readonly number[]=req.difficulty===2 ? STRIP_SETTINGS.predictor : PREDICTOR_COEFFICIENTS;
  const base=features.reduce((sum,value,index) => sum+value*coefficients[index],0);
  // skill is the live scale; bias is nonzero only after a strip room was observed, so room mode and synthetic profiles are unaffected.
  const bias=req.profile.fit?.bias ?? 0;
  return clamp(applyFit(base,{scale:req.profile.skill,bias}));
}

/** Stable across property insertion order, including profile and build maps. */
export function requestKey(req:PlanRequest):string {
  function canonical(value:unknown):unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (value!==null && typeof value==='object') {
      const object=value as Record<string,unknown>;
      // A fit that only mirrors skill (bias 0) carries no information, so old keys and seeds are unchanged.
      const neutral=(key:string) => key==='fit' && (object.fit as {scale:number;bias:number}|undefined)?.bias===0 && (object.fit as {scale:number}).scale===object.skill;
      return Object.fromEntries(Object.keys(object).filter(key => !neutral(key)).sort().map(key => [key,canonical(object[key])]));
    }
    return value;
  }
  let hash=2166136261;
  for (const char of JSON.stringify(canonical(req))) hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
}
/** Rules-only and outcome evidence affect cache identity, while preserving the proposal and layout seeds. */
export const planningSeed = (req:PlanRequest,key:string) =>
  parseInt(req.rulesOnly||req.executionPlan||req.counterEvidence||req.attackBurst!==undefined ? requestKey({...req,rulesOnly:undefined,executionPlan:undefined,reservePriority:undefined,counterEvidence:undefined,attackBurst:undefined}) : key,16);
export function anneal<T>(initial:T,evaluate:(candidate:T)=>number|null,propose:(current:T,rng:()=>number,iteration:number)=>T,seed:number,steps:number=SETTINGS.proposals,tStart:number=0.08,tEnd:number=0.001,ms:number=Infinity) {
  const proposal=makeRng(seed,'proposals'),accept=makeRng(seed,'acceptance');
  let current=initial,energy=evaluate(initial);
  if (energy===null) throw new Error('Annealing requires a legal fallback');
  let best=initial,bestEnergy=energy,legalProposals=0,uphill=0,uphillCount=0;
  const timed=Number.isFinite(ms),from=timed ? performance.now() : 0;
  let index=0;
  for (;index<steps;index++) {
    const elapsed=timed ? performance.now()-from : 0;
    if (timed && elapsed>=ms) break;
    const trial=propose(current,proposal,index),score=evaluate(trial);
    if (score===null || !Number.isFinite(score)) continue;
    legalProposals++;
    const delta=score-energy,temperature=tStart*(tEnd/tStart)**(steps===Infinity ? elapsed/ms : index/Math.max(1,steps-1));
    if (delta>0) { uphill+=delta; uphillCount++; }
    if (delta<=0 || accept()<Math.exp(-delta/temperature)) { current=trial; energy=score; }
    if (score<bestEnergy) { best=trial; bestEnergy=score; }
  }
  return {best,energy:bestEnergy,proposals:index,legalProposals,meanUphill:uphillCount ? uphill/uphillCount : 0};
}
/** Seeded hill climbing: a legal neighbour that is no worse replaces the current plan. Same result shape as anneal. */
export function hillClimb<T>(initial:T,evaluate:(candidate:T)=>number|null,propose:(current:T,rng:()=>number,iteration:number)=>T,seed:number,proposals:number=SETTINGS.proposals,ms:number=Infinity) {
  const proposal=makeRng(seed,'proposals');
  let best=initial,energy=evaluate(initial);
  if (energy===null) throw new Error('Hill climbing requires a legal fallback');
  let legalProposals=0,index=0;
  const from=Number.isFinite(ms) ? performance.now() : 0;
  for (;index<proposals;index++) {
    if (Number.isFinite(ms) && performance.now()-from>=ms) break;
    const trial=propose(best,proposal,index),score=evaluate(trial);
    if (score===null || !Number.isFinite(score)) continue;
    legalProposals++;
    if (score<=energy) { best=trial; energy=score; }
  }
  return {best,energy,proposals:index,legalProposals,meanUphill:0};
}

export function relevantTactics(req:PlanRequest):Tactic[] {
  if (req.noCounters) return [];
  const weights=counterWeights(req);
  return [...TACTICS].sort((a,b) => weights[b]-weights[a]).slice(0,liveStrip(req) ? STRIP_SETTINGS.director.firm.counters : 2).filter(tactic => weights[tactic]>0.05);
}
export function budgetFor(req:PlanRequest,slot:0|1|2):number {
  const live=liveStrip(req),bounds=live ? STRIP_SETTINGS.director.bias.clamp : [-3,12];
  const bias=req.adaptiveBudget ? Math.max(bounds[0],Math.min(bounds[1],Math.trunc(req.budgetBias))) : 0;
  // skillAware gives a rules director the correction that predictLoss gives annealing.
  const base=req.skillAware ? Math.round(roomBudget(req.depth,slot)/req.profile.skill) : roomBudget(req.depth,slot);
  const budget=base+bias+(req.build.perks.lanternHeart ?? 0)+(live ? (req.build.mods?.length ?? 0)*STRIP_SETTINGS.director.modBudget : 0);
  const scale=STRIP_SETTINGS.coldStart.budgetScale+STRIP_SETTINGS.director.rampPerDepth*(fightDepth(req,slot)-1);
  if (live && fightDepth(req,slot)===3) return clamp(Math.round(budget*scale),6,7);
  return clamp(live ? Math.round(budget*scale) : budget,1,40);
}
const liveStrip=(req:PlanRequest) => req.liveStrip && req.difficulty===2 && !req.experiment;
// revision is the gated chunk index. Initial slots 0-2 share one request;
// later requests use the matching slot. Combat depth stays on its boss epoch.
const fightDepth=(req:PlanRequest,slot:0|1|2) => stripFightDepth(req.revision+(slot-req.revision%3+3)%3);
const targetFor=(req:PlanRequest,slot:0|1|2) => liveStrip(req) ? stripLossTarget(fightDepth(req,slot),slot) : lossTarget(req.depth,slot);
const PREFERRED:Record<Weapon,Shell> = {echo:'elbow',reed:'court',fan:'market',lance:'cistern',mortar:'cistern',chakram:'belfryStair'};
export const COUNTER_KINDS:Partial<Record<Tactic,Kind[]>> = {
  close:['netWeaver','caster','barbel'],far:['lamprey','diver'],cover:['siltMortar','shellDrake'],bank:['mirrorCrab','warden'],
  dodge:['netWeaver','snapjaw'],strafe:['mudskipper','harrier'],burst:['caster','acolyte','swarmling'],sustain:['warden','lamprey','diver','bellows'],static:['siltMortar','lamprey','swarmling','shellDrake'],
};
export const LIVE_COUNTER_KINDS:Partial<Record<Tactic,Kind[]>>={close:['barbel'],strafe:['harrier'],dodge:['snapjaw'],sustain:['bellows'],cover:['shellDrake'],static:['shellDrake']};
/** Exact-cost catalog construction also works at the 40-point cap. */
function squad(budget:number,counters:Tactic[],favored:Tactic|undefined,lowPressure:boolean,layered=false,snapjaw=true,free=false):Kind[] {
  const kinds=layered ? LIVE_KINDS.filter(kind => kind!=='snapjaw' || snapjaw) : KINDS;
  const mandatory=Math.min(2,Math.floor(0.55*budget));
  const counterKinds=new Set(kinds.filter(kind => countered({kind,affix:null,intent:layered ? combatIntent(kind,counters) : undefined},counters)));
  const taggedMud=counterKinds.has('mudskipper');
  const cap=(free?budget:Math.floor(0.6*budget))-(taggedMud ? mandatory : 0), width=cap+1,total=budget-mandatory;
  const scores=new Float64Array((total+1)*width).fill(Infinity),from=new Int32Array(scores.length).fill(-1);
  const chosen:Kind[]=Array.from({length:mandatory},() => 'mudskipper');
  scores[0]=0;
  for (let spent=0;spent<total;spent++) for (let count=0;count<=cap;count++) {
    const previous=spent*width+count;
    if (!Number.isFinite(scores[previous])) continue;
    for (let index=0;index<kinds.length;index++) {
      const kind=kinds[index],cost=ENEMIES[kind].cost,next=spent+cost;
      const counter=counterKinds.has(kind),tagged=count+(counter ? cost : 0);
      if (next>total || tagged>cap) continue;
      // Favor one specific observed habit and paid supporting roles. A modest
      // per-body cost prevents cost-one padding at deep budgets.
      // Live strip layers answers: each extra habit this body counters adds to its appeal.
      const extra=layered ? counters.filter(t => t!==favored && COUNTER_KINDS[t]?.includes(kind)).length : 0;
      const preferred=((favored && COUNTER_KINDS[favored]?.includes(kind)) ? 0.8 : 0)+STRIP_SETTINGS.director.firm.layer*extra;
      const pressure=ENEMIES[kind].damage/30+(kind==='netWeaver' || kind==='acolyte' ? 0.3 : 0);
      const score=scores[previous]+1.1+cost*(lowPressure ? pressure*0.1 : -preferred-pressure*0.05)+(counter ? 0.02 : 0);
      const target=next*width+tagged;
      if (score<scores[target]) { scores[target]=score; from[target]=index; }
    }
  }
  let remaining=total,counter=0;
  for (let tagged=1;tagged<=cap;tagged++) if (scores[total*width+tagged]<scores[total*width+counter]) counter=tagged;
  // Tiny requested budgets can have no legal counter share. Return an exact-cost
  // candidate so seedStretch can repair it with its existing legality search.
  if (!Number.isFinite(scores[total*width+counter])) return layered ? [] : Array.from({length:budget},()=>'mudskipper');
  while (remaining>0) {
    const kind=kinds[from[remaining*width+counter]];
    if (!kind) throw new Error('No exact-cost fallback for budget '+budget);
    chosen.push(kind); remaining-=ENEMIES[kind].cost;
    if (counterKinds.has(kind)) counter-=ENEMIES[kind].cost;
  }
  return chosen;
}
function seedRoom(req:PlanRequest,slot:0|1|2,counters:Tactic[],fallback=false,shell:Shell=PREFERRED[req.build.weapon],budget=budgetFor(req,slot)):RoomPlan {
  const cover=1,ground=layout(shell,cover);
  const fight=fightDepth(req,slot),live=liveStrip(req),opening=live && fight<=2;
  const frozenFirst=req.frozen.find((_room,index)=>fightDepth(req,index as 0|1|2)===1);
  const frozenSecond=req.frozen.find((_room,index)=>fightDepth(req,index as 0|1|2)===2);
  const fixedFirst=frozenFirst && allSpawns(frozenFirst).find(spawn=>spawn.kind==='warden' || spawn.kind==='harrier');
  const fixedSecond=frozenSecond && allSpawns(frozenSecond).find(spawn=>spawn.kind==='warden' || spawn.kind==='harrier');
  const firstSpecialist=fixedFirst?.kind ?? (fixedSecond ? fixedSecond.kind==='warden' ? 'harrier' : 'warden' : counters.includes('strafe') ? 'harrier' : 'warden');
  const specialist=fight===1 ? firstSpecialist : firstSpecialist==='warden' ? 'harrier' : 'warden';
  const roomCounters=opening ? [] : [...counters];
  const pickKinds=()=>squad(budget,roomCounters,roomCounters[slot%roomCounters.length],fallback,live,req.profile.dodgeDir.toward>0.4,integrated(req));
  let kinds:Kind[]=opening ? ['mudskipper','mudskipper',specialist,'mudskipper'] : pickKinds();
  // Broad habit coverage can make the 60% counter ceiling infeasible.
  while (live && !kinds.length && roomCounters.length) {
    roomCounters.pop();
    kinds=pickKinds();
  }
  if (opening) budget=kinds.reduce((sum,kind)=>sum+ENEMIES[kind].cost,0);
  const waves:Wave[]=[{trigger:'entry',at:0,spawns:[],altPads:ground.pads},{trigger:'time',at:8,spawns:[],altPads:ground.pads}];
  if (kinds.length>=4) waves.push({trigger:'time',at:12,spawns:[],altPads:ground.pads});
  const waveCost=[0,0,0];
  // Paired vertical sockets preserve burst, piercing and returning-shot windows.
  const order=req.build.weapon==='reed' ? [0,3,1,2,4,7,5,6,8,11,9,10,12,15,13,14] : [2,6,1,5,3,7,0,4,10,14,9,13,11,15,8,12];
  for (const [kindIndex,kind] of kinds.entries()) {
    const cost=ENEMIES[kind].cost;
    const mandatory=Math.min(2,Math.floor(0.55*budget));
    let index=kindIndex<mandatory ? 0 : kindIndex<mandatory+waves.length-1 ? kindIndex-mandatory+1 :
      waveCost[0]+cost<=Math.floor(0.55*budget) ? 0 : waves.length===2 || waveCost[1]<=waveCost[2] ? 1 : 2;
    if (waves[index].spawns.length>=9) index=index===1 ? 2 : 1;
    const used=waves[index].spawns.length,pad=ground.pads[order[used]%ground.pads.length];
    const intent=live ? combatIntent(kind,opening ? counters : roomCounters) : undefined;
    waves[index].spawns.push({...pad,kind,affix:null,...(intent ? {intent} : {})}); waveCost[index]+=cost;
  }
  const room:RoomPlan={shell,cover,walls:ground.walls,waves,budget,target:targetFor(req,slot),
    opportunity:OPENINGS[req.build.weapon],counters:roomCounters,predictedLoss:0,score:0,fallback};
  if (integrated(req)) room.trialOpen=true;
  return room;
}
/** Live strip shrines swap their last offering for one new perk or item, drawn from its own rng stream so existing draws never shift. */
export function withNewOffer(offers:[Reward,Reward,Reward],req:PlanRequest,index:number):[Reward,Reward,Reward] {
  if (!liveStrip(req)) return offers;
  const b=req.build,pool:Reward[]=[
    ...NEW_PERKS.filter(perk => (b.perks[perk] ?? 0)<PERKS[perk].maxStacks).map(perk => ({type:'perk' as const,perk})),
    ...NEW_ITEMS.filter(item => item!==b.item).map(item => ({type:'item' as const,item}))];
  if (!pool.length) return offers;
  const pick=pool[Math.floor(makeRng(req.seed,`newoffer-${index}`)()*pool.length)];
  return [offers[0],offers[1],pick];
}
/** Two distinct unowned mods for the build's weapon, from a stream of their own; fewer when the pool runs short. */
export function drawModOffer(build:Build,seed:number,index:number,renewed=false):WeaponMod[] {
  const pool=modsFor(build.weapon,renewed).filter(mod => !build.mods?.includes(mod)),r=makeRng(seed,`mod-${index}`),out:WeaponMod[]=[];
  while(out.length<(renewed ? 3 : 2) && pool.length) out.push(pool.splice(Math.floor(r()*pool.length),1)[0]);
  return out;
}
function rewardPool(build:Build):Reward[] {
  return [
    ...(Object.keys(PERKS) as Perk[]).filter(perk => !NEW_PERKS.includes(perk) && (build.perks[perk] ?? 0)<PERKS[perk].maxStacks).map(perk => ({type:'perk' as const,perk})),
    ...(Object.keys(ITEMS) as (keyof typeof ITEMS)[]).filter(item => !NEW_ITEMS.includes(item) && item!==build.item).map(item => ({type:'item' as const,item})),{type:'heart'},
  ];
}
const rewardKey=(reward:Reward) => reward.type==='perk' ? reward.perk : reward.type==='item' ? reward.item : 'heart';
function dominantWeakTo(room:RoomPlan,req:PlanRequest):Tool[] {
  const weights=counterWeights(req);
  const ranked=allSpawns(room).filter(spawn => countered(spawn,room.counters)).sort((a,b) =>
    Math.max(...tags(b).map(t => weights[t]))*spawnCost(b)-Math.max(...tags(a).map(t => weights[t]))*spawnCost(a));
  if (!ranked.length) return [];
  return [...ENEMIES[ranked[0].kind].weakTo,...(ranked[0].affix ? AFFIXES[ranked[0].affix].weakTo : [])];
}
function legalOffers(offers:Reward[],room:RoomPlan,req:PlanRequest):boolean {
  const weak=dominantWeakTo(room,req),pool=rewardPool(req.build).map(rewardKey);
  return offers.length===3 && new Set(offers.map(rewardKey)).size===3 && offers.every(offer => pool.includes(rewardKey(offer))) &&
    (req.frozen[2]!==null || !pool.some(key => weak.includes(key as Tool)) || offers.some(offer => weak.includes(rewardKey(offer) as Tool)));
}
function seedOffers(room:RoomPlan,req:PlanRequest):[Reward,Reward,Reward] {
  const pool=rewardPool(req.build),weak=dominantWeakTo(room,req),loot=makeRng(req.seed,`loot-${req.depth}-${req.revision}`);
  const opening=pool.find(offer => weak.includes(rewardKey(offer) as Tool));
  const result:Reward[]=opening ? [opening] : [];
  while (result.length<3) {
    const choices=pool.filter(offer => !result.some(other => rewardKey(other)===rewardKey(offer)));
    result.push(choices[Math.floor(loot()*choices.length)]);
  }
  return result as [Reward,Reward,Reward];
}
/** Mean offered utility, measured by enemy cost susceptible to each tool and observed recovery need. */
function offerUtility(stretch:Stretch,req:PlanRequest):number {
  const spawns=stretch.rooms.flatMap(allSpawns),cost=spawns.reduce((sum,spawn) => sum+spawnCost(spawn),0);
  return stretch.offers.reduce((sum,offer) => {
    if (offer.type==='heart') return sum+clamp(req.profile.lossFraction/targetFor(req,1));
    const tool=offer.type==='perk' ? offer.perk : offer.item;
    const vulnerable=spawns.reduce((total,spawn) => total+
      (ENEMIES[spawn.kind].weakTo.includes(tool) || (spawn.affix && AFFIXES[spawn.affix].weakTo.includes(tool)) ? spawnCost(spawn) : 0),0);
    return sum+vulnerable/Math.max(1,cost);
  },0)/stretch.offers.length;
}
export interface Stretch { rooms:[RoomPlan,RoomPlan,RoomPlan]; offers:[Reward,Reward,Reward] }
/** Recomputes predictor features and the weapon opening from the room's final geometry. */
export function stampRoom(room:RoomPlan,req:PlanRequest):RoomPlan {
  const features=predictorFeatures(room,req),predictedLoss=predictLoss(room,req,features),opening=hasOpening(room,req.build.weapon);
  return {...room,features,predictedLoss,score:1.5*Math.abs(predictedLoss-room.target)+0.15*(opening ? 0 : 1),
    opportunity:opening ? OPENINGS[req.build.weapon] : 'Watch the committed lanes, flank during recovery and keep a clear route around cover.'};
}
const legality=new WeakMap<RoomPlan,{build:Build;legal:boolean}>();
function isLegal(room:RoomPlan,build:Build):boolean {
  let seen=legality.get(room);
  if (seen?.build!==build) legality.set(room,seen={build,legal:legalRoom(room,build)});
  return seen.legal;
}
export function counterShare(room:RoomPlan):number {
  return allSpawns(room).reduce((cost,spawn) => cost+(countered(spawn,room.counters) ? spawnCost(spawn) : 0),0)/room.budget;
}
/** Movement is searched and credited only for a strip (difficulty 2) request with an observed profile; legacy room mode keeps its trace. */
const movesOn = (req:PlanRequest) => !req.freezeMoves && req.difficulty===2 && req.profile.rooms>0;
function combatIntent(kind:Kind,counters:Tactic[]):Spawn['intent'] {
  if (kind==='warden') {
    const preferred=counters.find(tactic=>tactic==='close' || tactic==='sustain');
    return preferred==='close' ? 'close' : 'sustain';
  }
  if (kind==='harrier') {
    const preferred=counters.find(tactic=>tactic==='strafe' || tactic==='static');
    return preferred==='strafe' ? 'strafe' : 'static';
  }
  return undefined;
}
/** Strongest habit weight that this spawn's approach counters. */
function approachCredit(spawn:Spawn,counters:Tactic[],weights:Record<Tactic,number>):number {
  if (!spawn.approach) return 0;
  return Math.max(0,...counters.filter(tactic => APPROACH_COUNTERS[tactic]?.some(entry =>
    entry.approach===spawn.approach && (!entry.ranged || RANGED_KINDS.includes(spawn.kind)))).map(tactic => weights[tactic]));
}
const movedShare = (room:RoomPlan) => (allSpawns(room).filter(spawn => spawn.approach).length+room.waves.filter(wave => wave.side).length)/Math.max(1,allSpawns(room).length);
const outcomeValue = (evidence:CounterEvidence,kind:Kind) => {
  const sample=evidence[kind];
  return !sample ? 0 : sample.loss===0 ? -1 : Math.min(1,sample.loss/sample.attacks/0.05);
};
// A conservative witness on the *provisional* room. Layout, staging and the
// live admission checks still decide whether this combination can be delivered.
type PairRole='screen'|'bait'|'crossfire';
function laneWitness(room:RoomPlan,a:Spawn,b:Spawn,role:PairRole):boolean {
  const walls=room.walls,ground=layoutFor(walls);
  const walk=(p:Point,q:Point,r:number)=>clear(q,r,walls)&&!blocked(p,q,walls.map(w=>({x:w.x-r,y:w.y-r,w:w.w+2*r,h:w.h+2*r})));
  if(a.affix||b.affix||a.approach==='ambush'||b.approach==='ambush')return false;
  if(role==='screen'?distance(a,b)>145||blocked(a,b,walls):distance(a,b)<82)return false;
  return ROUTE.some(p=>{
    const da=distance(p,a),db=distance(p,b);
    if(Math.min(da,db)<84||!ground.reaches(p)||blocked(p,b,walls)||blocked(p,a,walls))return false;
    const cos=((a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y))/(da*db);
    const ready=(s:Spawn,d:number)=>{
      const info=ENEMIES[s.kind],reach=STRIP_SETTINGS.live.engage[s.kind]??(s.kind==='barbel'?STRIP_SETTINGS.live.barbel.reach:100);
      if(info.ranged)return d<=reach&&Math.abs(s.y-p.y)<=STRIP_SETTINGS.live.view;
      const f=Math.min(1,reach/d);
      return d-reach<=info.speed*1.6&&walk(s,{x:p.x+(s.x-p.x)*f,y:p.y+(s.y-p.y)*f},info.radius);
    };
    if(!ready(b,db))return false;
    const guard={x:p.x+(b.x-p.x)*.58,y:p.y+(b.y-p.y)*.58};
    if(role==='screen'){
      if(cos<.78||da>=db-12||db*.58<78||distance(a,guard)>145||!walk(a,guard,ENEMIES.warden.radius))return false;
    }else{
      if(cos>(role==='bait'?.76:.62)||!ready(a,da))return false;
      // Check the compact radial feint or one actual independent Harrier step.
      const dx=(a.x-p.x)/da,dy=(a.y-p.y)/da;
      if(role==='bait'){
        const r=Math.min(da,STRIP_SETTINGS.live.barbel.reach);
        if(!walk({x:p.x+dx*r,y:p.y+dy*r},{x:p.x+dx*(r+20),y:p.y+dy*(r+20)},ENEMIES.barbel.radius))return false;
      }else if(![-45,45].some(offset=>{
        const q={x:a.x-20*dx-offset*dy,y:a.y-20*dy+offset*dx};
        return walk(a,q,ENEMIES.harrier.radius)&&!blocked(q,p,walls)&&ready({...a,...q},distance(p,q));
      }))return false;
    }
    return [-1,1].some(side=>{
      const e={x:p.x+side*84*(b.y-p.y)/db,y:p.y-side*84*(b.x-p.x)/db};
      return walk(p,e,11)&&distance(e,a)>=da-44&&!blocked(e,b,walls)&&(role!=='screen'||
        Math.abs((guard.x-e.x)*(b.y-e.y)-(guard.y-e.y)*(b.x-e.x))>(ENEMIES.warden.radius+5)*distance(e,b));
    });
  });
}
function openingReady(room:RoomPlan){
  return formationRead({...room,waves:[room.waves[0]]},room.counters,true).ready.length>0;
}
const penaltyCache=new WeakMap<RoomPlan,number>();
function openingPenalty(room:RoomPlan,req:PlanRequest,i:number){
  const depth=fightDepth(req,i as 0|1|2);
  if(!room.trialOpen||req.frozen[i]||depth<=3)return 0;
  const cached=penaltyCache.get(room);
  if(cached!==undefined)return cached;
  const staged=stageStripWaves(room,req.build,depth),dominant=relevantTactics(req)[0];
  const cost=staged.waves[0].spawns.reduce((n,s)=>n+(dominant&&tags(s).includes(dominant)?spawnCost(s):0),0);
  const penalty=(dominant ? .15/(1+cost):0)+(!openingReady(staged) ? .08:0);
  penaltyCache.set(room,penalty);
  return penalty;
}
export function formationRead(room:RoomPlan,counters:Tactic[],priority=false){
  const ready=new Set<PairRole>(),nominal=new Set<PairRole>();
  let stacked=false;
  for(const {spawns} of room.waves){
    for(const a of spawns){
      const role=a.kind==='warden'&&counters.includes('sustain')?'screen':
        a.kind==='barbel'&&counters.includes('close')?'bait':
        a.kind==='harrier'&&(counters.includes('strafe')||priority&&counters.includes('sustain')&&
          spawns.some(b=>b.kind==='caster'&&!b.affix&&!b.intent)&&!a.intent)?'crossfire':undefined;
      if(!role)continue;
      if(spawns.some(b=>b!==a&&b.kind===a.kind))stacked=true;
      for(const b of spawns){
        if(!(role==='screen'?['caster','harrier']:role==='bait'?['harrier','caster','diver','snapjaw']:['caster','lamprey']).includes(b.kind))continue;
        if(priority&&role==='crossfire'&&!counters.includes('strafe')&&(b.kind!=='caster'||b.intent))continue;
        nominal.add(role);
        if(!ready.has(role)&&laneWitness(room,a,b,role))ready.add(role);
      }
    }
  }
  return {ready:[...ready],infeasible:nominal.size-ready.size,stacked};
}
export function formationCost(rooms:RoomPlan[],counters:Tactic[],priority=false):number {
  const seen=new Set<PairRole>();
  let cost=0;
  for(const room of rooms){
    const read=formationRead(room,counters,priority);
    if(read.stacked)cost+=.015;
    if(read.infeasible)cost+=.01;
    if(read.ready.length)cost+=read.ready.every(role=>seen.has(role))?.01:-.035;
    for(const role of read.ready)seen.add(role);
  }
  return cost/rooms.length;
}
export function stretchEnergy(stretch:Stretch,req:PlanRequest,counters:Tactic[]):number|null {
  for (let index=0;index<3;index++) {
    const room=stretch.rooms[index];
    if (req.frozen[index]) continue;
    if (!isLegal(room,req.build)) return null;
    const spawns=allSpawns(room);
    if (spawns.filter(spawn => spawn.affix!==null && !isHunter(spawn.affix)).length>Math.floor(spawns.length*scaleFor(req.depth).affixShare)) return null;
  }
  if (!legalOffers(stretch.offers,stretch.rooms[2],req)) return null;
  const errors=stretch.rooms.map(room => Math.abs(room.predictedLoss-room.target));
  const mean=errors.reduce((sum,error) => sum+error,0)/3,worst=Math.max(...errors);
  let repetition=0;
  const keys=stretch.rooms.map(room => room.shell+'/'+[...new Set(allSpawns(room).map(spawn => spawn.kind))].sort().join('/'));
  for (let i=0;i<3;i++) for (let j=i+1;j<3;j++) if (keys[i]===keys[j]) repetition+=1/3;
  const noOpening=stretch.rooms.filter(room => !hasOpening(room,req.build.weapon)).length/3;
  // Experiment mode keeps only the plan document's four terms.
  const w=SETTINGS.live.weights;
  const documented=w.mean*mean+w.worst*worst+w.repetition*repetition+w.noOpening*noOpening;
  if (req.experiment) return documented;
  // Share of each room's budget spent against the observed habits, weighted by how strong each habit is.
  const weights=counterWeights(req),top=Math.max(0,...counters.map(tactic => weights[tactic]));
  const credit=movesOn(req);
  const creditFor=(x:number)=>integrated(req)?x/(x+.5):Math.min(1,x);
  const habitCoverage=top ? stretch.rooms.reduce((sum,room) => sum+creditFor(allSpawns(room).reduce((cost,spawn) =>
    cost+spawnCost(spawn)*(Math.max(0,...tags(spawn).filter(tactic => counters.includes(tactic)).map(tactic => weights[tactic]))+
      (credit ? approachCredit(spawn,counters,weights) : 0)),0)/(0.5*room.budget*top)),0)/3 : 1;
  const share=stretch.rooms.reduce((sum,room) => sum+counterShare(room),0)/3;
  const moved=movesOn(req) ? stretch.rooms.reduce((sum,room) => sum+movedShare(room),0)/3 : 0;
  const offers=req.searchOffers ? STRIP_SETTINGS.offers.weight*(1-offerUtility(stretch,req)) : 0;
  const firm=liveStrip(req) ? STRIP_SETTINGS.director.firm : {counterShare:1,habit:1};
  const evidence=liveStrip(req) && !req.noCounters ? req.counterEvidence : undefined;
  let outcome=0;
  if (evidence) for (const [index,room] of stretch.rooms.entries()) {
    if (req.frozen[index] || fightDepth(req,index as 0|1|2)<=3) continue;
    const budget=budgetFor(req,index as 0|1|2);
    const credited=new Set<Kind>();
    for (const spawn of allSpawns(room)) {
      const value=outcomeValue(evidence,spawn.kind);
      // Successful kinds earn credit once per room. Repeating a failed kind still costs search energy.
      if (value>0 && credited.has(spawn.kind)) continue;
      credited.add(spawn.kind);
      outcome+=value*ENEMIES[spawn.kind].cost/budget;
    }
  }
  const execution=req.executionPlan && liveStrip(req) && !req.noCounters ? formationCost(stretch.rooms,counters,req.reservePriority) : 0;
  const opening=integrated(req)?stretch.rooms.reduce((n,r,i)=>n+openingPenalty(r,req,i),0)/3:0;
  return opening+execution+documented+(integrated(req)?0:w.counterShare*firm.counterShare*Math.max(0,share-0.6)/0.4)+w.habit*firm.habit*(1-habitCoverage)+offers+MOVE_COST*moved-0.45*outcome/3;
}
function cloneRoom(room:RoomPlan):RoomPlan {
  return {...room,waves:room.waves.map(wave => ({...wave,spawns:wave.spawns.map(spawn => ({...spawn}))}))};
}
// Other habits have no Hunter yet. Selection never consumes proposal, movement or loot draws.
const HABIT_HUNTER:Partial<Record<Tactic,Affix>>={close:'tidebound',dodge:'ripple',sustain:'shellback'};
function promoteHunter(room:RoomPlan,affix:Affix,req:PlanRequest,rng:()=>number):RoomPlan|null {
  const original=allSpawns(room),start=Math.floor(rng()*original.length);
  for (let offset=0;offset<original.length;offset++) {
    const target=(start+offset)%original.length,source=original[target];
    const kinds=[source.kind,...KINDS.filter(kind => kind!==source.kind && ENEMIES[kind].cost<=ENEMIES[source.kind].cost)];
    for (const kind of kinds) {
      const extra=original.reduce((sum,spawn) => sum+spawnCost(spawn),0)+ENEMIES[kind].cost+AFFIXES[affix].cost-spawnCost(source)-room.budget;
      if (extra<0 || extra>2) continue;
      const candidate=cloneRoom(room),spawns=allSpawns(candidate);
      Object.assign(spawns[target],{kind,affix});
      const intent=combatIntent(kind,room.counters);
      if (intent) spawns[target].intent=intent; else delete spawns[target].intent;
      if (!approachAllowed(kind,spawns[target].approach)) delete spawns[target].approach;
      // Pay the surcharge by replacing at most two points of other base enemies.
      // Sockets and body count stay fixed, preserving the authored weapon opening.
      const pay=(from:number,left:number):boolean => {
        if (!left) return legalRoom(candidate,req.build) && hasOpening(candidate,req.build.weapon);
        for (let index=from;index<spawns.length;index++) {
          if (index===target) continue;
          const before={...spawns[index]},cost=spawnCost(before);
          for (const next of KINDS) for (const nextAffix of before.affix ? [before.affix,null] : [null]) {
            const reduction=cost-ENEMIES[next].cost-(nextAffix ? AFFIXES[nextAffix].cost : 0);
            if (reduction<=0 || reduction>left) continue;
            Object.assign(spawns[index],{kind:next,affix:nextAffix});
            const intent=combatIntent(next,[]);
            if (intent) spawns[index].intent=intent; else delete spawns[index].intent;
            if (!approachAllowed(next,spawns[index].approach)) delete spawns[index].approach;
            if (pay(index+1,left-reduction)) return true;
            Object.assign(spawns[index],before);
            if (!before.intent) delete spawns[index].intent;
            if (!before.approach) delete spawns[index].approach;
          }
        }
        return false;
      };
      if (pay(0,extra)) return stampRoom(candidate,req);
      // A small budget sometimes needs a cost-neutral exchange: replace a weak
      // counter body by a heavier neutral body, then pay for it elsewhere.
      for (let index=0;index<spawns.length;index++) {
        if (index===target) continue;
        const before={...spawns[index]},cost=spawnCost(before);
        for (const next of KINDS) {
          const increase=ENEMIES[next].cost-cost;
          if (increase!==1) continue;
          Object.assign(spawns[index],{kind:next,affix:null});
          const intent=combatIntent(next,[]);
          if (intent) spawns[index].intent=intent; else delete spawns[index].intent;
          if (!approachAllowed(next,spawns[index].approach)) delete spawns[index].approach;
          if (pay(0,extra+increase)) return stampRoom(candidate,req);
          Object.assign(spawns[index],before);
          if (!before.intent) delete spawns[index].intent;
          if (!before.approach) delete spawns[index].approach;
        }
      }
    }
  }
  return null;
}
function addHunters(req:PlanRequest,plan:StretchPlan):StretchPlan {
  if (integrated(req)) return plan;
  const prepared=prepareHunters(req,plan);
  if (prepared===plan) return plan;
  return {...plan,...prepared,energy:stretchEnergy(prepared,req,prepared.rooms[0].counters) ?? plan.energy};
}
function prepareHunters(req:PlanRequest,plan:Stretch):Stretch {
  if (!req.elites || !liveStrip(req) || req.freezeMoves || req.noCounters || req.profile.rooms<2) return plan;
  const affix=HABIT_HUNTER[relevantTactics(req)[0]];
  if (!affix) return plan;
  const rng=makeRng(req.seed,'elite');
  const rooms=plan.rooms.map((room,index) => {
    if (req.frozen[index] || fightDepth(req,index as 0|1|2)<=3) return room;
    const promoted=promoteHunter(room,affix,req,rng);
    if (promoted) return promoted;
    // A search result can spend every spare point on cost-one bodies. Reserve the
    // surcharge in the existing legal catalog before trying promotion again.
    const reserved=seedRoom(req,index as 0|1|2,room.counters,true,undefined,room.budget-2);
    reserved.budget=room.budget;
    return promoteHunter(reserved,affix,req,rng) ?? room;
  }) as StretchPlan['rooms'];
  const offers=legalOffers(plan.offers,rooms[2],req) ? plan.offers : seedOffers(rooms[2],req);
  return {rooms,offers};
}
function addLiveKinds(req:PlanRequest,plan:StretchPlan):StretchPlan {
  const ramp=STRIP_SETTINGS.director.liveKinds;
  if (!liveStrip(req) || req.noCounters || req.profile.rooms<ramp.fromRooms) return plan;
  const rng=makeRng(req.seed,'liveKinds-'+req.revision),tactics=relevantTactics(req).slice(0,integrated(req)?Infinity:3),weights=counterWeights(req);
  const evidence=req.counterEvidence;
  const rooms=plan.rooms.map((room,index) => {
    if (req.frozen[index] || fightDepth(req,index as 0|1|2)<=3) return room;
    const candidate=cloneRoom(room),spawns=allSpawns(candidate),reserved=new Set<Spawn>();
    let swaps=0;
    for (const spawn of spawns) if (spawn.kind==='mudskipper' && reserved.size<2) reserved.add(spawn);
    for (const tactic of tactics) {
      const pool:Kind[]|undefined=tactic==='dodge' && req.profile.dodgeDir.toward<=0.4 ? ['netWeaver'] : LIVE_COUNTER_KINDS[tactic];
      if (!pool) continue;
      const kind=pool[Math.floor(rng()*pool.length)],count=weights[tactic]>0.5 ? 2 : 1;
      if (evidence && outcomeValue(evidence,kind)<0) continue;
      const existing=spawns.filter(spawn => spawn.kind===kind);
      for (const spawn of existing) reserved.add(spawn);
      for (let added=existing.length;added<count;added++) {
        if (req.profile.rooms<ramp.fullRooms && swaps>=ramp.earlySwaps) break;
        const choices=spawns.filter(spawn => !reserved.has(spawn) && ENEMIES[spawn.kind].cost===ENEMIES[kind].cost &&
          (!evidence || outcomeValue(evidence,spawn.kind)<=outcomeValue(evidence,kind)));
        if (!choices.length) break;
        const source=choices[Math.floor(rng()*choices.length)];
        source.kind=kind;
        const intent=combatIntent(kind,room.counters);
        if (intent) source.intent=intent; else delete source.intent;
        reserved.add(source); swaps++;
        if (!approachAllowed(kind,source.approach)) delete source.approach;
      }
    }
    const actualCounters=(source:RoomPlan) => room.counters.filter(tactic => allSpawns(source).some(spawn => tags(spawn).includes(tactic) || approachCredit(spawn,[tactic],weights)>0));
    candidate.counters=actualCounters(candidate);
    return stampRoom(legalRoom(candidate,req.build) ? candidate : {...room,counters:actualCounters(room)},req);
  }) as StretchPlan['rooms'];
  const offers=legalOffers(plan.offers,rooms[2],req) ? plan.offers : seedOffers(rooms[2],req);
  return {...plan,rooms,offers,energy:stretchEnergy({rooms,offers},req,relevantTactics(req)) ?? plan.energy};
}
function seedStretch(req:PlanRequest,make:(slot:0|1|2,low:boolean,budget?:number)=>RoomPlan,counters:Tactic[]):{initial:Stretch,fallback:boolean,repaired:number[]} {
  let rooms=([0,1,2] as const).map(slot => req.frozen[slot] ?? stampRoom(make(slot,false),req)) as Stretch['rooms'];
  let initial:Stretch={rooms,offers:seedOffers(rooms[2],req)};
  let fallback=false;
  const repaired:number[]=[];
  if (stretchEnergy(initial,req,counters)===null) {
    rooms=([0,1,2] as const).map(slot => req.frozen[slot] ?? stampRoom(make(slot,true),req)) as Stretch['rooms'];
    initial={rooms,offers:seedOffers(rooms[2],req)}; fallback=true;
    if (stretchEnergy(initial,req,counters)===null) {
      rooms=rooms.map((room,index) => {
        if (req.frozen[index] || isLegal(room,req.build)) return room;
        repaired.push(index);
        for (let budget=room.budget;budget<=40;budget++) {
          const candidate=budget===room.budget ? room : stampRoom(make(index as 0|1|2,true,budget),req);
          if (isLegal(candidate,req.build) && (!counters.length || counterShare(candidate)>0)) return candidate;
          // Cross-wave openings can work at the original cost with a different socket.
          for (const pad of layoutFor(candidate.walls).pads) {
            const moved=cloneRoom(candidate);
            Object.assign(moved.waves[1].spawns[0],pad);
            if (isLegal(moved,req.build) && (!counters.length || counterShare(moved)>0)) return stampRoom(moved,req);
          }
        }
        return room;
      }) as Stretch['rooms'];
      initial={rooms,offers:seedOffers(rooms[2],req)};
    }
  }
  // Pay for Hunters once so the search can revise them within the original budget.
  if (integrated(req)) {
    const prepared=prepareHunters(req,initial);
    if (stretchEnergy(prepared,req,counters)!==null) initial=prepared;
  }
  return {initial,fallback,repaired};
}
export function finish(req:PlanRequest,key:string,stretch:Stretch,counters:Tactic[],fallback:boolean):StretchPlan {
  const plan={key,depth:req.depth,revision:req.revision,...stretch,energy:stretchEnergy(stretch,req,counters) ?? 0,proposals:0,legalProposals:0,fallback};
  return req.experiment ? markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan));
}
export const planRules:Planner = req => {
  // Heuristic baseline from the same lookup tables as planStretch: roomBudget/budgetFor, PREFERRED, COUNTER_KINDS, squad.
  const key=requestKey(req),counters=relevantTactics(req);
  const {initial,fallback}=seedStretch(req,(slot,low,budget) => seedRoom(req,slot,counters,low,undefined,budget),counters);
  return finish(req,key,initial,counters,fallback);
};
export interface StretchProblem { key:string; counters:Tactic[]; initial:Stretch; fallback:boolean; mutable:number[];
  evaluate:(s:Stretch)=>number|null; propose:(s:Stretch,rng:()=>number,i:number)=>Stretch }
// The optional slot restricts mutations only for the offline horizon comparison.
export function stretchProblem(req:PlanRequest,onlySlot?:number):StretchProblem {
  const kinds=liveStrip(req) ? LIVE_KINDS.filter(kind => kind!=='snapjaw' || req.profile.dodgeDir.toward>0.4) : KINDS;
  const key=requestKey(req),counters=relevantTactics(req),mutable=[0,1,2].filter(index => !req.frozen[index]&&(onlySlot===undefined||index===onlySlot));
  const {initial,fallback,repaired}=seedStretch(req,(slot,low,budget) => seedRoom(req,slot,counters,low,undefined,budget),counters);
  const pool=rewardPool(req.build);
  // Movement draws come from their own stream, so the shared proposal stream is untouched when moves are off.
  const moves=movesOn(req) ? makeRng(planningSeed(req,key),'moves') : null;
  const proposeMove=(current:Stretch,rng:()=>number):Stretch => {
    const pick=(count:number) => Math.floor(rng()*count),slot=mutable[pick(mutable.length)];
    const trial:Stretch={rooms:[...current.rooms],offers:[...current.offers]},room=cloneRoom(current.rooms[slot]);
    trial.rooms[slot]=room;
    // Approach and side change neither walls, sockets nor budget, so the parent's legality verdict carries over.
    const seen=legality.get(current.rooms[slot]);
    if (seen) legality.set(room,seen);
    const wave=room.waves[pick(room.waves.length)];
    if (rng()<0.2) wave.side=['left','right'][pick(2)] as 'left'|'right';
    else if (wave.spawns.length) {
      const spawn=wave.spawns[pick(wave.spawns.length)],choice=APPROACHES[spawn.kind][pick(APPROACHES[spawn.kind].length)];
      if (choice==='chase') delete spawn.approach; else spawn.approach=choice;
      if (liveStrip(req) && (spawn.kind==='warden' || spawn.kind==='harrier')) {
        spawn.intent=spawn.kind==='warden' ? rng()<0.5 ? 'close' : 'sustain' : rng()<0.5 ? 'strafe' : 'static';
        legality.delete(room);
      }
    }
    return trial;
  };
  const sanitize=(spawn:Spawn) => {
    if (!approachAllowed(spawn.kind,spawn.approach)) delete spawn.approach;
    if (liveStrip(req)) {
      const intent=combatIntent(spawn.kind,counters);
      if (intent) spawn.intent=intent; else delete spawn.intent;
    }
  };
  const eligible=(i:number)=>req.elites&&!req.freezeMoves&&req.profile.rooms>=2&&fightDepth(req,i as 0|1|2)>3
    ? counters.map(t=>HABIT_HUNTER[t]).filter((a):a is Affix=>!!a):[];
  const propose=(current:Stretch,rng:()=>number):Stretch => {
    if (moves && moves()<MOVE_RATE) return proposeMove(current,moves);
    const pick=(count:number) => Math.floor(rng()*count),move=pick(req.difficulty===2 ? liveStrip(req) ? 12 : 11 : 9),slot=mutable[pick(mutable.length)];
    const trial:Stretch={rooms:[...current.rooms],offers:[...current.offers]};
    if (move===8) { trial.offers[pick(3)]=pool[pick(pool.length)]; return trial; }
    let room=cloneRoom(current.rooms[slot]); trial.rooms[slot]=room;
    const waveIndex=pick(room.waves.length),wave=room.waves[waveIndex],spawnIndex=pick(wave.spawns.length),spawn=wave.spawns[spawnIndex];
    if(integrated(req)&&fightDepth(req,slot as 0|1|2)>3&&spawn){
      const roster=allSpawns(room),roll=rng(),options=eligible(slot);
      if(roll<.12&&options.length){
        const old=roster.find(s=>isHunter(s.affix)),affix=options[pick(options.length)];
        if(!old){
          const paid=promoteHunter(room,affix,req,rng);
          if(paid){trial.rooms[slot]=paid;return trial;}
        }else if(!spawn.affix||spawn===old){
          old.affix=null;spawn.affix=affix;
          trial.rooms[slot]=stampRoom(room,req);return trial;
        }
      }
      if(roll>=.12&&roll<.30&&roster.length>1){
        const others=roster.filter(s=>s!==spawn),other=others[pick(others.length)];
        const total=ENEMIES[spawn.kind].cost+ENEMIES[other.kind].cost;
        const pairs=kinds.flatMap(a=>kinds.filter(b=>ENEMIES[a].cost+ENEMIES[b].cost===total&&ENEMIES[a].cost!==ENEMIES[spawn.kind].cost).map(b=>[a,b]));
        if(pairs.length){
          [spawn.kind,other.kind]=pairs[pick(pairs.length)];
          sanitize(spawn);sanitize(other);
          trial.rooms[slot]=stampRoom(room,req);return trial;
        }
      }
      if(roll>=.30&&roll<.55&&!openingReady(room)){
        const front=room.waves[0].spawns;
        const desired:Kind[]=counters.includes('sustain')?['warden','caster']:counters.includes('close')?['barbel','harrier']:['harrier','caster'];
        const need=desired.find(k=>!front.some(s=>s.kind===k));
        if(need){
          const target=front.find(s=>!desired.includes(s.kind)&&ENEMIES[s.kind].cost===ENEMIES[need].cost);
          if(target){target.kind=need;sanitize(target);trial.rooms[slot]=stampRoom(room,req);return trial;}
        }else{
          const kind=desired[pick(2)],target=front.find(s=>s.kind===kind),pads=room.waves[0].altPads;
          if(target&&pads.length){const pad=pads[pick(pads.length)];target.x=pad.x;target.y=pad.y;trial.rooms[slot]=stampRoom(room,req);return trial;}
        }
      }
    }
    if (move===11 && fightDepth(req,slot as 0|1|2)<=2) {
      // Flip the introduction pair together so distinctness does not trap the search.
      for (const index of mutable) {
        if (fightDepth(req,index as 0|1|2)>2) continue;
        const tutorial=index===slot ? room : cloneRoom(trial.rooms[index]);
        const specialist=allSpawns(tutorial).find(spawn=>spawn.kind==='warden' || spawn.kind==='harrier');
        if (specialist) {
          tutorial.budget-=spawnCost(specialist);
          specialist.kind=specialist.kind==='warden' ? 'harrier' : 'warden';
          specialist.intent=combatIntent(specialist.kind,counters);
          tutorial.budget+=spawnCost(specialist);
          trial.rooms[index]=stampRoom(tutorial,req);
        }
      }
    } else if (move===0 || move===1) {
      if (move===0) room.shell=SHELLS[pick(SHELLS.length)]; else room.cover=pick(3);
      const ground=layout(room.shell,room.cover); room.walls=ground.walls;
      for (const w of room.waves) w.altPads=ground.pads;
    } else if (move===2 && spawn) {
      const equal=kinds.filter(kind => ENEMIES[kind].cost===ENEMIES[spawn.kind].cost); spawn.kind=equal[pick(equal.length)]; sanitize(spawn);
    } else if (move===3 && spawn) {
      const ground=layout(room.shell,room.cover),pad=ground.pads[pick(ground.pads.length)]; spawn.x=pad.x; spawn.y=pad.y;
    } else if (move===4 && spawn) {
      const cost=spawnCost(spawn),affix=spawn.affix ? null : AFFIX_IDS[pick(AFFIX_IDS.length)];
      const equal=kinds.filter(kind => ENEMIES[kind].cost+(affix ? 1 : 0)===cost);
      if (equal.length) { spawn.kind=equal[pick(equal.length)]; spawn.affix=affix; sanitize(spawn); }
    } else if (move===5 && spawn) {
      const target=room.waves[pick(room.waves.length)];
      if (target!==wave) { wave.spawns.splice(spawnIndex,1); target.spawns.push(spawn); }
    } else if (move===6 && spawn && mutable.length>1) {
      const otherSlot=mutable[pick(mutable.length)];
      if (otherSlot!==slot) {
        const other=cloneRoom(current.rooms[otherSlot]),equal=other.waves.flatMap(w => w.spawns).filter(s => spawnCost(s)===spawnCost(spawn));
        if (equal.length) {
          const otherSpawn=equal[pick(equal.length)],[kind,affix]=[spawn.kind,spawn.affix];
          spawn.kind=otherSpawn.kind; spawn.affix=otherSpawn.affix; otherSpawn.kind=kind; otherSpawn.affix=affix; sanitize(spawn); sanitize(otherSpawn);
          trial.rooms[otherSlot]=stampRoom(other,req);
        }
      }
    } else if (move===7) {
      const reinforcement=room.waves[1+pick(room.waves.length-1)]; reinforcement.at=6+pick(17)*0.5;
      reinforcement.trigger=rng()<0.8 ? 'time' : 'cleared';
    } else if (move===9) {
      const kind=kinds[pick(kinds.length)],target=room.waves[1+pick(room.waves.length-1)];
      const ground=layout(room.shell,room.cover),pad=ground.pads[pick(ground.pads.length)];
      if (target.spawns.length<9) { target.spawns.push({...pad,kind,affix:null}); room.budget+=ENEMIES[kind].cost; }
    } else if (move===10 && wave.spawns.length>1) {
      wave.spawns.splice(spawnIndex,1); room.budget-=spawnCost(spawn);
    }
    room=stampRoom(room,req); trial.rooms[slot]=room;
    return trial;
  };
  // Hard cap instead of the live counter-share penalty; B's own seed share is always allowed.
  const caps=initial.rooms.map(room => Math.max(SETTINGS.experiment.counterCap,counterShare(room))+1e-9);
  // v2 spends flexibly, within bounds around the slot's budget.
  const overspent=(room:RoomPlan,i:number) => {
    if (liveStrip(req) && fightDepth(req,i as 0|1|2)<=2) return room.budget<4 || room.budget>6;
    if (liveStrip(req) && fightDepth(req,i as 0|1|2)===3) return room.budget<6 || room.budget>7;
    const budget=budgetFor(req,i as 0|1|2),spend=STRIP_SETTINGS.spend;
    const low=liveStrip(req) ? spend.low : STRIP_SETTINGS.director.legacy.spendLow;
    return room.budget<Math.ceil(low*budget) || room.budget>Math.min(40,Math.floor(spend.high*budget));
  };
  const openingInvalid=(room:RoomPlan,index:number) => {
    const fight=fightDepth(req,index as 0|1|2);
    if (!liveStrip(req) || fight>2) return false;
    const spawns=allSpawns(room),specialists=spawns.filter(spawn=>spawn.kind==='warden' || spawn.kind==='harrier');
    return spawns.length<3 || spawns.length>4 || specialists.length!==1 || spawns.some(spawn=>spawn.affix || (spawn.kind!=='mudskipper' && spawn!==specialists[0])) || !hasOpening(room,req.build.weapon);
  };
  const repeatedTutorial=(candidate:Stretch) => {
    if (!liveStrip(req)) return false;
    const first=candidate.rooms.find((_room,index)=>fightDepth(req,index as 0|1|2)===1);
    if (!first) return false;
    const specialist=allSpawns(first).find(spawn=>spawn.kind==='warden' || spawn.kind==='harrier')?.kind;
    return candidate.rooms.some((room,index)=>fightDepth(req,index as 0|1|2)===2 && allSpawns(room).some(spawn=>spawn.kind===specialist));
  };
  const evaluate=(candidate:Stretch) => (integrated(req)&&candidate.rooms.some((r,i)=>{
    if(req.frozen[i])return r!==initial.rooms[i];
    const list=allSpawns(r).filter(s=>isHunter(s.affix));
    return list.length>1||list.some(s=>!eligible(i).includes(s.affix as Affix));
  })) || repeatedTutorial(candidate) || candidate.rooms.some((room,i) => !req.frozen[i] &&
    (openingInvalid(room,i) || (repaired.includes(i) && (room.budget!==initial.rooms[i].budget || (counters.length>0 && counterShare(room)===0))) ||
      (req.experiment && counterShare(room)>caps[i]) || (req.difficulty===2 && !repaired.includes(i) && overspent(room,i))))
    ? null : stretchEnergy(candidate,req,counters);
  return {key,counters,initial,fallback,mutable,evaluate,propose};
}
export function planStretch(req:PlanRequest):StretchPlan {
  if(req.rulesOnly && integrated(req))return planRules(req);
  const {key,counters,initial,fallback,mutable,evaluate,propose}=stretchProblem(req);
  if (!mutable.length) return finish(req,key,initial,counters,fallback);
  const result=hillClimb(initial,evaluate,propose,planningSeed(req,key),SETTINGS.proposals);
  const best=result.best;
  const plan={key,depth:req.depth,revision:req.revision,rooms:best.rooms,offers:best.offers,energy:result.energy,
    proposals:result.proposals,legalProposals:result.legalProposals,fallback,uphill:result.meanUphill};
  return req.experiment ? markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan));
}
export function planBestOfRandomWalk(req:PlanRequest):StretchPlan {
  const {key,counters,initial,fallback,mutable,evaluate,propose}=stretchProblem(req);
  if (!mutable.length) return finish(req,key,initial,counters,fallback);
  // Study 05: random walk through legal proposals, retaining the best visited plan.
  const rng=makeRng(planningSeed(req,key),'proposals');
  let parent=initial,best=initial,energy=evaluate(initial)!,legalProposals=0;
  for(let i=0;i<SETTINGS.proposals;i++) {
    const trial=propose(parent,rng,i),score=evaluate(trial);
    if(score===null||!Number.isFinite(score)) continue;
    parent=trial;
    legalProposals++;
    if(score<=energy) { best=trial; energy=score; }
  }
  const plan={key,depth:req.depth,revision:req.revision,rooms:best.rooms,offers:best.offers,energy,
    proposals:SETTINGS.proposals,legalProposals,fallback,uphill:0};
  return req.experiment ? markExperimentPlan(plan) : addLiveKinds(req,addHunters(req,plan));
}
/** Catalog director: profile band picks pressure; shells are the first legal in a seeded order. */
export const planPerformance:Planner = req => {
  const key=requestKey(req),{profile}=req,target=targetFor(req,1);
  const band=profile.rooms===0 ? 'medium' : profile.lossFraction>SETTINGS.performance.lossHigh*target || profile.clearTime>SETTINGS.performance.slowClear ? 'easy' :
    profile.lossFraction<SETTINGS.performance.lossLow*target && profile.clearTime<SETTINGS.performance.fastClear ? 'hard' : 'medium';
  const make=(slot:0|1|2,low:boolean,budget=budgetFor(req,slot)):RoomPlan => {
    const rng=makeRng(req.seed,`catalog-${req.depth}-${slot}`),start=Math.floor(rng()*SHELLS.length);
    const pressure=low || band==='easy' || (band==='medium' && rng()<0.5);
    // Default pad order: weapon compatibility comes only from legalRoom.
    const neutral:PlanRequest={...req,build:{...req.build,weapon:'echo'}};
    for (let step=0;step<SHELLS.length;step++) {
      const room=seedRoom(neutral,slot,[],pressure,SHELLS[(start+step)%SHELLS.length],budget);
      // seedRoom flags low pressure as fallback; only the seedStretch retry counts as one.
      if (legalRoom(room,req.build)) return {...room,fallback:low};
    }
    return {...seedRoom(neutral,slot,[],pressure,SHELLS[start],budget),fallback:low};
  };
  const {initial,fallback}=seedStretch(req,make,[]);
  return finish(req,key,initial,[],fallback);
};
export const DIRECTORS:Record<'A'|'B'|'C',Planner>={A:planPerformance,B:planRules,C:planStretch};
