import { ENEMIES, AFFIXES, PERKS, ITEMS, WEAPONS } from './content.ts';
import type { Weapon, Perk, Kind, Affix, Build, Reward, Tactic, Tool } from './content.ts';
import type { Profile } from './profile.ts';
import { roomBudget, lossTarget, scaleFor, SETTINGS, STRIP_SETTINGS } from './difficulty.ts';
export type { Weapon, Perk, Kind } from './content.ts';

export interface Spawn extends Point { kind:Kind; affix:Affix|null }
export interface Wave { trigger:'entry'|'cleared'|'time'; at:number; spawns:Spawn[]; altPads:Point[] }
export interface RoomPlan { shell:Shell; cover:number; walls:Rect[]; waves:Wave[]; budget:number; target:number;
  opportunity:string; counters:Tactic[]; predictedLoss:number; score:number; fallback:boolean; features?:number[] }
export interface PlanRequest { seed:number; runId:number; revision:number; depth:number; build:Build; profile:Profile;
  frozen:(RoomPlan|null)[]; adaptiveBudget:boolean; budgetBias:number;
  /** Set only when true: requestKey hashes the request, so a false value would reseed live plans. */
  experiment?:boolean; skillAware?:boolean; difficulty?:2;
  /** Gated shrine requests include offer utility in the search objective. */
  searchOffers?:true }
export interface StretchPlan { key:string; depth:number; revision:number; rooms:[RoomPlan,RoomPlan,RoomPlan];
  offers:[Reward,Reward,Reward]; energy:number; proposals:number; legalProposals:number; fallback:boolean; uphill?:number }
export type Planner = (req:PlanRequest) => StretchPlan;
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
const SHELLS:Shell[] = ['elbow','court','market','cistern','belfryStair'];
const KINDS = Object.keys(ENEMIES) as Kind[];
const AFFIX_IDS = Object.keys(AFFIXES) as Affix[];
const TACTICS:Tactic[] = ['close','far','cover','bank','dodge','strafe','burst','sustain','static','item'];
// profile.ts imports geometry.ts, whose constants depend on this module. Keep
// this pure contract formula local to avoid a runtime initialization cycle.
const weightCache=new WeakMap<Profile,{build:Build;weights:Record<Tactic,number>}>();
function weightsFor(profile:Profile,build:Build):Record<Tactic,number> {
  const cached=weightCache.get(profile);
  if (cached?.build===build) return cached.weights;
  const observed:Record<Tactic,number|null> = {
    close:profile.range.close,far:profile.range.far,cover:profile.coverShare,bank:profile.bankShare,
    dodge:Math.min(1,profile.dodgesPerMin/20),strafe:Math.abs(profile.strafeCW),
    burst:Math.max(0,1-2*profile.fireShare),sustain:Math.max(0,2*profile.fireShare-1),
    static:profile.stillFiring,item:Math.min(1,Object.values(profile.itemUses).reduce((sum,value) => sum+value,0)),
  };
  const weights=Object.fromEntries(TACTICS.map(tactic => {
    const prior=WEAPONS[build.weapon].prior[tactic] ?? 0,value=observed[tactic];
    return [tactic,value===null ? prior : clamp((2*prior+profile.rooms*value)/(2+profile.rooms))];
  })) as Record<Tactic,number>;
  weightCache.set(profile,{build,weights});
  return weights;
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
const spawnCost = (spawn:Spawn) => ENEMIES[spawn.kind].cost+(spawn.affix ? 1 : 0);
const tags = (spawn:Spawn):Tactic[] => spawn.affix ? [...ENEMIES[spawn.kind].counters,...AFFIXES[spawn.affix].counters] : ENEMIES[spawn.kind].counters;
// A plain loop: flatMap dominated the annealing profile.
function allSpawns(room:RoomPlan):Spawn[] {
  const out:Spawn[]=[];
  for (const wave of room.waves) for (const spawn of wave.spawns) out.push(spawn);
  return out;
}
export const countered = (spawn:Spawn,counters:Tactic[]) => tags(spawn).some(tactic => counters.includes(tactic));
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
export function legalRoom(room:RoomPlan,build:Build):boolean {
  if (!Number.isInteger(room.budget) || room.budget<1 || room.budget>40 || room.waves.length<2 || room.waves.length>3 ||
      room.waves[0].trigger!=='entry' || room.waves[0].at!==0) return false;
  const ground=layoutFor(room.walls), spawns=allSpawns(room), kit=tools(build);
  if (!ground.reaches(EXIT) || spawns.reduce((sum,spawn) => sum+spawnCost(spawn),0)!==room.budget ||
      room.waves[0].spawns.reduce((sum,spawn) => sum+spawnCost(spawn),0)>0.55*room.budget ||
      spawns.reduce((sum,spawn) => sum+(countered(spawn,room.counters) ? spawnCost(spawn) : 0),0)>0.6*room.budget+1e-9) return false;
  const opening=hasOpening(room,build.weapon);
  return room.waves.every((wave,waveIndex) =>
    (waveIndex===0 || (wave.trigger!=='entry' && wave.at>=6 && wave.at<=14)) && wave.spawns.length>0 && wave.spawns.length<=9 &&
    wave.spawns.every((spawn,index) => Number.isFinite(spawn.x) && Number.isFinite(spawn.y) &&
      ground.reaches(spawn) && clear(spawn,ENEMIES[spawn.kind].radius,room.walls) && distance(spawn,ENTRY)>=142 &&
      wave.spawns.slice(0,index).every(other => distance(spawn,other)>=48) &&
      (!countered(spawn,room.counters) || ((ENEMIES[spawn.kind].weakTo.some(tool => kit.includes(tool)) || opening) &&
        (!spawn.affix || AFFIXES[spawn.affix].weakTo.some(tool => kit.includes(tool)) || opening)))) &&
    wave.altPads.length>=4 && (wave.altPads===ground.pads || wave.altPads.every(pad => ground.reaches(pad) && clear(pad,17,room.walls) && distance(pad,ENTRY)>=142)));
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
  return clamp(base*req.profile.skill);
}

/** Stable across property insertion order, including profile and build maps. */
export function requestKey(req:PlanRequest):string {
  function canonical(value:unknown):unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (value!==null && typeof value==='object') {
      const object=value as Record<string,unknown>;
      return Object.fromEntries(Object.keys(object).sort().map(key => [key,canonical(object[key])]));
    }
    return value;
  }
  let hash=2166136261;
  for (const char of JSON.stringify(canonical(req))) hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
}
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

export function relevantTactics(req:PlanRequest):Tactic[] {
  const weights=weightsFor(req.profile,req.build);
  return [...TACTICS].sort((a,b) => weights[b]-weights[a]).slice(0,2).filter(tactic => weights[tactic]>0.05);
}
export function budgetFor(req:PlanRequest,slot:0|1|2):number {
  const bias=req.adaptiveBudget ? Math.max(-3,Math.min(12,Math.trunc(req.budgetBias))) : 0;
  // skillAware gives a rules director the correction that predictLoss gives annealing.
  const base=req.skillAware ? Math.round(roomBudget(req.depth,slot)/req.profile.skill) : roomBudget(req.depth,slot);
  return clamp(base+bias+(req.build.perks.lanternHeart ?? 0),1,40);
}
const PREFERRED:Record<Weapon,Shell> = {echo:'elbow',reed:'court',fan:'market',lance:'cistern',mortar:'cistern',chakram:'belfryStair'};
const COUNTER_KINDS:Partial<Record<Tactic,Kind[]>> = {
  close:['netWeaver','caster'],far:['lamprey','diver'],cover:['siltMortar'],bank:['mirrorCrab','warden'],
  dodge:['netWeaver'],strafe:['mudskipper'],burst:['caster','acolyte','swarmling'],sustain:['warden','lamprey','diver'],static:['siltMortar','lamprey','swarmling'],
};
/** Exact-cost catalog construction also works at the 40-point cap. */
function squad(budget:number,counters:Tactic[],favored:Tactic|undefined,lowPressure:boolean):Kind[] {
  const mandatory=Math.min(2,Math.floor(0.55*budget));
  const taggedMud=ENEMIES.mudskipper.counters.some(t => counters.includes(t));
  const cap=Math.floor(0.6*budget)-(taggedMud ? mandatory : 0), width=cap+1,total=budget-mandatory;
  const scores=new Float64Array((total+1)*width).fill(Infinity),from=new Int32Array(scores.length).fill(-1);
  const chosen:Kind[]=Array.from({length:mandatory},() => 'mudskipper');
  scores[0]=0;
  for (let spent=0;spent<total;spent++) for (let count=0;count<=cap;count++) {
    const previous=spent*width+count;
    if (!Number.isFinite(scores[previous])) continue;
    for (let index=0;index<KINDS.length;index++) {
      const kind=KINDS[index],cost=ENEMIES[kind].cost,next=spent+cost;
      const counter=ENEMIES[kind].counters.some(t => counters.includes(t)),tagged=count+(counter ? cost : 0);
      if (next>total || tagged>cap) continue;
      // Favor one specific observed habit and paid supporting roles. A modest
      // per-body cost prevents cost-one padding at deep budgets.
      const preferred=(favored && COUNTER_KINDS[favored]?.includes(kind)) ? 0.8 : 0;
      const pressure=ENEMIES[kind].damage/30+(kind==='netWeaver' || kind==='acolyte' ? 0.3 : 0);
      const score=scores[previous]+1.1+cost*(lowPressure ? pressure*0.1 : -preferred-pressure*0.05)+(counter ? 0.02 : 0);
      const target=next*width+tagged;
      if (score<scores[target]) { scores[target]=score; from[target]=index; }
    }
  }
  let remaining=total,counter=0;
  for (let tagged=1;tagged<=cap;tagged++) if (scores[total*width+tagged]<scores[total*width+counter]) counter=tagged;
  while (remaining>0) {
    const kind=KINDS[from[remaining*width+counter]];
    if (!kind) throw new Error('No exact-cost fallback for budget '+budget);
    chosen.push(kind); remaining-=ENEMIES[kind].cost;
    if (ENEMIES[kind].counters.some(t => counters.includes(t))) counter-=ENEMIES[kind].cost;
  }
  return chosen;
}
function seedRoom(req:PlanRequest,slot:0|1|2,counters:Tactic[],fallback=false,shell:Shell=PREFERRED[req.build.weapon],budget=budgetFor(req,slot)):RoomPlan {
  const cover=1,ground=layout(shell,cover);
  const kinds=squad(budget,counters,counters[slot%counters.length],fallback);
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
    waves[index].spawns.push({...pad,kind,affix:null}); waveCost[index]+=cost;
  }
  const room:RoomPlan={shell,cover,walls:ground.walls,waves,budget,target:lossTarget(req.depth,slot),
    opportunity:OPENINGS[req.build.weapon],counters:[...counters],predictedLoss:0,score:0,fallback};
  return room;
}
function rewardPool(build:Build):Reward[] {
  return [
    ...(Object.keys(PERKS) as Perk[]).filter(perk => (build.perks[perk] ?? 0)<PERKS[perk].maxStacks).map(perk => ({type:'perk' as const,perk})),
    ...(Object.keys(ITEMS) as (keyof typeof ITEMS)[]).filter(item => item!==build.item).map(item => ({type:'item' as const,item})),{type:'heart'},
  ];
}
const rewardKey=(reward:Reward) => reward.type==='perk' ? reward.perk : reward.type==='item' ? reward.item : 'heart';
function dominantWeakTo(room:RoomPlan,req:PlanRequest):Tool[] {
  const weights=weightsFor(req.profile,req.build);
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
    if (offer.type==='heart') return sum+clamp(req.profile.lossFraction/lossTarget(req.depth,1));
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
export function stretchEnergy(stretch:Stretch,req:PlanRequest,counters:Tactic[]):number|null {
  for (let index=0;index<3;index++) {
    const room=stretch.rooms[index];
    if (req.frozen[index]) continue;
    if (!isLegal(room,req.build)) return null;
    const spawns=allSpawns(room);
    if (spawns.filter(spawn => spawn.affix!==null).length>Math.floor(spawns.length*scaleFor(req.depth).affixShare)) return null;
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
  const weights=weightsFor(req.profile,req.build),top=Math.max(0,...counters.map(tactic => weights[tactic]));
  const habitCoverage=top ? stretch.rooms.reduce((sum,room) => sum+Math.min(1,allSpawns(room).reduce((cost,spawn) =>
    cost+spawnCost(spawn)*Math.max(0,...tags(spawn).filter(tactic => counters.includes(tactic)).map(tactic => weights[tactic])),0)/(0.5*room.budget*top)),0)/3 : 1;
  const share=stretch.rooms.reduce((sum,room) => sum+counterShare(room),0)/3;
  const offers=req.searchOffers ? STRIP_SETTINGS.offers.weight*(1-offerUtility(stretch,req)) : 0;
  return documented+w.counterShare*Math.max(0,share-0.6)/0.4+w.habit*(1-habitCoverage)+offers;
}
function cloneRoom(room:RoomPlan):RoomPlan {
  return {...room,waves:room.waves.map(wave => ({...wave,spawns:wave.spawns.map(spawn => ({...spawn}))}))};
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
  return {initial,fallback,repaired};
}
export function finish(req:PlanRequest,key:string,stretch:Stretch,counters:Tactic[],fallback:boolean):StretchPlan {
  return {key,depth:req.depth,revision:req.revision,...stretch,energy:stretchEnergy(stretch,req,counters) ?? 0,proposals:0,legalProposals:0,fallback};
}
export const planRules:Planner = req => {
  // Heuristic baseline from the same lookup tables as planStretch: roomBudget/budgetFor, PREFERRED, COUNTER_KINDS, squad.
  const key=requestKey(req),counters=relevantTactics(req);
  const {initial,fallback}=seedStretch(req,(slot,low,budget) => seedRoom(req,slot,counters,low,undefined,budget),counters);
  return finish(req,key,initial,counters,fallback);
};
export interface StretchProblem { key:string; counters:Tactic[]; initial:Stretch; fallback:boolean; mutable:number[];
  evaluate:(s:Stretch)=>number|null; propose:(s:Stretch,rng:()=>number,i:number)=>Stretch }
export function stretchProblem(req:PlanRequest):StretchProblem {
  const key=requestKey(req),counters=relevantTactics(req),mutable=[0,1,2].filter(index => !req.frozen[index]);
  const {initial,fallback,repaired}=seedStretch(req,(slot,low,budget) => seedRoom(req,slot,counters,low,undefined,budget),counters);
  const pool=rewardPool(req.build);
  const propose=(current:Stretch,rng:()=>number):Stretch => {
    const pick=(count:number) => Math.floor(rng()*count),move=pick(req.difficulty===2 ? 11 : 9),slot=mutable[pick(mutable.length)];
    const trial:Stretch={rooms:[...current.rooms],offers:[...current.offers]};
    if (move===8) { trial.offers[pick(3)]=pool[pick(pool.length)]; return trial; }
    let room=cloneRoom(current.rooms[slot]); trial.rooms[slot]=room;
    const waveIndex=pick(room.waves.length),wave=room.waves[waveIndex],spawnIndex=pick(wave.spawns.length),spawn=wave.spawns[spawnIndex];
    if (move===0 || move===1) {
      if (move===0) room.shell=SHELLS[pick(SHELLS.length)]; else room.cover=pick(3);
      const ground=layout(room.shell,room.cover); room.walls=ground.walls;
      for (const w of room.waves) w.altPads=ground.pads;
    } else if (move===2 && spawn) {
      const equal=KINDS.filter(kind => ENEMIES[kind].cost===ENEMIES[spawn.kind].cost); spawn.kind=equal[pick(equal.length)];
    } else if (move===3 && spawn) {
      const ground=layout(room.shell,room.cover),pad=ground.pads[pick(ground.pads.length)]; spawn.x=pad.x; spawn.y=pad.y;
    } else if (move===4 && spawn) {
      const cost=spawnCost(spawn),affix=spawn.affix ? null : AFFIX_IDS[pick(AFFIX_IDS.length)];
      const equal=KINDS.filter(kind => ENEMIES[kind].cost+(affix ? 1 : 0)===cost);
      if (equal.length) { spawn.kind=equal[pick(equal.length)]; spawn.affix=affix; }
    } else if (move===5 && spawn) {
      const target=room.waves[pick(room.waves.length)];
      if (target!==wave) { wave.spawns.splice(spawnIndex,1); target.spawns.push(spawn); }
    } else if (move===6 && spawn && mutable.length>1) {
      const otherSlot=mutable[pick(mutable.length)];
      if (otherSlot!==slot) {
        const other=cloneRoom(current.rooms[otherSlot]),equal=other.waves.flatMap(w => w.spawns).filter(s => spawnCost(s)===spawnCost(spawn));
        if (equal.length) {
          const otherSpawn=equal[pick(equal.length)],[kind,affix]=[spawn.kind,spawn.affix];
          spawn.kind=otherSpawn.kind; spawn.affix=otherSpawn.affix; otherSpawn.kind=kind; otherSpawn.affix=affix;
          trial.rooms[otherSlot]=stampRoom(other,req);
        }
      }
    } else if (move===7) {
      const reinforcement=room.waves[1+pick(room.waves.length-1)]; reinforcement.at=6+pick(17)*0.5;
      reinforcement.trigger=rng()<0.8 ? 'time' : 'cleared';
    } else if (move===9) {
      const kind=KINDS[pick(KINDS.length)],target=room.waves[1+pick(room.waves.length-1)];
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
    const budget=budgetFor(req,i as 0|1|2),spend=STRIP_SETTINGS.spend;
    return room.budget<Math.ceil(spend.low*budget) || room.budget>Math.min(40,Math.floor(spend.high*budget));
  };
  const evaluate=(candidate:Stretch) => candidate.rooms.some((room,i) => !req.frozen[i] &&
    ((repaired.includes(i) && (room.budget!==initial.rooms[i].budget || (counters.length>0 && counterShare(room)===0))) ||
      (req.experiment && counterShare(room)>caps[i]) || (req.difficulty===2 && !repaired.includes(i) && overspent(room,i))))
    ? null : stretchEnergy(candidate,req,counters);
  return {key,counters,initial,fallback,mutable,evaluate,propose};
}
export function planStretch(req:PlanRequest):StretchPlan {
  const {key,counters,initial,fallback,mutable,evaluate,propose}=stretchProblem(req);
  if (!mutable.length) return finish(req,key,initial,counters,fallback);
  const mode=req.experiment ? SETTINGS.experiment : SETTINGS.live;
  const result=anneal(initial,evaluate,propose,parseInt(key,16),SETTINGS.proposals,mode.tStart,mode.tEnd);
  const best=result.best;
  return {key,depth:req.depth,revision:req.revision,rooms:best.rooms,offers:best.offers,energy:result.energy,
    proposals:result.proposals,legalProposals:result.legalProposals,fallback,uphill:result.meanUphill};
}
/** Catalog director: profile band picks pressure; shells are the first legal in a seeded order. */
export const planPerformance:Planner = req => {
  const key=requestKey(req),{profile}=req,target=lossTarget(req.depth,1);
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

