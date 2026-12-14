import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const dir='production/qa/evidence/reed-dodge-v1/',src='production/qa/evidence/reed-decision-v1/';
const read=f=>JSON.parse(readFileSync(f)),lock=read(dir+'lock.json');
const sha=s=>createHash('sha256').update(s).digest('hex');
let inputs,pre,events,skip,stopAt,frame,link;
const done=new Error('fork complete');
globalThis.da={
 before(g,i,state,rng){
   frame=i;link=null;
   if(!skip)inputs.push(structuredClone(i.input));
   if(i.tickWanted){
     const key=state()+'/'+rng();
     if(skip)assert.equal(key,pre.get(i.tickWanted));else pre.set(i.tickWanted,key);
   }
 },
 contact(a,p){link={attackId:a.attackId,enemyId:a.enemyId,warning:a.warningTick,release:a.releaseTick,projectile:p?.id}},
 hurt(fn,g,...args){
   const before=g.grossDamage,l=link;link=null;
   const ok=fn(g,...args);
   if(g.grossDamage>before)events.push({tick:g.tick,damage:g.grossDamage-before,...l});
   return ok;
 },
 after(g){
   frame.hp=g.player.hp;frame.dodged=g.player.dodgeAt===g.tick;
   if(skip&&g.tick>=stopAt)throw done;
 }
};
const da=globalThis.da;
registerHooks({load(url,ctx,next){
 const out=next(url,ctx),name=url.split('/').pop();
 if(!['adaptive-difficulty-scheduled-pilot.mjs','adaptive-difficulty-study.mjs','decisionTrace.ts','simulation.ts','combat.ts','enemies.ts'].includes(name))return out;
 let s=Buffer.from(out.source).toString().replaceAll('\r','');
 function edit(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
 if(name==='adaptive-difficulty-scheduled-pilot.mjs'){
   edit('const files=[process.argv[1]',"const files=['scripts/scheduled/adaptive-difficulty-scheduled-pilot.mjs'");
   s=s.slice(0,s.indexOf("if(mode==='run')"))+'export {branch,design};';
 }else if(name==='adaptive-difficulty-study.mjs'){
   edit('inputHash.update(JSON.stringify(input)', 'const actual=globalThis.da.input(steps,input,game,()=>strip.stripHash(run),()=>stream.copy().digest("hex")); inputHash.update(JSON.stringify(actual)');
   edit('controller.step(input);','controller.step(actual);globalThis.da.after(game);');
 }else if(name==='simulation.ts')edit('if (dodge && player.dodgeCooldown','if (game.tick!==globalThis.da.skip && dodge && player.dodgeCooldown');
 else if(name==='decisionTrace.ts')edit('attack.contacts++;','attack.contacts++;globalThis.da.contact(attack,projectile);');
 else if(name==='combat.ts'){
   assert.equal(s.split('traceAttackContact(game,undefined,shot);').length,3);
   s=s.replaceAll('traceAttackContact(game,undefined,shot);','globalThis.da.reset();traceAttackContact(game,undefined,shot);').replace(/(traceAttackContact\(game,undefined,shot\);\s*if\()hurtPlayer\(/g,'$1globalThis.da.hurt(hurtPlayer,');
 }else edit('traceAttackContact(game,enemy);\n    const hurt = hurtPlayer(', 'globalThis.da.reset();traceAttackContact(game,enemy);\n    const hurt = globalThis.da.hurt(hurtPlayer,');
 return {...out,source:s};
}});
da.reset=()=>{link=null};
const {branch,design}=await import('../adaptive-difficulty-scheduled-pilot.mjs');
assert.deepEqual(design,read(src+'lock.json'));
function audit(r){
 const {seed,algorithm,style,signal,room}=r;
 const frames=new Map(),d=room.dodges;
 inputs=[];events=[];pre=new Map();skip=da.skip=undefined;
 da.input=(step,input,g,state,rng)=>{
   const tick=g.tick+1,actual=skip?structuredClone(inputs[step]):input;
   const item={input:actual,tickWanted:(skip?skip===tick:d.includes(tick))?tick:0};
   if(item.tickWanted&&!skip)item.shots=g.projectiles.map(p=>p.id);
   if(!skip||tick>=skip)frames.set(tick,item);
   da.before(g,item,state,rng);
   return actual;
 };
 const play=()=>branch(seed,algorithm,style,signal);
 const factual=JSON.parse(JSON.stringify(play()));
 assert.deepEqual(factual,r);
 const base=new Map(frames),hits=events;
 const results=[];
 for(const tick of d){
   assert.ok(base.get(tick).dodged);
   const warnings=room.attacks.filter(a=>a.warningTick<tick&&
    ((a.closedTick??Infinity)>=tick||a.projectileIds?.some(id=>base.get(tick).shots.includes(id))));
   const row={tick,warnings:warnings.map(a=>a.attackId),pre:pre.get(tick)};
   results.push(row);
   if(!warnings.length){row.status='no-warning';continue}
   stopAt=tick+lock.horizon-1;
   if(stopAt>room.lastTick){row.status='short';continue}
   skip=da.skip=tick;events=[];frames.clear();
   try{play();row.status='short';continue}catch(e){if(e!==done)throw e}
   const window=Array.from({length:lock.horizon},(_,i)=>tick+i);
   const loss=map=>window.some(t=>map.get(t).hp<(t===tick?base.get(t-1).hp:map.get(t-1).hp));
   row.factual=hits.filter(e=>e.tick>=tick&&e.tick<=stopAt);
   row.fork=events.filter(e=>e.tick>=tick);
   if(window.some(t=>frames.get(t).dodged)){row.status='another-dodge';continue}
   if(loss(base)||row.factual.length||row.fork.length>1){row.status='ambiguous';continue}
   if(!row.fork.length){row.status=loss(frames)?'unlinked':'no-hit';continue}
   const h=row.fork[0];
   const match=warnings.find(a=>a.attackId===h.attackId&&a.enemyId===h.enemyId&&a.warningTick===h.warning&&h.release<=h.tick);
   row.status=match&&loss(frames)&&window.filter(t=>frames.get(t).hp<(t===tick?base.get(t-1).hp:frames.get(t-1).hp)).length===1?'confirmed':'unlinked';
 }
 return {seed,algorithm,style,signal,ticks:room.ticks,final:r.final,results};
}
const seed=Number(process.argv[2]);assert.ok(lock.seeds.includes(seed));
const raw=readFileSync(src+seed+'.json.gz');
assert.equal(sha(raw),read(src+'audit.json').hashes[seed]);
for(const r of JSON.parse(gunzipSync(raw)).rows){
 const file=dir+[seed,r.algorithm,r.style,r.signal].join('-')+'.json';
 if(existsSync(file))continue;
 const result=audit(r);
 writeFileSync(file,JSON.stringify(result),{flag:'wx'});console.log(file);
}
