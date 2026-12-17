import assert from 'node:assert/strict';
import test from 'node:test';
import { ENEMIES } from '../src/crawler/content.ts';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { formationNeighbor } from '../src/crawler/reinforcementFormations.ts';
import type { RoomPlan,Spawn } from '../src/crawler/planner.ts';
import { createStrip, stepStrip, LEGACY_OPTIONS } from '../src/crawler/strip.ts';
import { decideReinforcement } from '../src/crawler/researchReinforcement.ts';
import type { ResearchDetection } from '../src/crawler/researchReinforcement.ts';

const spawn=(kind:Spawn['kind'],x=620,y=96):Spawn=>({kind,x,y,affix:null});
const pads=[{x:188,y:94},{x:620,y:96},{x:190,y:164},{x:620,y:168}];
const allSpace={maxBodies:4,canPlace:()=>true};
const echo=upgradedBuild('echo');
const allow=()=>true, score=()=>0;

test('fodder trades one body for two without spending another point',()=>{
 const source=[spawn('siltMortar')];
 const picked=formationNeighbor(source,echo,{far:.9},allSpace,allow,score)!;
 assert.equal(picked.formation.kind,'fodder-split');
 assert.equal(picked.squad.length,2);
 assert.equal(picked.squad.reduce((n,s)=>n+ENEMIES[s.kind].cost,0),ENEMIES.siltMortar.cost);
 assert.equal(formationNeighbor(source,echo,{far:.9},{...allSpace,maxBodies:1},allow,score),undefined);
 assert.equal(formationNeighbor(source,echo,{far:.9},{...allSpace,canPlace:()=>false},allow,score),undefined);
 assert.equal(formationNeighbor(source,upgradedBuild('fan'),{far:.9},allSpace,allow,score),undefined);
});

test('a screen trades for an existing Warden with an actual ranged ally, not a second shield',()=>{
 const source=[spawn('lamprey'),spawn('caster',188)];
 const picked=formationNeighbor(source,echo,{sustain:.95},allSpace,allow,score)!;
 assert.deepEqual(picked.formation,{kind:'shield-screen',guardSlot:0,allySlot:1,budget:5});
 assert.deepEqual(picked.squad.map(s=>s.kind),['warden','caster']);
 assert.equal(formationNeighbor([spawn('warden')],echo,{sustain:.7},allSpace,allow,score),undefined);
 assert.equal(formationNeighbor(source,upgradedBuild('mortar'),{sustain:.95},allSpace,allow,score),undefined);
});

const make=(kind:'siltMortar'|'warden'):RoomPlan=>({shell:'court',cover:0,walls:[],
 budget:kind==='warden'?6:4,target:.1,predictedLoss:.1,opportunity:'test',counters:[],score:0,fallback:false,
 waves:[{trigger:'entry',at:0,spawns:[spawn('mudskipper',195,115)],altPads:pads},
 {trigger:'cleared',at:12,spawns:kind==='warden'?[{...spawn(kind),intent:'sustain'},{...spawn('caster',188),intent:'close'}]:[spawn(kind)],altPads:pads}]});
const far:ResearchDetection={fromTick:0,toTick:120,counts:{ticks:120,shots:12,firing:100,samples:95,
 close:0,far:95,still:0,dodges:0,cover:0,coverOpportunities:0},habit:'far',signals:{far:.9}};
const options={...LEGACY_OPTIONS,weapon:'echo' as const,gated:true,living:true,liveReinforcement:true as const,reinforcementFormations:true as const};

test('a live split admits every chosen body before the gate can open and leaves the authored wave unchanged',()=>{
 const plan=make('siltMortar'),r=createStrip(1002,[{index:0,key:'fixture',plan}],options);
 r.game.enemies[0].hp=0;
 // Freeze an already scored decision, then run the real tell/admission and gate flow.
 const d=decideReinforcement('adaptive',0,plan,1,echo,{...far,toTick:r.game.tick},400,undefined,true,allSpace);
 assert.equal(d.formation?.kind,'fodder-split');
 r.researchReinforcement!.records.push(d);r.researchReinforcement!.windows!.set(0,new Map([[1,d]]));
 while(r.game.tick<d.admitAfterTick-1)stepStrip(r,{});
 assert.equal(r.chunks[0].gateOpen,false);
 assert.equal(d.spawned.length,0);
 stepStrip(r,{});
 assert.equal(d.spawned.length,2);assert.equal(r.chunks[0].cursors[1],2);
 assert.equal(r.chunks[0].gateOpen,false);
 assert.equal(r.chunks[0].plan.waves[1].spawns.length,1);
 for(const e of r.game.enemies)e.hp=0;
 stepStrip(r,{});
 assert.equal(r.chunks[0].gateOpen,true);
});

test('runtime links the Warden to the same-wave actor, and neither control nor pressure assigns a formation',()=>{
 const plan=make('warden'),r=createStrip(1002,[{index:0,key:'fixture',plan}],options);
 const detection={...far,habit:'sustain' as const,signals:{sustain:.95},toTick:r.game.tick};
 assert.equal(decideReinforcement('depth',0,plan,1,echo,detection,400,undefined,true,allSpace).formation,undefined);
 assert.equal(decideReinforcement('adaptive',0,plan,1,echo,{...detection,pressure:{severity:1,high:true,hpFraction:.2,recentLossFraction:.3}},400,undefined,true,allSpace).formation,undefined);
 const d=decideReinforcement('adaptive',0,plan,1,echo,detection,400,undefined,true,allSpace);
 assert.equal(d.formation?.kind,'shield-screen');
 r.game.enemies[0].hp=0;
 r.researchReinforcement!.records.push(d);r.researchReinforcement!.windows!.set(0,new Map([[1,d]]));
 while(r.game.tick<d.admitAfterTick)stepStrip(r,{});
 const guard=r.game.enemies.find(e=>e.kind==='warden')!,ally=r.game.enemies.find(e=>e.kind==='caster')!;
 assert.equal(guard.reinforcementScreen?.allyId,ally.id);
 assert.equal(d.screen?.guardId,guard.id);
 assert.equal(d.screen?.execution,guard.reinforcementScreen);
 assert.ok(Math.hypot(guard.x-ally.x,guard.y-ally.y)<=145);
});



test('when two safe pads disappear before admission, the original one-body wave spawns atomically',()=>{
 const plan=make('siltMortar'),r=createStrip(1002,[{index:0,key:'fixture',plan}],options);
 r.game.enemies[0].hp=0;
 const d=decideReinforcement('adaptive',0,plan,1,echo,{...far,toTick:r.game.tick},400,undefined,true,allSpace);
 assert.equal(d.formation?.kind,'fodder-split');
 r.researchReinforcement!.records.push(d);r.researchReinforcement!.windows!.set(0,new Map([[1,d]]));
 // Become blocked after planning, but one distant original landing is still safe.
 r.chunks[0].plan.waves[1].altPads=[pads[0]];
 while(r.game.tick<d.admitAfterTick)stepStrip(r,{});
 assert.equal(d.formationFallback,true);
 assert.equal(d.reason,'formation-fallback');
 assert.deepEqual(d.spawned.map(s=>s.kind),['siltMortar']);
 assert.equal(r.chunks[0].cursors[1],1);
 for(const e of r.game.enemies)e.hp=0;
 stepStrip(r,{});
 assert.equal(r.chunks[0].gateOpen,true);
});

