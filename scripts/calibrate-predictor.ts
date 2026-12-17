// node scripts/calibrate-predictor.ts [--diagnose | --ablate | --temperature | --clear-times | --human <file>]
// --report: score the frozen table. No flag: fit on fit seeds and report fit/dev/held-out error.
import { readFileSync } from 'node:fs';
import { close, cover, dodgy, mobile, walk } from '../src/crawler/bots.ts';
import type { BotParams } from '../src/crawler/bots.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { SETTINGS } from '../src/crawler/difficulty.ts';
import { experimentPlanner } from '../src/crawler/experiment.ts';
import type { Bot, Director } from '../src/crawler/experiment.ts';
import { PREDICTOR_COEFFICIENTS, PREDICTOR_FEATURES as names } from '../src/crawler/planner.ts';
import { createGame, DT, equipWeapon, step } from '../src/crawler/simulation.ts';
import type { Game, RoomLog } from '../src/crawler/simulation.ts';
import { distance } from '../src/crawler/geometry.ts';

const bots:Bot[] = [mobile,cover,close,dodgy], depths = [1,3,6], directors:Director[] = ['A','B','C'];
const weapons = Object.keys(WEAPONS) as Weapon[];
const flag = process.argv[2];
interface Sample { features:readonly number[]; loss:number; time:number; cleared:boolean }
interface Case { seed:number; weapon:Weapon; depth:number; director:Director; bot:Bot; params:BotParams }

function cases(seeds:readonly number[], heldOut=false, director?:Director):Case[] {
  return depths.flatMap(depth => weapons.flatMap(weapon => seeds.map((seed,i) => ({
    seed,weapon,depth,director:director ?? directors[i%3],bot:bots[i%4],
    params:heldOut ? SETTINGS.bots.heldOut[i%2] : SETTINGS.bots.default,
  }))));
}

/** One three-room stretch. A room unfinished at the limit is dropped: its loss is only a lower bound. */
function run(c:Case, seconds:number, cheats:Game['cheats']={}, watch?:(game:Game,tick:number)=>void) {
  const {planner,log} = experimentPlanner(c.director);
  const game = createGame(c.seed,planner,cheats);
  game.depth = c.depth;
  equipWeapon(game,c.weapon);
  let roomStart = 0;
  for (let tick=0; tick<3*seconds/DT; tick++) {
    const before = game.room+game.slot;
    step(game,game.doorOpen || game.room !== 'combat' ? walk(game) : c.bot(game,c.params));
    if (before !== game.room+game.slot) roomStart = tick;
    watch?.(game,tick);
    if (game.status === 'dead' || game.rooms.length === 3) return {game,log,timedOut:false};
    if (game.room === 'combat' && !game.doorOpen && tick-roomStart > seconds/DT) break;
  }
  return {game,log,timedOut:true};
}
const sample = (row:RoomLog):Sample => ({features:row.features,loss:Math.min(1,row.observed),time:row.time,cleared:row.cleared});
function collect(set:Case[]) {
  let deaths = 0, timedOut = 0;
  const samples = set.flatMap(c => {
    const result = run(c,SETTINGS.experiment.maxRoomSeconds);
    deaths += Number(result.game.status === 'dead'); timedOut += Number(result.timedOut);
    return result.game.rooms.map(sample);
  });
  console.log(`${samples.length} rooms, ${deaths} deaths, ${timedOut} timed-out stretches`);
  return samples;
}

// Coordinate descent: non-negative least squares keeps the designed direction of each effect.
function fit(samples:Sample[], keep:readonly number[]):number[] {
  const columns = names.map((_,index) => samples.map(s => s.features[index]));
  const norms = columns.map(column => column.reduce((sum,value) => sum+value*value,0));
  const residual = samples.map(s => s.loss), coefficients = names.map(() => 0);
  for (let iteration=0; iteration<2000; iteration++) {
    let largest = 0;
    for (const index of keep) {
      if (!norms[index]) continue;
      const column = columns[index];
      const updated = Math.max(0,coefficients[index]+column.reduce((sum,v,row) => sum+v*residual[row],0)/norms[index]);
      const change = updated-coefficients[index];
      coefficients[index] = updated;
      largest = Math.max(largest,Math.abs(change));
      for (let row=0; row<residual.length; row++) residual[row] -= change*column[row];
    }
    if (largest < 1e-10) break;
  }
  return coefficients;
}
const mean = (values:number[]) => values.reduce((a,b) => a+b,0)/values.length;
const predict = (s:Sample, c:readonly number[]) => Math.max(0,Math.min(1,s.features.reduce((sum,f,i) => sum+f*c[i],0)));
const mae = (set:Sample[], c:readonly number[]) => mean(set.map(s => Math.abs(predict(s,c)-s.loss)));
function report(label:string, set:Sample[], c:readonly number[], guess:number) {
  console.log(`${label}: ${set.length} rooms, MAE ${mae(set,c).toFixed(4)}, constant-guess MAE ${mean(set.map(s => Math.abs(guess-s.loss))).toFixed(4)}`);
}

function diagnose() {
  const table = new Map<string,number>(), set = [...cases(SETTINGS.seeds.fit),...cases(SETTINGS.seeds.dev)];
  let found = 0;
  for (const c of set) {
    const first = run(c,150);
    if (!first.timedOut) continue;
    found++;
    const slot = first.game.slot;
    let at = {x:0,y:0}, moved = Infinity, hp = 0, idle = 0, noDamage = 0, kind = '';
    let detail = '';
    const again = run(c,1500,{invulnerable:true},(game,tick) => {
      if (kind || game.slot !== slot || game.room !== 'combat' || game.doorOpen || tick%600 !== 0) return;
      const total = game.enemies.reduce((sum,e) => sum+e.hp,0);
      moved = distance(game.player,at); const dealt = hp-total;
      const pending = game.plan!.waves.reduce((sum,w,i) => sum+w.spawns.length-(game.roomState.cursors[i] ?? 0),0);
      idle = !game.enemies.length && pending ? idle+1 : 0;
      noDamage = tick && game.enemies.length && dealt === 0 ? noDamage+1 : 0;
      if (idle >= 2) kind = 'spawn-blocked';
      else if (noDamage >= 2) kind = moved < 20 ? 'stuck' : 'no-damage';
      if (kind) detail = game.enemies.map(e => `${e.kind}:${e.phase}`).join(',')+` pending ${pending}`;
      at = {x:game.player.x,y:game.player.y}; hp = total;
    });
    if (!kind) kind = again.timedOut ? 'unfinished' : 'slow';
    const key = `${kind} | ${c.bot.name} | ${c.weapon} | depth ${c.depth}`;
    table.set(key,(table.get(key) ?? 0)+1);
    if (detail) console.log(`  ${key} | seed ${c.seed} room ${slot+1} | ${detail}`);
  }
  console.log(`${found} of ${set.length} stretches timed out`);
  for (const [key,count] of [...table].sort()) console.log(`${count}  ${key}`);
}

if (flag === '--human') {
  const data = JSON.parse(readFileSync(process.argv[3],'utf8'));
  const rows:RoomLog[] = data.rooms.filter((r:RoomLog) => r.features?.length && Number.isFinite(r.observed));
  if (!rows.length) throw new Error('No rooms with features in that file.');
  const same = JSON.stringify(data.featureNames) === JSON.stringify(names);
  if (!same) console.log('Feature list differs from this build; scoring the logged predictions only.');
  const set = rows.map(sample), errors = rows.map(r => Math.abs((same ? predict(sample(r),PREDICTOR_COEFFICIENTS) : r.predicted)-Math.min(1,r.observed)));
  const guess = mean(set.map(s => s.loss));
  console.log(`human: ${rows.length} rooms, MAE ${mean(errors).toFixed(4)}, constant-guess MAE ${mean(set.map(s => Math.abs(guess-s.loss))).toFixed(4)}`);
} else if (flag === '--diagnose') diagnose();
else if (flag === '--ablate') {
  // Backward elimination on dev error. Weapon columns stay: they are the intercept.
  const train = collect(cases(SETTINGS.seeds.fit)), dev = collect(cases(SETTINGS.seeds.dev));
  let keep = names.map((_,i) => i), current = mae(dev,fit(train,keep));
  console.log(`all features: dev MAE ${current.toFixed(4)}`);
  for (;;) {
    const trials = keep.filter(i => !names[i].startsWith('base:')).map(drop => ({drop,error:mae(dev,fit(train,keep.filter(i => i !== drop)))}));
    trials.sort((a,b) => a.error-b.error);
    if (!trials.length || trials[0].error > current+0.002) break;
    keep = keep.filter(i => i !== trials[0].drop);
    console.log(`drop ${names[trials[0].drop]}: dev MAE ${trials[0].error.toFixed(4)}`);
    current = Math.min(current,trials[0].error);
  }
  console.log('keep',keep.map(i => names[i]).join(', '));
} else if (flag === '--temperature') {
  const values = cases(SETTINGS.seeds.dev,false,'C').flatMap(c => {
    const {planner,log} = experimentPlanner('C'), game = createGame(c.seed,planner);
    game.depth = c.depth; equipWeapon(game,c.weapon);
    return log.map(call => call.plan.uphill ?? 0).filter(Boolean);
  });
  const typical = mean(values);
  console.log(`requests ${values.length}, mean uphill ${typical.toFixed(5)}, tStart ${(typical/Math.LN2).toFixed(5)}, tEnd ${(typical/Math.LN2/80).toFixed(6)}`);
} else if (flag === '--clear-times') {
  const times = collect(cases(SETTINGS.seeds.dev,false,'A')).filter(s => s.cleared).map(s => s.time).sort((a,b) => a-b);
  console.log(`cleared ${times.length}, p33 ${times[Math.floor(times.length/3)].toFixed(1)}s, p67 ${times[Math.floor(2*times.length/3)].toFixed(1)}s`);
} else {
  const train = collect(cases(SETTINGS.seeds.fit));
  const used = names.map((_,i) => i);
  // --report scores the frozen table; its fit rows only supply the constant guess.
  const coefficients = flag === '--report' ? [...PREDICTOR_COEFFICIENTS] : fit(train,used);
  console.log(JSON.stringify(coefficients.map(v => Number(v.toFixed(5)))));
  const guess = mean(train.map(s => s.loss));
  report('fit',train,coefficients,guess);
  report('dev',collect(cases(SETTINGS.seeds.dev)),coefficients,guess);
  report('held-out (frozen table, variant bots)',collect(cases(SETTINGS.seeds.heldOut,true)),PREDICTOR_COEFFICIENTS,guess);
}
