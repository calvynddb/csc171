import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const dir='production/qa/evidence/three-weapon-tactic-rules-v1/';
const runner='scripts/scheduled/tactic-gate/rules/adaptive-difficulty-scheduled-pilot.mjs';
const stop=new Error('fork window complete'), windowTicks=18;
let trace,skip,end,linked,expected;
globalThis.ruleFork={
 input(g,input,state,rng){
   const next=g.tick+1;
   if(skip===undefined&&input.dodge)trace.pre.set(next,{signature:state()+'/'+rng(),shots:g.projectiles.map(p=>p.id)});
   if(skip===next){assert.ok(rng());assert.equal(state()+'/'+rng(),expected,'Pre-dodge engine state changed');trace.checked=true;}
 },
 reset(){linked=null;},
 contact(a){linked={attackId:a.attackId,enemyId:a.enemyId,warning:a.warningTick,release:a.releaseTick};},
 hurt(fn,g,...args){
   const before=g.grossDamage,l=linked;linked=null;
   const ok=fn(g,...args);
   if(g.grossDamage>before)trace.hits.push({tick:g.tick,damage:g.grossDamage-before,...l});
   return ok;
 },
 after(g){
   if(g.player.dodgeAt===g.tick)trace.rolls.add(g.tick);
   if(skip!==undefined&&g.tick>=end)throw stop;
 }
};
registerHooks({load(url,ctx,next){
 const out=next(url,ctx), file=url.split('/').pop();
 if(!url.endsWith('/rules/adaptive-difficulty-scheduled-pilot.mjs')&&!['decisionTrace.ts','simulation.ts','combat.ts','enemies.ts'].includes(file))return out;
 let s=Buffer.from(out.source).toString().replaceAll('\r','');
 const edit=(a,b)=>{assert.equal(s.split(a).length,2,file+': '+a);s=s.replace(a,b);};
 if(url.endsWith('/rules/adaptive-difficulty-scheduled-pilot.mjs')){
   edit('const files=[process.argv[1],','const files=['+JSON.stringify(runner)+',');
   edit('.active.input(run,drive,steps);','.active.input(run,drive,steps,()=>strip.stripHash(run));');
   edit('active={algorithm,signal,input(run,drive,step){','active={algorithm,signal,input(run,drive,step,state){');
   edit('    inputs.push(structuredClone(result.input));','    globalThis.ruleFork.input(game,result.input,state,()=>this.rng.copy().digest("hex")); inputs.push(structuredClone(result.input));');
   edit('controller.step(input);globalThis.commonGate.active.sample();','controller.step(input);globalThis.ruleFork.after(game);globalThis.commonGate.active.sample();');
   s=s.slice(0,s.indexOf('const [mode,arg]'))+'\nexport {experiment,fingerprint};';
 }else if(file==='simulation.ts')edit('if (dodge && player.dodgeCooldown','if (game.tick!==globalThis.ruleFork.skip && dodge && player.dodgeCooldown');
 else if(file==='decisionTrace.ts')edit('attack.contacts++;','attack.contacts++;globalThis.ruleFork.contact(attack);');
 else if(file==='combat.ts'){
   assert.equal(s.split('traceAttackContact(game,undefined,shot);').length,3);
   s=s.replaceAll('traceAttackContact(game,undefined,shot);','globalThis.ruleFork.reset();traceAttackContact(game,undefined,shot);')
      .replace(/(traceAttackContact\(game,undefined,shot\);\s*if\()hurtPlayer\(/g,'$1globalThis.ruleFork.hurt(hurtPlayer,');
 }else edit('traceAttackContact(game,enemy);\n    const hurt = hurtPlayer(', 'globalThis.ruleFork.reset();traceAttackContact(game,enemy);\n    const hurt = globalThis.ruleFork.hurt(hurtPlayer,');
 return {...out,source:s};
}});
const {experiment,fingerprint}=await import('../adaptive-difficulty-scheduled-pilot.mjs');
const lock=JSON.parse(readFileSync(dir+'lock.json'));
assert.equal(fingerprint,lock.fingerprint);
const seed=Number(process.argv[2]);assert.ok(lock.design.layouts.includes(seed));
const raw=readFileSync(dir+seed+'.json.gz'), block=JSON.parse(gunzipSync(raw));
assert.equal(block.fingerprint,fingerprint);assert.equal(block.rows.length,18);
const reset=()=>({hits:[],pre:new Map(),rolls:new Set(),checked:false});
function score(original){
 const {exactReplay,tacticQualified,...row}=original;
 const play=inputs=>experiment(row.seed,row.weapon,row.style,row.algorithm,row.condition,inputs);
 skip=globalThis.ruleFork.skip=undefined; trace=reset();
 const factual=play();assert.deepEqual(JSON.parse(JSON.stringify(factual.row)),row,'Factual trace mismatch');
 const before=trace;
 const warnings=t=>row.room.attacks.filter(a=>a.warningTick<t&&((a.closedTick??Infinity)>=t||a.projectileIds?.some(id=>before.pre.get(t)?.shots.includes(id))));
 const dodge=row.room.dodges.find(t=>warnings(t).length);
 if(dodge===undefined)return {status:'no-warned-dodge',executed:row.room.dodges.length};
 const from=dodge, through=from+windowTicks-1, t={from,through};
 if(through>row.room.lastTick)return {...t,status:'incomplete-factual'};
 if(row.room.dodges.some(d=>d>from&&d<=through))return {...t,status:'another-factual-dodge'};
 if(before.hits.some(h=>h.tick>=from&&h.tick<=through))return {...t,status:'factual-damage'};
 assert.ok(before.pre.has(from),'No factual pre-dodge state');
 expected=before.pre.get(from).signature;
 trace=reset();skip=globalThis.ruleFork.skip=from;end=through;
 let complete=false;
 try{play(factual.inputs);}catch(e){if(e!==stop)throw e;complete=true;}
 finally{skip=globalThis.ruleFork.skip=undefined;}
 if(!complete)return {...t,status:'incomplete-fork'};
 assert.equal(trace.checked,true,'Failed to check fork state');
 if([...trace.rolls].some(n=>n>=from&&n<=through))return {...t,status:'extra-fork-dodge'};
 const hits=trace.hits.filter(h=>h.tick>=from&&h.tick<=through);
 if(!hits.length)return {...t,status:'no-hit-in-fork'};
 if(hits.length!==1)return {...t,status:'ambiguous-fork'};
 const hit=hits[0];
 const match=warnings(from).find(a=>a.attackId===hit.attackId&&a.enemyId===hit.enemyId&&a.warningTick===hit.warning&&hit.release<=hit.tick);
 return match?{...t,status:'confirmed',damage:hit.damage,attackId:hit.attackId}:{...t,status:'unlinked-fork'};
}
const rows=block.rows.map(r=>({seed,weapon:r.weapon,style:r.style,algorithm:r.algorithm,tacticQualified:r.tacticQualified,...score(r)}));
if(!process.argv.includes('--preview'))writeFileSync(dir+'dodge-'+seed+'.json',JSON.stringify({fingerprint,source:createHash('sha256').update(raw).digest('hex'),rows},null,2)+'\n',{flag:'wx'});
console.log(seed,JSON.stringify(Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r.algorithm)).map(([k,v])=>[k,Object.fromEntries(Object.entries(Object.groupBy(v,r=>r.status)).map(([s,q])=>[s,q.length]))]))));
