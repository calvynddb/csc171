import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRY, EXIT } from '../src/crawler/planner.ts';
import type { Point, Rect, RoomPlan, Wave } from '../src/crawler/planner.ts';
import { commitChunk, createStrip, stepStrip, stripHash, toWorld } from '../src/crawler/strip.ts';
import type { StripCommit, StripRun } from '../src/crawler/strip.ts';
import { addZone, damageEnemy, spawnProjectile } from '../src/crawler/combat.ts';
import { spawnEnemy } from '../src/crawler/simulation.ts';
import type { Enemy } from '../src/crawler/simulation.ts';
import type { Kind, Affix } from '../src/crawler/content.ts';

const PADS = [{x:120,y:78},{x:680,y:78},{x:120,y:142},{x:680,y:142}];
const spawn = (x:number, y:number, kind:Kind='siltMortar', affix:Affix|null=null) => ({x,y,kind,affix});
const entry = (...spawns:Wave['spawns']):Wave => ({trigger:'entry',at:0,spawns,altPads:PADS});
const plan = (waves:Wave[]=[], walls:Rect[]=[]):RoomPlan =>
  ({shell:'court',cover:1,walls,waves,budget:6,target:0.1,opportunity:'',counters:[],predictedLoss:0.2,score:0,fallback:false});
const commit = (index:number, value=plan()):StripCommit => ({index,key:'k'+index,plan:value});

function strip(plans:RoomPlan[]=[plan(),plan(),plan()]): StripRun {
  const run = createStrip(171,plans.map((value,index) => commit(index,value)));
  run.game.cheats.invulnerable = true;
  return run;
}
/** Places the player and advances one fixed step. */
function at(run:StripRun, point:Point, ticks=1): void {
  Object.assign(run.game.player,point);
  for (let i=0; i<ticks; i++) stepStrip(run,{});
}
const all = (run:StripRun) => [...run.game.enemies,...run.parked];
const south = {x:400,y:300}, second = {x:400,y:-100}, third = {x:400,y:-600}, fourth = {x:400,y:-1000};
const find = (run:StripRun, home:number) => all(run).filter(enemy => enemy.homeChunk === home);

test('entry with survivors preserves position ids cooldowns projectile zone and effect', () => {
  const run = strip([plan([entry(spawn(300,100))]),plan([entry(spawn(300,100))]),plan()]);
  const game = run.game, [survivor] = game.enemies;
  assert.deepEqual([survivor.phase,survivor.homeChunk,run.chunks[1].entered],['reveal',0,false]);
  game.player.itemCooldown = 5; game.player.dodgeCooldown = 1;
  const shot = spawnProjectile(game,{x:100,y:200,vx:0,vy:0,life:5,bounces:0,damage:1,owner:'player',source:'echo',motion:'shot',pierce:0});
  const zone = addZone(game,{kind:'smoke',x:500,y:200,r:20,life:5,maxLife:5,owner:'player',slow:0,dps:0,blocksSight:false,armIn:0});
  game.effects.push({kind:'bell',x:500,y:200,radius:10,life:5,maxLife:5});
  const nextId = game.nextId;
  at(run,second);
  assert.deepEqual({x:game.player.x,y:game.player.y},second);
  assert.equal(game.enemies[0],survivor);
  assert.deepEqual([survivor.x,survivor.y,survivor.id],[300,100,1]);
  assert.ok(game.player.itemCooldown > 4.9 && game.player.dodgeCooldown > 0.9 && game.player.invulnerable < 0.8);
  assert.ok(game.projectiles.includes(shot) && game.zones.includes(zone) && game.effects.some(effect => effect.kind === 'bell'));
  const born = find(run,1)[0];
  assert.deepEqual([born.id,born.x,born.y],[nextId,300,-348]);
  assert.equal(game.events.find(event => event.type === 'wave')!.y,ENTRY.y-448);
});

test('backtracking never respawns an entry wave', () => {
  const run = strip([plan([entry(spawn(300,100))]),plan([entry(spawn(300,100))]),plan()]);
  at(run,second); const ids = all(run).map(enemy => enemy.id).sort();
  const clock = run.chunks[0].encounterTicks;
  at(run,second,10);
  assert.equal(run.chunks[0].encounterTicks,clock);
  at(run,south,5); at(run,second,5); at(run,south,5);
  assert.deepEqual(all(run).map(enemy => enemy.id).sort(),ids);
  assert.ok(run.chunks[0].encounterTicks > clock);
  assert.deepEqual([run.chunks[0].cursors,run.chunks[1].cursors],[[1],[1]]);
});

test('blocked reinforcement retries the same cursor at a translated safe pad', () => {
  const pads = [{x:120,y:78}];
  const value = plan([entry(),{trigger:'time',at:0,spawns:[spawn(400,100)],altPads:pads}]);
  const run = strip([plan(),value,plan()]), original = JSON.stringify(value);
  at(run,{x:120,y:-300},5);
  assert.deepEqual([find(run,1).length,run.chunks[1].cursors[1]],[0,0]);
  at(run,{x:700,y:-100});
  const born = find(run,1)[0];
  assert.deepEqual([born.x,born.y,born.phase,run.chunks[1].cursors[1]],[120,-370,'reveal',1]);
  assert.equal(JSON.stringify(run.chunks[1].plan),original);
  assert.equal(JSON.stringify(value),original);
});

test('parked enemies and children retain ownership without consuming a different encounter cap', () => {
  const run = strip([plan([entry(spawn(300,100,'swarmling'))]),plan(),plan([entry(spawn(300,100))])]);
  at(run,south,2);
  assert.equal(find(run,0).length,3);
  const parent = find(run,0)[0];
  for (let i=0; i<6; i++) spawnEnemy(run.game,spawn(0,0),{x:60+i*40,y:200},0);
  at(run,third);
  assert.equal(run.parked.length,9);
  assert.equal(run.game.parked,run.parked);
  assert.ok(run.parked.every(enemy => enemy.homeChunk === 0));
  assert.equal(find(run,2).length,1);
  // A splitting enemy beside nine parked packmates cannot exceed its own encounter's cap.
  const splitter = spawnEnemy(run.game,spawn(0,0,'mudskipper','splitting'),{x:300,y:-600},0);
  damageEnemy(run.game,splitter,1000,null);
  assert.equal(find(run,0).filter(enemy => enemy.hp > 0).length,9);
  const other = spawnEnemy(run.game,spawn(0,0,'mudskipper','splitting'),{x:500,y:-600},2);
  damageEnemy(run.game,other,1000,null);
  assert.equal(find(run,2).filter(enemy => enemy.hp > 0 && enemy.kind === 'swarmling').length,2);
  assert.ok(parent.hp > 0);
});

test('a pursuer crossing a seam stays active and a distant survivor resumes once', () => {
  const run = strip([plan([entry(spawn(100,100,'acolyte'),spawn(600,100))]),plan(),plan()]);
  at(run,south,60);
  const [acolyte,pursuer] = find(run,0) as Enemy[];
  assert.ok(run.game.zones.some(zone => zone.kind === 'aura'));
  pursuer.y = -500;
  at(run,third);
  assert.ok(run.game.enemies.includes(pursuer));
  assert.deepEqual(run.parked,[acolyte]);
  assert.ok(!run.game.zones.some(zone => zone.kind === 'aura'));
  const frozen = JSON.stringify(acolyte);
  at(run,third,20);
  assert.equal(JSON.stringify(acolyte),frozen);
  at(run,second);
  assert.equal(run.game.enemies.filter(enemy => enemy === acolyte).length,1);
  assert.equal(run.parked.length,0);
  assert.deepEqual(run.game.enemies.map(enemy => enemy.id),[acolyte.id,pursuer.id]);
  assert.equal(run.game.zones.filter(zone => zone.kind === 'aura').length,1);
});

test('one forward window folds gross damage and heals once despite recrossing', () => {
  const run = strip(), game = run.game;
  game.player.hp = 50; game.live.damageTaken = 20; game.grossDamage = 20;
  at(run,{x:400,y:ENTRY.y-447});
  assert.equal(run.windowsClosed,0);
  at(run,{x:400,y:ENTRY.y-448});
  assert.deepEqual([run.windowsClosed,game.player.hp,game.healing,game.entryHp,game.profile.rooms],[1,56,6,56,1]);
  assert.equal(game.profile.lossFraction,0.2);
  assert.deepEqual([game.grossDamage,game.live.damageTaken],[20,0]);
  assert.ok(Math.abs(game.profile.skill-(0.3+0.7*0.2/0.2))<1e-9);
  const hash = JSON.stringify(game.profile);
  at(run,south,3); at(run,{x:400,y:ENTRY.y-448},3);
  assert.deepEqual([run.windowsClosed,game.player.hp,JSON.stringify(game.profile)],[1,56,hash]);
  assert.equal(game.depth,1);
});

test('lethal damage wins over healing and completion', () => {
  const run = strip();
  for (let index=3; index<24; index++) commitChunk(run,commit(index));
  run.game.player.hp = 0;
  at(run,toWorld(23,EXIT));
  assert.deepEqual([run.game.status,run.finished,run.windowsClosed,run.game.player.hp],['dead',false,0,0]);
  const hash = stripHash(run);
  stepStrip(run,{moveX:1});
  assert.equal(stripHash(run),hash);
});

test('the north marker finishes with enemies alive and no room transitions', () => {
  const run = strip([plan([entry(spawn(300,100))]),plan(),plan()]);
  assert.throws(() => commitChunk(run,commit(1)));
  assert.throws(() => commitChunk(run,commit(4)));
  const events:string[] = [];
  for (let index=3; index<24; index++) commitChunk(run,commit(index));
  assert.throws(() => commitChunk(run,commit(24)));
  for (let index=0; index<24; index++) { at(run,toWorld(index,south)); events.push(...run.game.events.map(event => event.type)); }
  at(run,toWorld(23,EXIT)); events.push(...run.game.events.map(event => event.type));
  assert.deepEqual([run.finished,run.furthestChunk,run.windowsClosed],[true,23,23]);
  assert.ok(all(run).some(enemy => enemy.hp > 0));
  assert.ok(!events.includes('clear'));
  assert.deepEqual([run.game.boss,run.game.rooms,run.game.doorOpen,run.game.room],[null,[],false,'combat']);
  const time = run.game.time;
  stepStrip(run,{});
  assert.equal(run.game.time,time);
});

test('perimeter walls and jambs are not counted as cover', () => {
  const shoot = (walls:Rect[], player:Point) => {
    const run = strip([plan([entry(spawn(400,100))],walls),plan(),plan()]);
    Object.assign(run.game.player,player);
    stepStrip(run,{fire:true,aimX:player.x,aimY:player.y-100});
    return [run.game.live.shots,run.game.live.coverOpportunities,run.game.live.coverShots];
  };
  assert.deepEqual(shoot([],{x:40,y:35}),[1,0,0]);
  assert.deepEqual(shoot([{x:350,y:160,w:100,h:20}],{x:400,y:230}),[1,1,1]);
});

test('pause and resume never advance combat', () => {
  const run = strip([plan([entry(spawn(300,100))]),plan(),plan()]);
  at(run,south,3);
  const before = [run.game.tick,JSON.stringify([run.game.player,run.game.enemies,run.chunks])];
  stepStrip(run,{pause:true});
  assert.equal(run.game.paused,true);
  stepStrip(run,{moveY:-1,fire:true});
  stepStrip(run,{pause:true});
  assert.equal(run.game.paused,false);
  assert.deepEqual([run.game.tick,JSON.stringify([run.game.player,run.game.enemies,run.chunks])],before);
});

test('a queued entry-wave enemy retries its authored position first', () => {
  const value = plan([{trigger:'entry',at:0,spawns:[spawn(400,100)],altPads:[{x:400,y:200}]}]);
  const run = strip([plan(),value,plan()]);
  at(run,{x:400,y:-300},5);
  assert.equal(find(run,1).length,0);
  at(run,{x:400,y:-130});
  assert.deepEqual(find(run,1).map(enemy => [enemy.x,enemy.y]),[[400,-348]]);
});

test('a dodge in progress across a window threshold is counted once', () => {
  const run = strip();
  Object.assign(run.game.player,{x:400,y:ENTRY.y-436});
  stepStrip(run,{dodge:true,moveY:-1});
  assert.equal(run.game.live.dodges,1);
  stepStrip(run,{moveY:-1});
  assert.equal(run.windowsClosed,1);
  assert.ok(run.game.player.dodgeTime > 0);
  stepStrip(run,{moveY:-1});
  assert.equal(run.game.live.dodges,0);
});
