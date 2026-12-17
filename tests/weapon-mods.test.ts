import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrip, stepStrip } from '../src/crawler/strip.ts';
import { drawModOffer } from '../src/crawler/planner.ts';
import { MODS, modsFor } from '../src/crawler/mods.ts';
import type { WeaponMod } from '../src/crawler/mods.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Weapon } from '../src/crawler/content.ts';
import { RENEWED_WEAPONS } from '../src/crawler/content.ts';
import { ATTACK_CLIPS } from '../src/crawler/weaponMotion.ts';
import { DT } from '../src/crawler/simulation.ts';
import type { RoomPlan } from '../src/crawler/planner.ts';

const room:RoomPlan = {shell:'court',cover:1,walls:[],waves:[],budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false};
const commits = [0,1,2].map(index => ({index,key:'k'+index,plan:room}));
const make = (weapon:Weapon,mods:WeaponMod[]=[],renewed=false) => {
  const run = createStrip(11,commits as never,{tide:false,living:false,memory:null,gated:true,weapon},false,renewed);
  if (mods.length) run.game.player.build!.mods = [...mods];
  return run;
};
const fire = (run:ReturnType<typeof make>,n:number) => { for (let i=0;i<n;i++) stepStrip(run,{fire:true,aimX:400,aimY:0}); };
const own = (run:ReturnType<typeof make>) => run.game.projectiles.filter(p => p.owner === 'player');

test('every weapon has mods and every mod names its own weapon', () => {
  for (const weapon of Object.keys(WEAPONS) as Weapon[]) assert.ok(modsFor(weapon).length >= 2,weapon);
  for (const mod of Object.keys(MODS) as WeaponMod[]) assert.ok(MODS[mod].tags.length > 0 && MODS[mod].description.length > 0);
});

test('drawModOffer is deterministic, distinct, on-weapon and skips owned mods', () => {
  const build = make('reed').game.player.build!;
  const a = drawModOffer(build,5,3), b = drawModOffer(build,5,3);
  assert.deepEqual(a,b);
  assert.equal(new Set(a).size,2);
  assert.ok(a.every(mod => MODS[mod].weapon === 'reed'));
  const rest = drawModOffer({...build,mods:[a[0]]},5,3);
  assert.ok(!rest.includes(a[0]));
  assert.equal(drawModOffer({...build,mods:modsFor('reed')},5,3).length,0);
});

test('an open mod offer freezes the sim until a pick, which grants the mod', () => {
  const run = make('echo');
  run.modChoice = {index:0,choices:['twinBells','ricochetStorm']};
  const tick = run.game.tick, hp = run.game.player.hp;
  for (let i=0;i<30;i++) stepStrip(run,{moveX:1,fire:true});
  assert.equal(run.game.tick,tick);
  assert.equal(run.game.player.hp,hp);
  stepStrip(run,{pick:1});
  assert.equal(run.modChoice,undefined);
  assert.deepEqual(run.game.player.build!.mods,['ricochetStorm']);
});

test('twinBells fires two softer bells; ricochetStorm adds bounces', () => {
  const plain = make('echo'), twin = make('echo',['twinBells']), storm = make('echo',['ricochetStorm']);
  for (const run of [plain,twin,storm]) fire(run,2);
  assert.equal(own(twin).length,2);
  assert.ok(own(twin)[0].damage < own(plain)[0].damage);
  assert.equal(own(storm)[0].bounces,own(plain)[0].bounces+2);
});

test('wideFan, shellBurst and razorEdge reshape the fan', () => {
  const wide = make('fan',['wideFan']), burst = make('fan',['shellBurst']), edge = make('fan',['razorEdge']), plain = make('fan');
  for (const run of [wide,burst,edge,plain]) fire(run,2);
  assert.equal(own(wide).length,7);
  assert.equal(own(plain).length,5);
  assert.equal(own(burst)[0].pierce,1);
  assert.equal(own(edge)[0].bounces,1);
});

test('twinRings throws two rings; tidalSlam widens the mortar blast; trident fires three lances', () => {
  const rings = make('chakram',['twinRings']); fire(rings,2);
  assert.equal(own(rings).length,2);
  const slam = make('mortar',['tidalSlam']); fire(slam,3);
  assert.equal(own(slam)[0]?.radius,72);
  const lance = make('lance',['trident']);
  for (let i=0;i<60;i++) stepStrip(lance,{fire:true,aimX:400,aimY:0});
  stepStrip(lance,{aimX:400,aimY:0});
  assert.equal(own(lance).length,3);
});

test('needleBurst makes every eighth dart a five-needle burst; lungBurst spits six on release', () => {
  const needle = make('reed',['needleBurst']);
  for (let i=0;i<400 && needle.game.player.shots < 8;i++) stepStrip(needle,{fire:true,aimX:400,aimY:0});
  assert.equal(needle.game.player.shots,8);
  const lung = make('reed',['lungBurst']);
  for (let i=0;i<90;i++) stepStrip(lung,{fire:true,aimX:400,aimY:0});
  const before = own(lung).length;
  stepStrip(lung,{aimX:400,aimY:0});
  assert.equal(own(lung).length-before,6);
});

test('renewed weapon offers contain three distinct current mods and accept the third choice', () => {
  for (const weapon of Object.keys(WEAPONS) as Weapon[]) {
    const run = make(weapon,[],true), build = run.game.player.build!;
    const choices = drawModOffer(build,5,3,true);
    assert.equal(new Set(choices).size,3);
    assert.equal(modsFor(weapon,true).length,5);
    assert.ok(choices.every(mod => MODS[mod].weapon===weapon));
    run.modChoice = {index:0,choices};
    stepStrip(run,{pick:2});
    assert.deepEqual(build.mods,[choices[2]]);
  }
});

test('Dart Pipe held fire strengthens the next shot and remains deliberate', () => {
  const run = make('reed',[],true);
  fire(run,47);
  assert.equal(run.game.player.shots,2);
  assert.equal(run.game.live.steadyTriggers,1);
  assert.ok(own(run).some(shot => shot.damage===32.5));
});

test('a Bell Sling click commits one full wind-up; dodging cancels it', () => {
  const run = make('echo',[],true), aim = {aimX:400,aimY:0}, windup = ATTACK_CLIPS.echo.windup;
  stepStrip(run,{...aim,fire:true});
  for (let i=1;i<windup;i++) stepStrip(run,aim);
  assert.equal(run.game.player.shots,0);
  stepStrip(run,aim);
  assert.equal(run.game.player.shots,1);
  assert.equal(own(run).length,1);

  const canceled = make('echo',[],true);
  stepStrip(canceled,{...aim,fire:true});
  stepStrip(canceled,{...aim,dodge:true});
  for (let i=0;i<=windup;i++) stepStrip(canceled,aim);
  assert.equal(canceled.game.player.shots,0);
  assert.equal(canceled.game.player.attackReleaseTick,undefined);
});

test('holding Bell Sling preserves the interval between releases', () => {
  const run = make('echo',[],true), ticks:number[] = [];
  for (let i=0;i<210;i++) {
    const shots=run.game.player.shots;
    fire(run,1);
    if(run.game.player.shots>shots) ticks.push(run.game.tick);
  }
  assert.ok(ticks.length>=4);
  assert.equal(ticks[0],1+ATTACK_CLIPS.echo.windup);
  for (let i=1;i<ticks.length;i++) {
    assert.equal(ticks[i]-ticks[i-1],Math.ceil(RENEWED_WEAPONS.echo.cooldown/DT));
  }
});
