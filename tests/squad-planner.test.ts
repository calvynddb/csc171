import test from 'node:test';
import assert from 'node:assert/strict';
import { upgradedBuild } from '../src/crawler/meta.ts';
import { readTacticControl } from '../src/crawler/closeControl.ts';
import { ENEMIES } from '../src/crawler/content.ts';
import type { Kind, Tactic } from '../src/crawler/content.ts';
import type { Point, Spawn } from '../src/crawler/planner.ts';
import type { ResearchDetection } from '../src/crawler/researchReinforcement.ts';
import { squadBudget } from '../src/crawler/singleReinforcement.ts';
import { planSquad, squadPadGeometry } from '../src/crawler/squadPlanner.ts';
import type { SquadPlanRequest } from '../src/crawler/squadPlanner.ts';

const mk=(...kinds:Kind[]):Spawn[]=>kinds.map(kind=>({kind,x:400,y:180,affix:null}));
const points:Point[]=[{x:180,y:400},{x:75,y:400},{x:620,y:400},{x:400,y:170},{x:400,y:650}];
const player={x:400,y:400};
const signals=(habit?:Tactic):ResearchDetection=>({fromTick:0,toTick:180,habit:habit??null,counts:{
  ticks:180,shots:30,firing:90,samples:100,close:0,far:0,still:0,dodges:0,cover:0,coverOpportunities:0
},signals:habit?{[habit]:.9}:{}});
const fit:SquadPlanRequest['place']=(roster,accepts)=>{
  const pads:Point[]=[];
  const search=():Point[]|undefined=>{
    if(pads.length===roster.length)return accepts(pads)?pads.slice():undefined;
    for(const pt of points) {
      if(pads.includes(pt))continue;
      pads.push(pt);
      const result=search();if(result)return result;
      pads.pop();
    }
  };
  return search();
};
const base=(start:Spawn[],habit?:Tactic,extra:Partial<SquadPlanRequest>={}):SquadPlanRequest=>({
  start,build:upgradedBuild('fan'),detection:signals(habit),depth:5,maxBodies:5,player,place:fit,...extra,
});

test('close-range draft prefers Barbel bait, a separate threat, exact cost, and survives repetition deterministically',()=>{
  const req=base(mk('mudskipper','harrier','barbel'),'close');
  const draft=planSquad(req)!;
  assert.equal(draft.family,'bait');
  assert.equal(draft.spawns[draft.lead].kind,'barbel');
  assert.notEqual(draft.partner,undefined);
  assert.equal(squadBudget(draft.spawns),squadBudget(req.start));
  assert.ok(draft.spawns.some(s=>ENEMIES[s.kind].weakTo.includes(req.build.weapon)));
  assert.ok(squadPadGeometry(draft,draft.pads,player));
  assert.deepEqual(planSquad(req),draft);
});

test('strafe and far look for different plays with valid geometry',()=>{
  const crossfire=planSquad(base(mk('harrier','caster','mudskipper'),'strafe'))!;
  assert.equal(crossfire.family,'crossfire');
  assert.equal(crossfire.spawns[crossfire.lead].kind,'harrier');
  const screen=planSquad(base(mk('warden','harrier'),'sustain'))!;
  assert.equal(screen.family,'screen');
  assert.equal(screen.spawns[screen.lead].kind,'warden');
  assert.ok(squadPadGeometry(screen,screen.pads,player));
});

test('corner and pack habits use Sweep and Split rather than Bait',()=>{
  const sweep=planSquad(base(mk('siltMortar','mudskipper'),'cover'))!;
  assert.equal(sweep.family,'sweep');
  assert.equal(sweep.spawns[sweep.lead].kind,'siltMortar');
  const split=planSquad(base(mk('lamprey','mudskipper'),'burst'))!;
  // Burst admits Bait as an alternate. A geometry veto on a chase tactic leaves Split.
  const distinct=planSquad(base(mk('lamprey','mudskipper'),'burst',{viable:(_,__,r)=>r.family==='split'}))!;
  assert.equal(distinct.family,'split');
  assert.equal(squadBudget(split.spawns),squadBudget(distinct.spawns));
});

test('Procession requires post-boss depth and retains a legal different follow-up lane',()=>{
  const roster=mk('warden','caster','lamprey');
  const normal=planSquad(base(roster,'sustain',{depth:8}))!;
  assert.equal(normal.family,'screen');
  const deep=planSquad(base(roster,'sustain',{depth:8,postBoss:true}))!;
  assert.equal(deep.family,'procession');
  assert.equal(deep.spawns[deep.lead].kind,'warden');
  assert.equal(deep.spawns[deep.partner!].kind,'caster');
  assert.equal(deep.spawns[deep.follow!].kind,'lamprey');
  assert.ok(squadPadGeometry(deep,deep.pads,player));
  const blocked=planSquad(base(roster,'sustain',{depth:8,postBoss:true,viable:(_,__,r)=>r.family!=='procession'}))!;
  assert.equal(blocked.family,'screen');
});

test('Forge and shrine ownership without observations never triggers a hard counter',()=>{
  const req=base(mk('caster','barbel','mudskipper'),undefined);
  req.build.forgeForm='reefMaker';
  req.build.simpleRelics=['lightBoots','heavyStrike','quickStep'];
  req.build.perks.heavyShell=1;
  const out=planSquad(req);
  assert.equal(out?.family,'open-gate');
});

test('high pressure uses relief and never increases the roster count cap',()=>{
  const req=base(mk('netWeaver','harrier','caster'),'sustain',{maxBodies:3});
  req.detection.pressure={severity:1,high:true,hpFraction:.2,recentLossFraction:.4};
  const draft=planSquad(req)!;
  assert.equal(draft.family,'open-gate');
  assert.ok(draft.spawns.length<=req.maxBodies);
  assert.equal(squadBudget(draft.spawns),squadBudget(req.start));
});

test('authored commitments survive; geometry rejection and placement work are bounded',()=>{
  const req=base(mk('barbel','caster','mudskipper','lamprey','siltMortar'),'close');
  const anchored={...req.start[2],affix:'anchored' as const};
  req.start=req.start.map((s,i)=>i===2?anchored:s);
  const draft=planSquad(req)!;
  assert.ok(draft.spawns.includes(anchored));
  let calls=0;
  const missing=planSquad({...req,place:(s,accepts)=>{calls++;return fit(s,ps=>accepts(ps)&&false);}});
  assert.equal(missing,undefined);
  assert.ok(calls>0&&calls<=36);
});

test('a strong habit falls back to Open Gate if geometry vetoes the counter',()=>{
  const req=base(mk('barbel','harrier','lamprey'),'close',{viable:(_,__,r)=>r.family==='open-gate'});
  const out=planSquad(req)!;
  assert.equal(out.family,'open-gate');
  assert.equal(squadBudget(out.spawns),squadBudget(req.start));
});

test('modern Split requires clustered contacts and still passes pressure, geometry and budget checks',()=>{
  const start=mk('lamprey','mudskipper');
  const detection=signals('close');
  detection.counts.finishes=2;
  detection.counts.dealtDamage=60;
  detection.tacticControl={...readTacticControl({finishes:2,quickTurnDenials:2,releasedTurns:0},60,0,100,false),
    attributedHabit:'close'};
  const req=base(start,undefined,{detection,viable:(_,__,roles)=>roles.family==='split'});
  assert.equal(planSquad(req)?.family,'split');
  detection.attackEvidence={burst:.65,split:0,shortEpisodes:2,multiTargetAttacks:2,clusteredAttacks:0};
  assert.equal(planSquad(req),undefined);
  detection.attackEvidence={...detection.attackEvidence,split:.70,clusteredAttacks:2};
  const spaced=planSquad(req)!;
  assert.equal(spaced.family,'split');
  assert.equal(squadBudget(spaced.spawns),squadBudget(start));
  assert.ok(squadPadGeometry(spaced,spaced.pads,player));
  const crowded=planSquad({...req,place:(roster,accepts)=>{
    const pads=roster.map((_,i)=>({x:560+i*2,y:400}));
    return accepts(pads)?pads:undefined;
  }});
  assert.equal(crowded,undefined);
  detection.pressure={severity:1,high:true,hpFraction:.2,recentLossFraction:.4};
  assert.equal(planSquad(base(start,undefined,{detection}))?.family,'open-gate');
});
