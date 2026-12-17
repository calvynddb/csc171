// Headless paired-study readiness smoke. Only regular movement/aim/attack/dodge/interact inputs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { close, mobile } from '../src/crawler/bots.ts';
import { DESCENT_GATE, DESCENT_RACKS, createDescent, startDescent, stepDescent } from '../src/crawler/descent.ts';
import { distance, lineOfSight, waypoint } from '../src/crawler/geometry.ts';
import { parseMeta } from '../src/crawler/meta.ts';
import { PLAYER_RADIUS } from '../src/crawler/simulation.ts';
import { chunkAt, chunkIndexAt, roomTop } from '../src/crawler/strip.ts';
import type { Input } from '../src/crawler/simulation.ts';
import type { RoomEntry } from '../src/crawler/sessionLog.ts';
import type { PairedResearchArm } from '../src/crawler/researchReinforcement.ts';
import { STRIP_CONTENT } from '../src/crawler/stripReplay.ts';
import { SETTINGS, STRIP_SETTINGS } from '../src/crawler/difficulty.ts';

const switched=process.argv.includes('--switch');
const enemyMoves=process.argv.includes('--enemy-moves');
const tacticControl=enemyMoves||process.argv.includes('--tactic-control');
const closeControl=tacticControl||process.argv.includes('--close-control');
const modern=closeControl||process.argv.includes('--director-v2'), free=process.argv.includes('--free');
const weapon=process.argv.includes('--fan')?'fan':'echo', seeds=modern?[1001,1002]:switched?[1001]:[1001,1002], out='research/results/paired-readiness-smoke';
const walk=(from:{x:number;y:number},point:{x:number;y:number}):Input=>({moveX:point.x-from.x,moveY:point.y-from.y});
function play(seed:number,arm:PairedResearchArm) {
  const lobby=createDescent(seed,parseMeta(null)), rack=DESCENT_RACKS.find(r=>r.weapon===weapon)!;
  const arrive=(point:{x:number;y:number},near:number)=>{
    for(let i=0;i<800&&distance(lobby.game.player,point)>near;i++)stepDescent(lobby,walk(lobby.game.player,point));
    if(distance(lobby.game.player,point)>near)throw new Error('Lobby did not reach target');
  };
  arrive(rack,10); stepDescent(lobby,{interact:true});
  if(lobby.game.player.build?.weapon!==weapon)throw new Error('Could not equip selected weapon through standard E input');
  arrive(DESCENT_GATE,60);
  const controller=startDescent(lobby,{tide:false,living:true,gated:true,memory:null,...(free?{mods:true,dryRun:true,counterLearning:true}:{pairedResearch:arm}),...(modern?{liveReinforcement:true}:{}),...(closeControl?{closeControlEvidence:true}:{}),...(tacticControl?{tacticControlEvidence:true}:{}),...(enemyMoves?{reinforcementMoves:true}:{})});
  if(!controller)throw new Error('Could not enter normally');
  const {run}=controller, game=run.game, rooms:RoomEntry[]=[], behavior:Record<string,unknown>[]=[], events:Record<string,number>={};
  controller.onRoom=r=>rooms.push(r);
  let phase='boot', stuck=''; let phaseSince=0;
  const current=()=>chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks))??run.chunks[0];
  const input=():Input=>{
    const room=current(), p=game.player;
    const walls=game.walls.filter(w=>Math.abs(w.y+w.h/2-p.y)<750);
    const arena=game.arena?{...game.arena,solids:walls}:undefined;
    const hostiles=game.enemies.filter(e=>e.homeChunk===room.index&&e.hp>0);
    if(!run.descentOpen&&!room.gateOpen&&(hostiles.length||game.boss&&game.boss.hp>0)) {
      const view={...game,enemies:hostiles,walls,arena};
      const change=switched&&room.index>=3;
      const move=change?close(view,{...SETTINGS.bots.default,reach:64,closeRange:132}):
        mobile(view,{...SETTINGS.bots.default,...(weapon==='fan'?{reach:150}:{})});
      const incoming=hostiles.some(e=>e.phase==='telegraph'&&e.lock!==undefined&&e.lock<=0&&e.timer<.13&&
        Math.hypot(e.aimX-p.x,e.aimY-p.y)<42&&lineOfSight(e,p,walls));
      return {...move,dodge:(incoming||change&&hostiles.some(e=>distance(e,p)<128))&&p.dodgeCooldown<=0};
    }
    const next=waypoint(p,{x:400,y:run.descentOpen?300:roomTop(room)-50},PLAYER_RADIUS,walls,arena);
    return walk(p,next);
  };
  try {
    while (game.tick<12*60*60&&game.status!=='dead'&&rooms.length<8) {
      controller.step(input());
      const room=current(), marker=[room.index,game.kills,room.gateOpen,room.cursors.join(':')].join('/');
      if(marker!==phase){phase=marker;phaseSince=game.tick;}
      if(game.tick-phaseSince>60*120){stuck=marker;break;}
      for(const ev of game.events) events[ev.type]=(events[ev.type]??0)+1;
      if(game.tick%90===0&&!room.landmark&&!room.gateOpen)behavior.push({tick:game.tick,chunk:room.index,shots:game.live.shots,
        firing:game.live.firing,dodges:game.live.dodges,range:{...game.live.range},damageTaken:game.live.damageTaken});
    }
    const reason=game.status==='dead'?'defeat':rooms.length>=8?'limit':stuck?'explicitEnd':'timeLimit';
    return {seed,arm,reason,status:game.status==='dead'?'dead':'finished',tick:game.tick,furthest:run.furthestChunk,hp:game.player.hp,
      windows:structuredClone(run.windows),rooms,behavior,events,stuck,reinforcements:structuredClone(run.researchReinforcement?.records??[]) } as const;
  } finally {controller.dispose();}
}
const rows=[];
for(const seed of seeds){
  if(!STRIP_SETTINGS.seeds.dev.includes(seed))throw new Error('Development seeds only');
  for(const arm of (free?['adaptive'] as const:['depth','adaptive'] as const)){
    const row=play(seed,arm);
    rows.push(row);
    console.log(row.seed,row.arm,row.reason,row.rooms.length,row.furthest,row.tick,row.hp,
      row.reinforcements.map(x=>[x.chunk,x.wave,x.reason,x.detection.habit,x.spawned.length,x.firstSpawnTick!==undefined?x.firstSpawnTick-x.announcedTick:null,
        ...(closeControl?[x.detection.closeControl?.quickDenials,x.detection.closeControl?.suppressing]:[]),
        ...(tacticControl?[x.detection.tacticControl?.dominant,x.detection.tacticControl?.attributedHabit]:[]),
        ...(enemyMoves?[x.response?.kind,x.response?.execution?.stage,x.response?.execution?.releaseTick,
          x.chosen.join(','),Object.entries(x.detection.signals??{}).map(([k,v])=>k+':'+v.toFixed(2)).join(',')]:[])]));
  }
}
if(!modern&&!free&&weapon==='echo') {
  mkdirSync(out,{recursive:true});
  writeFileSync(out+(switched?'/switch-rows.json':'/rows.json'),JSON.stringify({kind:'developer-engine-smoke-not-participant-data',contentVersion:STRIP_CONTENT,rows},null,2)+'\n',{flag:'wx'});
}

