import fs from 'node:fs';
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
// Protocol: one 12-cell scenario per development layout 1003..1018, fresh id 2402..2417, fourth fight.
// Direct damaging Reed projectiles / Reed projectiles launched ticks 0..299,
// resolve through tick 359 or opening clear/death; unlanded count as misses.
// Zero attempts undefined: report separately, omit whole interaction with zero denominator.
// Interaction = (present-ordinary) sustained minus same burst. Paired layout percentile bootstrap.
const pilot=process.argv[2]==='pilot';
let state;
globalThis.track=(shot,hit)=>{
 if(!state?.live||shot.owner!=='player'||shot.source!=='reed')return;
 if(!hit&&state.t<300)state.ids.add(shot.id);
 if(hit&&state.ids.has(shot.id))state.hits.add(shot.id);
};
registerHooks({load(url,ctx,next){
 const r=next(url,ctx);if(!/\/(combat.ts|checkpoints-batch-5000-tactic-dev.mjs)$/.test(url))return r;
 let s=Buffer.from(r.source).toString().replaceAll('\r','');
 function edit(a,b){assert(s.includes(a),a);s=s.replace(a,b)}
 if(url.endsWith('combat.ts')){
 edit('game.projectiles.push(shot);','game.projectiles.push(shot);globalThis.track(shot,false);');
 edit("if (result === 'hit') {\n            damageEnemy(game,target,shot.damage,shot);","if (result === 'hit') {const prior=target.hp; damageEnemy(game,target,shot.damage,shot);if(target.hp<prior)globalThis.track(shot,true);");
 }else{
 edit('focus=pickFocus(id)','focus=4');
 edit('let audit,coreAll;', 'let audit,coreAll;const z=globalThis.init();');
 edit('const {input}=drive(run,policy.visibleScene(run));','const scene=policy.visibleScene(run);let {input}=drive(run,scene);if(z.live)input=globalThis.act(input,scene,g);');
 edit('shot0=g.player.shots;',`shot0=g.player.shots;const ch=strip.chunkAt(run,focus);
 z.plan=hash(ch.plan);z.memory=structuredClone(g.player.hunterMemory);g.player.hunterMemory={fireAgo:Infinity,pause:0,fired:false};z.player=hash(g.player);z.carry=g.projectiles.filter(s=>s.owner==="player").length;z.walls=hash(g.walls.filter(w=>Math.abs(w.y-g.player.y)<500));z.terrain=hash([ch.plan.walls,ch.plan.traps,ch.plan.h,ch.plan.cover,ch.plan.shell,g.arena?.solids]);z.start=[g.player.x,g.player.y,g.tick,g.player.hp];z.layout=hash(ch.plan.walls);z.rng=mix(id+50000);g.combatRng=planner.makeRng(z.rng,'combat');
 z.complete=ch.cursors[0]===ch.plan.waves[0].spawns.length;z.bodies=hash(g.enemies.filter(e=>e.homeChunk===focus));z.n=openingNative.size;
 ch.plan={...ch.plan,waves:ch.plan.waves.slice(0,1)};z.live=true;`);
 edit('g.live.ticks>=1200','z.t>=360');
 edit('rows.push({signal,before','rows.push({check:globalThis.finish(g,anyReserve,openingNative.size),signal,before');
 edit('rows:rows.map(({signal','raw:rows,rows:rows.map(({signal');
 }
 return {...r,source:s};
}});
let burst;
globalThis.init=()=>state={ids:new Set(),hits:new Set(),t:0,fireTicks:0,travel:0,pauseTravel:0,pauseFire:0};
globalThis.act=(input,scene,g)=>{
 const z=state,p=g.player,t=z.t++,pause=t%60>=26;
 if(z.prev){const d=Math.hypot(p.x-z.prev.x,p.y-z.prev.y);z.travel+=d;if((t-1)%60>=26)z.pauseTravel+=d}
 z.prev={x:p.x,y:p.y};
 if(burst&&pause){
 input={...input,fire:false};
 if(scene.target&&!input.dodge&&p.dodgeTime<=0){
 const side=Math.floor(t/60)%2?1:-1;
 input.moveX=side*(scene.target.y-p.y);input.moveY=-side*(scene.target.x-p.x);
 }
 }
 if(input.fire){z.fireTicks++;if(pause)z.pauseFire++}
 return input;
};
globalThis.finish=(g,reserve,n)=>{
 const {ids,hits,prev,...z}=state;
 return {...z,reserve,nEnd:n,attempts:ids.size,success:hits.size,damage:g.live.damageTaken,dead:g.status==='dead'};
};
const {runCase}=await import('./checkpoints-batch-5000-tactic-dev.mjs');
const modes=['variant','rule','depth'];
function scenario(id){
 let rows=[];
 for(const mode of modes)for(burst of [false,true]){
 const data=runCase(id,mode);
 for(const r of data.raw){
 if(r.error)throw Error(r.error);
 const {signal,before,sharedSeed,cap,coreBudget,stagedBudget,entry,openingGeometry,openingSpend,openingRoster,tactics,loss,ended,shots,check}=r;
 rows.push({mode,burst,signal,before,sharedSeed,cap,coreBudget,stagedBudget,entry,openingGeometry,openingSpend,openingRoster,tactics,loss,ended:ended==='20s'?'6s':ended,shots,...check});
 }}
 const why=[];
 for(const k of ['before','sharedSeed','cap','coreBudget','stagedBudget','entry','openingGeometry','terrain','walls','player','start','rng','openingSpend'])
 if(rows.some(x=>x[k]==null||JSON.stringify(x[k])!==JSON.stringify(rows[0][k])))why.push(k);
 for(const [i,x] of rows.entries()){
 if(!x.entry||!x.n||!x.openingRoster?.length)why.push('empty');
 if(!x.complete||x.n!==x.nEnd||x.reserve)why.push('late');
 if(x.mode!=='depth'&&x.tactics?.includes('sustain')!==(x.signal==='present'))why.push('recognition');
 if(x.burst)for(const k of ['plan','bodies','openingRoster'])if(JSON.stringify(rows[i-2][k])!==JSON.stringify(x[k]))why.push('freeze-'+k);
 if(x.carry)why.push('carry');if(!x.attempts)why.push('zero');
 }
 return {id,why:[...new Set(why)],rows};
}
for(const id of pilot?[0]:Array.from({length:16},(_,i)=>2402+i).filter(i=>process.argv[3]===undefined||i%6===Number(process.argv[3]))){
 const record=scenario(id);
 if(pilot){console.log(record.why,record.rows[0],record.rows.map(x=>[x.attempts,x.fireTicks,Math.round(x.pauseTravel),x.n,x.complete,x.ended]));}
 else{fs.writeFileSync('research/results/reed-cross/reed-cross-'+id+'.json',JSON.stringify(record),{flag:'wx'});console.log(id,record.why);}
}
