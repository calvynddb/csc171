import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const dir='production/qa/evidence/reed-decision-swap-v1/';
const original=JSON.parse(gunzipSync(readFileSync('production/qa/evidence/reed-decision-v1/1001.json.gz'))).rows[0];
const save=(file,data)=>writeFileSync(dir+file+'.json',JSON.stringify(data,null,2),{flag:'wx'});
mkdirSync(dir,{recursive:true});
save('lock',{original:hash(original),seed:1001,revision:4,signal:'synthetic close',bot:'Reed sustain prefix, close on entry',change:'Only wave 1 slot 1 Net Weaver to Barbel, both cost 2, same pad. Native close specialist versus existing close counter.',criterion:'Lower absolute gross loss error at original 1200 tick horizon or earlier terminal. One diagnostic evaluation outside search.',search:'80% adjustable scheduled hill, original seed and 900 attempts'});
registerHooks({load(url,ctx,next){
 const out=next(url,ctx);
 if(!url.endsWith('/scripts/scheduled/adaptive-difficulty-scheduled-pilot.mjs')&&!url.endsWith('/crawler/planner.ts'))return out;
 let s=Buffer.from(out.source).toString();
 function edit(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 if(url.endsWith('planner.ts')){
   const key='const sanitize=(spawn:Spawn) => {';
   edit(key,`if(req.revision===4)globalThis.swap.make=(x:Stretch)=>{
     const room=cloneRoom(x.rooms[1]),spawn=room.waves[1].spawns[1];
     if(spawn.kind!=='netWeaver'||spawnCost(spawn)!==2)throw Error('original');
     spawn.kind='barbel';
     if(spawnCost(spawn)!==2)throw Error('cost');
     const rooms=[...x.rooms];rooms[1]=stampRoom(room,req);
     return {...x,rooms};
   }; `+key);
 }else{
   edit('const mode=process.argv[2];',"const mode='single';");
   edit('const {result,audit}=measuredSearch(problem,focus?', 'if(focus)globalThis.swap.trace(problem);const {result,audit}=measuredSearch(problem,focus?');
   edit('if(focus)globalThis.probe.search(problem,result,audit);','if(focus){globalThis.swap.finish(result,audit);globalThis.probe.search(problem,result,audit);}');
   s+='\nglobalThis.runOne=()=>branch(1001,"hill","close","close");';
 }
 return {...out,source:s};
}});
await import('../adaptive-difficulty-scheduled-pilot.mjs');
const key=x=>({stretch:hash(x),slot:hash(x.rooms[1].waves),pad:x.rooms[1].waves[1]?.spawns.some(s=>s.kind==='barbel'&&s.x===300&&s.y===142)});
for(const change of [false,true]){
 const calls=[];
 let evaluate,comparison;
 globalThis.swap={
   trace(p){evaluate=p.evaluate;p.evaluate=x=>{const score=evaluate(x);calls.push({...key(x),score});return score}},
   finish(r,a){
     assert.deepEqual(a,original.audit);
     const alt=this.make(r.best),energy=evaluate(alt);
     assert.ok(Number.isFinite(energy),'illegal swap');
     assert.equal(calls.length,901);
     const k=key(alt);
     comparison={chosen:r.energy,alternative:energy,alternativeKey:k,proposed:calls.slice(1).filter(c=>c.stretch===k.stretch).length,waves:calls.slice(1).filter(c=>c.slot===k.slot).length,pad:calls.slice(1).filter(c=>c.pad).length};
     if(change){r.best=alt;r.energy=energy}
   }};
 const row=JSON.parse(JSON.stringify(globalThis.runOne()));
 for(const k of ['snapshot','initial','entry','audit'])assert.deepEqual(row[k],original[k]);
 if(!change)assert.equal(hash(row),hash(original));
 save(change?'swap':'hill',{comparison,row,calls});
 console.log(comparison,row.score,row.admissions.map(a=>a.spawn.kind),row.selected.predictedLoss);
}
