// Post-run descriptive checks only. Run from the archive, with the V8 archive alongside it.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const read=(folder,file)=>readFileSync(new URL(folder+file+'.json',import.meta.url));
const previous='../counter-benchmark-dev-v8/';
const hashes=folder=>JSON.parse(read(folder,'verification')).rawHashes;
const v8=hashes(previous),v9=hashes('./');
const totals={};
const count=key=>totals[key]=(totals[key]??0)+1;
for(const [name,hash] of Object.entries(v9)){
  const rows=(folder,digest)=>{
    const raw=read(folder,name);
    assert.equal(createHash('sha256').update(raw).digest('hex'),digest);
    return JSON.parse(raw).rows;
  };
  const old=rows(previous,v8[name]);
  for(const r of rows('./',hash)){
    const before=old.find(b=>b.arm===r.arm);
    if(r.arm==='blind'){
      assert.equal(r.inputs,before.inputs);
      assert.deepEqual(r.classified,before.classified);
      if(r.hash!==before.hash){
        assert.notDeepEqual(r.rewards,before.rewards);
        count('masked hash differs with changed reward matching');
      }
    }
    const prefix=r.arm+' ';
    for(const w of r.classified){
      if(w.decisionTick===undefined)continue;
      count(prefix+'evaluated');
      if(w.selected){
        count(prefix+w.selected+' chosen');
        if(w.window==='evaluation'&&w.fit[w.selected])count(prefix+'chosen matches observed tactic irrespective of script');
      }
      if(!w.eligible||w.family!==w.event?.family)continue;
      count(prefix+w.family+' '+w.event.status);
      if(w.family==='bait'&&w.event.status==='interrupted'){
        const last=w.event.ids.map(id=>r.lifecycle.findLast(e=>e.id===id&&e.room===w.room));
        assert(last.every(Boolean));
        const dead=last.some(e=>e.hp<=0);
        count(prefix+'bait interrupted '+(dead?'with casualty':'without casualty'));
      }
    }
  }
}
console.log(JSON.stringify(totals,null,2));
