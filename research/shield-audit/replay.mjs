import {ids,sets,arms} from './base.mjs';
import {registerHooks} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
registerHooks({load(url,c,next){
 const r=next(url,c);if(!url.endsWith('checkpoints-batch-5000-tactic-dev.mjs'))return r;
 let s=Buffer.from(r.source).toString();
 function edit(x,y){assert(s.includes(x));s=s.replace(x,y)}
 edit('let audit,coreAll;', 'let audit,coreAll;const rec={born:[]};globalThis.records.push(rec);');
 edit('if(index===0)openingNative.add(e.id);','if(index===0){openingNative.add(e.id);rec.born.push({kind:e.kind,x:e.x,y:e.y,affix:e.affix,t:g.tick});}');
 edit('core=wardens(plan.rooms','rec.legal=planner.legalRoom(plan.rooms[focus%3],req.build);core=wardens(plan.rooms');
 edit('staged=wardens(x.plan);','rec.plan=structuredClone(x.plan);staged=wardens(x.plan);');
 edit('shot0=g.player.shots;',`shot0=g.player.shots;const ch=strip.chunkAt(run,focus);rec.entry={x:g.player.x,y:g.player.y,t:g.tick};rec.offset=strip.roomPoint(ch,{x:0,y:0}).y;rec.solids=g.arena?.solids??g.walls;rec.coordinated=g.coordinatedKit;rec.seed=sharedSeed;`);
 return {...r,source:s}
}});
const {runCase}=await import('../../scripts/checkpoints-batch-5000-tactic-dev.mjs');
for(const id of ids.filter((_,i)=>i%6===+process.argv[2])){
 globalThis.records=[];const actual=arms.map(k=>runCase(id,k));
 for(let x of actual)if(x.rows.some(z=>z.error))throw Error(x.rows.find(z=>z.error).error);
 fs.writeFileSync('research/shield-audit/raw-'+id+'.json',JSON.stringify({actual,records:globalThis.records}),{flag:'wx'});console.log(id);
}
