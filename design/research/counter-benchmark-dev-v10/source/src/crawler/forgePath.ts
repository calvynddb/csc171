import type { ForgeEffect } from './forgeEffects.ts';
import type { Build, Weapon } from './content.ts';
import { FORGE_FORMS, forgeForms, forgeTunes } from './relicCatalog.ts';
import type { ForgeFormId, ForgeTuneId } from './relicCatalog.ts';

export const FORGE_DEPTH=4;
type Branch=0|1;
interface Fitting { bonus?:string; id:string; name:string; description:string; icon:string; path:string; branch:Branch; ultimate?:boolean; damage?:number; windup?:number; recovery?:number; dodge?:number; effect?:ForgeEffect; tune?:ForgeTuneId }
export interface ForgePath { short?:true; rank:number; votes:[number,number]; locked?:Branch; damage:number; windup:number; recovery:number; dodge?:number; effects?:ForgeEffect[]; graceSpent?:true }
const early:readonly (readonly [string,string,string,'damage'|'windup'|'recovery',number][])[]=[
  [['Tempered Edge','+7% weapon damage.','heavyStrike','damage',1.07],['Braced Grip','10% shorter time between attacks.','hardCoat','recovery',.90],
   ['Balanced Edge','12% shorter attack windup.','quickStep','windup',.88],['Light Grip','7% shorter time between attacks.','lightBoots','recovery',.93]],
  [['Weighted Head','+9% weapon damage.','heavyStrike','damage',1.09],['Tight Spring','8% shorter time between attacks.','quickStep','recovery',.92],
   ['Honed Point','+6% weapon damage.','heavyStrike','damage',1.06],['Smooth Hinge','14% shorter attack windup.','longStep','windup',.86]],
  [['Brass Core','+10% weapon damage.','hardCoat','damage',1.10],['Forged Bearing','9% shorter attack windup.','quietRest','windup',.91],
   ['Steel Core','+6% weapon damage.','heavyStrike','damage',1.06],['Oiled Bearing','13% shorter time between attacks.','mendingSalts','recovery',.87]],
];
const newPath=():ForgePath=>({rank:0,votes:[0,0],damage:1,windup:1,recovery:1});
const forms=forgeForms;
export const forgeRank=(build?:Build|null)=>build?.forgePath?.rank??0;
export function forgePathSummary(build:Build):string {
  const path=build.forgePath??newPath(), list=forms(build.weapon);
  return path.locked!==undefined ? list[path.locked].name+' path locked.' :
    list[0].name+' '+path.votes[0]+' • '+list[1].name+' '+path.votes[1];
}
type Option=[name:string,description:string,icon:string,effect:ForgeEffect];
const playOptions:readonly Option[][]=[
  [],
  [
    ['Hunter Hook','Your first weapon hit on a foe slows it briefly.','wallPin','hunterHook'],
    ['Red Seal','Your first two weapon kills per room can each restore 2 HP.','mendingSalts','redSeal'],
    ['Bell Breaker','Once per room, land a weapon hit during an enemy wind-up to cancel it.','forgeForce','breaker'],
    ['Return Step','Land a weapon hit right after dodging to recover some dodge cooldown.','quickStep','returnStep'],
  ],
  [
    ['Shock Clamp','Once per room, a weapon impact can damage up to two nearby foes.','overpressure','shockClamp'],
    ['Rain Ward','Block the first direct enemy projectile that would hit you in each fight.','hardCoat','rainWard'],
    ['Runner’s Latch','Weapon kills briefly make you run faster.','lightBoots','runner'],
    ['Brass Brand','Every third weapon hit on the same foe marks it to take more damage.','seamSpark','brand'],
  ],
];
function playForgeChoices(weapon:Weapon,build:Build):Fitting[]{
  const path=build.forgePath??newPath(), list=forms(weapon);
  if(path.rank===0) return [
    {id:'fit-heavy',name:'Tempered Edge',description:'+7% weapon damage.',icon:'forgeForce',path:list[0].name,branch:0,damage:1.07},
    {id:'fit-reset',name:'Reset Spring',description:'12% shorter time between attacks.',icon:'forgeCadence',path:list[0].name,branch:0,recovery:.88},
    {id:'fit-wind',name:'Quick Hinge',description:'15% shorter attack windup.',icon:'forgeTune',path:list[1].name,branch:1,windup:.85},
    {id:'fit-dodge',name:'Loose Sling',description:'12% shorter dodge cooldown.',icon:'quickStep',path:list[1].name,branch:1,dodge:.88},
  ];
  if(path.rank<3) return playOptions[path.rank].map(([name,description,icon,effect],i)=>{
    const branch:Branch=i<2?0:1;
    return {id:'fit-'+effect,name,description,icon,path:list[branch].name,branch,effect};
  });
  const branches:Branch[]=path.locked===undefined?[0,1]:[path.locked];
  return branches.flatMap(branch=>{
    const form=list[branch], tune=forgeTunes(weapon)[branch];
    const base={path:form.name,branch,ultimate:true as const};
    return [
      {...base,id:'apex-'+branch+'-tune',icon:tune.id,name:tune.name,description:tune.description,tune:tune.id},
      {...base,id:'apex-'+branch+'-verdict',icon:'heavyStrike',name:'Verdict',description:'Once per room, a landed weapon hit finishes a foe with 9 HP or less.',effect:'verdict' as const},
      {...base,id:'apex-'+branch+'-lastLight',icon:'deepBreath',name:'Last Light',description:'Survive one lethal hit per run at 1 HP.',effect:'lastLight' as const},
      {...base,id:'apex-'+branch+'-seizeGround',icon:'reefMaker',name:'Seize Ground',description:'Your first weapon kill each room leaves a field that slows enemies.',effect:'seizeGround' as const},
    ];
  });
}

export function forgePathChoices(weapon:Weapon,build:Build,evolved=false,short=false):readonly Fitting[] {
  const path=build.forgePath??newPath(), list=forms(weapon);
  if(weapon!==build.weapon||path.rank>=FORGE_DEPTH) return [];
  if(build.forgePath && !!path.short!==short) return [];
  if(short) {
    if(path.rank>=3) return [];
    const picks=playForgeChoices(weapon,{...build,forgePath:{...path,rank:path.rank+1}});
    if(path.rank===0) return picks;
    if(path.rank===1) return list.flatMap((form,index)=>picks.map(pick=>({
      ...pick,branch:index as Branch,path:form.name,bonus:form.description,id:form.id+'-'+pick.id,
    })));
    const tune=forgeTunes(weapon)[path.locked!];
    return picks.filter(pick=>!pick.tune).map(pick=>({...pick,bonus:tune.name+' — '+tune.description}));
  }
  if(evolved) return playForgeChoices(weapon,build);
  if(path.rank<3) return early[path.rank].map(([name,description,icon,stat,scale],i)=>{
    const branch:Branch=i<2?0:1;
    return {id:'stock-'+path.rank+'-'+i,name,description,icon,path:list[branch].name,branch,[stat]:scale};
  });
  const tunes=forgeTunes(weapon), branches:Branch[]=path.locked===undefined?[0,1]:[path.locked];
  return branches.flatMap(branch=>{
    const {name,id:icon}=list[branch], tune=tunes[branch];
    const base={path:name,branch,ultimate:true as const};
    return [
      {...base,id:'finish-'+branch+'-tune',icon:tune.id,name:tune.name,description:tune.description,tune:tune.id},
      {...base,id:'finish-'+branch+'-force',icon,name:'Resonant '+name,description:'+16% weapon damage.',damage:1.16},
      {...base,id:'finish-'+branch+'-speed',icon,name:'Swift '+name,description:'18% shorter windup and time between attacks.',windup:.82,recovery:.82},
    ];
  });
}
export function installForgePicks(weapon:Weapon,build:Build,ids?:readonly [string,string],evolved=false,short=false):string|undefined {
  if(!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1]) return;
  const options=forgePathChoices(weapon,build,evolved,short), one=options.find(o=>o.id===ids[0]), two=options.find(o=>o.id===ids[1]);
  if(!one||!two) return;
  const path=build.forgePath??newPath();
  if((path.rank===3||short&&path.rank===1)&&one.branch!==two.branch) return;
  for(const pick of [one,two]) {
    if(path.rank<3) path.votes[pick.branch]++;
    path.damage*=pick.damage??1; path.windup*=pick.windup??1; path.recovery*=pick.recovery??1;
    if(pick.dodge) path.dodge=(path.dodge??1)*pick.dodge;
    if(pick.effect) (path.effects??=[]).push(pick.effect);
    if(pick.tune) build.forgeTune=pick.tune;
  }
  path.rank++;
  if(short) {
    path.short=true;
    if(path.rank===2) path.locked=one.branch;
    if(path.rank===3) build.forgeTune=forgeTunes(weapon)[path.locked!].id;
  } else if(path.rank===3&&path.votes[0]!==path.votes[1]) path.locked=path.votes[0]>path.votes[1]?0:1;
  if(path.rank===4&&path.locked===undefined) path.locked=one.branch;
  if(path.locked!==undefined) build.forgeForm=forms(weapon)[path.locked].id as ForgeFormId;
  build.forgePath=path;
  return forgeUltimate(build)??one.name+' + '+two.name;
}
export function forgeUltimate(build?:Build|null):string|undefined {
  return build?.forgePath?.rank===(build?.forgePath?.short?3:FORGE_DEPTH)&&build.forgeForm?FORGE_FORMS[build.forgeForm].name+' Ascendant':undefined;
}
export const forgeDamage=(build?:Build|null)=>build?.forgePath?.damage??1;
export const forgeWindup=(build?:Build|null)=>build?.forgePath?.windup??1;
export const forgeDodge=(build?:Build|null)=>build?.forgePath?.dodge??1;
export const forgeRecovery=(build?:Build|null)=>build?.forgePath?.recovery??1;

