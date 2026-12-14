import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {ENEMIES, AFFIXES} from '../src/crawler/content.ts';
import {stampRoom, stretchProblem} from '../src/crawler/planner.ts';
import {shapeStripCommit} from '../src/crawler/stripPlanning.ts';

// Fixed witness selected before inspecting neighborhood scores. Scope is the
// target slot's production same-cost species operator, with other slots held.
const file='production/qa/evidence/next-room-checkpoint-dev-v1/73201-reed-sustain-close.json.gz';
const raw=readFileSync(file);
const row=JSON.parse(gunzipSync(raw));
const target=4,slot=target%3;
const {native,seedAge,fresh,build}=row.capture;
const {result,req:stageReq,gated,side,search,roomier}=native;
const req={...seedAge,profile:fresh,build,counterEvidence:undefined};
const problem=stretchProblem(req);
const stage=state=>shapeStripCommit(target,{...result,...state},stageReq,gated,side,search,roomier).plan;
const cost=spawn=>ENEMIES[spawn.kind].cost+(spawn.affix?AFFIXES[spawn.affix].cost:0);
const shell=plan=>JSON.stringify([plan.shell,plan.cover,plan.h,plan.walls,plan.traps,plan.budget,
  plan.waves.map(wave=>[wave.trigger,wave.at,wave.side,wave.altPads,wave.spawns.map(s=>[s.x,s.y]),
    wave.spawns.reduce((sum,s)=>sum+cost(s),0)])]);
const rooms=structuredClone(result.rooms);
for(const [i,rawRoom] of row.arms.fresh.raw.entries())for(const [j,wave] of rawRoom.entries()) {
  rooms[i].waves[j].spawns=wave.map(([x,y,kind,affix,approach,intent])=>({
    x,y,kind,affix,...(approach?{approach}:{}),...(intent?{intent}:{})}));
}
const base={rooms:rooms.map(room=>stampRoom(room,req)),offers:result.offers};
const before=shell(stage(base));
assert.deepEqual(stage(base).waves,row.arms.fresh.emitted.waves);
const initial=problem.evaluate(base);
assert.ok(Number.isFinite(initial));
const index=problem.mutable.indexOf(slot);
assert.ok(index>=0);
const room=base.rooms[slot];
const moves=new Map();
for(const [w,wave] of room.waves.entries())for(const [n,actor] of wave.spawns.entries()) {
  // Drive the real operator's categorical picks. Sixty intervals cover every
  // equal-cost species cell in the 15-species proposal catalog.
  for(let d=0;d<60;d++) {
    const moveCount=req.difficulty===2?(req.liveStrip&&!req.experiment?12:11):9;
    const draws=[2.5/moveCount,(index+.5)/problem.mutable.length,(w+.5)/room.waves.length,
      (n+.5)/wave.spawns.length,(d+.5)/60];
    // The stock movement stream is separate. Sample through it until the
    // species operator consumes the requested five RNG draws.
    let changed;
    for(let trial=0;trial<32;trial++) {
      let draw=0;
      const proposal=problem.propose(base,()=>draws[draw++]??.5,trial);
      if(draw!==draws.length)continue;
      changed=proposal.rooms[slot].waves[w].spawns[n];
      break;
    }
    assert.ok(changed);
    assert.equal(cost(changed),cost(actor));
    if(changed.kind===actor.kind)continue;
    moves.set(`${w}/${n}/${changed.kind}`,{w,n,changed});
  }
}
const score=edits=>{
  const rooms=[...base.rooms],next=structuredClone(room);
  for(const {w,n,changed} of edits)next.waves[w].spawns[n]=changed;
  rooms[slot]=stampRoom(next,req);
  const candidate={rooms,offers:base.offers},energy=problem.evaluate(candidate);
  return energy===null||shell(stage(candidate))!==before ? null : energy;
};
const options=[...moves.values()],single=options.map(move=>score([move])).filter(Number.isFinite);
const double=[];
for(const [i,a] of options.entries())for(const b of options.slice(i+1)) {
  if(a.w===b.w&&a.n===b.n)continue;
  const energy=score([a,b]);
  if(energy!==null)double.push(energy);
}
const best=values=>values.length?Math.min(...values):null;
const bestSingle=best(single),bestJoint=best(double);
const strictTrap=bestJoint!==null&&bestJoint<initial-1e-10&&
  (bestSingle===null||bestSingle>initial+1e-10);
console.log(JSON.stringify({file,sha256:createHash('sha256').update(raw).digest('hex'),slot,initial,
  proposedSingle:options.length,legalSingle:single.length,bestSingle,legalJoint:double.length,bestJoint,strictTrap},null,2));
