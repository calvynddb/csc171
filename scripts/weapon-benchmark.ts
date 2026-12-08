// Compare live weapons in the same three rooms without director or mod variance.
// node scripts/weapon-benchmark.ts [echo,chakram|all] [--quick]
import { dodgy } from '../src/crawler/bots.ts';
import { RENEWED_WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { HEIGHT } from '../src/crawler/planner.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { DT } from '../src/crawler/simulation.ts';
import { createStrip, stepStrip } from '../src/crawler/strip.ts';

const weapons = Object.keys(RENEWED_WEAPONS) as Weapon[];
const choice = process.argv.slice(2).find(arg => arg !== '--quick') ?? 'echo,chakram';
const selected = choice === 'all' ? weapons : choice.split(',') as Weapon[];
if (selected.some(weapon => !weapons.includes(weapon))) throw new Error('Unknown weapon selection: '+choice);

const seeds = STRIP_SETTINGS.seeds.dev.slice(0,process.argv.includes('--quick') ? 1 : 4);
const rooms = ['open','cover','tall'] as const;
const bot = {...SETTINGS.bots.default,reach:120};
const mean = (values:number[]) => values.length ? (values.reduce((sum,value) => sum+value,0)/values.length).toFixed(1) : '—';

function fixture(room:typeof rooms[number],seed:number):RoomPlan {
  const shift = seed%2===0 ? 28 : -28;
  const tall = room==='tall';
  const plan:RoomPlan = {
    shell:'court', cover:1, walls:room==='open' ? [] : [{x:305,y:tall ? 405 : 252,w:95,h:37}],
    waves:[{trigger:'entry',at:0,spawns:[
      {kind:'mudskipper',x:320+shift,y:tall ? 347 : 211,affix:null},
      {kind:'lamprey',x:505+shift,y:tall ? 412 : 225,affix:null},
      {kind:'harrier',x:450+shift,y:tall ? 320 : 165,affix:null},
    ],altPads:[{x:142,y:tall ? 350 : 175},{x:665,y:tall ? 350 : 175}]}],
    budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false,
  };
  return tall ? {...plan,h:HEIGHT*1.5} : plan;
}

function runRoom(weapon:Weapon,room:typeof rooms[number],seed:number) {
  const plan=fixture(room,seed);
  const initial=[plan,{...plan,waves:[]},{...plan,waves:[]}].map((roomPlan,index)=>({index,key:'benchmark-'+index,plan:roomPlan}));
  const run=createStrip(seed,initial,{gated:true,tide:false,living:false,mods:false,memory:null,weapon});
  const game=run.game;
  let ticks=0,bankDamage=0,damageDealt=0,cooldownResets=0,projectilesHit=0,steady=0;
  const piercingMultihits = new Set<number>();
  for(;ticks<Math.ceil(35/DT) && game.status==='playing' && !run.windowsClosed;ticks++) {
    const before=game.player.shotCooldown;
    const stats=game.live;
    const lances=weapon==='lance' ? game.projectiles.filter(shot=>shot.owner==='player' && shot.motion==='pierce') : [];
    const hadReturningRing=weapon==='chakram' && game.projectiles.some(shot=>shot.owner==='player' &&
      shot.source==='chakram' && (shot.t ?? 0)+DT >= (shot.flight ?? Infinity));
    stepStrip(run,dodgy(game,bot));
    if(hadReturningRing && before>DT && game.player.shotCooldown===0) cooldownResets++;
    for(const shot of lances) if(shot.hitIds.length>1) piercingMultihits.add(shot.id);
    bankDamage=Math.max(bankDamage,stats.bouncedDamage);
    steady=Math.max(steady,stats.steadyTriggers ?? 0);
    projectilesHit=Math.max(projectilesHit,stats.hitShots.size+(stats.expiredHitShots ?? 0));
    damageDealt+=game.events.filter(event=>event.type==='hit').reduce((sum,event)=>sum+(event.amount ?? 0),0);
  }
  return {clear:run.windowsClosed>0,dead:game.status==='dead',seconds:ticks*DT,damage:game.grossDamage,
    shots:game.player.shots,damageDealt,bankDamage,cooldownResets,projectilesHit,multihits:piercingMultihits.size,
    steady,floodpot:run.windows.at(-1)?.combat?.floodpot ??
      {impactDamage:game.live.impactDamage ?? 0,lingeringDamage:game.live.poolDamage ?? 0,
        impactContacts:game.live.impactContacts ?? 0,insideArmingSeconds:(game.live.insideArmingTicks ?? 0)*DT}};
}

console.log('Fixed rooms, dev seeds '+seeds.join(', ')+', no mods or permanent upgrades. Time cap 35s.');
for(const weapon of selected) for(const room of rooms) {
  const rows=seeds.map(seed=>runRoom(weapon,room,seed));
  const clears=rows.filter(row=>row.clear);
  const [label,signature] = {
    echo:['rebound damage',mean(rows.map(row=>row.bankDamage))],
    reed:['steady shots',mean(rows.map(row=>row.steady))],
    fan:['pellets landed per shot',mean(rows.map(row=>row.projectilesHit/Math.max(1,row.shots)))],
    lance:['piercing multihits',mean(rows.map(row=>row.multihits))],
    mortar:['impact / pool damage, contacts/throw, close seconds',[mean(rows.map(row=>row.floodpot.impactDamage)),
      mean(rows.map(row=>row.floodpot.lingeringDamage)),mean(rows.map(row=>row.floodpot.impactContacts/Math.max(1,row.shots))),
      mean(rows.map(row=>row.floodpot.insideArmingSeconds))].join(' / ')],
    chakram:['catch cooldown resets',mean(rows.map(row=>row.cooldownResets))],
  }[weapon];
  console.log(RENEWED_WEAPONS[weapon].name+' / '+room+': '+clears.length+'/'+rows.length+' clear, '+rows.filter(row=>row.dead).length+
    ' dead, clear '+mean(clears.map(row=>row.seconds))+'s, damage taken '+mean(rows.map(row=>row.damage))+
    ', shots '+mean(rows.map(row=>row.shots))+', damage dealt '+mean(rows.map(row=>row.damageDealt))+', '+label+' '+signature);
}

function floodpotThrow(group:'grouped'|'spaced'|'mixed',upgraded:boolean) {
  const seed=seeds[0], plan=fixture('open',seed);
  const run=createStrip(seed,[{index:0,key:'floodpot-'+group,plan}],
    {gated:true,tide:false,living:false,mods:false,memory:null,weapon:'mortar'});
  const {game}=run;
  Object.assign(game.player,{x:400,y:350});
  if(upgraded) game.player.build!.mods=['hardKiln'];
  const positions={
    grouped:[{x:375,y:170},{x:400,y:157},{x:425,y:170}],
    spaced:[{x:290,y:170},{x:400,y:157},{x:510,y:170}],
    mixed:[{x:375,y:170},{x:400,y:157},{x:510,y:170}],
  }[group];
  for(const [index,enemy] of game.enemies.entries()) {
    delete enemy.entry;
    Object.assign(enemy,positions[index],{hp:1000,maxHp:1000,stun:4});
  }
  stepStrip(run,{fire:true,aimX:400,aimY:170});
  for(let tick=0;tick<Math.ceil(3/DT);tick++) stepStrip(run,{});
  return [game.live.impactContacts??0,game.live.impactDamage??0,(game.live.poolDamage??0).toFixed(1)].join(' / ');
}

if(selected.includes('mortar')) {
  console.log('Clay Floodpot single throw against stationary targets. Contacts / impact damage / pool damage.');
  for(const group of ['grouped','spaced','mixed'] as const) {
    console.log(group+': base '+floodpotThrow(group,false)+', Hard Kiln '+floodpotThrow(group,true));
  }
}
