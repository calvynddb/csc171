// Fixed development fixture for comparing independent and coordinated enemy behavior.
// Run with: node scripts/coordination-baseline.ts
import { ENEMIES } from '../src/crawler/content.ts';
import { STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { attackPressure, ENEMY_AI } from '../src/crawler/enemies.ts';
import { distance, lineOfSight } from '../src/crawler/geometry.ts';
import type { Point, RoomPlan } from '../src/crawler/planner.ts';
import { DT } from '../src/crawler/simulation.ts';
import { createStrip, stepStrip } from '../src/crawler/strip.ts';

const seed = STRIP_SETTINGS.seeds.dev[0];
const seconds = 12;
const room:RoomPlan = {
  shell:'court', cover:0, walls:[], budget:5, target:0.1, opportunity:'', counters:[],
  predictedLoss:0.1, score:0, fallback:false,
  waves:[{trigger:'entry',at:0,spawns:[
    {kind:'warden',x:180,y:280,affix:null}, {kind:'harrier',x:520,y:170,affix:null},
  ],altPads:[{x:140,y:120},{x:660,y:120}]}],
};

function meleeSpacing(coordinated:boolean) {
  const meleeRoom:RoomPlan={...room,waves:[{trigger:'entry',at:0,spawns:[
    {kind:'mudskipper',x:200,y:280,affix:null},{kind:'mudskipper',x:600,y:280,affix:null},
  ],altPads:[]}]};
  const run=createStrip(seed,[{index:0,key:'melee-spacing',plan:meleeRoom}],{gated:true,tide:false,living:false,memory:null,weapon:'mortar'});
  const {game}=run;
  if(coordinated) game.renewedKit=true; else delete game.renewedKit;
  game.walls=[]; game.arena=undefined; Object.assign(game.player,{x:400,y:335}); game.time=10;
  const pair=game.enemies.filter(enemy=>enemy.kind==='mudskipper');
  for(const enemy of pair) { delete enemy.entry; Object.assign(enemy,{phase:'idle',timer:100,born:-100}); }
  for(let tick=0;tick<120;tick++) { for(const enemy of pair) ENEMY_AI.mudskipper.update(game,enemy); game.time+=DT; }
  return Math.round(distance(pair[0],pair[1]));
}

function shieldsLine(shooter:Point,guard:Point,player:Point) {
  const dx=player.x-shooter.x,dy=player.y-shooter.y;
  const gx=guard.x-shooter.x,gy=guard.y-shooter.y;
  const projection=(gx*dx+gy*dy)/(dx*dx+dy*dy);
  return projection>0 && projection<1 && Math.hypot(gx-projection*dx,gy-projection*dy)<=ENEMIES.warden.radius;
}

function measure(pattern:'approach'|'lateral',coordinated:boolean) {
  const commits=[0,1,2].map(index=>({index,key:'coordination-'+index,plan:index===0?room:{...room,waves:[]}}));
  const run=createStrip(seed,commits,{gated:true,tide:false,living:false,memory:null,weapon:'reed'});
  const {game}=run;
  if (coordinated) game.renewedKit=true; else delete game.renewedKit;
  game.cheats.invulnerable=true;
  Object.assign(game.player,{x:400,y:335});
  for(const spawn of room.waves[0].spawns) {
    const enemy=game.enemies.find(candidate=>candidate.kind===spawn.kind)!;
    delete enemy.entry;
    Object.assign(enemy,{x:spawn.x,y:spawn.y,phase:'idle',timer:0});
  }
  const guard=game.enemies.find(enemy=>enemy.kind==='warden')!;
  const shooter=game.enemies.find(enemy=>enemy.kind==='harrier')!;
  const shots=new Set<number>();
  let exposedTicks=0,shieldedTicks=0,peakPressure=0;
  for(let tick=0;tick<Math.round(seconds/DT);tick++) {
    stepStrip(run,pattern==='approach'?{moveY:-1}:{moveX:Math.floor(tick/65)%2===0?1:-1});
    const {player}=game;
    const live=STRIP_SETTINGS.live;
    const sightline=distance(shooter,player)<=(live.engage.harrier ?? live.engageDefault) &&
      Math.abs(shooter.y-player.y)<=live.view &&
      lineOfSight(shooter,player,game.walls,game.zones);
    if(sightline) {
      if(shieldsLine(shooter,guard,player)) shieldedTicks++;
      else exposedTicks++;
    }
    for(const shot of game.projectiles) if(shot.ownerId===shooter.id) shots.add(shot.id);
    peakPressure=Math.max(peakPressure,[...attackPressure(game).values()].reduce((sum,cost)=>sum+cost,0));
  }
  return {mode:coordinated?'coordinated':'independent',movement:pattern,exposedSeconds:Number((exposedTicks*DT).toFixed(2)),
    shieldedSeconds:Number((shieldedTicks*DT).toFixed(2)),harrierProjectiles:shots.size,peakPressure};
}

console.log(`Matched Warden + Harrier, dev seed ${seed}, ${seconds}s per path, invulnerable player`);
const spacingIndependent=meleeSpacing(false),spacingCoordinated=meleeSpacing(true);
if(spacingCoordinated<=spacingIndependent) throw new Error('Coordination failed to space the melee pair');
console.log(`Clay Floodpot melee spacing (2 s): independent ${spacingIndependent}px, coordinated ${spacingCoordinated}px`);
const results=[measure('approach',false),measure('approach',true),measure('lateral',false),measure('lateral',true)];
for(const pattern of ['approach','lateral'] as const) {
  const independent=results.find(result=>result.movement===pattern && result.mode==='independent')!;
  const coordinated=results.find(result=>result.movement===pattern && result.mode==='coordinated')!;
  if(coordinated.shieldedSeconds<=independent.shieldedSeconds) throw new Error(`No shield coverage improvement for ${pattern}`);
  if(coordinated.peakPressure>1) throw new Error(`Attack pressure budget exceeded for ${pattern}`);
}
console.table(results);
