// node scripts/experiment.ts [--quick] [--adapt] [--out dir] [--print-settings]
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { close, cover, mobile } from '../src/crawler/bots.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { experimentPlanner, pairedBootstrap, play, startGame, warmProfile } from '../src/crawler/experiment.ts';
import type { Bot, Director, PlanCall } from '../src/crawler/experiment.ts';
import { counterShare } from '../src/crawler/planner.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';
import { tacticWeights } from '../src/crawler/profile.ts';
import type { Game } from '../src/crawler/simulation.ts';

const args = process.argv.slice(2);
if (args.includes('--print-settings')) { console.log(JSON.stringify(SETTINGS,null,2)); process.exit(0); }
const quick = args.includes('--quick'), adapt = args.includes('--adapt');
const out = args.includes('--out') ? args[args.indexOf('--out')+1] : `research/results/${new Date().toISOString().replace(/[:.]/g,'-')}`;
const E = SETTINGS.experiment, directors:Director[] = ['A','B','C'];
const tactics:Record<string,Bot> = {mobile,cover,close};
const seeds = SETTINGS.seeds.heldOut.slice(0,quick ? 3 : undefined);
const weapons = (quick ? E.weapons.slice(1,2) : E.weapons) as readonly Weapon[];
const depths = quick ? [1] : E.depths;
const started = performance.now();

interface Row { mode:'controlled'|'floor'; seed:number; director:Director; weapon:Weapon; tactic:string; depth:number; slot:number;
  observed:number; target:number; abs_error:number; cleared:boolean; died:boolean; timed_out:boolean; [column:string]:unknown }
const rows:Row[] = [], calls:{director:Director;call:PlanCall}[] = [], floors:{director:Director;completed:boolean;diedSlot:number|null;timedOut:boolean}[] = [];
mkdirSync(out,{recursive:true});
writeFileSync(`${out}/starts.jsonl`,''); writeFileSync(`${out}/plans.jsonl`,'');

interface Entry { plan:RoomPlan; slot:number; entryHp:number; skill:number; profileRooms:number; build:string; top:string; key:string; energy:number; legalRate:number }
function entry(game:Game):Entry {
  const s = game.stretch!, weights = tacticWeights(game.profile,game.player.build!);
  return {plan:game.plan!,slot:game.slot,entryHp:game.entryHp,skill:game.profile.skill,profileRooms:game.profile.rooms,build:JSON.stringify(game.player.build),
    top:Object.entries(weights).sort((a,b) => b[1]-a[1]).slice(0,2).map(([t]) => t).join('|'),key:s.key,energy:s.energy,legalRate:s.proposals ? s.legalProposals/s.proposals : 0};
}
function addRow(base:Pick<Row,'mode'|'seed'|'director'|'weapon'|'tactic'|'depth'>,variant:number,e:Entry,result:{observed:number;cleared:boolean;died:boolean;timedOut:boolean;time:number},log:PlanCall[]) {
  const spawns = e.plan.waves.flatMap(w => w.spawns), call = log.find(c => c.plan.key === e.key);
  rows.push({...base,run_id:`${base.mode}-${base.seed}-${base.weapon}-${base.tactic}-${base.depth}-${base.director}`,seed:base.seed,content_version:SETTINGS.contentVersion,
    adapt,bot_variant:variant,build_json:e.build,profile_rooms:e.profileRooms,top_tactics:e.top,skill:e.skill,horizon:3,slot:e.slot,entry_hp:e.entryHp,
    budget:e.plan.budget,shell:e.plan.shell,cover:e.plan.cover ?? '',enemies:spawns.map(s => `${s.kind}:${s.affix ?? ''}`).join('|'),counters:e.plan.counters.join('|'),
    counter_share:counterShare(e.plan),predicted:e.plan.predictedLoss,target:e.plan.target,observed:result.observed,abs_error:Math.abs(result.observed-e.plan.target),
    cleared:result.cleared,died:result.died,timed_out:result.timedOut,time_s:result.time,plan_ms:call?.ms ?? '',seed_fallback:call?.seedFallback ?? '',
    latency_fallback:call?.latencyFallback ?? '',plan_key:e.key,energy:e.energy,legal_rate:e.legalRate});
}
const outcome = (game:Game,before:number) => {
  const row = game.rooms[before];
  return row ? {observed:Math.min(1,row.observed),cleared:row.cleared,died:!row.cleared,timedOut:false,time:row.time}
    : {observed:Math.min(1,game.live.damageTaken/Math.max(1,game.entryHp)),cleared:false,died:false,timedOut:true,time:game.roomTime};
};

const total = seeds.length*weapons.length*Object.keys(tactics).length*depths.length;
let done = 0;
for (const seed of seeds) for (const weapon of weapons) for (const [tactic,bot] of Object.entries(tactics)) {
  const variant = seed%2, params = SETTINGS.bots.heldOut[variant];
  const profile = warmProfile(seed,weapon,bot,params);
  for (const depth of depths) {
    appendFileSync(`${out}/starts.jsonl`,JSON.stringify({seed,weapon,tactic,depth,variant,profile})+'\n');
    for (const director of directors) {
      const base = {seed,director,weapon,tactic,depth};
      const {planner,log} = experimentPlanner(director,{adapt,budgetMs:E.latencyMs});
      for (const slot of [0,1,2] as const) {
        const game = startGame({seed,weapon,depth,slot,profile},planner), e = entry(game);
        if (slot === 0) appendFileSync(`${out}/plans.jsonl`,JSON.stringify({...base,stretch:game.stretch},(k,v) => k === 'walls' || k === 'altPads' ? undefined : v)+'\n');
        play(game,bot,params,g => g.rooms.length >= 1,E.maxRoomSeconds);
        addRow({...base,mode:'controlled'},variant,e,outcome(game,0),log);
      }
      const floor = experimentPlanner(director,{adapt,budgetMs:E.latencyMs});
      const game = startGame({seed,weapon,depth,slot:0,profile},floor.planner);
      let e = entry(game), timedOut = false;
      for (let index=0; index<3; index++) {
        if (index) {
          // Walk through the arch (and the shrine, always taking offer 0) to the next planned room.
          for (let tick=0; tick<3600 && !(game.room === 'combat' && !game.doorOpen); tick++) play(game,bot,params,() => true,1/60);
          if (game.room !== 'combat' || game.doorOpen) { timedOut = true; break; }
          e = entry(game);
        }
        play(game,bot,params,g => g.rooms.length > index,E.maxRoomSeconds);
        const result = outcome(game,index);
        addRow({...base,mode:'floor'},variant,e,result,floor.log);
        timedOut = result.timedOut;
        if (result.died || result.timedOut) break;
      }
      const fell = game.rooms.find(r => !r.cleared);
      floors.push({director,completed:game.rooms.filter(r => r.cleared).length === 3,diedSlot:fell?.slot ?? null,timedOut});
      calls.push(...[...log,...floor.log].map(call => ({director,call})));
    }
    if (++done === 10) console.log(`ETA ${((performance.now()-started)/10*(total-10)/60000).toFixed(0)} min`);
  }
}

const csv = (value:unknown) => /[",\n]/.test(String(value)) ? `"${String(value).replaceAll('"','""')}"` : String(value);
const columns = Object.keys(rows[0]);
writeFileSync(`${out}/rooms.csv`,[columns.join(','),...rows.map(r => columns.map(c => csv(r[c])).join(','))].join('\n')+'\n');

const mean = (v:number[]) => v.length ? v.reduce((a,b) => a+b,0)/v.length : 0;
const quantile = (v:number[],q:number) => [...v].sort((a,b) => a-b)[Math.floor(q*(v.length-1))] ?? 0;
const groups = new Map<string,Partial<Record<Director,Row>>>();
for (const row of rows.filter(r => r.mode === 'controlled')) {
  const key = [row.seed,row.weapon,row.tactic,row.depth,row.slot].join();
  groups.set(key,{...groups.get(key),[row.director]:row});
}
const matched = [...groups.values()].filter((g):g is Record<Director,Row> => directors.every(d => g[d] && !g[d]!.timed_out));
const paired = (other:Director,subset=matched) => pairedBootstrap(subset.map(g => ({seed:g.C.seed,diff:g.C.abs_error-g[other].abs_error})));
const pp = (v:number) => Number((100*v).toFixed(2));
const interval = (p:ReturnType<typeof paired>) => ({n:p.n,diff_pp:pp(p.diff),ci95_pp:[pp(p.low),pp(p.high)]});
const perDirector = Object.fromEntries(directors.map(d => {
  const mine = matched.map(g => g[d]), floor = floors.filter(f => f.director === d), visited = rows.filter(r => r.mode === 'floor' && r.director === d && !r.timed_out);
  const own = calls.filter(c => c.director === d).map(c => c.call);
  return [d,{controlled_mae_pp:pp(mean(mine.map(r => r.abs_error))),mean_observed_pp:pp(mean(mine.map(r => r.observed))),mean_target_pp:pp(mean(mine.map(r => r.target))),
    predictor_mae_pp:pp(mean(mine.map(r => Math.abs(Number(r.predicted)-r.observed)))),counter_share:Number(mean(mine.map(r => Number(r.counter_share))).toFixed(3)),
    room_death_rate_pp:pp(mean(mine.map(r => Number(r.died)))),floor_completion_pp:pp(mean(floor.map(f => Number(f.completed)))),
    floor_death_rate_pp:pp(mean(floor.map(f => Number(f.diedSlot !== null)))),deaths_by_slot:[0,1,2].map(s => floor.filter(f => f.diedSlot === s).length),
    floor_timeouts:floor.filter(f => f.timedOut).length,visited_mae_pp:pp(mean(visited.map(r => r.abs_error))),visited_n:visited.length,
    plan_p50_ms:Math.round(quantile(own.map(c => c.ms),0.5)),plan_p95_ms:Math.round(quantile(own.map(c => c.ms),0.95)),
    latency_fallback_pp:pp(mean(own.map(c => Number(c.latencyFallback)))),seed_fallback_pp:pp(mean(own.map(c => Number(c.seedFallback))))}];
}));
const byWeapon = Object.fromEntries(weapons.map(w => {
  const subset = matched.filter(g => g.C.weapon === w);
  return [w,{...Object.fromEntries(directors.map(d => [`mae_${d}_pp`,pp(mean(subset.map(g => g[d].abs_error)))])),
    C_minus_B:interval(paired('B',subset)),C_minus_A:interval(paired('A',subset))}];
}));
const cb = paired('B'), ca = paired('A');
const beats = (p:typeof cb) => p.diff <= -E.threshold && p.high < 0;
const summary = {
  label:adapt ? 'adaptive (separate from the primary comparison)' : 'primary: fixed budgets, skill 1',quick,content_version:SETTINGS.contentVersion,
  groups:groups.size,groups_dropped_for_timeout:groups.size-matched.length,directors:perDirector,C_minus_B:interval(cb),C_minus_A:interval(ca),
  by_weapon:byWeapon,worst_weapon_for_C:[...weapons].sort((a,b) => (byWeapon[b] as Record<string,number>).mae_C_pp-(byWeapon[a] as Record<string,number>).mae_C_pp)[0],
  threshold_pp:pp(E.threshold),threshold_status:'proposed; awaiting user sign-off',
  verdict:`C vs B: ${beats(cb) ? 'meets' : 'does not meet'} the threshold. C vs A: ${beats(ca) ? 'meets' : 'does not meet'} the threshold.`,
  host:{cpu:cpus()[0].model,node:process.version,wall_seconds:Math.round((performance.now()-started)/1000)},
};
writeFileSync(`${out}/summary.json`,JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,1));
console.log(`written to ${out}`);
