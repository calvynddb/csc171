import { ITEMS, NEW_ITEMS, NEW_PERKS, PERKS, WEAPONS } from './content.ts';
import type { Build, Item, Perk, Reward, Weapon } from './content.ts';
import { forgePathChoices, forgeRank, installForgePicks } from './forgePath.ts';
import { makeRng } from './planner.ts';
import { applyReward } from './simulation.ts';
import type { Game } from './simulation.ts';

export const PAIRED_REWARD_CONTENT='strip-49+btb-pair-director-17';
export const PAIRED_ORDINARY_LIMIT=8;
export const pairedLimit=(options?:PairedRewardOptions)=>options?.ordinaryLimit??6;
export const PAIRED_STARTERS=['echo','reed','fan','lance','mortar','chakram'] as const satisfies readonly Weapon[];

type RewardKind='shrine'|'forge';
type RewardStatus='chosen'|'resumed'|'matched'|'unmatched'|'incompatible'|'interrupted';
export interface PairedRewardChoice { milestone:string; offered:string[]; picks:string[] }
export interface PairedRewardOptions {
  ordinaryLimit?:8; // Absent in six-clear replays.
  /** Only reward identity crosses between arms. A present, empty mate still skips unmatched stops. */
  mate?:readonly PairedRewardChoice[];
  resume?:readonly PairedRewardChoice[];
}
interface Loadout { weapon:Weapon; maxHp:number; perks:Build['perks']; item:Build['item']; forgeRank:number; forgeVotes?:[number,number]; forgeBranch?:0|1 }
export interface PairedFightLoadout { chunk:number; tick:number; build:Loadout }
export interface PairedRewardEntry extends PairedRewardChoice {
  status:RewardStatus; openedTick:number; appliedTick?:number; continuedTick?:number; before:Loadout; after?:Loadout;
}
export interface PairedRewardLedger {
  version:1; entries:PairedRewardEntry[]; fights:PairedFightLoadout[]; notReached:string[];
  unmatchedFrom?:string;
}
export interface PairedRewardState {
  entries:PairedRewardEntry[]; fights:PairedFightLoadout[];
  ordinaryClears:number;
  current?:{kind:RewardKind; index:number; name?:string; shrine?:Reward[]};
}

const milestonePattern=/^(shrine|forge)-(0|[1-9][0-9]{0,3})$/;
const statuses:readonly RewardStatus[]=['chosen','resumed','matched','unmatched','incompatible','interrupted'];
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const isId=(id:unknown)=>typeof id==='string'&&(/^(stock-[0-2]-[0-3]|finish-[01]-(tune|force|speed))$/.test(id)||
  id==='heart'||Object.hasOwn(PERKS,id)||Object.hasOwn(ITEMS,id));
const isMilestone=(id:unknown):id is string=>typeof id==='string'&&milestonePattern.test(id);

function loadout(build:Build):Loadout {
  const path=build.forgePath;
  return {weapon:build.weapon,maxHp:build.maxHp,perks:{...build.perks},item:build.item,forgeRank:forgeRank(build),
    ...(path?{forgeVotes:[...path.votes],...(path.locked===undefined?{}:{forgeBranch:path.locked})}:{})};
}

const rewardId=(r:Reward):string=>r.type==='perk'?r.perk:r.type==='item'?r.item:'heart';
/** Same compatible perk/item pools as paired shrines, drawn at entry using only seed, milestone and build. */
export function pairedShrineOffers(seed:number,index:number,build:Build):Reward[] {
  const perks=(Object.keys(PERKS) as Perk[]).filter(id=>(build.perks[id]??0)<PERKS[id].maxStacks);
  const items=(Object.keys(ITEMS) as Item[]).filter(id=>id!==build.item);
  const draw=makeRng(seed,'paired-reward-v1-'+index);
  const pool:Reward[]=[...perks.filter(id=>!NEW_PERKS.includes(id)).map(perk=>({type:'perk' as const,perk})),
    ...items.filter(id=>!NEW_ITEMS.includes(id)).map(item=>({type:'item' as const,item})),{type:'heart'}];
  const live:Reward[]=[...perks.filter(id=>NEW_PERKS.includes(id)).map(perk=>({type:'perk' as const,perk})),
    ...items.filter(id=>NEW_ITEMS.includes(id)).map(item=>({type:'item' as const,item}))];
  const take=(from:Reward[])=>from.splice(Math.floor(draw()*from.length),1);
  return [...take(pool),...take(pool),...take(live.length?live:pool)];
}

export function enterPairedReward(state:PairedRewardState,options:PairedRewardOptions,game:Game,index:number,kind:RewardKind):void {
  const build=game.player.build!;
  const milestone=kind+'-'+index;
  if(state.entries.some(entry=>entry.milestone===milestone)) return;
  const shrine=kind==='shrine'?pairedShrineOffers(game.seed,index,build):undefined;
  const offered=shrine?shrine.map(rewardId):forgePathChoices(build.weapon,build).map(fitting=>fitting.id);
  state.current={kind,index,shrine};
  state.entries.push({milestone,offered,picks:[],status:'interrupted',openedTick:game.tick,before:loadout(build)});
  const expected=(options.mate??options.resume)?.find(choice=>choice.milestone===milestone);
  if(expected) {
    const sameOffer=expected.offered.length===offered.length&&offered.every(id=>expected.offered.includes(id));
    if(!sameOffer||!resolvePairedReward(state,game,expected.picks,options.mate?'matched':'resumed'))
      resolvePairedReward(state,game,[],'incompatible');
  } else if(options.mate) resolvePairedReward(state,game,[],'unmatched');
}

export function resolvePairedReward(state:PairedRewardState,game:Game,picks:readonly string[],status:RewardStatus='chosen'):boolean {
  const current=state.current, entry=state.entries.at(-1), build=game.player.build!;
  if(!current||!entry||entry.appliedTick!==undefined||new Set(picks).size!==picks.length||picks.some(id=>!entry.offered.includes(id)))return false;
  let name:string|null|undefined;
  if(!picks.length)name='Reward skipped';
  else if(current.kind==='forge'&&picks.length===2)name=installForgePicks(build.weapon,build,[picks[0],picks[1]]);
  else if(current.shrine&&picks.length===1)name=applyReward(game,current.shrine.find(reward=>rewardId(reward)===picks[0])!);
  if(!name)return false;
  current.name=name;
  Object.assign(entry,{picks:[...picks],status,appliedTick:game.tick,after:loadout(build)});
  return true;
}

export function continuePairedReward(state:PairedRewardState,game:Game):void {
  const entry=state.entries.at(-1);
  if(!state.current||!entry||entry.appliedTick===undefined)return;
  entry.continuedTick=game.tick;
  delete state.current;
}

export function recordPairedFight(state:PairedRewardState,game:Game,chunk:number):void {
  state.fights.push({chunk,tick:game.tick,build:loadout(game.player.build!)});
}

export function pairedRewardChoices(entries:readonly PairedRewardEntry[]):PairedRewardChoice[] {
  return entries.filter(({status})=>status==='chosen'||status==='resumed')
    .map(({milestone,offered,picks})=>({milestone,offered:[...offered],picks:[...picks]}));
}

export function pairedRewardLedger(state:PairedRewardState,options:PairedRewardOptions):PairedRewardLedger {
  const notReached=(options.mate??options.resume??[]).filter(choice=>!state.entries.some(entry=>entry.milestone===choice.milestone))
    .map(choice=>choice.milestone);
  const unmatchedFrom=state.entries.find(({status})=>status==='unmatched'||status==='incompatible'||status==='interrupted')?.milestone??notReached[0];
  return {version:1,entries:state.entries,fights:state.fights,notReached,...(unmatchedFrom?{unmatchedFrom}:{})};
}

/** Check and project saved IDs. The arm template deliberately carries no ticks, loadouts or combat data. */
export function readPairedRewardChoices(value:unknown):PairedRewardChoice[] {
  if(!Array.isArray(value)||value.length>32)throw new Error('Invalid reward choices.');
  const seen=new Set<string>();
  return value.map(v=>{
    if(!object(v))throw new Error('Invalid reward choice.');
    const {milestone,offered,picks}=v;
    if(!isMilestone(milestone)||seen.has(milestone)||!Array.isArray(offered)||offered.length>6||
      !offered.every(isId)||new Set(offered).size!==offered.length||!Array.isArray(picks)||
      ![0,milestone.startsWith('forge-')?2:1].includes(picks.length)||new Set(picks).size!==picks.length||
      picks.some(id=>!offered.includes(id)))throw new Error('Invalid reward choice.');
    seen.add(milestone);
    return {milestone,offered:[...offered],picks:[...picks]};
  });
}

function readLoadout(value:unknown):Loadout {
  if(!object(value)||typeof value.weapon!=='string'||!Object.hasOwn(WEAPONS,value.weapon)||!integer(value.maxHp)||
    !(value.item===null||typeof value.item==='string'&&Object.hasOwn(ITEMS,value.item))||!object(value.perks)||
    !integer(value.forgeRank)||value.forgeRank>4)throw new Error('Invalid reward loadout.');
  const perks:Build['perks']={};
  for(const [key,n] of Object.entries(value.perks)){
    if(!Object.hasOwn(PERKS,key)||!integer(n)||n>PERKS[key as Perk].maxStacks)throw new Error('Invalid reward perk.');
    perks[key as Perk]=n;
  }
  const votes=value.forgeVotes;
  if(votes!==undefined&&(!Array.isArray(votes)||votes.length!==2||!votes.every(integer)))throw new Error('Invalid Forge votes.');
  const branch=value.forgeBranch;
  if(branch!==undefined&&branch!==0&&branch!==1)throw new Error('Invalid Forge branch.');
  return {weapon:value.weapon as Weapon,maxHp:value.maxHp,item:value.item as Item|null,perks,forgeRank:value.forgeRank,
    ...(votes?{forgeVotes:[votes[0],votes[1]]}:{}),...(branch===undefined?{}:{forgeBranch:branch})};
}

export function readPairedRewardLedger(value:unknown):PairedRewardLedger {
  if(!object(value)||value.version!==1||!Array.isArray(value.entries)||!Array.isArray(value.fights)||value.fights.length>PAIRED_ORDINARY_LIMIT||
    !Array.isArray(value.notReached)||value.notReached.length>32||!value.notReached.every(isMilestone)||
    (value.unmatchedFrom!==undefined&&!isMilestone(value.unmatchedFrom)))throw new Error('Invalid reward ledger.');
  const ids=readPairedRewardChoices(value.entries);
  const entries=value.entries.map((entry,index):PairedRewardEntry=>{
    if(!statuses.includes(entry.status)||!integer(entry.openedTick)||
      (entry.status==='interrupted'?entry.appliedTick!==undefined||entry.picks.length>0:entry.appliedTick!==entry.openedTick)||
      (entry.continuedTick!==undefined&&(!integer(entry.continuedTick)||entry.continuedTick!==entry.appliedTick)))throw new Error('Invalid reward timing.');
    return {...ids[index],status:entry.status,openedTick:entry.openedTick,before:readLoadout(entry.before),
      ...(entry.appliedTick===undefined?{}:{appliedTick:entry.appliedTick,after:readLoadout(entry.after)}),
      ...(entry.continuedTick===undefined?{}:{continuedTick:entry.continuedTick})};
  });
  const fights=value.fights.map((entry):PairedFightLoadout=>{
    if(!object(entry)||!integer(entry.chunk)||!integer(entry.tick))throw new Error('Invalid fight loadout.');
    return {chunk:entry.chunk,tick:entry.tick,build:readLoadout(entry.build)};
  });
  return {version:1,entries,fights,notReached:[...value.notReached],...(value.unmatchedFrom?{unmatchedFrom:value.unmatchedFrom}:{})};
}
