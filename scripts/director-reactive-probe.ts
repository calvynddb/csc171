// Fixed development-only sensitivity probe. This deliberately uses the archived gated, tidal fit harness.
import { mkdirSync, writeFileSync } from 'node:fs';
import { mobile } from '../src/crawler/bots.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';
import { fitPlanner, runStrip } from '../src/crawler/experiment.ts';
import type { Bot } from '../src/crawler/experiment.ts';
import { collides, distance, lineOfSight } from '../src/crawler/geometry.ts';
import { planRules } from '../src/crawler/planner.ts';
import type { Point } from '../src/crawler/planner.ts';
import { plannerFor } from '../src/crawler/search.ts';
import { PLAYER_RADIUS } from '../src/crawler/simulation.ts';
import type { Game } from '../src/crawler/simulation.ts';

const SEEDS = [1001,1002,1003] as const;
const WEAPONS = ['echo','fan'] as const;
const ALGORITHMS = ['rules','hill','sa'] as const;
const CHUNKS = 8, REACT_TICKS = 12, VIEW = 320;
const OUT = 'research/results/reactive-director-probe-2026-12-09';
const live = STRIP_SETTINGS.live;
type Shape = {id:string; origin:Point; r:number; length?:number; angle?:number; imminent:boolean};

function visibleThreats(game:Game):Shape[] {
  const player = game.player, shapes:Shape[] = [];
  for (const e of game.enemies) {
    if (e.hp<=0 || e.phase!=='telegraph' || e.lock===undefined || distance(player,e)>VIEW || !lineOfSight(e,player,game.walls)) continue;
    const id = 'enemy:'+e.id, imminent=e.lock<=0;
    const lane = (angle:number,length:number,r:number,suffix:string) => shapes.push({id:id+suffix,origin:e,r,angle,length,imminent});
    const ring = (origin:Point,r:number,suffix:string) => shapes.push({id:id+suffix,origin,r,imminent});
    if (e.kind==='caster'||e.kind==='harrier') {
      const spread=e.kind==='caster'?live.caster.spread : game.tacticalKit ? (e.action==='spread'?STRIP_SETTINGS.tactical.harrier.spread:[0]) : live.harrier.spread;
      spread.forEach((n,i)=>lane(e.angle+n,950,6,':'+i));
    } else if (e.kind==='warden'&&e.action==='charge') {
      const w=STRIP_SETTINGS.tactical.warden;
      lane(e.angle,live.guard.dash*w.chargeSeconds+w.chargeReach,w.chargeReach,':charge');
    } else if (e.kind==='mudskipper' || e.kind==='lamprey' || e.kind==='swarmling') lane(e.angle,135,14,':close');
    else if (e.kind==='barbel') ring(e,live.barbel.reach,':ring');
    else if (e.kind==='shellDrake') ring({x:e.aimX,y:e.aimY},live.lob.radius,':landing');
    else if (e.kind==='siltMortar') e.landings?.forEach((p,i)=>ring(p,live.lob.radius,':landing'+i));
  }
  // These are visible ground footprints, not hidden aim targets or future projectiles.
  for (const z of game.zones) {
    if (z.owner!=='enemy' || !['net','mine','mark','flood'].includes(z.kind) || distance(player,z)>VIEW) continue;
    if (z.w&&z.h&&z.angle!==undefined) {
      const t=z.w/2;
      shapes.push({id:'zone:'+z.id,origin:{x:z.x-t*Math.cos(z.angle),y:z.y-t*Math.sin(z.angle)},
        r:z.h/2,angle:z.angle,length:z.w,imminent:z.armIn<=0});
    } else shapes.push({id:'zone:'+z.id,origin:z,r:z.r,imminent:z.armIn<=0});
  }
  return shapes;
}

function hazard(point:Point, shape:Shape):number {
  const dx=point.x-shape.origin.x, dy=point.y-shape.origin.y;
  let separation=Math.hypot(dx,dy);
  if (shape.length!==undefined && shape.angle!==undefined) {
    const ux=Math.cos(shape.angle),uy=Math.sin(shape.angle);
    const along=Math.min(shape.length,Math.max(0,dx*ux+dy*uy));
    separation=Math.hypot(dx-ux*along,dy-uy*along);
  }
  return Math.max(0,shape.r+PLAYER_RADIUS+8-separation);
}

function probe() {
  const since=new Map<string,number>();
  const action={evaluated:0,interventions:0,firePauses:0,dodges:0};
  const bot:Bot=(game,params) => {
    const base=mobile(game,params), p=game.player, shapes=visibleThreats(game);
    const seen=new Set(shapes.map(s=>s.id));
    for (const key of since.keys()) if (!seen.has(key)) since.delete(key);
    for (const s of shapes) if (!since.has(s.id)) since.set(s.id,game.tick);
    const reacted=shapes.filter(s=>game.tick-since.get(s.id)!>=REACT_TICKS);
    if (!reacted.length) return base;
    const risk=(point:Point)=>reacted.reduce((sum,s)=>sum+hazard(point,s)*(s.imminent?1.5:1),0);
    const norm=Math.hypot(base.moveX??0,base.moveY??0) || 1, bx=(base.moveX??0)/norm, by=(base.moveY??0)/norm;
    const walk=34, at=(x:number,y:number,d:number)=>({x:p.x+x*d,y:p.y+y*d});
    const valid=(x:number,y:number,d:number)=>[0.33,0.66,1].every(t=>!collides(at(x,y,d*t),PLAYER_RADIUS,game.walls,game.arena));
    const current = risk(p), planned=valid(bx,by,walk)?risk(at(bx,by,walk)):current;
    if (!(current>0 || planned>0)) return base;
    action.evaluated++;
    const directions=Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4),y:Math.sin(i*Math.PI/4)}));
    let choice:{x:number;y:number;penalty:number;danger:number}|undefined;
    for (const d of directions) {
      if (!valid(d.x,d.y,walk)) continue;
      const danger=risk(at(d.x,d.y,walk));
      const penalty=danger+(1-d.x*bx-d.y*by)*1.5;
      if (!choice||penalty<choice.penalty) choice={...d,penalty,danger};
    }
    if (!choice || choice.danger>=planned-2) return base;
    // Keep the base tactic except during a demonstrably safer move; don't consider actual cast timers, hit outcomes or planner internals.
    const dodge=game.player.dodgeCooldown<=0 && reacted.some(s=>s.imminent&&hazard(p,s)>0) &&
      choice.danger>0 && valid(choice.x,choice.y,65) && risk(at(choice.x,choice.y,65))<choice.danger-2;
    action.interventions++;
    if (base.fire) action.firePauses++;
    if (dodge) action.dodges++;
    return {...base,moveX:choice.x,moveY:choice.y,fire:false,dodge};
  };
  return {bot,action};
}

const rows=[];
for (const seed of SEEDS) {
  if (!STRIP_SETTINGS.seeds.dev.includes(seed)) throw new Error('Probe can only run on development seeds');
  for (const weapon of WEAPONS) for (const algorithm of ALGORITHMS) for (const policy of ['mobile','reactive'] as const) {
    const wrapper=probe();
    const base=algorithm==='rules'?planRules:plannerFor(algorithm,{evaluations:SETTINGS.proposals,ms:Infinity});
    const run=runStrip(seed,weapon,policy==='mobile'?mobile:wrapper.bot,SETTINGS.bots.default,fitPlanner(base),
      {gated:true,tide:true,living:true,memory:null},CHUNKS);
    rows.push({seed,weapon,algorithm,policy,died:run.died,stalled:run.stalled,ticks:run.ticks,actions:wrapper.action,
      windows:run.windows.map(w=>({index:w.index,target:w.target,observed:w.observed}))});
    console.error(seed,weapon,algorithm,policy,run.windows.length,run.died,run.stalled);
  }
}
mkdirSync(OUT,{recursive:true});
writeFileSync(OUT+'/rows.json',JSON.stringify({scope:{SEEDS,WEAPONS,ALGORITHMS,CHUNKS,REACT_TICKS,VIEW},rows},null,2)+'\n',{flag:'wx'});

