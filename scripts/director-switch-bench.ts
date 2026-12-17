// Development-only assisted behavior bench; no production or replay changes.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { attackInput } from '../src/crawler/bots.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { waypoint } from '../src/crawler/geometry.ts';
import { EXIT, HEIGHT, finish, hasOpening, planRules, planStretch, relevantTactics, stretchProblem } from '../src/crawler/planner.ts';
import type { Planner } from '../src/crawler/planner.ts';
import { EMPTY_PROFILE } from '../src/crawler/profile.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { DT, PLAYER_RADIUS } from '../src/crawler/simulation.ts';
import { chunkAt, chunkIndexAt, toWorld } from '../src/crawler/strip.ts';
import { createStripController } from '../src/crawler/stripPlanning.ts';
import { search } from '../src/crawler/search.ts';
import { habitShare } from './adaptation-study.ts';

const modes = ['rules','hill','static','stale'] as const;
type Mode = typeof modes[number];
const weapons = ['echo'] as const;
type Weapon = typeof weapons[number];
const warm = 4, length = 10, deadline = 7, maxTicks = SETTINGS.experiment.maxRoomSeconds / DT;
const switchAfter = 4;
function run(seed:number, weapon:Weapon, mode:Mode, change:boolean, support:boolean, fixedHill=false) {
  let completed=0, tick=0, healed=0, lastDodge=0, switchedAt:number|null=null;
  let stale:Profile|undefined;
  const plans = new Map<number,{tick:number; evidenceRooms:number; observed:ReturnType<typeof relevantTactics>; selected:ReturnType<typeof relevantTactics>}>();
  const planner:Planner = raw => {
    const common = {...raw,experiment:true as const,adaptiveBudget:false,budgetBias:0,
      profile:{...raw.profile,skill:1,fit:{scale:1,bias:0}}};
    const observed = relevantTactics(common);
    // Only the selected profile is frozen. Keep logging what the actual observer sees.
    const profile = mode==='static' ? EMPTY_PROFILE : mode==='stale' && stale ? stale : common.profile;
    const req = {...common, noCounters:mode==='static',profile};
    const selected = relevantTactics(req);
    plans.set(raw.revision,{tick,evidenceRooms:raw.profile.rooms,observed,selected});
    if(mode!=='hill') return planRules(req);
    if(!fixedHill) return planStretch(req);
    const problem=stretchProblem(req);
    const budgets=planRules(req).rooms.map(room=>room.budget);
    const evaluate:typeof problem.evaluate=candidate=>
      candidate.rooms.every((room,i)=>room.budget===budgets[i]) ? problem.evaluate(candidate) : null;
    // If a repair gives the solver a different starting budget, preserve the rules plan.
    if(evaluate(problem.initial)===null) return planRules(req);
    const chosen=search('hill',{...problem,evaluate},parseInt(problem.key,16),
      {evaluations:SETTINGS.proposals,ms:Infinity});
    return finish(req,problem.key,chosen.best,problem.counters,problem.fallback);
  };
  const c = createStripController(seed,undefined,planner,{weapon,gated:true,tide:false,living:true,memory:null,experiment:true});
  const run = c.run, g = run.game;

  const stat = () => ({ticks:0, fire:0, dodgeInputs:0, dodges:0, topups:0});
  const rooms: (ReturnType<typeof stat>&{
    fight:number; chunk:number; commitTick:number|null; request:ReturnType<typeof plans.get>|null;
    budget:number; dodgeShare:number; sustainShare:number; opening:boolean;
    counters:ReturnType<typeof relevantTactics>;
  })[]=[];
  let actions=stat(), lastWindow=-1, lastClosedTick=0;
  const commits = new Map<number,number>(c.initial.map(x=>[x.index,0]));
  const detection:{afterFight:number;tick:number;selected:string[]}[]=[];
  try {
    while(completed<length && g.status!=='dead' && g.tick-lastClosedTick<maxTicks) {
      const index = chunkIndexAt(g.player.y,true,run.chunks), chunk = chunkAt(run,index)!;
      const top = toWorld(index+1,{x:0,y:0}).y, bottom = toWorld(index-1,{x:0,y:HEIGHT}).y;
      const walls = g.walls.filter(w=>w.y<bottom && w.y+w.h>top);
      const near = {...g,walls,enemies:g.enemies.filter(e=>e.homeChunk===index),
        ...(g.arena ? {arena:{...g.arena,solids:walls}} : {})};
      const combat = chunk.gateOpen===false && (near.enemies.some(e=>e.hp>0) || (g.boss?.hp??0)>0);
      const fight = combat && !chunk.landmark;
      const post = change && completed>=switchAfter && fight;
      let input;
      if (combat) {
        if (support && g.player.hp>0 && g.player.hp<55) {
          const amount=g.player.maxHp-g.player.hp;
          g.player.hp=g.player.maxHp; healed+=amount;
          if(fight) actions.topups++;
        }
        input=attackInput(near,SETTINGS.bots.default);
        if(fight) {
          if(post && switchedAt===null) switchedAt=g.tick;
          // Deliberate dodge-heavy style, not a danger oracle. Leave time to shoot.
          input.dodge=post && g.player.dodgeCooldown<=0 && g.tick-lastDodge>=72;
          input.fire=!!input.fire && (!post || g.tick%80<48);
          actions.ticks++; if(input.fire) actions.fire++;
          if(input.dodge) { lastDodge=g.tick; actions.dodgeInputs++; }
        }
      } else {
        const goal=toWorld(index,{...EXIT,y:EXIT.y-80});
        const n=waypoint(g.player,goal,PLAYER_RADIUS,walls,near.arena);
        input={moveX:n.x-g.player.x,moveY:n.y-g.player.y};
      }
      tick=g.tick;
      const dodgesBefore=g.player.dodgeCooldown;
      const commitsBefore=c.commits.length;
      c.step(input);
      if(fight && input.dodge && g.player.dodgeCooldown>dodgesBefore) actions.dodges++;
      for (const entry of c.commits.slice(commitsBefore)) commits.set(entry.index,g.tick);
      for (const win of run.windows) {
        if(win.index<=lastWindow) continue;
        lastWindow=win.index; lastClosedTick=g.tick;
        if(win.landmark || win.died) continue;
        completed++;
        const plan=chunkAt(run,win.index)!.plan, req=plans.get(win.index<3?0:win.index);
        if(mode==='stale' && completed===warm) stale={...structuredClone(g.profile),skill:1,fit:{scale:1,bias:0}};
        const detected=relevantTactics({build:g.player.build!,profile:g.profile} as Parameters<typeof relevantTactics>[0]);
        detection.push({afterFight:completed,tick:g.tick,selected:detected});
        rooms.push({fight:completed,chunk:win.index,commitTick:commits.get(win.index)??null,request:req??null,
          budget:plan.budget, dodgeShare:habitShare(plan,'dodge'), sustainShare:habitShare(plan,'sustain'),
          opening:hasOpening(plan,weapon),counters:plan.counters,...actions});
        actions=stat();
      }
    }
  } finally { c.dispose(); }
  const before=rooms.filter(r=>r.fight<=warm), after=rooms.filter(r=>r.fight>warm);
  const rate=(rows:typeof rooms,key:'fire'|'dodges')=>rows.reduce((s,r)=>s+r[key],0)/Math.max(1,rows.reduce((s,r)=>s+r.ticks,0));
  const start=after.findIndex((_,i)=>after.slice(i).every(x=>x.dodgeShare>=.5));
  return {seed,weapon,mode,change,support,fixedHill,completed,switchedAt,healed,died:g.status==='dead',rooms,detection,
    telemetry:{fireBefore:rate(before,'fire'),fireAfter:rate(after,'fire'),
      dodgesPerMinBefore:rate(before,'dodges')*60/DT,dodgesPerMinAfter:rate(after,'dodges')*60/DT},
    latency:start<0 ? null : start, onTime:start>=0 && start<=deadline-warm-1,
    survivedThroughDeadline:completed>=deadline, complete:completed>=length};
}
const args=process.argv.slice(2), stage=args[0], output=args[1]??'research/results/adaptation-switch-fixed-2026-12-09';
assert.ok(stage==='qualify'||stage==='compare'||stage==='fixed');
if (stage!=='qualify') {
  const qualification=JSON.parse(readFileSync(output+'/qualify.json','utf8'));
  assert.equal(qualification.stage,'qualify');
  const rows=qualification.rows as ReturnType<typeof run>[];
  const assisted = rows.filter(r=>r.support);
  assert.equal(assisted.length,4);
  for (const row of assisted) {
    assert.equal(row.completed,length,'Qualification bot must close every fight');
    assert.ok(row.telemetry.fireBefore>=.90 && row.telemetry.dodgesPerMinBefore===0);
    if(row.change) {
      assert.ok(row.switchedAt!==null && row.telemetry.fireAfter<=.8 && row.telemetry.dodgesPerMinAfter>=20);
    } else assert.ok(row.switchedAt===null && row.telemetry.fireAfter>=.90 && row.telemetry.dodgesPerMinAfter===0);
  }
}
const seeds=stage==='qualify'?[1001,1006] : [1002,1003,1004,1005];
assert.ok(seeds.every(seed=>STRIP_SETTINGS.seeds.dev.includes(seed)));
const rows:ReturnType<typeof run>[]=stage==='fixed' ?
  JSON.parse(readFileSync(output+'/compare.json','utf8')).rows.filter((r:ReturnType<typeof run>)=>r.mode!=='hill') : [];
for (const seed of seeds) for (const weapon of weapons) {
  const jobs: [Mode,boolean,boolean][] = stage==='qualify' ?
    [['rules',true,false],['rules',true,true],['rules',false,true]] :
    stage==='fixed' ? [['hill',true,true],['hill',false,true]] : [['rules',true,true],['hill',true,true],['rules',false,true],['hill',false,true],['static',true,true],['stale',true,true]];
  for (const [mode,change,support] of jobs) {
    const row=run(seed,weapon,mode,change,support,stage==='fixed');
    rows.push(row);
    console.error(seed,weapon,mode,change?'switch':'keep',support?'assisted':'natural',row.completed,row.latency,row.telemetry.dodgesPerMinAfter.toFixed(1));
  }
}
mkdirSync(output,{recursive:true});
writeFileSync(output+'/'+stage+'.json',JSON.stringify({stage,node:process.version,frozen: {warm,length,threshold:.5,deadline},rows},null,2)+'\n',{flag:'wx'});





