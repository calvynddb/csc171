import type { Weapon } from './content.ts';
export type RelicCategory='movement'|'combat'|'room'|'weapon';
const COLOR={movement:'#84dbc9',combat:'#f1ad84',room:'#becaf3',weapon:'#f4cb7f'} as const;
interface RelicDef { name:string;description:string;category:RelicCategory;palette:string }
const relic=(category:RelicCategory,name:string,description:string):RelicDef=>({name,description,category,palette:COLOR[category]});
export const RELICS={
  anchorStep:relic('movement','Anchor Step','Dodge to leave a chalk anchor. Your next dodge returns to it if the path is clear.'),
  falseFootfall:relic('movement','False Footfall','Turn sharply while sprinting to leave a decoy that can bait one enemy wind-up.'),
  wakeGate:relic('movement','Wake Gate','Sprint to lay a wake; cross it sideways to gain one short sidestep.'),
  lowDoor:relic('movement','Low Door','Take a shorter dodge. Passing through an ordinary enemy refunds part of its cooldown.'),
  lastMeasure:relic('combat','Last Measure','Dodge through a threatened spot to arm one stronger counterstrike.'),
  witnessMark:relic('combat','Witness Mark','Hit an enemy during its tell to mark it; your next hit during its attack can break its guard.'),
  borrowedShell:relic('combat','Borrowed Shell','The first frontal hit in a room cracks a shell that catches one hostile shot.'),
  debtLantern:relic('combat','Debt Lantern','Delay your first hit in a room. Defeat its source before the lamp goes dark or pay the damage.'),
  borrowedTrap:relic('room','Borrowed Trap','Interact near a cooling trap to turn its next cycle against enemies.'),
  sluiceChalk:relic('room','Sluice Chalk','Interact to mark nearby cover. An enemy projectile striking the mark spills a cross-current.'),
  locksmithChalk:relic('room','Locksmith’s Chalk','Interact to chalk an open lane. The first enemy to cross raises a temporary enemy-only seal behind them.'),
  floodSalvage:relic('room','Flood Salvage','When a fight ends, a salvage cache appears behind you toward the tide. Turn back for it or press on.'),
  undertone:relic('weapon','Undertone','Your first weapon hit on a fresh enemy sends a brief interrupting ripple to those nearby.'),
  sidelong:relic('weapon','Sidelong','Hit while strafing to shove ordinary enemies sideways.'),
  tailbeat:relic('weapon','Tailbeat','Land a weapon hit just after sprinting to recover part of your dodge sooner.'),
  returningFavors:relic('weapon','Returning Favors','Land a hit after a weapon catch or a deliberate recovery gap to gain a small ward.'),
  seamSpark:relic('weapon','Seam Spark','A banked weapon hit or a hit near stone throws a spark into a nearby enemy.'),
  heldNote:relic('weapon','Held Note','Stand still before a hit to plant a delayed damaging chime.'),
  undertowFuse:relic('weapon','Undertow Fuse','Hit shortly after a dodge to lay a temporary damaging tide strip.'),
  echoTally:relic('weapon','Echo Tally','Hit three different enemies to briefly mark enemies in the current room.'),
} as const;
export type RelicId=keyof typeof RELICS;

interface ForgeDef extends RelicDef {weapon:Weapon}
const forge=(weapon:Weapon,name:string,description:string,palette:string):ForgeDef=>({weapon,name,description,palette,category:'weapon'});
export const FORGE_FORMS={
  wallringer:forge('echo','Wallringer','The bell hangs on the first wall it hits. Attack again to ring it remotely.','#e8b777'),
  pendulum:forge('echo','Pendulum','Hold to sweep with the loaded bell. Release to throw it.','#e8b777'),
  tackline:forge('reed','Tackline','Pin two darts into walls to make a one-use enemy tripwire.','#a6d3a1'),
  runningReservoir:forge('reed','Running Reservoir','Sprint with the pipe lowered to store air. Fire to vent a burst.','#a6d3a1'),
  reefMaker:forge('fan','Reef Maker','Pellets that strike stone grow a short-lived enemy-shot screen.','#e7a88f'),
  splitJaw:forge('fan','Split Jaw','Fire two outward spreads with a gap straight ahead.','#e7a88f'),
  countertine:forge('lance','Countertine','Hold an aimed frontal brace. The first contact it catches trips a counter-thrust.','#b3d4fc'),
  harborVault:forge('lance','Harbor Vault','Charge a thrust into stone to pull yourself toward it. Open air gives no pull.','#b3d4fc'),
  bankKiln:forge('mortar','Bank Kiln','Roll a pot instead of lobbing it. It banks once, then breaks on impact.','#ebae8a'),
  coldKiln:forge('mortar','Cold Kiln','Lob an intact pot. Your next throw input cracks it remotely.','#ebae8a'),
  wallPin:forge('chakram','Wall Pin','The disk lodges in the first wall it hits. Click again to pull it back.','#9be5c8'),
  orbitHitch:forge('chakram','Orbit Hitch','Dodge as the same disk returns to send it into a final side sweep.','#9be5c8'),
} as const;
export type ForgeFormId=keyof typeof FORGE_FORMS;
export const FORGE_TUNES={
  longClapper:forge('echo','Long Clapper','Extends the bell’s reach, swing, or hanging ring.','#e8b777'),
  quickClapper:forge('echo','Quick Clapper','Shortens commitment and recovery; speeds the Pendulum swing.','#e8b777'),
  barbedPins:forge('reed','Barbed Pins','Strengthens Tackline’s stagger or adds stagger to the first vent dart.','#a6d3a1'),
  overpressure:forge('reed','Overpressure','Vents more darts or hastens the Tackline follow-up.','#a6d3a1'),
  saddleReef:forge('fan','Saddle Reef','A sturdier reef or a defensive Split Jaw volley.','#e7a88f'),
  wideBite:forge('fan','Wide Bite','Broader outward sweeps or a wider reef catch.','#e7a88f'),
  steelAnswer:forge('lance','Steel Answer','A wider guard and longer answer or a longer Vault thrust.','#b3d4fc'),
  dockline:forge('lance','Dockline','Improves your reach from the brace or Vault anchor.','#b3d4fc'),
  hardClay:forge('mortar','Hard Clay','The pot breaks with a heavier impact.','#ebae8a'),
  wideClay:forge('mortar','Wide Clay','The pot breaks over a wider area.','#ebae8a'),
  deepHook:forge('chakram','Deep Hook','The disk bends farther on the way out.','#9be5c8'),
  quickCatch:forge('chakram','Quick Catch','The physical catch is more forgiving.','#9be5c8'),
} as const;
export type ForgeTuneId=keyof typeof FORGE_TUNES;

type KeyWithId<T>={id:T}&ForgeDef;
function options<T extends string>(table:Record<T,ForgeDef>,weapon:Weapon):KeyWithId<T>[] {
  return (Object.keys(table) as T[]).filter(id=>table[id].weapon===weapon).map(id=>({id,...table[id]}));
}
export const forgeForms=(weapon:Weapon)=>options(FORGE_FORMS,weapon);
export const forgeTunes=(weapon:Weapon)=>options(FORGE_TUNES,weapon);
export const validForge=(weapon:Weapon,form:ForgeFormId|undefined,tune:ForgeTuneId|undefined):boolean=>
  !!form&&!!tune&&FORGE_FORMS[form]?.weapon===weapon&&FORGE_TUNES[tune]?.weapon===weapon;
export function offerRelics(seed:number,index:number,owned:readonly RelicId[]=[]):RelicId[] {
  const rival=owned.includes('anchorStep')?'lowDoor':owned.includes('lowDoor')?'anchorStep':undefined;
  const order=(Object.keys(RELICS) as RelicId[]).map((id,k)=>({id,key:Math.imul((seed^Math.imul(index+1,0x45d9f3b))+(k+1)*0x9e3779b9,0x85ebca6b)>>>0}))
    .sort((a,b)=>(a.key^(a.key>>>16))-(b.key^(b.key>>>16))).map(x=>x.id)
    .filter(id=>id!==rival&&!owned.includes(id));
  const preferred=order.find(id=>RELICS[id].category==='weapon');
  const universal=order.find(id=>RELICS[id].category!=='weapon');
  return [...new Set([universal,preferred,...order].filter((id):id is RelicId=>!!id))].slice(0,3);
}


// Below the Bell has a small, separate passive pool. Strip-30 keeps its original relic rules.
export const SIMPLE_RELICS={
  deepBreath:relic('combat','Deep Breath','Gain 20 maximum HP and restore 20 HP.'),
  mendingSalts:relic('combat','Mending Salts','Restore up to 35 HP now.'),
  hardCoat:relic('combat','Hard Coat','Take 10% less damage from enemy attacks.'),
  heavyStrike:relic('weapon','Heavy Strike','Deal 12% more damage.'),
  lightBoots:relic('movement','Light Boots','Walk and sprint 12% faster.'),
  quickStep:relic('movement','Quick Step','Dodge cooldown is 20% shorter.'),
  longStep:relic('movement','Long Step','Dodge 18% farther.'),
  quietRest:relic('combat','Quiet Rest','Restore up to 5 HP after clearing a fight.'),
} as const;
export type SimpleRelicId=keyof typeof SIMPLE_RELICS;
export const SIMPLE_RELIC_CAP=6;
const simpleIds=Object.keys(SIMPLE_RELICS) as SimpleRelicId[];

export function offerSimpleRelics(seed:number,index:number,owned:readonly (SimpleRelicId|RelicId)[]=[]):SimpleRelicId[] {
  const remaining=simpleIds.filter(id=>!owned.includes(id));
  if(simpleIds.length-remaining.length>=SIMPLE_RELIC_CAP)return [];
  let state=(seed^Math.imul(index+1,0x9e3779b9)^0x13ebe173)>>>0;
  for(let i=remaining.length-1;i>0;i--) {
    state=(state+0x9e3779b9)>>>0;
    let word=Math.imul(state^(state>>>16),0x85ebca6b);
    word=Math.imul(word^(word>>>13),0xc2b2ae35);
    const j=((word^(word>>>16))>>>0)%(i+1);
    [remaining[i],remaining[j]]=[remaining[j],remaining[i]];
  }
  return remaining.slice(0,3);
}
